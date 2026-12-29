from rest_framework import serializers

from ..models.tour_models import TourAttendanceLogs, TourParticipants
from ..services.guide_trip_service import GuideTripService


class TourParticipantSerializer(serializers.ModelSerializer):
    order_item_id = serializers.IntegerField(read_only=True)
    booking_contact = serializers.SerializerMethodField()
    latest_attendance = serializers.SerializerMethodField()
    attendance_logs = serializers.SerializerMethodField()

    class Meta:
        model = TourParticipants
        fields = [
            'id', 'order_item_id', 'participant_no', 'full_name', 'phone',
            'emergency_contact_name', 'emergency_contact_phone', 'special_notes', 'booking_contact',
            'latest_attendance',
            'attendance_logs',
        ]

    def to_representation(self, participant):
        data = super().to_representation(participant)
        # Older single-ticket orders stored contact details only on the order.
        contact = data['booking_contact']
        if (
            contact
            and not (data['full_name'] or '').strip()
            and not (data['phone'] or '').strip()
            and participant.participant_no == 1
            and participant.order_item.quantity == 1
        ):
            data['full_name'] = contact.get('name', data['full_name'])
            data['phone'] = contact.get('phone', data['phone'])
            data['booking_contact'] = None
        return data

    def get_booking_contact(self, participant):
        if (participant.full_name or '').strip() and (participant.phone or '').strip():
            return None

        contact = participant.order_item.order_vendor.order.shipping_address
        if not isinstance(contact, dict):
            return None
        return {
            field: contact[key].strip()
            for field, key in (('name', 'customer_name'), ('phone', 'customer_phone'))
            if isinstance(contact.get(key), str) and contact[key].strip()
        } or None

    def get_latest_attendance(self, participant):
        log = GuideTripService.latest_attendance_log(participant)
        if not log:
            return None
        return {
            'stage': log.attendance_stage,
            'status': log.participant_status,
            'checkpoint_id': log.checkpoint_id,
            'confirmed_at': log.confirmed_at,
            'note': log.note,
            'confirmed_by_guide_id': log.confirmed_by_guide_id,
        }

    def get_attendance_logs(self, participant):
        return [{
            'stage': log.attendance_stage, 'status': log.participant_status,
            'checkpoint_id': log.checkpoint_id, 'confirmed_at': log.confirmed_at,
            'confirmed_by_guide_id': log.confirmed_by_guide_id, 'note': log.note,
        } for log in participant.attendance_logs.all()]


class TourParticipantUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = TourParticipants
        fields = [
            'full_name', 'phone', 'emergency_contact_name',
            'emergency_contact_phone', 'special_notes',
        ]


class AttendanceCreateSerializer(serializers.ModelSerializer):
    request_id = serializers.UUIDField(required=False)
    participant_id = serializers.IntegerField()
    checkpoint_id = serializers.IntegerField(required=False, allow_null=True)

    class Meta:
        model = TourAttendanceLogs
        fields = [
            'participant_id', 'attendance_stage', 'participant_status',
            'checkpoint_id', 'note',
            'request_id',
        ]

    def validate_attendance_stage(self, value):
        if value not in {'departure', 'checkpoint', 'return'}:
            raise serializers.ValidationError('Mốc điểm danh không hợp lệ.')
        return value

    def validate_participant_status(self, value):
        allowed = {'present', 'absent', 'late', 'cancelled', 'left_group', 'returned', 'early_return'}
        if value not in allowed:
            raise serializers.ValidationError('Trạng thái người tham gia không hợp lệ.')
        return value

    def validate(self, attrs):
        stage = attrs['attendance_stage']
        checkpoint_id = attrs.get('checkpoint_id')
        if stage == 'checkpoint' and not checkpoint_id:
            raise serializers.ValidationError({'checkpoint_id': 'Bắt buộc với điểm danh tại checkpoint.'})
        if stage != 'checkpoint' and checkpoint_id:
            raise serializers.ValidationError({'checkpoint_id': 'Chỉ dùng checkpoint cho mốc checkpoint.'})
        allowed_by_stage = {
            'departure': {'present', 'absent', 'late', 'cancelled'},
            'checkpoint': {'present', 'left_group'},
            'return': {'returned', 'early_return', 'left_group'},
        }
        if attrs['participant_status'] not in allowed_by_stage[stage]:
            raise serializers.ValidationError({
                'participant_status': 'Trạng thái không phù hợp với mốc điểm danh đã chọn.'
            })
        if attrs['participant_status'] in {'early_return', 'left_group'} and not (attrs.get('note') or '').strip():
            raise serializers.ValidationError({'note': 'Cần ghi tình trạng hoặc người nhận bàn giao.'})
        return attrs
