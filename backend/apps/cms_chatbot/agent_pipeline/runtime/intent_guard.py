"""Role intent guard: detect off-topic requests before the agent runs.

Small in-memory sample set + Gemini embeddings + cosine similarity.
No vector database and no migration are required for this first version.
"""

import json
import logging
import math
import os
import re
import threading
import unicodedata

from urllib.error import HTTPError, URLError
from urllib.request import HTTPRedirectHandler, Request, build_opener

logger = logging.getLogger(__name__)

DEFAULT_MODEL = "gemini-embedding-001"
GEMINI_API_ROOT = "https://generativelanguage.googleapis.com/v1beta"
MAX_RESPONSE_BYTES = 5_000_000
MAX_TEXTS_PER_BATCH = 100
MAX_MESSAGE_CHARS = 4000
DEFAULT_THRESHOLD = 0.60
DEFAULT_TIMEOUT_SECONDS = 8.0
MAX_TIMEOUT_SECONDS = 30.0
MAX_MESSAGE_CACHE = 500


ROLE_INTENT_SAMPLES = {
    "customer": [
        (
            "tour",
            [
                "Tìm tour trekking Sơn Trà",
                "Gợi ý tour nhẹ cho người mới",
                "Tour nào đẹp nhất ở Sơn Trà",
                "Tôi muốn đi trekking cuối tuần",
                "Có tour nào ngắn khoảng nửa ngày không",
                "So sánh các tour Sơn Trà",
                "Tour phù hợp với sức khỏe của tôi",
            ],
        ),
        (
            "booking",
            [
                "Kiểm tra đơn đặt tour của tôi",
                "Tôi muốn đặt tour",
                "Hủy booking đã đặt",
                "Lịch khởi hành tour của tôi",
                "Đơn đặt tour đã xác nhận chưa",
            ],
        ),
        (
            "payment",
            [
                "Thanh toán tour như thế nào",
                "Tôi đã chuyển khoản chưa",
                "Hoàn tiền tour",
                "Phương thức thanh toán nào được hỗ trợ",
            ],
        ),
        (
            "eco",
            [
                "Điểm eco của tôi",
                "Nhiệm vụ xanh của tôi",
                "Đổi voucher bằng điểm eco",
                "Chứng nhận eco của tôi",
                "Bảng xếp hạng eco",
            ],
        ),
        (
            "community",
            [
                "Bài viết cộng đồng Sơn Trà",
                "Báo cáo sự cố môi trường",
                "Sự kiện dọn rác",
                "Chia sẻ trải nghiệm trekking",
            ],
        ),
        (
            "account",
            [
                "Cập nhật hồ sơ cá nhân",
                "Đổi mật khẩu",
                "Thay đổi thông tin tài khoản",
                "Đăng xuất",
            ],
        ),
        (
            "support",
            [
                "Trợ lý có thể giúp gì",
                "Liên hệ hỗ trợ",
                "Tôi cần giúp đỡ",
            ],
        ),
    ],
    "vendor_admin": [
        (
            "vendor_analytics",
            [
                "Doanh thu tháng này của tôi",
                "Phân tích khách hàng của tôi",
                "Báo cáo booking của đối tác",
                "Doanh thu theo tour",
                "Tour nào bán tốt nhất",
                "So sánh doanh thu các tour của tôi",
                "Tỷ lệ lấp đầy tour",
                "Khách hàng quay lại",
            ],
        ),
        (
            "vendor_tour_management",
            [
                "Tạo tour mới",
                "Quản lý trải nghiệm của tôi",
                "Cập nhật lịch khởi hành",
                "Chỉnh sửa thông tin tour",
                "Đăng tour lên hệ thống",
            ],
        ),
        (
            "vendor_booking",
            [
                "Đơn đặt tour của tôi",
                "Xác nhận booking",
                "Hủy đơn đặt tour",
                "Danh sách khách đặt tour",
                "Hoàn tiền cho khách",
            ],
        ),
        (
            "vendor_profile",
            [
                "Cập nhật hồ sơ đối tác",
                "Thông tin công ty",
                "Đổi logo đối tác",
                "Cập nhật thông tin liên hệ",
            ],
        ),
        (
            "vendor_support",
            [
                "Hỗ trợ đối tác",
                "Chính sách hoa hồng",
                "Quy định đăng tour",
                "Tôi cần hỗ trợ vận hành",
            ],
        ),
        (
            "public_tour",
            [
                "Tìm tour Sơn Trà",
                "Gợi ý tour cho khách",
            ],
        ),
    ],
    "staff": [
        (
            "moderation",
            [
                "Duyệt bài viết cộng đồng",
                "Kiểm duyệt nội dung",
                "Xử lý báo cáo sự cố",
                "Duyệt đánh giá tour",
                "Kiểm tra bài viết chờ duyệt",
            ],
        ),
        (
            "revenue",
            [
                "Doanh thu hệ thống",
                "Báo cáo tài chính",
                "Doanh thu theo tour",
                "Doanh thu theo đối tác",
                "Phân tích doanh thu theo vendor",
                "Giải ngân cho đối tác",
                "Quỹ bảo tồn",
                "Đối soát thanh toán",
            ],
        ),
        (
            "vendors",
            [
                "Duyệt hồ sơ đối tác",
                "Danh sách đối tác",
                "Thông tin đối tác chờ duyệt",
            ],
        ),
        (
            "tours",
            [
                "Duyệt tour mới",
                "Kiểm tra chất lượng tour",
                "Danh sách tour chờ duyệt",
            ],
        ),
        (
            "campaigns",
            [
                "Chiến dịch flash sale",
                "Duyệt campaign",
                "Lịch chạy khuyến mãi",
            ],
        ),
        (
            "operations",
            [
                "Tổng quan vận hành",
                "Sự cố hệ thống",
                "Báo cáo hoạt động",
            ],
        ),
        (
            "public_tour",
            [
                "Tìm tour Sơn Trà",
                "Thông tin tour công khai",
            ],
        ),
    ],
    "system_admin": [
        (
            "moderation",
            [
                "Duyệt bài viết cộng đồng",
                "Kiểm duyệt nội dung",
                "Xử lý báo cáo sự cố",
                "Duyệt đánh giá tour",
            ],
        ),
        (
            "revenue",
            [
                "Doanh thu hệ thống",
                "Báo cáo tài chính",
                "Doanh thu theo tour",
                "Doanh thu theo đối tác",
                "Giải ngân cho đối tác",
                "Quỹ bảo tồn",
            ],
        ),
        (
            "vendors",
            [
                "Duyệt hồ sơ đối tác",
                "Danh sách đối tác",
                "Quản lý đối tác",
            ],
        ),
        (
            "tours",
            [
                "Duyệt tour mới",
                "Quản lý tour",
                "Kiểm tra chất lượng tour",
            ],
        ),
        (
            "campaigns",
            [
                "Chiến dịch flash sale",
                "Duyệt campaign",
                "Quản lý khuyến mãi",
            ],
        ),
        (
            "users",
            [
                "Quản lý người dùng",
                "Phân quyền người dùng",
                "Tài khoản nhân viên",
            ],
        ),
        (
            "operations",
            [
                "Tổng quan hệ thống",
                "Sự cố vận hành",
                "Báo cáo hoạt động",
            ],
        ),
        (
            "public_tour",
            [
                "Tìm tour Sơn Trà",
                "Thông tin tour công khai",
            ],
        ),
    ],
    "guide": [
        (
            "guide_tour",
            [
                "Tour được phân công",
                "Lịch dẫn tour của tôi",
                "Thông tin khách trong tour",
            ],
        ),
        (
            "guide_checkin",
            [
                "Check-in điểm danh",
                "Báo cáo sự cố trên tuyến",
                "Cập nhật trạng thái tour",
            ],
        ),
        (
            "account",
            [
                "Hồ sơ hướng dẫn viên",
                "Cập nhật thông tin cá nhân",
            ],
        ),
        (
            "public_tour",
            [
                "Tìm tour Sơn Trà",
                "Thông tin tour công khai",
            ],
        ),
    ],
}

OUT_OF_SCOPE_SAMPLES = [
    "Viết code Python giúp tôi",
    "Giải bài tập toán",
    "Tư vấn chứng khoán",
    "Bói toán",
    "Kể chuyện cười",
    "Tin tức chính trị",
    "Dịch văn bản sang tiếng Anh",
    "Tư vấn sức khỏe y tế",
    "Hướng dẫn nấu ăn",
]

# Fast deterministic guard for obvious out-of-scope requests. This runs before
# embeddings so a math/coding question is rejected even when Gemini is down.
OUT_OF_SCOPE_PATTERNS = (
    (
        "math",
        re.compile(
            r"(giai\s+(bai\s+)?toan|giai\s+phuong\s+trinh|bai\s+tap\s+toan|"
            r"tim\s+x\b|\bx\s*[+\-*/]\s*\d+\s*=|\d+\s*[+\-*/]\s*x\s*=)",
            re.IGNORECASE,
        ),
    ),
    (
        "coding",
        re.compile(
            r"(viet\s+(doan\s+)?code|lap\s+trinh|giai\s+bai\s+tap\s+(lap\s+trinh|code)|"
            r"ham\s+python|code\s+python)",
            re.IGNORECASE,
        ),
    ),
    (
        "politics",
        re.compile(r"(chinh\s+tri|bau\s+cu|dang\s+phai)", re.IGNORECASE),
    ),
    (
        "medical",
        re.compile(r"(chan\s+doan|ke\s+don|thuoc\s+dieu\s+tri|tu\s+van\s+y\s+te)", re.IGNORECASE),
    ),
    (
        "finance",
        re.compile(r"(chung\s+khoan|dau\s+tu\s+coin|tien\s+ao|boi\s+toan)", re.IGNORECASE),
    ),
)

ROLE_SCOPE_LABELS = {
    "customer": "tour, đặt tour, thanh toán, điểm eco và cộng đồng Sơn Trà",
    "vendor_admin": "quản lý tour, đơn đặt, doanh thu và hồ sơ đối tác",
    "staff": "vận hành, kiểm duyệt và báo cáo hệ thống Sơn Trà",
    "system_admin": "vận hành, kiểm duyệt và quản trị hệ thống Sơn Trà",
    "guide": "công việc hướng dẫn tour được phân công",
}

_MODEL_PATTERN = re.compile(r"^[A-Za-z0-9._-]{1,120}$")
_cache_lock = threading.Lock()
_embedding_cache: dict[str, list[float]] = {}
_role_cache: dict[str, list[tuple[str, list[float]]]] = {}
_out_of_scope_cache: list[list[float]] | None = None


class IntentGuardError(Exception):
    """Safe, loggable embedding failure."""


class _RejectRedirects(HTTPRedirectHandler):
    def redirect_request(self, request, file, code, message, headers, new_url):
        return None


def _env_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() not in {"0", "false", "no", "off"}


def _threshold() -> float:
    raw = os.getenv("AI_INTENT_SIMILARITY_THRESHOLD", str(DEFAULT_THRESHOLD))
    try:
        value = float(raw)
    except ValueError:
        return DEFAULT_THRESHOLD
    return min(max(value, 0.0), 1.0)


def _timeout() -> float:
    raw = os.getenv("AI_INTENT_TIMEOUT_SECONDS", str(DEFAULT_TIMEOUT_SECONDS))
    try:
        value = float(raw)
    except ValueError:
        return DEFAULT_TIMEOUT_SECONDS
    return min(max(value, 1.0), MAX_TIMEOUT_SECONDS)


def _model() -> str:
    raw = os.getenv("AI_INTENT_GEMINI_MODEL", DEFAULT_MODEL).strip()
    if raw.startswith("models/"):
        raw = raw[len("models/") :]
    if not _MODEL_PATTERN.fullmatch(raw):
        raise IntentGuardError("invalid_model")
    return raw


def _api_key() -> str:
    return os.getenv("AI_INTENT_GEMINI_API_KEY", "").strip()


def is_enabled() -> bool:
    return _env_bool("AI_INTENT_GUARD_ENABLED", True)


def _fail_closed() -> bool:
    return _env_bool("AI_INTENT_FAIL_CLOSED", False)


def _cosine(left: list[float], right: list[float]) -> float:
    if not left or not right or len(left) != len(right):
        return 0.0
    dot = sum(a * b for a, b in zip(left, right))
    left_norm = math.sqrt(sum(a * a for a in left))
    right_norm = math.sqrt(sum(b * b for b in right))
    if not left_norm or not right_norm:
        return 0.0
    return dot / (left_norm * right_norm)


def _rule_out_of_scope(text: str) -> str | None:
    normalized = unicodedata.normalize("NFD", text)
    normalized = "".join(char for char in normalized if unicodedata.category(char) != "Mn")
    normalized = normalized.replace("đ", "d").replace("Đ", "D")
    for reason, pattern in OUT_OF_SCOPE_PATTERNS:
        if pattern.search(normalized):
            return reason
    return None


def _request_embeddings(texts: list[str], model: str, api_key: str) -> list[list[float]]:
    url = f"{GEMINI_API_ROOT}/models/{model}:batchEmbedContents"
    payload = {
        "requests": [
            {
                "model": f"models/{model}",
                "content": {"parts": [{"text": text}]},
                "taskType": "SEMANTIC_SIMILARITY",
            }
            for text in texts
        ]
    }
    request = Request(
        url,
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
        method="POST",
    )
    try:
        with build_opener(_RejectRedirects()).open(request, timeout=_timeout()) as response:
            raw = response.read(MAX_RESPONSE_BYTES + 1)
    except HTTPError as error:
        raise IntentGuardError(f"http_{error.code}") from error
    except (URLError, TimeoutError, OSError) as error:
        raise IntentGuardError("network_error") from error

    if len(raw) > MAX_RESPONSE_BYTES:
        raise IntentGuardError("response_too_large")
    try:
        body = json.loads(raw.decode("utf-8"))
    except (UnicodeDecodeError, ValueError) as error:
        raise IntentGuardError("invalid_response") from error

    embeddings = body.get("embeddings") if isinstance(body, dict) else None
    if not isinstance(embeddings, list) or len(embeddings) != len(texts):
        raise IntentGuardError("invalid_response")

    vectors = []
    for item in embeddings:
        values = item.get("values") if isinstance(item, dict) else None
        if not isinstance(values, list) or not values:
            raise IntentGuardError("invalid_response")
        try:
            vectors.append([float(value) for value in values])
        except (TypeError, ValueError) as error:
            raise IntentGuardError("invalid_response") from error
    return vectors


def _embed_texts(texts: list[str]) -> list[list[float]]:
    if not texts:
        return []
    api_key = _api_key()
    if not api_key:
        raise IntentGuardError("missing_api_key")
    model = _model()
    vectors: list[list[float]] = []
    for start in range(0, len(texts), MAX_TEXTS_PER_BATCH):
        chunk = texts[start : start + MAX_TEXTS_PER_BATCH]
        vectors.extend(_request_embeddings(chunk, model, api_key))
    return vectors


def _role_samples(role: str) -> list[tuple[str, list[str]]]:
    return ROLE_INTENT_SAMPLES.get(role) or ROLE_INTENT_SAMPLES["customer"]


def _get_role_vectors(role: str) -> list[tuple[str, list[float]]]:
    with _cache_lock:
        cached = _role_cache.get(role)
    if cached is not None:
        return cached

    pairs = [
        (intent, text)
        for intent, texts in _role_samples(role)
        for text in texts
    ]
    vectors = _embed_texts([text for _, text in pairs])
    result = [(intent, vector) for (intent, _), vector in zip(pairs, vectors)]
    with _cache_lock:
        _role_cache[role] = result
    return result


def _get_out_of_scope_vectors() -> list[list[float]]:
    global _out_of_scope_cache
    with _cache_lock:
        cached = _out_of_scope_cache
    if cached is not None:
        return cached

    vectors = _embed_texts(OUT_OF_SCOPE_SAMPLES)
    with _cache_lock:
        _out_of_scope_cache = vectors
    return vectors


def _embed_message(message: str) -> list[float]:
    with _cache_lock:
        cached = _embedding_cache.get(message)
    if cached is not None:
        return cached

    vector = _embed_texts([message])[0]
    with _cache_lock:
        if len(_embedding_cache) >= MAX_MESSAGE_CACHE:
            _embedding_cache.clear()
        _embedding_cache[message] = vector
    return vector


def clear_intent_cache() -> None:
    """Reset cached vectors (used by tests and after changing model)."""
    global _out_of_scope_cache
    with _cache_lock:
        _embedding_cache.clear()
        _role_cache.clear()
        _out_of_scope_cache = None


def check_user_intent(message: str, role: str | None) -> dict:
    """Classify a user message against the role's allowed intent samples.

    The guard fails open by default (returns ``in_scope=True``) when Gemini is
    unavailable or not configured. Set ``AI_INTENT_FAIL_CLOSED=true`` to reject
    requests when embedding cannot be performed.
    """
    threshold = _threshold()
    result = {
        "enabled": False,
        "in_scope": True,
        "role": role,
        "intent": None,
        "similarity": None,
        "out_of_scope_similarity": None,
        "threshold": threshold,
        "reason": "disabled",
    }

    if not is_enabled():
        return result
    result["enabled"] = True

    text = " ".join(str(message or "").split())[:MAX_MESSAGE_CHARS]
    if text:
        rule_reason = _rule_out_of_scope(text)
        if rule_reason:
            result.update(
                in_scope=False,
                intent=rule_reason,
                reason=f"rule:{rule_reason}",
            )
            return result

    if not _api_key():
        result["reason"] = "missing_api_key"
        result["in_scope"] = not _fail_closed()
        return result

    if not text:
        result["reason"] = "empty_message"
        return result

    try:
        role_vectors = _get_role_vectors(role)
        out_vectors = _get_out_of_scope_vectors()
        message_vector = _embed_message(text)
    except IntentGuardError as error:
        logger.warning(
            "ai_intent_guard_embedding_failed",
            extra={"role": role, "reason": str(error)},
        )
        result["reason"] = f"embedding_error:{error}"
        result["in_scope"] = not _fail_closed()
        return result

    best_intent = None
    best_score = -1.0
    for intent, vector in role_vectors:
        score = _cosine(message_vector, vector)
        if score > best_score:
            best_score = score
            best_intent = intent

    out_score = max(
        (_cosine(message_vector, vector) for vector in out_vectors),
        default=0.0,
    )
    in_scope = best_score >= threshold and best_score >= out_score

    result.update(
        in_scope=in_scope,
        intent=best_intent,
        similarity=round(best_score, 4) if best_score >= 0 else None,
        out_of_scope_similarity=round(out_score, 4),
        reason="ok" if in_scope else "out_of_scope",
    )
    return result


def build_out_of_scope_answer(role: str | None) -> str:
    scope = ROLE_SCOPE_LABELS.get(role, "các câu hỏi về du lịch Sơn Trà")
    return (
        f"Mình là trợ lý hỗ trợ {scope}. "
        "Câu hỏi này nằm ngoài phạm vi mình có thể hỗ trợ. "
        f"Bạn có muốn hỏi về {scope} không?"
    )