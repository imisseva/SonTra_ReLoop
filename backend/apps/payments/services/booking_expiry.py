from django.db import transaction
from django.utils import timezone

from apps.orders.models import Orders, OrderVendors
from apps.payments.models import PaymentTransactions
from .payment_settlement import restore_unpaid_booking_benefits
from .refund_service import _release_booking_slots


def expire_unpaid_bookings(*, now=None):
    """Release expired holds once, under the same order lock used by settlement."""
    now = now or timezone.now()
    ids = Orders.objects.filter(payment_status='pending', expires_at__lte=now).order_by('id').values_list('id', flat=True)
    expired = 0
    for order_id in ids.iterator():
        with transaction.atomic():
            order = Orders.objects.select_for_update().get(pk=order_id)
            if order.payment_status != 'pending' or not order.expires_at or order.expires_at > now:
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
