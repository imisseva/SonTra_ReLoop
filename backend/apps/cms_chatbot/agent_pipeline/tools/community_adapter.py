from apps.cms_chatbot.services.community_service import CommunityService
from ..admin_security import PERMISSIONS
from ..core import ToolSpec
from .analytics_common import redact
from .common import mutation_or_preview, require_object

POST_FIELDS = (
    "id",
    "author_name",
    "author_initials",
    "author_role",
    "role_badge",
    "post_type",
    "title",
    "content",
    "thumbnail_url",
    "collected_kg",
    "location_tag",
    "status",
    "status_label",
    "is_pinned",
    "created_at",
    "time_ago",
)
INCIDENT_FIELDS = (
    "id",
    "incident_type",
    "location_name",
    "description",
    "status",
    "status_label",
    "points_awarded",
    "created_at",
    "bql_note",
)


def _initials(name):
    parts = [part for part in str(name or "").split() if part]
    return "".join(part[0] for part in parts[:2]).upper() or "KH"


def posts(args, context):
    require_object(args, [], {"status", "search"})
    data = CommunityService.get_admin_posts(status=args.get("status"), search=args.get("search"))
    if not isinstance(data, dict):
        return [redact(data)]
    safe_posts = []
    for post in data.get("posts") or []:
        if not isinstance(post, dict):
            continue
        safe_posts.append(redact({key: post.get(key) for key in POST_FIELDS if key in post}))
    return [redact({"metrics": data.get("metrics") or {}, "posts": safe_posts})]


def review_post(args, context):
    require_object(args, ["post_id", "action"], {"post_id", "action", "rejection_reason", "approval_token"})
    return mutation_or_preview(
        "review_community_post", args, context,
        lambda: CommunityService.review_post(args["post_id"], args["action"], args.get("rejection_reason", ""), context.user),
    )


def incidents(args, context):
    rows = CommunityService.get_incidents(user=context.user)
    if not isinstance(rows, list):
        return []
    safe_rows = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        safe_row = {key: row.get(key) for key in INCIDENT_FIELDS if key in row}
        safe_row["reporter_initials"] = _initials(row.get("reporter_name"))
        safe_rows.append(redact(safe_row))
    return safe_rows


ADMIN_TOOL_SPECS = [
    ToolSpec("get_community_posts", "Read admin posts through CommunityService.", {"type": "object", "properties": {"status": {"type": "string"}, "search": {"type": "string"}}, "additionalProperties": False}, posts, permission=PERMISSIONS["report"], scope=PERMISSIONS["report"], allowed_roles=frozenset({"system_admin", "staff"})),
    ToolSpec("review_community_post", "Review a community post using the existing community workflow.", {"type": "object", "properties": {"post_id": {"type": "integer"}, "action": {"type": "string"}, "rejection_reason": {"type": "string"}, "approval_token": {"type": "string"}}, "required": ["post_id", "action"], "additionalProperties": False}, review_post, read_only=False, destructive=True, permission=PERMISSIONS["community_moderate"], scope=PERMISSIONS["community_moderate"], allowed_roles=frozenset({"system_admin", "staff"})),
    ToolSpec("get_incidents", "Read incidents through CommunityService.", {"type": "object", "properties": {}, "additionalProperties": False}, incidents, permission=PERMISSIONS["report"], scope=PERMISSIONS["report"], allowed_roles=frozenset({"system_admin", "staff"})),
]
