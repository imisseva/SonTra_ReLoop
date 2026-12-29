from rest_framework import serializers


class CartItemInputSerializer(serializers.Serializer):
    tour_id = serializers.IntegerField(min_value=1)
    schedule_id = serializers.IntegerField(min_value=1)
    adults_count = serializers.IntegerField(min_value=1, max_value=500, default=1)
    children_count = serializers.IntegerField(min_value=0, max_value=500, default=0)
    campaign_item_id = serializers.IntegerField(min_value=1, required=False, allow_null=True)


class CartQuoteSerializer(serializers.Serializer):
    items = CartItemInputSerializer(many=True, allow_empty=False)
    voucher_code = serializers.CharField(max_length=100, required=False, allow_blank=True, default='')
    platform_voucher_code = serializers.CharField(max_length=100, required=False, allow_blank=True, allow_null=True)
    vendor_voucher_code = serializers.CharField(max_length=100, required=False, allow_blank=True, allow_null=True)
    use_points_discount = serializers.BooleanField(required=False, default=False)
    device_id = serializers.CharField(max_length=255, required=False, allow_blank=True, allow_null=True)

    def validate_items(self, value):
        seen_schedules = set()
        for item in value:
            sid = int(item['schedule_id'])
            if sid in seen_schedules:
                raise serializers.ValidationError('Không thể chọn trùng cùng một lịch khởi hành trong giỏ hàng.')
            seen_schedules.add(sid)
        return value


class CartCheckoutSerializer(CartQuoteSerializer):
    customer_name = serializers.CharField(max_length=255)
    customer_phone = serializers.CharField(max_length=50)
    customer_email = serializers.EmailField(required=False, allow_blank=True, default='')
    pickup_location = serializers.CharField(max_length=255, required=False, allow_blank=True, default='Trung tâm Đà Nẵng')
    special_notes = serializers.CharField(required=False, allow_blank=True, default='')
    payment_method = serializers.ChoiceField(choices=['payos', 'paypal', 'vnpay'], default='payos')
    health_declared = serializers.BooleanField(required=False, default=False)
    expected_total_price = serializers.DecimalField(max_digits=12, decimal_places=2, required=False, allow_null=True)

    def validate_customer_phone(self, value):
        normalized = ''.join(ch for ch in value if ch.isdigit() or ch == '+')
        digits = sum(ch.isdigit() for ch in normalized)
        if digits < 9 or digits > 15:
            raise serializers.ValidationError('Số điện thoại phải có từ 9 đến 15 chữ số.')
        return value.strip()
