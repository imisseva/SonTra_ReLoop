from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('tours', '0002_schedule_chat')]

    operations = [
        migrations.AddField(
            model_name='schedulechatmessage',
            name='is_departure_notice',
            field=models.BooleanField(default=False),
        ),
    ]
