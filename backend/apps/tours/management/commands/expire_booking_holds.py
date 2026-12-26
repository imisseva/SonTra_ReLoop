import time
from django.core.management.base import BaseCommand
from django.db import close_old_connections, connections
from apps.payments.services.booking_expiry import expire_unpaid_bookings


class Command(BaseCommand):
    help = 'Release unpaid booking holds. Use --watch to check every 30 seconds.'

    def add_arguments(self, parser):
        parser.add_argument('--watch', action='store_true')

    def handle(self, *args, **options):
        try:
            while True:
                close_old_connections()
                count = expire_unpaid_bookings(reconcile_providers=True)
                if count:
                    self.stdout.write(f'Expired {count} unpaid booking holds.')
                if not options['watch']:
                    break
                connections.close_all()
                time.sleep(30)
        except KeyboardInterrupt:
            pass
