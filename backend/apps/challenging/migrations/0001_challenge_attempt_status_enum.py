from django.db import migrations


def add_challenge_attempt_status_values(apps, schema_editor):
    if schema_editor.connection.vendor == 'postgresql':
        schema_editor.execute(
            """
            DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1
                    FROM pg_type AS t
                    JOIN pg_namespace AS n ON n.oid = t.typnamespace
                    WHERE n.nspname = 'public'
                      AND t.typname = 'challenge_attempt_status'
                ) THEN
                    EXECUTE 'ALTER TYPE public.challenge_attempt_status ADD VALUE IF NOT EXISTS ''pending_review''';
                    EXECUTE 'ALTER TYPE public.challenge_attempt_status ADD VALUE IF NOT EXISTS ''rejected''';
                END IF;
            END
            $$;
            """
        )


class Migration(migrations.Migration):
    # Enum values must be committed before application queries can use them.
    atomic = False

    dependencies = []

    operations = [
        migrations.RunPython(add_challenge_attempt_status_values, migrations.RunPython.noop),
    ]
