import datetime
import logging
import uuid
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from apps.accounts.models.notification_models import Notifications
from apps.payments.models import LedgerEntries, PayoutBatches, PayoutTransactions
from apps.payments.services.payos_service import PayOSService
from apps.tours.services.pricing_engine import get_active_pricing_config
from apps.vendors.services.bank_info import (
    extract_vendor_bank_info,
    vendors_legacy_bank_details_bulk,
)
from common.email_service import send_email

logger = logging.getLogger(__name__)


def _pending_entries_queryset(for_update=False):
    cfg = get_active_pricing_config()
    hold_hours = int(cfg.get('payout_hold_hours', 72))
    hold_cutoff = timezone.now() - datetime.timedelta(hours=hold_hours)

    reversed_ov_ids = LedgerEntries.objects.filter(entry_type='reversal').values_list(
        'order_vendor_id', flat=True
    )
    qs = LedgerEntries.objects
    if for_update:
        qs = qs.select_for_update()
    return qs.filter(
        entry_type='sale',
        payout_status='recorded',
        order_vendor__order__payment_status='paid',
        order_vendor__status='completed',
        order_vendor__completed_at__isnull=False,
        order_vendor__completed_at__lte=hold_cutoff,
    ).exclude(
        order_vendor_id__in=reversed_ov_ids,
    ).exclude(
        order_vendor__status='cancelled',
    ).exclude(
        order_vendor__refund_status='refunded',
    ).select_related(
        'order_vendor__vendor__user', 'order_vendor__order',
    ).order_by('created_at', 'id')


def _group_entries_by_vendor(entries, include_internal=False):
    groups = {}
    totals = dict(gross_amount=0, platform_fee=0, conservation_fund=0, vendor_net_amount=0)
    vendor_objects = {}

    for entry in entries:
        vendor_order = entry.order_vendor
        vendor = vendor_order.vendor
        vendor_objects[vendor.id] = vendor
        row = groups.setdefault(vendor.id, {
            'vendor_id': vendor.id,
            'vendor_name': vendor.brand_name,
            'unpaid_orders_count': 0,
            'gross_amount': 0,
            'platform_fee': 0,
            'conservation_fund': 0,
            'vendor_net_amount': 0,
            'orders': [],
            **({'_entry_ids': [], '_vendor': vendor} if include_internal else {}),
        })
        row['unpaid_orders_count'] += 1
        if include_internal:
            row['_entry_ids'].append(entry.id)
        detail = {
            'id': entry.id,
            'order_code': vendor_order.order.order_code,
            'status': vendor_order.status,
            'recorded_at': entry.created_at.isoformat(),
        }
        for field in totals:
            amount = int(getattr(entry, field))
            row[field] += amount
            totals[field] += amount
            detail[field] = amount
        row['orders'].append(detail)

    legacy_map = vendors_legacy_bank_details_bulk(groups.keys())
    for vendor_id, row in groups.items():
        bank_info = extract_vendor_bank_info(
            vendor_objects.get(vendor_id),
            legacy_profile_data=legacy_map.get(vendor_id, {}),
        )
        row.update(bank_info)
        row['vendor_net_amount_formatted'] = f"{row['vendor_net_amount']:,} VNĐ".replace(',', '.')

    return groups, totals


def _pending_vendor_groups():
    return _group_entries_by_vendor(_pending_entries_queryset(for_update=False), include_internal=False)


def payout_overview():
    groups, totals = _pending_vendor_groups()
    transactions = {}
    for tx in PayoutTransactions.objects.select_related('vendor').order_by('-id'):
        transactions.setdefault(tx.payout_batch_id, []).append({
            'id': tx.id,
            'vendor_id': tx.vendor_id,
            'vendor_name': tx.vendor.brand_name,
            'amount': int(tx.amount),
            'status': tx.status,
            'bank_name': tx.bank_name,
            'bank_account_number': ('••••' + tx.bank_account_number[-4:]) if tx.bank_account_number else '',
            'reference': tx.bank_reference_code,
        })

    labels = {
        'completed': 'Đã ghi nhận hoàn tất',
        'processing': 'Đang xử lý',
        'failed': 'Thất bại',
    }
    history = [{
        'id': batch.id,
        'batch_code': batch.batch_code,
        'created_at': batch.created_at.isoformat(),
        'executed_at': batch.executed_at.isoformat() if batch.executed_at else None,
        'total_amount': int(batch.total_payout_amount),
        'status': batch.status,
        'status_label': labels.get(batch.status, batch.status),
        'transactions': transactions.get(batch.id, []),
    } for batch in PayoutBatches.objects.order_by('-created_at', '-id')]

    pending = sorted(groups.values(), key=lambda row: row['vendor_net_amount'], reverse=True)
    pending_total = sum(row['vendor_net_amount'] for row in pending)
    eligible = [row for row in pending if row['bank_details_complete']]
    skipped = [row for row in pending if not row['bank_details_complete']]
    mode, _, _, _ = PayOSService.get_payout_credentials()

    if eligible:
        reason = (
            'Chế độ mô phỏng tạo đợt chi trả, cập nhật sổ cái đã chi và gửi thông báo tới đối tác đủ STK.'
            if mode != 'live'
            else 'Sẵn sàng thực hiện lệnh giải ngân cho các đối tác đủ thông tin ngân hàng.'
        )
    elif pending:
        reason = 'Chưa có đối tác nào cập nhật đủ thông tin ngân hàng để giải ngân.'
    else:
        reason = 'Hiện chưa có khoản chờ quyết toán nào đủ điều kiện giải ngân.'

    return {
        'summary': totals,
        'total_pending_payout': pending_total,
        'total_pending_payout_formatted': f"{pending_total:,} VNĐ".replace(',', '.'),
        'pending_vendors_count': len(pending),
        'pending_payouts': pending,
        'eligible_vendors_count': len(eligible),
        'skipped_vendors': skipped,
        'batches_history': history,
        'capabilities': {
            'execute': len(eligible) > 0,
            'simulated': mode != 'live',
            'reason': reason,
        },
        'generated_at': timezone.now().isoformat(),
    }


def _send_payout_email_safe(vendor, batch_code, amount_vnd, bank_name, account_number, ref_code):
    recipient = (getattr(vendor, 'email', None) or getattr(getattr(vendor, 'user', None), 'email', None) or '').strip()
    if not recipient:
        return
    masked_acc = f"••••{account_number[-4:]}" if account_number else ''
    amount_fmt = f"{int(amount_vnd):,} đ".replace(',', '.')
    subject = f"[Sơn Trà REloop] Đã giải ngân {amount_fmt} - Đợt #{batch_code}"
    text_body = (
        f"Kính gửi {vendor.brand_name},\n\n"
        f"Ban Quản Lý Sơn Trà REloop đã thực hiện giải ngân doanh thu đợt #{batch_code}.\n"
        f"- Số tiền: {amount_fmt}\n"
        f"- Tài khoản nhận: {bank_name} ({masked_acc})\n"
        f"- Mã tham chiếu: {ref_code}\n\n"
        f"Quý đối tác vui lòng kiểm tra chi tiết tại mục Doanh thu & Đối soát trên Cổng Đối tác.\n"
        f"Trân trọng,\nBan Quản Lý Sơn Trà REloop"
    )
    try:
        sent, err = send_email(recipient, subject, text_body)
        if not sent:
            logger.info('Skipped/failed payout email for vendor %s: %s', vendor.id, err)
    except Exception:
        logger.warning('Unexpected error sending payout email for vendor %s', vendor.id, exc_info=True)


def execute_payout_batch(vendor_ids=None):
    target_ids = None
    if vendor_ids is not None:
        if not isinstance(vendor_ids, (list, tuple)) or not vendor_ids:
            raise ValueError('Danh sách đối tác giải ngân không hợp lệ.')
        try:
            target_ids = {int(vid) for vid in vendor_ids}
        except (TypeError, ValueError):
            raise ValueError('Mã đối tác giải ngân không hợp lệ.')

    email_jobs = []
    payouts = []
    skipped = []

    with transaction.atomic():
        entries = list(_pending_entries_queryset(for_update=True))
        groups, _ = _group_entries_by_vendor(entries, include_internal=True)
        pending = sorted(groups.values(), key=lambda row: row['vendor_net_amount'], reverse=True)
        if target_ids is not None:
            pending = [row for row in pending if row['vendor_id'] in target_ids]
            if not pending:
                raise ValueError('Không tìm thấy khoản chờ quyết toán hợp lệ cho đối tác đã chọn.')

        eligible = []
        for row in pending:
            if not row['bank_details_complete']:
                skipped.append({
                    'vendor_id': row['vendor_id'],
                    'vendor_name': row['vendor_name'],
                    'vendor_net_amount': row['vendor_net_amount'],
                    'missing_bank_fields': row['missing_bank_fields'],
                })
                continue
            eligible.append(row)

        if not eligible:
            if skipped:
                names = ', '.join(item['vendor_name'] for item in skipped)
                raise ValueError(
                    f'Không thể giải ngân vì đối tác chưa cập nhật đủ thông tin ngân hàng: {names}.'
                )
            raise ValueError('Hiện không có khoản chờ quyết toán nào đủ điều kiện giải ngân.')

        now = timezone.now()
        batch_code = f"PAYOUT-{now:%Y%m%d}-{uuid.uuid4().hex[:6].upper()}"
        total_amount = sum(row['vendor_net_amount'] for row in eligible)
        batch = PayoutBatches.objects.create(
            batch_code=batch_code,
            executed_at=now,
            total_payout_amount=Decimal(total_amount),
            status='completed',
        )

        mode, _, _, _ = PayOSService.get_payout_credentials()
        for row in eligible:
            vendor = row['_vendor']
            ref_seed = f"{batch_code}-V{vendor.id}"
            if mode != 'live':
                payout_resp = PayOSService.create_payout(
                    reference_id=ref_seed,
                    amount=row['vendor_net_amount'],
                    description=f"Quyet toan {batch_code}",
                )
                ref_code = str(payout_resp.get('reference_id') or f"PAYOS-MOCK-{ref_seed}")
            else:
                ref_code = f"PAYOUT-MANUAL-{ref_seed}"

            tx = PayoutTransactions.objects.create(
                payout_batch=batch,
                vendor=vendor,
                amount=Decimal(row['vendor_net_amount']),
                bank_name=row['bank_name'],
                bank_account_number=row['bank_account_number'],
                bank_account_holder=row['bank_account_holder'],
                bank_reference_code=ref_code,
                status='completed',
            )
            LedgerEntries.objects.filter(id__in=row['_entry_ids']).update(
                payout_status='paid',
                payout_transaction=tx,
                updated_at=now,
            )

            masked_acc = f"••••{row['bank_account_number'][-4:]}" if row['bank_account_number'] else ''
            amount_fmt = f"{int(row['vendor_net_amount']):,} đ".replace(',', '.')
            if getattr(vendor, 'user_id', None):
                Notifications.objects.create(
                    user_id=vendor.user_id,
                    notification_type='system',
                    title=f"Đã giải ngân {amount_fmt} · Đợt #{batch_code}",
                    body=(
                        f"BQL đã chi trả {amount_fmt} ({row['unpaid_orders_count']} đơn) "
                        f"tới {row['bank_name']} {masked_acc}. Mã tham chiếu: {ref_code}."
                    ),
                )
            email_jobs.append((
                vendor,
                batch_code,
                row['vendor_net_amount'],
                row['bank_name'],
                row['bank_account_number'],
                ref_code,
            ))
            payouts.append({
                'vendor_id': row['vendor_id'],
                'vendor_name': row['vendor_name'],
                'bank_name': row['bank_name'],
                'bank_account_number': masked_acc,
                'bank_account_holder': row['bank_account_holder'],
                'amount': row['vendor_net_amount'],
                'order_count': row['unpaid_orders_count'],
                'reference': ref_code,
            })

        transaction.on_commit(
            lambda: [
                _send_payout_email_safe(*job)
                for job in email_jobs
            ]
        )

    return {
        'success': True,
        'simulated': mode != 'live',
        'message': f"Đã giải ngân đợt #{batch_code} cho {len(payouts)} đối tác.",
        'batch_id': batch.id,
        'batch_code': batch_code,
        'batch_reference': batch_code,
        'executed_at': now.isoformat(),
        'total_amount': total_amount,
        'vendor_count': len(payouts),
        'skipped_vendor_count': len(skipped),
        'payouts': payouts,
        'skipped_vendors': skipped,
    }


simulate_payout_batch = execute_payout_batch
