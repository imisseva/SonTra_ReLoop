from rest_framework import serializers
from apps.accounts.models.user_models import Users
from ..models.vendor_models import Vendors, Guides
from ..services.bank_info import extract_vendor_bank_info
import secrets
import string


class VendorRegisterSerializer(serializers.Serializer):
    """
    Serializer xác thực thông tin đối tác nộp hồ sơ từ Cổng Đối tác (/partner/onboarding)
    """
    brand_name = serializers.CharField(max_length=255)
    description = serializers.CharField(required=False, allow_blank=True, default='')
    vendor_type = serializers.CharField(max_length=50, default='tour_operator')
    service_type = serializers.CharField(max_length=100, required=False, allow_blank=True, default='Trekking')
    operating_area = serializers.CharField(max_length=150, required=False, allow_blank=True, default='Bán đảo Sơn Trà')
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True)
    email = serializers.EmailField()
    website = serializers.CharField(max_length=255, required=False, allow_blank=True, default='')
    business_license_code = serializers.CharField(max_length=100, required=False, allow_blank=True)
    license_file_url = serializers.CharField(required=False, allow_blank=True, default='')
    logo_url = serializers.CharField(required=False, allow_blank=True, default='')
    logo = serializers.FileField(required=False, allow_null=True, write_only=True)
    password = serializers.CharField(max_length=128, required=False, allow_blank=True)
    
    # Cam kết du lịch bền vững & Quỹ bảo tồn ESG
    commission_rate = serializers.DecimalField(max_digits=5, decimal_places=4, default=0.1000, read_only=True)
    safety_commitment = serializers.BooleanField(default=True)
    esg_fund_commitment = serializers.BooleanField(default=True)

    def validate_email(self, value):
        normalized = value.strip().lower()
        if Users.objects.filter(email=normalized).exists():
            raise serializers.ValidationError("Email này đã được đăng ký tài khoản trên hệ thống.")
        return normalized

    def validate_phone(self, value):
        if value:
            phone_clean = value.strip()
            if Users.objects.filter(phone=phone_clean).exists():
                raise serializers.ValidationError("Số điện thoại này đã được sử dụng.")
            return phone_clean
        return value

    def validate_brand_name(self, value):
        name_clean = value.strip()
        if Vendors.objects.filter(brand_name__iexact=name_clean).exists():
            raise serializers.ValidationError("Tên thương hiệu doanh nghiệp này đã tồn tại.")
        return name_clean

    def validate_license_file_url(self, value):
        cleaned = (value or '').strip()
        if not cleaned:
            return ''
        if '..' in cleaned.split('/'):
            raise serializers.ValidationError("Đường dẫn tệp giấy phép không hợp lệ.")
        if cleaned.startswith(('supabase://', 'https://', 'http://', '/media/')):
            return cleaned
        raise serializers.ValidationError("Định dạng đường dẫn tệp giấy phép không được hỗ trợ.")


class VendorApplicationListSerializer(serializers.ModelSerializer):
    """
    Serializer danh sách hồ sơ đối tác phục vụ màn hình Admin Kiểm duyệt
    """
    user_id = serializers.IntegerField(source='user.id', read_only=True)
    user_status = serializers.CharField(source='user.status', read_only=True)
    verified_by_admin_name = serializers.CharField(source='verified_by_admin.name', read_only=True, default=None)
    must_change_password = serializers.SerializerMethodField()

    class Meta:
        model = Vendors
        fields = [
            'id',
            'user_id',
            'brand_name',
            'vendor_type',
            'logo_url',
            'business_license_code',
            'license_file_url',
            'phone',
            'email',
            'commission_rate',
            'status',
            'rejection_reason',
            'user_status',
            'must_change_password',
            'verified_by_admin_name',
            'verified_at',
            'created_at',
            'updated_at'
        ]

    def get_must_change_password(self, obj):
        user = getattr(obj, 'user', None)
        meta = getattr(user, 'raw_user_meta_data', None) if user else None
        return bool(meta.get('must_change_password', False)) if isinstance(meta, dict) else False


class VendorApplicationDetailSerializer(serializers.ModelSerializer):
    """
    Serializer chi tiết hồ sơ đối tác kèm tài khoản và thông tin pháp nhân đầy đủ
    """
    user_id = serializers.IntegerField(source='user.id', read_only=True)
    user_name = serializers.CharField(source='user.name', read_only=True)
    user_email = serializers.CharField(source='user.email', read_only=True)
    user_status = serializers.CharField(source='user.status', read_only=True)
    verified_by_admin_name = serializers.CharField(source='verified_by_admin.name', read_only=True, default=None)
    must_change_password = serializers.SerializerMethodField()

    class Meta:
        model = Vendors
        fields = [
            'id',
            'user_id',
            'user_name',
            'user_email',
            'user_status',
            'must_change_password',
            'brand_name',
            'vendor_type',
            'logo_url',
            'business_license_code',
            'license_file_url',
            'phone',
            'email',
            'commission_rate',
            'avg_rating',
            'total_reviews',
            'status',
            'rejection_reason',
            'verified_by_admin_name',
            'verified_at',
            'created_at',
            'updated_at'
        ]

    def get_must_change_password(self, obj):
        user = getattr(obj, 'user', None)
        meta = getattr(user, 'raw_user_meta_data', None) if user else None
        return bool(meta.get('must_change_password', False)) if isinstance(meta, dict) else False


class VendorSendApprovalEmailSerializer(serializers.Serializer):
    reissue_password = serializers.BooleanField(required=False, default=True)
    confirm_reset = serializers.BooleanField(required=False, default=False)


class VendorCompanyProfileSerializer(serializers.ModelSerializer):
    account_email = serializers.EmailField(source='user.email', read_only=True)
    guides_count = serializers.IntegerField(read_only=True)
    bank_name = serializers.SerializerMethodField()
    bank_account_number = serializers.SerializerMethodField()
    bank_account_holder = serializers.SerializerMethodField()
    bank_details_complete = serializers.SerializerMethodField()

    class Meta:
        model = Vendors
        fields = (
            'id', 'brand_name', 'logo_url', 'business_license_code', 'phone', 'email', 'account_email',
            'bank_name', 'bank_account_number', 'bank_account_holder', 'bank_details_complete',
            'guides_count', 'status', 'rejection_reason', 'created_at',
        )

    def _bank_info(self, obj):
        cache = getattr(obj, '_bank_info_cache', None)
        if cache is None:
            cache = extract_vendor_bank_info(obj)
            obj._bank_info_cache = cache
        return cache

    def get_bank_name(self, obj):
        return self._bank_info(obj)['bank_name']

    def get_bank_account_number(self, obj):
        return self._bank_info(obj)['bank_account_number']

    def get_bank_account_holder(self, obj):
        return self._bank_info(obj)['bank_account_holder']

    def get_bank_details_complete(self, obj):
        return self._bank_info(obj)['bank_details_complete']


class VendorCompanyProfileUpdateSerializer(serializers.Serializer):
    brand_name = serializers.CharField(max_length=255, required=False)
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True)
    email = serializers.EmailField(required=False, allow_blank=True)
    business_license_code = serializers.CharField(max_length=100, required=False, allow_blank=True)
    bank_name = serializers.CharField(max_length=255, required=False, allow_blank=True)
    bank_account_number = serializers.CharField(max_length=100, required=False, allow_blank=True)
    bank_account_holder = serializers.CharField(max_length=255, required=False, allow_blank=True)
    logo_url = serializers.URLField(max_length=1000, required=False, allow_blank=True)
    logo = serializers.FileField(required=False, allow_null=True, write_only=True)
    remove_logo = serializers.BooleanField(required=False, default=False, write_only=True)

    def validate(self, attrs):
        bank_fields = ('bank_name', 'bank_account_number', 'bank_account_holder')
        if any(field in attrs for field in bank_fields):
            vendor = self.context.get('vendor')
            current = extract_vendor_bank_info(vendor) if vendor is not None else {}
            merged = {
                field: (attrs[field].strip() if field in attrs else current.get(field, ''))
                for field in bank_fields
            }
            filled = [field for field in bank_fields if merged[field]]
            if 0 < len(filled) < len(bank_fields):
                raise serializers.ValidationError(
                    'Vui lòng nhập đầy đủ Tên ngân hàng, Số tài khoản và Tên chủ tài khoản.'
                )
            for field in bank_fields:
                if field in attrs:
                    attrs[field] = merged[field]
        return attrs

    def validate_brand_name(self, value):
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise serializers.ValidationError('Tên doanh nghiệp cần ít nhất 2 ký tự.')
        vendor = self.context.get('vendor')
        qs = Vendors.objects.filter(brand_name__iexact=cleaned, deleted_at__isnull=True)
        if vendor is not None:
            qs = qs.exclude(id=vendor.id)
        if qs.exists():
            raise serializers.ValidationError('Tên thương hiệu doanh nghiệp này đã tồn tại.')
        return cleaned

    def validate_phone(self, value):
        return value.strip()

    def validate_email(self, value):
        return value.strip().lower()

    def validate_business_license_code(self, value):
        return value.strip()


class VendorGuideListSerializer(serializers.ListSerializer):
    def to_representation(self, data):
        guides = list(data)
        if guides:
            from apps.tours.services.review_helpers import guide_review_summaries_bulk
            self.child._summary_cache = guide_review_summaries_bulk([g.id for g in guides])
        return super().to_representation(guides)


class VendorGuideSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source='user.name', read_only=True)
    email = serializers.EmailField(source='user.email', read_only=True)
    phone = serializers.CharField(source='user.phone', read_only=True)
    status = serializers.CharField(source='user.status', read_only=True)
    avg_rating = serializers.SerializerMethodField()
    total_reviews = serializers.SerializerMethodField()
    quality_level = serializers.SerializerMethodField()
    top_tags = serializers.SerializerMethodField()

    class Meta:
        model = Guides
        list_serializer_class = VendorGuideListSerializer
        fields = (
            'id', 'name', 'email', 'phone', 'status', 'license_number', 'languages',
            'experience_years', 'avg_rating', 'total_reviews', 'quality_level', 'top_tags',
            'created_at',
        )

    def _review_summary(self, obj):
        cache = getattr(self, '_summary_cache', None)
        if cache is None:
            cache = {}
            self._summary_cache = cache
        if obj.id not in cache:
            from apps.tours.services.review_helpers import guide_review_summary
            cache[obj.id] = guide_review_summary(obj.id)
        return cache[obj.id]

    def get_avg_rating(self, obj):
        return self._review_summary(obj)['avg_rating']

    def get_total_reviews(self, obj):
        return self._review_summary(obj)['total_reviews']

    def get_quality_level(self, obj):
        return self._review_summary(obj)['quality_level']

    def get_top_tags(self, obj):
        return self._review_summary(obj)['top_tags']


class GuideTeammateSerializer(VendorGuideSerializer):
    vendor_name = serializers.CharField(source='vendor.brand_name', read_only=True)

    class Meta(VendorGuideSerializer.Meta):
        fields = VendorGuideSerializer.Meta.fields + ('vendor_name',)


class VendorGuideCreateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=255)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, allow_blank=True)
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True)
    license_number = serializers.CharField(max_length=100, required=False, allow_blank=True)
    languages = serializers.ListField(child=serializers.CharField(max_length=50), required=False, default=list)
    experience_years = serializers.IntegerField(min_value=0, max_value=80, required=False, default=0)

    def validate_email(self, value):
        value = value.strip().lower()
        if Users.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError('Email này đã được sử dụng.')
        return value

    def validate_phone(self, value):
        value = value.strip()
        if value and Users.objects.filter(phone=value).exists():
            raise serializers.ValidationError('Số điện thoại này đã được sử dụng.')
        return value or None

    def validate_license_number(self, value):
        value = (value or '').strip()
        if not value:
            return ''
        if Guides.objects.filter(
            license_number__iexact=value,
            user__deleted_at__isnull=True,
            vendor__deleted_at__isnull=True,
        ).exists():
            raise serializers.ValidationError('Số thẻ / giấy phép HDV này đã được sử dụng.')
        return value


class VendorReviewActionSerializer(serializers.Serializer):
    """
    Serializer thẩm định của Admin: duyệt, từ chối hoặc yêu cầu bổ sung
    """
    status = serializers.ChoiceField(choices=['approved', 'need_info', 'rejected'])
    rejection_reason = serializers.CharField(required=False, allow_blank=True, default='')

    def validate(self, attrs):
        status_val = attrs.get('status')
        reason = attrs.get('rejection_reason', '').strip()
        
        if status_val in ['need_info', 'rejected'] and not reason:
            raise serializers.ValidationError({
                "rejection_reason": "Vui lòng nhập lý do cụ thể khi từ chối hoặc yêu cầu bổ sung hồ sơ."
            })
        return attrs

