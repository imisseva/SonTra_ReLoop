from django.db import models


class ScheduleChatMessage(models.Model):
    SENDER_TYPE_SYSTEM = 'system'
    SENDER_TYPE_GUIDE = 'guide'
    SENDER_TYPE_ADMIN = 'admin'
    SENDER_TYPE_USER = 'user'

    MESSAGE_TYPE_SYSTEM = 'system_message'
    MESSAGE_TYPE_TEXT = 'text'

    id = models.BigAutoField(primary_key=True)
    schedule_id = models.BigIntegerField()
    sender_id = models.BigIntegerField(null=True, blank=True)
    sender_type = models.CharField(max_length=20, default=SENDER_TYPE_USER)
    message_type = models.CharField(max_length=32, default=MESSAGE_TYPE_TEXT)
    content = models.CharField(max_length=2000)
    metadata = models.JSONField(default=dict, blank=True)
    is_departure_notice = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'schedule_chat_messages'
        indexes = [models.Index(fields=['schedule_id', 'id'], name='schedule_chat_history_idx')]
