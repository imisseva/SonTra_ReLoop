from django.db import migrations


def allow_zero_pending_trash_weight(apps, schema_editor):
    if schema_editor.connection.vendor == 'postgresql':
        schema_editor.execute(
            """
            ALTER TABLE public.eco_trash_submissions
                DROP CONSTRAINT IF EXISTS eco_trash_submissions_total_weight_kg_check,
                ADD CONSTRAINT eco_trash_submissions_total_weight_kg_check
                    CHECK (total_weight_kg >= 0::numeric);
            """
        )


def restore_positive_trash_weight(apps, schema_editor):
    if schema_editor.connection.vendor == 'postgresql':
        schema_editor.execute(
            """
            ALTER TABLE public.eco_trash_submissions
                DROP CONSTRAINT IF EXISTS eco_trash_submissions_total_weight_kg_check,
                ADD CONSTRAINT eco_trash_submissions_total_weight_kg_check
                    CHECK (total_weight_kg > 0::numeric) NOT VALID;
            """
        )


class Migration(migrations.Migration):
    dependencies = [
        ('challenging', '0001_challenge_attempt_status_enum'),
    ]

    operations = [
        migrations.RunPython(allow_zero_pending_trash_weight, restore_positive_trash_weight),
    ]
