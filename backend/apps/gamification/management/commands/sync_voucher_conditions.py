from decimal import Decimal

from django.core.management.base import BaseCommand

from apps.orders.models.order_models import Vouchers
from apps.orders.services.voucher_policy import get_voucher_policy_metadata
from apps.tours.services.pricing_engine import round_up_1000


DEFAULT_METADATA_BY_CODE = {
    'SR-NEW-10K': {
        'quantity_total': 500,
        'min_order_value': Decimal('200000'),
        'max_discount': Decimal('10000'),
        'per_user_limit': 1,
        'valid_days': 30,
        'description': 'Ưu đãi chào thành viên mới đã xác minh số điện thoại khi đặt tour đầu tiên.',
        'terms': 'Chỉ áp dụng cho khách chưa có đơn hoàn tất, yêu cầu xác minh SĐT, đơn tối thiểu 200.000đ. Không dùng chung Flash Sale.',
    },
    'SR-BACK-5P': {
        'quantity_total': 300,
        'min_order_value': Decimal('200000'),
        'max_discount': Decimal('15000'),
        'per_user_limit': 3,
        'valid_days': 60,
        'description': 'Tri ân khách hàng quay lại sau khi hoàn thành chuyến đi tại Sơn Trà ReLoop.',
        'terms': 'Giảm 5% tối đa 15.000đ cho đơn từ 200.000đ. Áp dụng trong 60 ngày kể từ khi nhận, tối đa 3 lượt/khách. Không cộng dồn quá 30% giá trị đơn.',
    },
    'SR-REF-10K': {
        'quantity_total': 500,
        'min_order_value': Decimal('200000'),
        'max_discount': Decimal('10000'),
        'per_user_limit': 5,
        'valid_days': 45,
        'description': 'Ưu đãi giới thiệu bạn bè cùng trải nghiệm du lịch xanh Sơn Trà.',
        'terms': 'Yêu cầu tài khoản có số điện thoại, đơn tối thiểu 200.000đ. Tối đa 5 lượt/tháng. Không dùng chung Flash Sale.',
    },
    'SR-REV-10K': {
        'quantity_total': 500,
        'min_order_value': Decimal('200000'),
        'max_discount': Decimal('10000'),
        'per_user_limit': 3,
        'valid_days': 60,
        'description': 'Quà cảm ơn khi đánh giá trải nghiệm chuyến đi được ban quản trị phê duyệt.',
        'terms': 'Giảm 10.000đ cho đơn từ 200.000đ. Hạn sử dụng 60 ngày từ khi nhận, tối đa 3 lượt/khách. Không dùng chung Flash Sale.',
    },
    'SR-ECO-10K': {
        'quantity_total': 300,
        'min_order_value': Decimal('200000'),
        'max_discount': Decimal('10000'),
        'points_required': 50,
        'per_user_limit': 3,
        'valid_days': 45,
        'description': 'Đổi 50 RE-Points nhận ưu đãi giảm trực tiếp 10.000đ từ quỹ Eco.',
        'terms': 'Đơn tối thiểu 200.000đ. Hạn sử dụng 45 ngày từ khi đổi, tối đa 3 lượt/khách. Không dùng chung Flash Sale.',
    },
    'SR-WKD-10P': {
        'quantity_total': 200,
        'min_order_value': Decimal('230000'),
        'max_discount': Decimal('40000'),
        'points_required': 100,
        'per_user_limit': 2,
        'valid_days': 30,
        'description': 'Đổi 100 RE-Points nhận mã giảm 10% (tối đa 40.000đ) từ nhà cung cấp cho đơn đặt tour.',
        'terms': 'Áp dụng cho đơn từ 230.000đ. Hạn sử dụng 30 ngày kể từ khi đổi, tối đa 2 lượt/khách. Không cộng dồn quá 30% giá trị đơn.',
    },
    'SR-WX-105': {
        'quantity_total': 100,
        'min_order_value': Decimal('200000'),
        'max_discount': Decimal('500000'),
        'per_user_limit': 1,
        'valid_days': 90,
        'description': 'Voucher bù thời tiết do hệ thống cấp tự động khi chuyến đi bị hủy vì lý do thời tiết/an toàn.',
        'terms': 'Chỉ cấp tự động theo sự kiện hủy thời tiết, không đổi thủ công. Giảm 100% tối đa 500.000đ cho đơn từ 200.000đ, hạn 90 ngày, 1 lượt/khách.',
    },
}


class Command(BaseCommand):
    help = 'Audit and normalize voucher conditions (supports --dry-run).'

    def add_arguments(self, parser):
        parser.add_argument(
            '--dry-run',
            action='store_true',
            help='Preview recommended changes without writing to the database.',
        )

    def handle(self, *args, **options):
        dry_run = bool(options.get('dry_run'))
        policy = get_voucher_policy_metadata()
        min_order_floor = Decimal(str(policy['min_order_floor']))
        platform_rate = Decimal(str(policy['platform_rate']))
        max_amount_by_source = policy['max_amount_by_source']

        vouchers = (
            Vouchers.objects.filter(deleted_at__isnull=True)
            .exclude(reward_type__in=['gift', 'donation'])
            .order_by('id')
        )
        updated_count = 0

        for v in vouchers:
            changes = {}
            target_cfg = DEFAULT_METADATA_BY_CODE.get(v.code)

            if target_cfg:
                for field, target_val in target_cfg.items():
                    current_val = getattr(v, field, None)
                    if field == 'quantity_total':
                        redeemed = int(v.quantity_redeemed or 0)
                        desired = max(int(target_val), redeemed)
                        if current_val is None or int(current_val) != desired:
                            changes[field] = desired
                    elif field in ('description', 'terms'):
                        if not (current_val or '').strip():
                            changes[field] = target_val
                    elif current_val != target_val:
                        changes[field] = target_val
            else:
                if (v.trigger or 'manual') == 'weather_cancel':
                    continue
                source = v.funding_source or 'platform'
                source_max_amt = Decimal(str(max_amount_by_source.get(source, 50000)))
                if v.discount_percent and not v.discount_amount:
                    if v.max_discount is None or v.max_discount <= 0:
                        changes['max_discount'] = min(
                            source_max_amt,
                            Decimal('25000') if source == 'platform' else Decimal('40000'),
                        )
                    if v.min_order_value is None or v.min_order_value < min_order_floor:
                        changes['min_order_value'] = min_order_floor
                    if v.discount_type != 'percent':
                        changes['discount_type'] = 'percent'
                elif v.discount_amount and v.discount_amount > 0:
                    if v.max_discount is None or v.max_discount <= 0:
                        changes['max_discount'] = v.discount_amount
                    if source == 'platform' and platform_rate > 0:
                        req_min = max(min_order_floor, round_up_1000(v.discount_amount / platform_rate))
                    else:
                        req_min = max(min_order_floor, v.discount_amount * Decimal('4'))
                    if v.min_order_value is None or v.min_order_value < req_min:
                        changes['min_order_value'] = req_min
                    if v.discount_type != 'fixed':
                        changes['discount_type'] = 'fixed'
                if v.per_user_limit is not None and v.per_user_limit > 5:
                    changes['per_user_limit'] = 3

            if not changes:
                continue

            updated_count += 1
            summary = ', '.join(f'{k}: {getattr(v, k)!r} -> {val!r}' for k, val in changes.items())
            prefix = '[DRY-RUN]' if dry_run else '[UPDATED]'
            self.stdout.write(f'{prefix} {v.code} (id={v.id}): {summary}')
            if not dry_run:
                for k, val in changes.items():
                    setattr(v, k, val)
                v.save(update_fields=[*changes.keys(), 'updated_at'])

        action_word = 'would update' if dry_run else 'updated'
        self.stdout.write(self.style.SUCCESS(f'Done: {action_word} {updated_count} voucher(s).'))
