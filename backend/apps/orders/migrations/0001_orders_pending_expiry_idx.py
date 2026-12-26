from django.db import migrations


def create_pending_expiry_index(apps, schema_editor):
    if schema_editor.connection.vendor == 'postgresql':
        schema_editor.execute(
            """
            DO $$
            BEGIN
                IF to_regclass('public.orders') IS NOT NULL THEN
                    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_orders_pending_expires ON public.orders (expires_at) WHERE payment_status = ''pending''';
                END IF;
            END
            $$;
            """
        )


def drop_pending_expiry_index(apps, schema_editor):
    if schema_editor.connection.vendor == 'postgresql':
        schema_editor.execute('DROP INDEX IF EXISTS public.idx_orders_pending_expires;')


class Migration(migrations.Migration):
    dependencies = []

    operations = [
        migrations.RunPython(create_pending_expiry_index, drop_pending_expiry_index),
    ]
