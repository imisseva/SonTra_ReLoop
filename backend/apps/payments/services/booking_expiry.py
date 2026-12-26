import logging
import os
from django.conf import settings
from django.db import transaction
from django.utils import timezone

from apps.orders.models import Orders, OrderVendors
from apps.payments.models import PaymentTransactions
from .payment_settlement import restore_unpaid_booking_benefits
from .refund_service import _release_booking_slots

logger = logging.getLogger(__name__)


def _paypal_configured():
    return bool(
        (os.getenv('PAYPAL_CLIENT_ID') or getattr(settings, 'PAYPAL_CLIENT_ID', ''))
        and (os.getenv('PAYPAL_CLIENT_SECRET') or getattr(settings, 'PAYPAL_CLIENT_SECRET', ''))
    )


def _reconcile_pending_order_transactions(order):
    """Verify pending gateway receipts before releasing an expired hold."""
    pending_txs = list(
        PaymentTransactions.objects.filter(order=order, status='pending').order_by('-id')
    )
    for tx in pending_txs:
        meta = tx.raw_response if isinstance(tx.raw_response, dict) else {}
        if tx.payment_gateway == 'paypal' and meta.get('paypal_order_id') and not meta.get('cancelled'):
            if not _paypal_configured():
                continue
            try:
                from .paypal_client import PayPalClient
                from .paypal_service import accept_provider_result

                body = PayPalClient().details(meta['paypal_order_id'])
                accept_provider_result(tx, body)
            except Exception as exc:
                logger.warning("PayPal pre-expiry reconciliation failed for order %s: %s", order.id, exc)
        elif tx.payment_gateway == 'payos' and tx.transaction_code:
            from .payos_service import PayOSService

            if not all(PayOSService.get_credentials()):
                continue
            try:
                res = PayOSService.get_payment_link_information(tx.transaction_code)
                data = res.get('data') if isinstance(res, dict) else None
                if res.get('status') == 'success' and isinstance(data, dict) and data.get('status') == 'PAID':
                    from apps.payments.views.payos_views import confirm_order_payment

                    confirm_order_payment(tx.transaction_code, data)
            except Exception as exc:
                logger.warning("PayOS pre-expiry reconciliation failed for order %s: %s", order.id, exc)


def expire_unpaid_bookings(*, now=None, reconcile_providers=False):
    """Release expired holds once, under the same order lock used by settlement."""
    now = now or timezone.now()
    ids = Orders.objects.filter(payment_status='pending', expires_at__lte=now).order_by('id').values_list('id', flat=True)
    expired = 0
    for order_id in ids.iterator():
        if reconcile_providers:
            candidate = Orders.objects.filter(pk=order_id, payment_status='pending').first()
            if candidate:
                _reconcile_pending_order_transactions(candidate)
        with transaction.atomic():
            order = Orders.objects.select_for_update(skip_locked=True).filter(pk=order_id).first()
            if not order or order.payment_status != 'pending' or not order.expires_at or order.expires_at > now:
                continue
            # A provider receipt awaiting reconciliation must not lose its seats.
            if PaymentTransactions.objects.filter(order=order, status='paid').exists():
                continue
            rows = list(OrderVendors.objects.select_for_update().filter(order=order).order_by('id'))
            waiting = [row for row in rows if row.status == 'waiting_payment']
            campaign_ids = []
            for row in waiting:
                campaign_ids.extend(_release_booking_slots(row))
                row.status = 'cancelled'
                row.cancellation_reason = 'Hết thời gian giữ chỗ thanh toán.'
                row.save(update_fields=['status', 'cancellation_reason', 'updated_at'])
            restore_unpaid_booking_benefits(order, waiting, campaign_item_ids=campaign_ids)
            order.payment_status = 'failed'
            order.save(update_fields=['payment_status', 'updated_at'])
            PaymentTransactions.objects.filter(order=order, status='pending').update(status='failed')
            expired += 1
    return expired
