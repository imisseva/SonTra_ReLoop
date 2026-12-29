"""Read-only revenue adapter over the existing admin report integration point."""
from datetime import date
from types import SimpleNamespace

from ..admin_security import PERMISSIONS
from ..core import AgentPipelineError, ToolSpec
from .analytics_common import redact, rows_dataset, validate_report_args

ADMIN_REVENUE_GROUPS = frozenset({"all", "summary", "month", "tour", "vendor"})
DEFAULT_TOP_N = 20

SUMMARY_COLUMNS = [
    {"name": "gross_revenue", "label": "Doanh thu gộp", "type": "number", "unit": "VND"},
    {"name": "vendor_net", "label": "Đối tác thực nhận", "type": "number", "unit": "VND"},
    {"name": "conservation_fund", "label": "Trích quỹ bảo tồn", "type": "number", "unit": "VND"},
    {"name": "platform_fee", "label": "Phí nền tảng", "type": "number", "unit": "VND"},
    {"name": "paid_orders", "label": "Đơn đã thanh toán", "type": "number", "unit": "đơn"},
    {"name": "average_order_value", "label": "Giá trị đơn trung bình", "type": "number", "unit": "VND"},
    {"name": "previous_revenue", "label": "Doanh thu kỳ trước", "type": "number", "unit": "VND"},
    {"name": "revenue_change_pct", "label": "Tăng trưởng so kỳ trước", "type": "number", "unit": "%"},
    {"name": "active_vendors", "label": "Đối tác có doanh thu", "type": "number", "unit": "đối tác"},
]

TIMELINE_COLUMNS = [
    {"name": "label", "label": "Tháng", "type": "string", "unit": ""},
    {"name": "revenue", "label": "Doanh thu", "type": "number", "unit": "VND"},
    {"name": "bookings", "label": "Số booking", "type": "number", "unit": "booking"},
]

TOUR_COLUMNS = [
    {"name": "tour_name", "label": "Tour / trải nghiệm", "type": "string", "unit": ""},
    {"name": "bookings_count", "label": "Số đơn đối tác", "type": "number", "unit": "đơn"},
    {"name": "revenue", "label": "Doanh thu", "type": "number", "unit": "VND"},
    {"name": "pct", "label": "Tỷ trọng doanh thu", "type": "number", "unit": "%"},
]

VENDOR_COLUMNS = [
    {"name": "name", "label": "Đối tác", "type": "string", "unit": ""},
    {"name": "orders", "label": "Số đơn đối tác", "type": "number", "unit": "đơn"},
    {"name": "revenue", "label": "Doanh thu gộp", "type": "number", "unit": "VND"},
    {"name": "net", "label": "Đối tác thực nhận", "type": "number", "unit": "VND"},
    {"name": "pct", "label": "Tỷ trọng doanh thu", "type": "number", "unit": "%"},
]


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


def _int(value):
    try:
        return int(round(float(value or 0)))
    except (TypeError, ValueError):
        return 0


def _dataset(name, description, rows, columns, scope="admin_all_vendors"):
    dataset = rows_dataset(description, rows, columns=columns, source=f"admin_revenue_{name}")
    dataset["dataset"] = name
    return {"data": dataset, "scope": scope}


def _range_label(data):
    range_info = data.get("range") if isinstance(data, dict) else None
    if isinstance(range_info, dict) and range_info.get("start") and range_info.get("end"):
        return f"from {str(range_info['start'])[:10]} to {str(range_info['end'])[:10]}"
    return "for the selected range"


def get_revenue_report(args, context):
    validate_report_args(args, allowed={"from", "to", "group_by", "top_n"})
    group_by = args.get("group_by") or "all"
    if group_by not in ADMIN_REVENUE_GROUPS:
        raise AgentPipelineError(
            "INVALID_TOOL_ARGUMENTS",
            "group_by must be one of: all, summary, month, tour, vendor.",
            400,
        )
    top_n = args.get("top_n") or DEFAULT_TOP_N
    data = redact(_source(args, context))
    if not isinstance(data, dict):
        return []

    range_label = _range_label(data)
    gross_total = _int(data.get("gross_total"))
    business = data.get("business") if isinstance(data.get("business"), dict) else {}

    datasets = []

    def append_summary():
        summary_row = {
            "gross_revenue": gross_total,
            "vendor_net": _int(data.get("net_vendor")),
            "conservation_fund": _int(data.get("bql_fund")),
            "platform_fee": _int(data.get("platform_fee")),
            "paid_orders": _int(business.get("paid_orders")),
            "average_order_value": _int(business.get("average_order_value")),
            "previous_revenue": _int(business.get("previous_revenue")),
            "revenue_change_pct": business.get("revenue_change_pct"),
            "active_vendors": _int(business.get("active_vendors")),
        }
        datasets.append(
            _dataset(
                "summary",
                f"Admin revenue summary {range_label}. Currency unit: VND. "
                "Ledger-based totals for paid orders, excluding cancelled vendor orders. "
                "Platform fee is not profit; conservation fund is allocated, not platform revenue.",
                [summary_row],
                SUMMARY_COLUMNS,
            )
        )

    def append_timeline():
        chart = data.get("timeline_chart") if isinstance(data.get("timeline_chart"), list) else []
        rows = [
            {
                "label": item.get("label"),
                "revenue": _int(item.get("revenue")),
                "bookings": _int(item.get("bookings")),
            }
            for item in chart
            if isinstance(item, dict)
        ]
        datasets.append(
            _dataset(
                "monthly_timeline",
                f"Admin monthly revenue and booking count {range_label}. Currency unit: VND (VNĐ).",
                rows,
                TIMELINE_COLUMNS,
            )
        )

    def append_tours():
        breakdown = data.get("tours_breakdown") if isinstance(data.get("tours_breakdown"), list) else []
        rows = [
            {
                "tour_name": item.get("tour_name") or "Sản phẩm khác",
                "bookings_count": _int(item.get("bookings_count")),
                "revenue": _int(item.get("revenue")),
                "pct": float(item.get("pct") or 0),
            }
            for item in breakdown
            if isinstance(item, dict)
        ][:top_n]
        datasets.append(
            _dataset(
                "tours_breakdown",
                f"Admin revenue by tour {range_label}, sorted by revenue descending. Currency unit: VND. "
                "pct is each tour's share of gross revenue.",
                rows,
                TOUR_COLUMNS,
            )
        )

    def append_vendors():
        breakdown = data.get("vendors") if isinstance(data.get("vendors"), list) else []
        rows = []
        for item in breakdown:
            if not isinstance(item, dict):
                continue
            revenue = _int(item.get("revenue"))
            rows.append(
                {
                    "name": item.get("name") or "Đối tác",
                    "orders": _int(item.get("orders")),
                    "revenue": revenue,
                    "net": _int(item.get("net")),
                    "pct": round(revenue * 100 / gross_total, 1) if gross_total else 0,
                }
            )
        rows = rows[:top_n]
        datasets.append(
            _dataset(
                "vendors_breakdown",
                f"Admin revenue by vendor (partner) {range_label}, sorted by gross revenue descending. "
                "Currency unit: VND. revenue is gross revenue; net is the vendor's net payout amount; "
                "pct is each vendor's share of gross revenue.",
                rows,
                VENDOR_COLUMNS,
            )
        )

    if group_by == "summary":
        append_summary()
    elif group_by == "month":
        append_summary()
        append_timeline()
    elif group_by == "tour":
        append_summary()
        append_tours()
    elif group_by == "vendor":
        append_summary()
        append_vendors()
    else:
        append_summary()
        append_timeline()
        append_tours()
        append_vendors()
    return datasets


SPEC = ToolSpec(
    "get_revenue_report",
    "Read the admin revenue report: totals, monthly timeline, revenue by tour, and revenue by "
    "vendor (partner). Read-only. Defaults to the current year; pass from/to (YYYY-MM-DD, max "
    "366 days) to inspect another range. Use group_by='tour' for revenue by tour, "
    "group_by='vendor' for revenue contribution by vendor, group_by='month' for the monthly "
    "trend, group_by='summary' for totals only, or group_by='all' (default) for all breakdowns.",
    {
        "type": "object",
        "properties": {
            "from": {"type": "string", "description": "Start date YYYY-MM-DD."},
            "to": {"type": "string", "description": "End date YYYY-MM-DD."},
            "group_by": {
                "type": "string",
                "enum": ["all", "summary", "month", "tour", "vendor"],
                "description": "Which breakdown to return. Default 'all'.",
            },
            "top_n": {
                "type": "integer",
                "minimum": 1,
                "maximum": 100,
                "description": "Maximum rows for tour/vendor breakdowns. Default 20.",
            },
        },
        "additionalProperties": False,
    },
    get_revenue_report,
    scope=PERMISSIONS["report"],
    permission=PERMISSIONS["report"],
    allowed_roles=frozenset({"system_admin", "staff"}),
    max_results=4,
)
