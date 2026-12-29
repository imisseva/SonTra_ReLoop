import unittest
from types import SimpleNamespace
from unittest.mock import patch

from .core import AgentPipelineError, ToolContext
from .tools.customer_analytics import customer_segments
from .tools.recommendations import business_recommendations
from .tools.catalog import registry_for_context
from .tools import revenue_adapter, vendor_analytics_adapter


ADMIN_REVENUE_REPORT = {
    "gross_total": 2127499,
    "net_vendor": 1701999,
    "bql_fund": 212750,
    "platform_fee": 212750,
    "business": {
        "paid_orders": 6,
        "average_order_value": 354583,
        "previous_revenue": 0,
        "revenue_change_pct": None,
        "active_vendors": 2,
    },
    "timeline_chart": [
        {"label": "Tháng 11/2026", "revenue": 0, "bookings": 0},
        {"label": "Tháng 12/2026", "revenue": 2127499, "bookings": 6},
    ],
    "tours_breakdown": [
        {"tour_name": "Tour A", "bookings_count": 6, "revenue": 1713500, "pct": 80.5},
        {"tour_name": "Tour B", "bookings_count": 1, "revenue": 413999, "pct": 19.5},
    ],
    "vendors": [
        {"id": 4, "name": "Vendor X", "revenue": 1713500, "net": 1370800, "orders": 6},
        {"id": 8, "name": "Vendor Y", "revenue": 413999, "net": 331199, "orders": 1},
    ],
    "range": {
        "start": "2026-12-01T00:00:00+07:00",
        "end": "2026-12-29T23:59:59+07:00",
    },
}

VENDOR_DASHBOARD = {
    "metrics": {
        "total_revenue": 2127499,
        "monthly_revenue": 2127499,
        "monthly_revenue_growth": 12.5,
        "total_bookings": 7,
        "avg_rating": 4.8,
        "total_reviews": 10,
    },
    "reconciliation": {
        "summary": {
            "gross_amount": "2127499",
            "vendor_net_amount": "1701999",
            "platform_fee": "212750",
            "conservation_fund": "212750",
            "pending_amount": "331199",
            "on_hold_amount": "0",
            "paid_amount": "1370800",
        },
        "bank_info": {"bank_account": "secret-bank-account"},
    },
    "revenue_chart": {
        "active_period": "3 tháng",
        "data": [
            {"label": "10/2026", "date": "2026-10-01", "revenue": 0},
            {"label": "12/2026", "date": "2026-12-01", "revenue": 2127499},
        ],
    },
    "experience_performance": [
        {
            "id": 1,
            "name": "Tour B",
            "bookings_count": 1,
            "revenue": 413999,
            "rating": 4.5,
            "total_reviews": 2,
            "quality_level": "healthy",
            "status": "published",
        },
        {
            "id": 2,
            "name": "Tour A",
            "bookings_count": 6,
            "revenue": 1713500,
            "rating": 4.9,
            "total_reviews": 8,
            "quality_level": "healthy",
            "status": "published",
        },
    ],
}


class AnalyticsProjectionTests(unittest.TestCase):
    def test_small_cohorts_are_suppressed_without_pii(self):
        rows = [{"total_price": 100, "status": "completed", "customer_id": index} for index in range(4)]
        result = customer_segments(rows)
        self.assertEqual(result["segments"], [])
        self.assertEqual(result["suppressed_cohorts"], 1)
        self.assertNotIn("customer_id", str(result))

    def test_recommendations_are_deterministic_and_have_evidence(self):
        rows = [{"total_price": 100, "status": "completed", "segment": "returning"} for _ in range(5)]
        projection = customer_segments(rows)
        first = business_recommendations(projection)
        self.assertEqual(first, business_recommendations(projection))
        self.assertIn("evidence", first["recommendations"][0])
        self.assertIn("rule_version", first["recommendations"][0])

    def test_vendor_registry_does_not_accept_scope_arguments(self):
        user = SimpleNamespace(is_authenticated=True, role="vendor_admin", id=10)
        registry = registry_for_context(ToolContext(user, "test", vendor_id=7))
        self.assertIn("get_vendor_customer_segments", registry.names())
        with self.assertRaises(AgentPipelineError):
            registry.get("get_vendor_revenue_report").handler({"vendor_id": 99}, ToolContext(user, "test", vendor_id=7))


class AdminRevenueAdapterTests(unittest.TestCase):
    def _datasets(self, args):
        with patch.object(revenue_adapter, "_source", return_value=ADMIN_REVENUE_REPORT) as source:
            result = revenue_adapter.get_revenue_report(args, None)
        self.assertTrue(source.called)
        return {item["data"]["dataset"]: item["data"] for item in result}

    def test_group_by_all_returns_summary_timeline_tours_and_vendors(self):
        datasets = self._datasets({"group_by": "all"})
        self.assertEqual(
            set(datasets),
            {"summary", "monthly_timeline", "tours_breakdown", "vendors_breakdown"},
        )
        summary = datasets["summary"]["rows"][0]
        self.assertEqual(summary["gross_revenue"], 2127499)
        self.assertEqual(summary["vendor_net"], 1701999)
        self.assertEqual(summary["paid_orders"], 6)
        self.assertEqual(len(datasets["monthly_timeline"]["rows"]), 2)
        vendor_rows = datasets["vendors_breakdown"]["rows"]
        self.assertEqual(vendor_rows[0]["name"], "Vendor X")
        self.assertEqual(vendor_rows[0]["revenue"], 1713500)
        self.assertEqual(vendor_rows[0]["net"], 1370800)
        self.assertEqual(vendor_rows[0]["pct"], 80.5)
        self.assertEqual(
            [c["name"] for c in datasets["vendors_breakdown"]["columns"]],
            ["name", "orders", "revenue", "net", "pct"],
        )

    def test_group_by_tour_and_vendor_focus_on_requested_breakdown(self):
        tour_sets = self._datasets({"group_by": "tour"})
        self.assertEqual(set(tour_sets), {"summary", "tours_breakdown"})
        self.assertEqual(tour_sets["tours_breakdown"]["rows"][0]["tour_name"], "Tour A")

        vendor_sets = self._datasets({"group_by": "vendor"})
        self.assertEqual(set(vendor_sets), {"summary", "vendors_breakdown"})
        self.assertEqual(len(vendor_sets["vendors_breakdown"]["rows"]), 2)

        summary_sets = self._datasets({"group_by": "summary"})
        self.assertEqual(set(summary_sets), {"summary"})

    def test_top_n_limits_breakdown_rows(self):
        datasets = self._datasets({"group_by": "all", "top_n": 1})
        self.assertEqual(len(datasets["tours_breakdown"]["rows"]), 1)
        self.assertEqual(len(datasets["vendors_breakdown"]["rows"]), 1)

    def test_invalid_group_by_is_rejected(self):
        with self.assertRaises(AgentPipelineError) as ctx:
            revenue_adapter.get_revenue_report({"group_by": "day"}, None)
        self.assertEqual(ctx.exception.code, "INVALID_TOOL_ARGUMENTS")

    def test_spec_allows_multiple_datasets(self):
        self.assertGreaterEqual(revenue_adapter.SPEC.max_results, 4)
        self.assertIn("vendor", revenue_adapter.SPEC.parameters["properties"]["group_by"]["enum"])
        self.assertIn("tour", revenue_adapter.SPEC.parameters["properties"]["group_by"]["enum"])


class VendorRevenueAdapterTests(unittest.TestCase):
    def _context(self):
        user = SimpleNamespace(is_authenticated=True, role="vendor_admin", id=10)
        return ToolContext(user, "test", vendor_id=7)

    def test_revenue_report_returns_summary_timeline_and_tour_breakdown(self):
        with patch(
            "apps.vendors.services.vendor_service.VendorService.get_vendor_dashboard",
            return_value=VENDOR_DASHBOARD,
        ) as dashboard:
            result = vendor_analytics_adapter.get_vendor_revenue_report(
                {"period": "12m", "group_by": "all"}, self._context()
            )

        dashboard.assert_called_once_with(7, "12m")
        datasets = {item["data"]["dataset"]: item["data"] for item in result}
        self.assertEqual(set(datasets), {"summary", "monthly_timeline", "tours_breakdown"})

        summary = datasets["summary"]["rows"][0]
        self.assertEqual(summary["period"], "12m")
        self.assertEqual(summary["total_gross_revenue"], 2127499)
        self.assertEqual(summary["total_vendor_net"], 1701999)
        self.assertEqual(summary["pending_payout"], 331199)
        self.assertEqual(summary["monthly_revenue"], 2127499)
        self.assertNotIn("secret-bank-account", str(result))

        timeline = datasets["monthly_timeline"]["rows"]
        self.assertEqual(timeline[-1]["label"], "12/2026")
        self.assertEqual(timeline[-1]["revenue"], 2127499)

        tours = datasets["tours_breakdown"]["rows"]
        self.assertEqual(tours[0]["tour_name"], "Tour A")
        self.assertEqual(tours[0]["revenue"], 1713500)
        self.assertEqual(tours[0]["pct"], 80.5)
        self.assertEqual(tours[1]["tour_name"], "Tour B")
        self.assertEqual(
            [c["name"] for c in datasets["tours_breakdown"]["columns"]],
            ["tour_name", "bookings_count", "revenue", "pct", "avg_rating", "total_reviews", "quality_level"],
        )

    def test_group_by_tour_focuses_on_tour_breakdown_and_top_n(self):
        with patch(
            "apps.vendors.services.vendor_service.VendorService.get_vendor_dashboard",
            return_value=VENDOR_DASHBOARD,
        ):
            result = vendor_analytics_adapter.get_vendor_revenue_report(
                {"group_by": "tour", "top_n": 1}, self._context()
            )
        datasets = {item["data"]["dataset"]: item["data"] for item in result}
        self.assertEqual(set(datasets), {"summary", "tours_breakdown"})
        self.assertEqual(len(datasets["tours_breakdown"]["rows"]), 1)
        self.assertEqual(datasets["tours_breakdown"]["rows"][0]["tour_name"], "Tour A")

    def test_invalid_arguments_are_rejected(self):
        with self.assertRaises(AgentPipelineError) as ctx:
            vendor_analytics_adapter.get_vendor_revenue_report({"period": "1y"}, self._context())
        self.assertEqual(ctx.exception.code, "INVALID_TOOL_ARGUMENTS")
        with self.assertRaises(AgentPipelineError):
            vendor_analytics_adapter.get_vendor_revenue_report({"group_by": "vendor"}, self._context())
        with self.assertRaises(AgentPipelineError):
            vendor_analytics_adapter.get_vendor_revenue_report({"vendor_id": 99}, self._context())
