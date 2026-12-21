import math
from datetime import timedelta

from django.utils import timezone

from ..models.field_event import TripFieldEvent
from ..models.tour_models import Checkpoints, TourAttendanceLogs
from .route_utils import calculate_haversine_distance


def record_checkpoint_arrival(schedule, user, participants, position):
    """Record a GPS arrival while the caller holds the schedule lock."""
    if not schedule.guide_id:
        return None
    now = timezone.now()
    captured_at = position['captured_at']
    accuracy = position.get('accuracy')
    lat, lng = position['latitude'], position['longitude']
    if (accuracy is None or not all(map(math.isfinite, (lat, lng, accuracy)))
            or accuracy <= 0 or not now - timedelta(seconds=30) <= captured_at <= now + timedelta(seconds=5)
            or (schedule.actual_started_at and captured_at < schedule.actual_started_at)):
        return None

    # A shared booking can have companions. Avoid attributing this device to them.
    people = list(participants[:2])
    if len(people) != 1:
        phone = (user.phone or '').strip()
        people = list(participants.filter(phone=phone)[:2]) if phone else []
    if len(people) != 1:
        return None
    person = people[0]
    logs = person.attendance_logs
    departure = logs.filter(attendance_stage='departure').first()
    if not departure or departure.participant_status not in {'present', 'late'}:
        return None
    if logs.filter(attendance_stage='return', participant_status__in=('returned', 'early_return')).exists():
        return None

    matches = []
    for checkpoint in Checkpoints.objects.filter(route__tour_id=schedule.tour_id):
        radius = checkpoint.radius_tolerance_m
        distance = calculate_haversine_distance(lat, lng, checkpoint.latitude, checkpoint.longitude) * 1000
        if distance + accuracy <= radius:
            matches.append((distance, checkpoint.id, checkpoint))
    if not matches:
        return None
    _, _, checkpoint = min(matches)
    if logs.filter(attendance_stage='checkpoint', checkpoint_id=checkpoint.id).exists():
        return None

    TourAttendanceLogs.objects.create(
        participant=person, checkpoint=checkpoint, attendance_stage='checkpoint',
        participant_status='present', confirmed_by_guide_id=schedule.guide_id,
        confirmed_at=now, note='Điểm danh tự động qua GPS.',
    )
    return TripFieldEvent.objects.create(
        schedule_id=schedule.id, user_id=user.id, participant_id=person.id,
        kind='checkpoint_arrival', payload={
            'checkpoint_id': checkpoint.id, 'checkpoint_name': checkpoint.name,
            'content': f'{person.full_name or user.name or "Thành viên"} đã đến {checkpoint.name}.',
        },
    )
