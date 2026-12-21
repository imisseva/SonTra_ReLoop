from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('tours', '0003_schedule_chat_departure_notice')]

    operations = [
        migrations.AlterField(
            model_name='schedulechatmessage',
            name='sender_id',
            field=models.BigIntegerField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='schedulechatmessage',
            name='sender_type',
            field=models.CharField(default='user', max_length=20),
        ),
        migrations.AddField(
            model_name='schedulechatmessage',
            name='message_type',
            field=models.CharField(default='text', max_length=32),
        ),
        migrations.AddField(
            model_name='schedulechatmessage',
            name='metadata',
            field=models.JSONField(blank=True, default=dict),
        ),
    ]
