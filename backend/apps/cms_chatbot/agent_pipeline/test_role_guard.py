import json
import os
import unittest
from unittest.mock import patch

from .runtime import intent_guard
from .runtime.intent_guard import (
    IntentGuardError,
    build_out_of_scope_answer,
    check_user_intent,
    clear_intent_cache,
)


class FakeResponse:
    def __init__(self, body):
        self.body = body

    def read(self, _size):
        return self.body

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


class FakeOpener:
    def __init__(self, body):
        self.response = FakeResponse(body)
        self.request = None

    def open(self, request, timeout=None):
        self.request = request
        return self.response


class GeminiEmbeddingRequestTests(unittest.TestCase):
    @patch.object(intent_guard, "build_opener")
    @patch.object(intent_guard, "_timeout", return_value=1.0)
    def test_batch_embed_request_and_response_parsing(self, timeout, build_opener):
        body = json.dumps(
            {
                "embeddings": [
                    {"values": [1.0, 0.0]},
                    {"values": [0.0, 1.0]},
                ]
            }
        ).encode("utf-8")
        opener = FakeOpener(body)
        build_opener.return_value = opener

        vectors = intent_guard._request_embeddings(
            ["tour Sơn Trà", "viết code"], "gemini-embedding-001", "test-key"
        )

        self.assertEqual(vectors, [[1.0, 0.0], [0.0, 1.0]])
        self.assertIn("gemini-embedding-001:batchEmbedContents", opener.request.full_url)
        self.assertEqual(opener.request.get_header("X-goog-api-key"), "test-key")
        payload = json.loads(opener.request.data.decode("utf-8"))
        self.assertEqual(len(payload["requests"]), 2)
        self.assertEqual(payload["requests"][0]["model"], "models/gemini-embedding-001")
        self.assertEqual(payload["requests"][0]["taskType"], "SEMANTIC_SIMILARITY")

    @patch.object(intent_guard, "build_opener")
    @patch.object(intent_guard, "_timeout", return_value=1.0)
    def test_invalid_embedding_response_is_rejected(self, timeout, build_opener):
        opener = FakeOpener(b'{"embeddings": [{"values": []}]}')
        build_opener.return_value = opener

        with self.assertRaises(IntentGuardError):
            intent_guard._request_embeddings(["one"], "gemini-embedding-001", "test-key")


class CosineSimilarityTests(unittest.TestCase):
    def test_cosine_similarity(self):
        self.assertAlmostEqual(intent_guard._cosine([1.0, 0.0], [1.0, 0.0]), 1.0)
        self.assertAlmostEqual(intent_guard._cosine([1.0, 0.0], [0.0, 1.0]), 0.0)
        self.assertEqual(intent_guard._cosine([1.0], [1.0, 2.0]), 0.0)


class IntentGuardTests(unittest.TestCase):
    def setUp(self):
        clear_intent_cache()
        self.env = {
            "AI_INTENT_GUARD_ENABLED": "true",
            "AI_INTENT_GEMINI_API_KEY": "test-key",
            "AI_INTENT_GEMINI_MODEL": "gemini-embedding-001",
            "AI_INTENT_SIMILARITY_THRESHOLD": "0.60",
            "AI_INTENT_FAIL_CLOSED": "false",
        }

    def tearDown(self):
        clear_intent_cache()

    def test_disabled_guard_allows_request(self):
        with patch.dict(os.environ, {**self.env, "AI_INTENT_GUARD_ENABLED": "false"}, clear=False):
            result = check_user_intent("Hướng dẫn nấu ăn cho tôi", "customer")

        self.assertFalse(result["enabled"])
        self.assertTrue(result["in_scope"])
        self.assertEqual(result["reason"], "disabled")

    def test_missing_api_key_allows_request(self):
        with patch.dict(os.environ, {**self.env, "AI_INTENT_GEMINI_API_KEY": ""}, clear=False):
            result = check_user_intent("Hướng dẫn nấu ăn cho tôi", "customer")

        self.assertTrue(result["enabled"])
        self.assertTrue(result["in_scope"])
        self.assertEqual(result["reason"], "missing_api_key")

    def test_missing_api_key_fails_closed_when_configured(self):
        with patch.dict(
            os.environ,
            {**self.env, "AI_INTENT_GEMINI_API_KEY": "", "AI_INTENT_FAIL_CLOSED": "true"},
            clear=False,
        ):
            result = check_user_intent("Hướng dẫn nấu ăn cho tôi", "customer")

        self.assertTrue(result["enabled"])
        self.assertFalse(result["in_scope"])
        self.assertEqual(result["reason"], "missing_api_key")

    @patch.object(intent_guard, "_embed_message")
    def test_obvious_math_is_rejected_without_embedding(self, embed_message):
        with patch.dict(os.environ, {**self.env, "AI_INTENT_GEMINI_API_KEY": ""}, clear=False):
            result = check_user_intent("giai toan x + 1 = 2 cho toi", "customer")

        self.assertFalse(result["in_scope"])
        self.assertEqual(result["reason"], "rule:math")
        embed_message.assert_not_called()

    @patch.object(intent_guard, "_embed_message")
    def test_tour_question_is_not_caught_by_math_rule(self, embed_message):
        with patch.dict(os.environ, {**self.env, "AI_INTENT_GEMINI_API_KEY": ""}, clear=False):
            result = check_user_intent("tinh gia tour Son Tra giup toi", "customer")

        self.assertTrue(result["in_scope"])
        self.assertEqual(result["reason"], "missing_api_key")
        embed_message.assert_not_called()

    @patch.object(intent_guard, "_get_role_vectors", return_value=[("tour", [1.0, 0.0])])
    @patch.object(intent_guard, "_get_out_of_scope_vectors", return_value=[[0.0, 1.0]])
    @patch.object(intent_guard, "_embed_message", return_value=[0.9, 0.1])
    def test_in_scope_message_matches_role_sample(self, embed_message, out_vectors, role_vectors):
        with patch.dict(os.environ, self.env, clear=False):
            result = check_user_intent("Gợi ý tour Sơn Trà", "customer")

        self.assertTrue(result["enabled"])
        self.assertTrue(result["in_scope"])
        self.assertEqual(result["intent"], "tour")
        self.assertGreater(result["similarity"], 0.9)
        self.assertEqual(result["reason"], "ok")

    @patch.object(intent_guard, "_get_role_vectors", return_value=[("tour", [1.0, 0.0])])
    @patch.object(intent_guard, "_get_out_of_scope_vectors", return_value=[[0.0, 1.0]])
    @patch.object(intent_guard, "_embed_message", return_value=[0.1, 0.9])
    def test_out_of_scope_message_is_rejected(self, embed_message, out_vectors, role_vectors):
        with patch.dict(os.environ, self.env, clear=False):
            result = check_user_intent("Hướng dẫn nấu ăn cho tôi", "customer")

        self.assertTrue(result["enabled"])
        self.assertFalse(result["in_scope"])
        self.assertEqual(result["reason"], "out_of_scope")
        self.assertGreater(result["out_of_scope_similarity"], result["similarity"])

    @patch.object(intent_guard, "_get_role_vectors", side_effect=IntentGuardError("network_error"))
    def test_embedding_error_fails_open_by_default(self, role_vectors):
        with patch.dict(os.environ, self.env, clear=False):
            result = check_user_intent("Gợi ý tour Sơn Trà", "customer")

        self.assertTrue(result["in_scope"])
        self.assertIn("embedding_error", result["reason"])

    @patch.object(intent_guard, "_get_role_vectors", side_effect=IntentGuardError("network_error"))
    def test_embedding_error_can_fail_closed(self, role_vectors):
        with patch.dict(os.environ, {**self.env, "AI_INTENT_FAIL_CLOSED": "true"}, clear=False):
            result = check_user_intent("Gợi ý tour Sơn Trà", "customer")

        self.assertFalse(result["in_scope"])
        self.assertIn("embedding_error", result["reason"])

    def test_out_of_scope_answer_mentions_role_scope(self):
        self.assertIn("tour", build_out_of_scope_answer("customer"))
        self.assertIn("ngoài phạm vi", build_out_of_scope_answer("customer"))
        self.assertIn("du lịch Sơn Trà", build_out_of_scope_answer("unknown-role"))


if __name__ == "__main__":
    unittest.main()