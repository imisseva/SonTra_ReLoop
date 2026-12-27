"""Shared helpers for reading and persisting vendor payout bank details."""

import json
from django.db import connection
from apps.vendors.models.vendor_models import Vendors

BANK_FIELDS = ('bank_name', 'bank_account_number', 'bank_account_holder')
BANK_FIELD_LABELS = (
    ('bank_name', 'Tên ngân hàng'),
    ('bank_account_number', 'Số tài khoản'),
    ('bank_account_holder', 'Tên chủ tài khoản'),
)

_HAS_PROFILE_DATA_COLUMN = None


def vendors_has_profile_data_column():
    global _HAS_PROFILE_DATA_COLUMN
    if _HAS_PROFILE_DATA_COLUMN is not None:
        return _HAS_PROFILE_DATA_COLUMN
    try:
        with connection.cursor() as cursor:
            columns = {
                column.name
                for column in connection.introspection.get_table_description(
                    cursor, Vendors._meta.db_table
                )
            }
            _HAS_PROFILE_DATA_COLUMN = 'profile_data' in columns
    except Exception:
        return False
    return _HAS_PROFILE_DATA_COLUMN


def parse_bank_dict(raw):
    if not raw:
        return {}
    data = raw
    if isinstance(data, str):
        try:
            data = json.loads(data)
        except (TypeError, ValueError):
            return {}
    if not isinstance(data, dict):
        return {}
    return {
        field: str(data.get(field) or '').strip()
        for field in BANK_FIELDS
    }


def vendors_legacy_bank_details_bulk(vendor_ids):
    """Read optional legacy vendors.profile_data bank details for multiple vendors."""
    ids = [int(vid) for vid in vendor_ids if vid]
    if not ids or not vendors_has_profile_data_column():
        return {}
    try:
        table_name = connection.ops.quote_name(Vendors._meta.db_table)
        placeholders = ', '.join(['%s'] * len(ids))
        with connection.cursor() as cursor:
            cursor.execute(
                f'SELECT id, profile_data FROM {table_name} WHERE id IN ({placeholders})',
                ids,
            )
            rows = cursor.fetchall()
    except Exception:
        return {}
    return {row[0]: parse_bank_dict(row[1]) for row in rows}


def extract_vendor_bank_info(vendor, legacy_profile_data=None):
    """Return normalized bank info + completeness from vendor.user.raw_user_meta_data or legacy profile_data."""
    user = getattr(vendor, 'user', None) if vendor is not None else None
    meta = getattr(user, 'raw_user_meta_data', None)
    meta_bank = parse_bank_dict(meta.get('bank_info')) if isinstance(meta, dict) else {}

    legacy = legacy_profile_data
    if legacy is None and vendor is not None and getattr(vendor, 'id', None):
        if not all(meta_bank.get(field) for field in BANK_FIELDS):
            legacy = vendors_legacy_bank_details_bulk([vendor.id]).get(vendor.id, {})
    legacy_bank = parse_bank_dict(legacy)

    merged = {
        field: meta_bank.get(field) or legacy_bank.get(field) or ''
        for field in BANK_FIELDS
    }
    missing = [label for field, label in BANK_FIELD_LABELS if not merged.get(field)]
    return {
        **merged,
        'bank_details_complete': len(missing) == 0,
        'missing_bank_fields': missing,
    }
