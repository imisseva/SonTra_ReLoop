"""Read-only revenue adapter over the existing admin report integration point."""
from datetime import date
from types import SimpleNamespace

from ..admin_security import PERMISSIONS
from ..core import AgentPipelineError, ToolSpec
from .analytics_common import redact, rows_dataset, validate_report_args


def _query_params(args):
    """Map tool arguments onto RevenueReportAdminView query params.

    The admin report defaults to the current month when no range is supplied,
    which hides earlier months from the AI timeline. Default to the current
    year instead and forward explicit from/to ranges.
    """
    query_params = {}
    if args.get("from"):
        query_params["start_date"] = args["from"]
    if args.get("to"):
        query_params["end_date"] = args["to"]
    if query_params:
        # RevenueReportAdminView requires both ends of a custom date range.
        if "start_date" not in query_params:
            query_params["start_date"] = f"{query_params['end_date'][:4]}-01-01"
        if "end_date" not in query_params:
            query_params["end_date"] = date.today().isoformat()
        return query_params
    query_params["period"] = "year"
    return query_params


def _source(args, context):
    # Kept as a narrow seam so the existing RevenueReportAdminView can be mocked
    # in tests without making the pipeline own payment/revenue business logic.
    from apps.payments.views.admin_payment_views import RevenueReportAdminView
    from rest_framework.exceptions import ValidationError as DRFValidationError
    try:
        response = RevenueReportAdminView().get(
            SimpleNamespace(query_params=_query_params(args))
        )
        return response.data if hasattr(response, "data") else response
    except DRFValidationError as exc:
        raise AgentPipelineError(
            "INVALID_TOOL_ARGUMENTS", "Invalid revenue report date range.", 400
        ) from exc
    except Exception as exc:
        raise AgentPipelineError("SOURCE_UNAVAILABLE", "Revenue source is temporarily unavailable.", 503) from exc


def get_revenue_report(args, context):
    validate_report_args(args)
    data = redact(_source(args, context))
    rows = data.get("timeline_chart", []) if isinstance(data, dict) else []
    columns = [
        {"name": "label", "label": "Tháng", "type": "string"},
        {"name": "revenue", "label": "Doanh thu", "type": "number", "unit": "VND"},
        {"name": "bookings", "label": "Số booking", "type": "number", "unit": "booking"},
    ]
    range_info = data.get("range") if isinstance(data, dict) else None
    if isinstance(range_info, dict) and range_info.get("start") and range_info.get("end"):
        description = (
            f"Admin monthly revenue report from {str(range_info['start'])[:10]} "
            f"to {str(range_info['end'])[:10]}. Currency unit: VND (VNĐ)."
        )
    else:
        description = "Admin monthly revenue report. Currency unit: VND (VNĐ)."
    return [{"data": rows_dataset(description, rows, columns)}]


SPEC = ToolSpec(
    "get_revenue_report",
    "Read the existing admin monthly revenue report. Read-only. Defaults to the current year; pass from/to (YYYY-MM-DD, max 366 days) to inspect another range.",
    {"type": "object", "properties": {"from": {"type": "string"}, "to": {"type": "string"}, "group_by": {"type": "string"}, "status": {"type": "string"}, "top_n": {"type": "integer", "minimum": 1, "maximum": 100}}, "additionalProperties": False},
    get_revenue_report, scope=PERMISSIONS["report"], permission=PERMISSIONS["report"], allowed_roles=frozenset({"system_admin", "staff"}), max_results=1,
)
