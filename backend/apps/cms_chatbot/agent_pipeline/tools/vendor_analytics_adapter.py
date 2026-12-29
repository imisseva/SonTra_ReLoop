"""Vendor-scoped read adapters. Scope always comes from ToolContext."""
from decimal import Decimal, InvalidOperation

from ..core import AgentPipelineError, ToolSpec
from .analytics_common import redact, rows_dataset
from .customer_analytics import customer_segments
from .recommendations import business_recommendations

VENDOR_REVENUE_PERIODS = ("7d", "30d", "3m", "12m")
VENDOR_REVENUE_GROUPS = frozenset({"all", "summary", "month", "tour"})
DEFAULT_VENDOR_TOP_N = 20

VENDOR_SUMMARY_COLUMNS = [
    {"name": "period", "label": "Kỳ biểu đồ", "type": "string", "unit": ""},
    {"name": "total_gross_revenue", "label": "Tổng doanh thu gộp", "type": "number", "unit": "VND"},
    {"name": "total_vendor_net", "label": "Thực nhận của đối tác", "type": "number", "unit": "VND"},
    {"name": "platform_fee", "label": "Phí nền tảng", "type": "number", "unit": "VND"},
    {"name": "conservation_fund", "label": "Trích quỹ bảo tồn", "type": "number", "unit": "VND"},
    {"name": "pending_payout", "label": "Chờ giải ngân", "type": "number", "unit": "VND"},
    {"name": "on_hold_payout", "label": "Tạm giữ", "type": "number", "unit": "VND"},
    {"name": "paid_out", "label": "Đã giải ngân", "type": "number", "unit": "VND"},
    {"name": "monthly_revenue", "label": "Doanh thu tháng này", "type": "number", "unit": "VND"},
    {"name": "monthly_revenue_growth_pct", "label": "Tăng trưởng tháng", "type": "number", "unit": "%"},
    {"name": "total_bookings", "label": "Tổng đơn đặt", "type": "number", "unit": "đơn"},
    {"name": "avg_rating", "label": "Đánh giá trung bình", "type": "number", "unit": "sao"},
    {"name": "total_reviews", "label": "Tổng đánh giá", "type": "number", "unit": "đánh giá"},
]

VENDOR_TIMELINE_COLUMNS = [
    {"name": "label", "label": "Kỳ", "type": "string", "unit": ""},
    {"name": "date", "label": "Ngày", "type": "string", "unit": ""},
    {"name": "revenue", "label": "Doanh thu", "type": "number", "unit": "VND"},
]

VENDOR_TOUR_COLUMNS = [
    {"name": "tour_name", "label": "Tour / trải nghiệm", "type": "string", "unit": ""},
    {"name": "bookings_count", "label": "Số đơn đặt", "type": "number", "unit": "đơn"},
    {"name": "revenue", "label": "Doanh thu", "type": "number", "unit": "VND"},
    {"name": "pct", "label": "Tỷ trọng doanh thu", "type": "number", "unit": "%"},
    {"name": "avg_rating", "label": "Đánh giá trung bình", "type": "number", "unit": "sao"},
    {"name": "total_reviews", "label": "Số đánh giá", "type": "number", "unit": "đánh giá"},
    {"name": "quality_level", "label": "Mức chất lượng", "type": "string", "unit": ""},
]


def _vendor_id(context):
    if getattr(context.user, "role", None) != "vendor_admin" or not context.vendor_id:
        raise AgentPipelineError("DATA_ACCESS_DENIED", "A vendor ownership scope is required.", 403)
    return context.vendor_id


def _dashboard(args, context, period="3m"):
    from apps.vendors.services.vendor_service import VendorService
    return VendorService.get_vendor_dashboard(_vendor_id(context), period)


def _int(value):
    if value is None or value == "":
        return 0
    try:
        return int(round(float(Decimal(str(value)))))
    except (InvalidOperation, TypeError, ValueError):
        return 0


def _validate_vendor_revenue_args(args):
    allowed = {"period", "group_by", "top_n"}
    if not isinstance(args, dict) or set(args) - allowed:
        raise AgentPipelineError("INVALID_TOOL_ARGUMENTS", "Invalid vendor revenue arguments.", 400)
    period = args.get("period") or "3m"
    if period not in VENDOR_REVENUE_PERIODS:
        raise AgentPipelineError(
            "INVALID_TOOL_ARGUMENTS", "period must be one of: 7d, 30d, 3m, 12m.", 400
        )
    group_by = args.get("group_by") or "all"
    if group_by not in VENDOR_REVENUE_GROUPS:
        raise AgentPipelineError(
            "INVALID_TOOL_ARGUMENTS", "group_by must be one of: all, summary, month, tour.", 400
        )
    top_n = args.get("top_n") or DEFAULT_VENDOR_TOP_N
    if isinstance(top_n, bool) or not isinstance(top_n, int) or not 1 <= top_n <= 100:
        raise AgentPipelineError("INVALID_TOOL_ARGUMENTS", "top_n must be between 1 and 100.", 400)
    return period, group_by, top_n


def _vendored_dataset(name, description, rows, columns):
    dataset = rows_dataset(description, rows, columns=columns, source=f"vendor_dashboard_{name}")
    dataset["dataset"] = name
    return {"data": dataset, "scope": "own_vendor"}


def get_vendor_revenue_report(args, context):
    period, group_by, top_n = _validate_vendor_revenue_args(args)
    data = redact(_dashboard(args, context, period))
    if not isinstance(data, dict):
        return []

    metrics = data.get("metrics") if isinstance(data.get("metrics"), dict) else {}
    reconciliation = data.get("reconciliation") if isinstance(data.get("reconciliation"), dict) else {}
    recon_summary = reconciliation.get("summary") if isinstance(reconciliation.get("summary"), dict) else {}
    datasets = []

    def append_summary():
        row = {
            "period": period,
            "total_gross_revenue": _int(recon_summary.get("gross_amount", metrics.get("total_revenue"))),
            "total_vendor_net": _int(recon_summary.get("vendor_net_amount")),
            "platform_fee": _int(recon_summary.get("platform_fee")),
            "conservation_fund": _int(recon_summary.get("conservation_fund")),
            "pending_payout": _int(recon_summary.get("pending_amount")),
            "on_hold_payout": _int(recon_summary.get("on_hold_amount")),
            "paid_out": _int(recon_summary.get("paid_amount")),
            "monthly_revenue": _int(metrics.get("monthly_revenue")),
            "monthly_revenue_growth_pct": metrics.get("monthly_revenue_growth"),
            "total_bookings": _int(metrics.get("total_bookings")),
            "avg_rating": float(metrics.get("avg_rating") or 0),
            "total_reviews": _int(metrics.get("total_reviews")),
        }
        datasets.append(
            _vendored_dataset(
                "summary",
                "Authenticated vendor's own revenue summary. Currency unit: VND. "
                "Totals are all-time paid orders excluding cancelled/refunded vendor orders; "
                "monthly_revenue is for the current month.",
                [row],
                VENDOR_SUMMARY_COLUMNS,
            )
        )

    def append_timeline():
        chart = data.get("revenue_chart") if isinstance(data.get("revenue_chart"), dict) else {}
        points = chart.get("data") if isinstance(chart.get("data"), list) else []
        rows = [
            {
                "label": point.get("label") or point.get("month") or point.get("date"),
                "date": point.get("date") or "",
                "revenue": _int(point.get("revenue")),
            }
            for point in points
            if isinstance(point, dict)
        ]
        active_period = chart.get("active_period") or period
        datasets.append(
            _vendored_dataset(
                "monthly_timeline",
                f"Authenticated vendor's own revenue timeline for period {period} ({active_period}). "
                "Currency unit: VND.",
                rows,
                VENDOR_TIMELINE_COLUMNS,
            )
        )

    def append_tours():
        performance = data.get("experience_performance") if isinstance(data.get("experience_performance"), list) else []
        normalized = []
        for item in performance:
            if not isinstance(item, dict):
                continue
            normalized.append(
                {
                    "tour_name": item.get("name") or "Trải nghiệm",
                    "bookings_count": _int(item.get("bookings_count")),
                    "revenue": _int(item.get("revenue")),
                    "avg_rating": float(item.get("rating") or 0),
                    "total_reviews": _int(item.get("total_reviews")),
                    "quality_level": item.get("quality_level") or "",
                    "status": item.get("status") or "",
                }
            )
        total_tour_revenue = sum(row["revenue"] for row in normalized)
        normalized.sort(key=lambda row: row["revenue"], reverse=True)
        rows = []
        for row in normalized[:top_n]:
            row = dict(row)
            row["pct"] = (
                round(row["revenue"] * 100 / total_tour_revenue, 1) if total_tour_revenue else 0
            )
            row.pop("status", None)
            rows.append(row)
        datasets.append(
            _vendored_dataset(
                "tours_breakdown",
                "Authenticated vendor's own revenue by tour/experience, all-time paid bookings "
                "(cancelled/refunded excluded), sorted by revenue descending. This breakdown is not "
                "limited to the chart period. Currency unit: VND; pct is the tour's share of the "
                "vendor's tour revenue.",
                rows,
                VENDOR_TOUR_COLUMNS,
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
    else:
        append_summary()
        append_timeline()
        append_tours()
    return datasets


def get_vendor_booking_history(args, context):
    allowed = {"status", "search", "date", "top_n"}
    if not isinstance(args, dict) or set(args) - allowed:
        raise AgentPipelineError("INVALID_TOOL_ARGUMENTS", "Invalid booking arguments.", 400)
    if "top_n" in args and (not isinstance(args["top_n"], int) or not 1 <= args["top_n"] <= 100):
        raise AgentPipelineError("INVALID_TOOL_ARGUMENTS", "top_n must be between 1 and 100.", 400)
    from apps.vendors.services.vendor_service import VendorService
    data = VendorService.get_vendor_bookings(_vendor_id(context), args.get("status"), args.get("search"), args.get("date"))
    rows = data.get("bookings", data.get("results", [])) if isinstance(data, dict) else data
    safe = []
    for row in (rows or [])[:args.get("top_n", 50)]:
        row = redact(row)
        safe.append({k: row.get(k) for k in ("order_code", "experience_name", "booking_date", "time_slot", "total_price", "status", "payment_status", "is_flash_sale") if k in row})
    return [{"data": rows_dataset("Vendor booking history (aggregated and redacted)", safe, source="vendor_bookings"), "scope": "own_vendor"}]


def _safe_booking_rows(context):
    from apps.vendors.services.vendor_service import VendorService
    data = VendorService.get_vendor_bookings(_vendor_id(context))
    rows = data.get("bookings", data.get("results", [])) if isinstance(data, dict) else data
    return [{k: row.get(k) for k in ("total_price", "status", "is_flash_sale", "experience_name", "booking_date") if k in row} for row in (rows or [])]


def get_vendor_customer_segments(args, context):
    if args:
        raise AgentPipelineError("INVALID_TOOL_ARGUMENTS", "This projection does not accept arguments.", 400)
    return [{"data": customer_segments(_safe_booking_rows(context)), "scope": "own_vendor"}]


def get_vendor_business_recommendations(args, context):
    if args:
        raise AgentPipelineError("INVALID_TOOL_ARGUMENTS", "This projection does not accept arguments.", 400)
    projection = customer_segments(_safe_booking_rows(context))
    return [{"data": business_recommendations(projection), "scope": "own_vendor"}]


VENDOR_TOOL_SPECS = [
    ToolSpec(
        "get_vendor_revenue_report",
        "Read the authenticated vendor's own revenue report: totals, revenue timeline by period, "
        "and revenue breakdown by tour. Read-only. Use group_by='tour' for revenue by tour, "
        "group_by='month' for the timeline, group_by='summary' for totals only, or group_by='all' "
        "(default) for all datasets. period controls the timeline window (7d, 30d, 3m, 12m).",
        {
            "type": "object",
            "properties": {
                "period": {
                    "type": "string",
                    "enum": list(VENDOR_REVENUE_PERIODS),
                    "description": "Timeline period. Default '3m'.",
                },
                "group_by": {
                    "type": "string",
                    "enum": ["all", "summary", "month", "tour"],
                    "description": "Which breakdown to return. Default 'all'.",
                },
                "top_n": {
                    "type": "integer",
                    "minimum": 1,
                    "maximum": 100,
                    "description": "Maximum rows for the tour breakdown. Default 20.",
                },
            },
            "additionalProperties": False,
        },
        get_vendor_revenue_report,
        scope="vendor.analytics.read",
        allowed_roles=frozenset({"vendor_admin"}),
        max_results=4,
    ),
    ToolSpec("get_vendor_booking_history", "Read redacted booking history for the authenticated vendor only.", {"type": "object", "properties": {"status": {"type": "string"}, "search": {"type": "string"}, "date": {"type": "string"}, "top_n": {"type": "integer"}}, "additionalProperties": False}, get_vendor_booking_history, scope="vendor.analytics.read", allowed_roles=frozenset({"vendor_admin"}), max_results=1),
    ToolSpec("get_vendor_customer_segments", "Read privacy-preserving customer segments for the authenticated vendor.", {"type": "object", "properties": {}, "additionalProperties": False}, get_vendor_customer_segments, scope="vendor.analytics.read", allowed_roles=frozenset({"vendor_admin"}), max_results=1),
    ToolSpec("get_vendor_business_recommendations", "Read deterministic, evidence-backed business recommendations for the authenticated vendor.", {"type": "object", "properties": {}, "additionalProperties": False}, get_vendor_business_recommendations, scope="vendor.analytics.read", allowed_roles=frozenset({"vendor_admin"}), max_results=1),
]
