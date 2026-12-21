import unittest
from types import SimpleNamespace
from unittest.mock import patch

from .core import ToolContext
from .tools import community_adapter, tour_adapter
from .tools.analytics_common import redact, redact_text


class RedactionTests(unittest.TestCase):
    def test_redact_text_masks_email_and_vietnamese_phone_numbers(self):
        text = (
            "Lien he a@example.com hoac 0905 123 456, "
            "so phu +84 912-345-678."
        )
        result = redact_text(text)

        self.assertNotIn("a@example.com", result)
        self.assertNotIn("0905", result)
        self.assertNotIn("912-345-678", result)
        self.assertIn("[redacted-email]", result)
        self.assertIn("[redacted-phone]", result)

    def test_redact_removes_blocked_keys_and_scrubs_nested_strings(self):
        value = {
            "email": "a@example.com",
            "phone": "0905123456",
            "content": "Goi 0905 123 456 hoac email b@example.com",
            "nested": {"customer_id": 9, "note": "Lien he 0912345678"},
            "revenue": 1500000,
        }
        result = redact(value)

        self.assertNotIn("email", result)
        self.assertNotIn("phone", result)
        self.assertNotIn("customer_id", result["nested"])
        self.assertNotIn("0905", result["content"])
        self.assertNotIn("b@example.com", result["content"])
        self.assertNotIn("0912345678", result["nested"]["note"])
        self.assertEqual(result["revenue"], 1500000)

    def test_redact_leaves_non_pii_numbers_alone(self):
        result = redact({"order_code": "OV-123456", "revenue": 1000, "ratio": 0.75})

        self.assertEqual(result, {"order_code": "OV-123456", "revenue": 1000, "ratio": 0.75})

    def test_redact_does_not_corrupt_order_code_that_looks_like_a_phone(self):
        result = redact({"order_code": "OV-0905123456", "content": "Goi 0905123456"})

        self.assertEqual(result["order_code"], "OV-0905123456")
        self.assertNotIn("0905123456", result["content"])


class CommunityAdapterDataMinimizationTests(unittest.TestCase):
    def setUp(self):
        self.context = ToolContext(
            SimpleNamespace(id=1, is_authenticated=True, role="system_admin"),
            "request-test",
        )

    @patch.object(community_adapter.CommunityService, "get_admin_posts")
    def test_posts_drop_author_email_and_id_and_scrub_free_text(self, get_posts):
        get_posts.return_value = {
            "metrics": {"total_pending": 1},
            "posts": [
                {
                    "id": 10,
                    "author_id": 99,
                    "author_name": "Nguyen Van A",
                    "author_email": "a@example.com",
                    "author_initials": "NA",
                    "author_role": "customer",
                    "role_badge": "Du khach",
                    "post_type": "article",
                    "title": "Lien he 0905 123 456",
                    "content": "Email a@example.com de duoc ho tro.",
                    "thumbnail_url": "",
                    "collected_kg": 1.5,
                    "location_tag": "Ban dao Son Tra",
                    "status": "draft",
                    "status_label": "Cho kiem duyet",
                    "is_pinned": False,
                    "created_at": "21/12/2026 10:00",
                    "time_ago": "Vua xong",
                }
            ],
        }

        result = community_adapter.posts({}, self.context)
        post = result[0]["posts"][0]

        self.assertNotIn("author_email", post)
        self.assertNotIn("author_id", post)
        self.assertEqual(post["author_name"], "Nguyen Van A")
        self.assertNotIn("0905", post["title"])
        self.assertNotIn("a@example.com", post["content"])
        self.assertEqual(result[0]["metrics"], {"total_pending": 1})

    @patch.object(community_adapter.CommunityService, "get_incidents")
    def test_incidents_replace_reporter_name_with_initials_and_scrub_text(self, get_incidents):
        get_incidents.return_value = [
            {
                "id": "REP1",
                "reporter_name": "Tran Thi B",
                "incident_type": "Rac thai",
                "location_name": "Ban dao Son Tra",
                "description": "Goi 0912345678 hoac email b@example.com.",
                "status": "pending",
                "status_label": "Cho BQL tiep nhan",
                "points_awarded": 0,
                "created_at": "21/12/2026",
                "bql_note": "Lien he 0905 123 456",
                "internal_note": "khong duoc tra ra",
            }
        ]

        result = community_adapter.incidents({}, self.context)
        incident = result[0]

        self.assertNotIn("reporter_name", incident)
        self.assertEqual(incident["reporter_initials"], "TT")
        self.assertNotIn("0912345678", incident["description"])
        self.assertNotIn("b@example.com", incident["description"])
        self.assertNotIn("0905", incident["bql_note"])
        self.assertNotIn("internal_note", incident)


class TourTextDataMinimizationTests(unittest.TestCase):
    @patch.object(tour_adapter.TourService, "get_published_tours")
    def test_public_tour_text_is_scrubbed_without_touching_price(self, get_published_tours):
        get_published_tours.return_value = [
            {
                "id": 1,
                "title": "Tour lien he 0905 123 456",
                "description": "Email a@example.com de dat tour.",
                "price": "450000",
                "difficulty_level": "easy",
                "duration_hours": "4",
                "avg_rating": "4.8",
                "vendor_name": "Son Tra Trekking",
                "cover_image_url": "",
                "vendor_logo_url": "",
            }
        ]

        result = tour_adapter.search_published_tours("tour")
        tour = result[0]

        self.assertNotIn("0905", tour["title"])
        self.assertNotIn("a@example.com", tour["description"])
        self.assertEqual(tour["price"], "450000")


if __name__ == "__main__":
    unittest.main()