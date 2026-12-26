"""Repeatable API concurrency, checkout, and GPS check-in benchmark suite for SonTra ReLoop."""

import json
import math
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[2]
BACKEND_DIR = ROOT_DIR / 'backend'
OUT_JSON = Path(__file__).resolve().parent / 'benchmark_results.json'

sys.path.insert(0, str(BACKEND_DIR))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')

import django  # noqa: E402

django.setup()

from django.db import transaction  # noqa: E402
from apps.accounts.models import Users  # noqa: E402
from apps.accounts.services.token_service import TokenService  # noqa: E402
from apps.challenging.models import ChallengeAttempts, CheckinLogs  # noqa: E402
from apps.gamification.models.gamification_models import PointsLedger  # noqa: E402
from apps.orders.models import OrderItems, OrderVendors, Orders  # noqa: E402
from apps.payments.models import PaymentTransactions  # noqa: E402
from apps.tours.models import TourParticipants, TourSchedules, Tours  # noqa: E402


def percentile(values, pct):
    if not values:
        return 0.0
    ordered = sorted(values)
    idx = max(0, min(len(ordered) - 1, math.ceil(pct * len(ordered)) - 1))
    return round(ordered[idx], 2)


def summarize(latencies_ms, statuses, elapsed_s):
    ok_2xx = sum(1 for s in statuses if 200 <= s < 300)
    http_500 = sum(1 for s in statuses if s >= 500 or s == 0)
    return {
        'samples': len(statuses),
        'ok_2xx': ok_2xx,
        'http_500_or_conn_err': http_500,
        'other_non_2xx': len(statuses) - ok_2xx - http_500,
        'elapsed_s': round(elapsed_s, 3),
        'rps': round(len(statuses) / elapsed_s, 2) if elapsed_s > 0 else 0.0,
        'mean_ms': round(sum(latencies_ms) / len(latencies_ms), 2) if latencies_ms else 0.0,
        'p50_ms': percentile(latencies_ms, 0.50),
        'p95_ms': percentile(latencies_ms, 0.95),
        'max_ms': round(max(latencies_ms), 2) if latencies_ms else 0.0,
    }


def http_call(url, method='GET', payload=None, headers=None, timeout=15):
    body = json.dumps(payload).encode('utf-8') if payload is not None else None
    req_headers = dict(headers or {})
    if body is not None:
        req_headers.setdefault('Content-Type', 'application/json')
    req = urllib.request.Request(url, data=body, headers=req_headers, method=method)
    t0 = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            resp.read()
            return resp.status, (time.perf_counter() - t0) * 1000.0
    except urllib.error.HTTPError as exc:
        exc.read()
        return exc.code, (time.perf_counter() - t0) * 1000.0
    except Exception:
        return 0, (time.perf_counter() - t0) * 1000.0


def run_concurrent_load(base_url, path, concurrency, loops, method='GET', payload=None, headers=None):
    url = f'{base_url}{path}'
    # Warm-up 2 calls so module/cache state is representative.
    for _ in range(2):
        http_call(url, method=method, payload=payload, headers=headers)

    total = concurrency * loops
    latencies = []
    statuses = []
    t_start = time.perf_counter()
    with ThreadPoolExecutor(max_workers=concurrency) as pool:
        results = list(
            pool.map(
                lambda _: http_call(url, method=method, payload=payload, headers=headers),
                range(total),
            )
        )
    elapsed_s = time.perf_counter() - t_start
    for code, ms in results:
        statuses.append(code)
        latencies.append(ms)
    return summarize(latencies, statuses, elapsed_s)


def http_json(url, method='POST', payload=None, headers=None, timeout=20):
    body = json.dumps(payload).encode('utf-8') if payload is not None else None
    req_headers = dict(headers or {})
    if body is not None:
        req_headers.setdefault('Content-Type', 'application/json')
    req = urllib.request.Request(url, data=body, headers=req_headers, method=method)
    t0 = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode('utf-8')
            return resp.status, json.loads(raw), (time.perf_counter() - t0) * 1000.0
    except urllib.error.HTTPError as exc:
        raw = exc.read().decode('utf-8', errors='replace')
        try:
            data = json.loads(raw)
        except Exception:
            data = {'raw': raw}
        return exc.code, data, (time.perf_counter() - t0) * 1000.0


def cleanup_synthetic_orders(order_ids):
    if not order_ids:
        return
    with transaction.atomic():
        ov_ids = list(OrderVendors.objects.filter(order_id__in=order_ids).values_list('id', flat=True))
        oi_ids = list(OrderItems.objects.filter(order_vendor_id__in=ov_ids).values_list('id', flat=True))
        TourParticipants.objects.filter(order_item_id__in=oi_ids).delete()
        PaymentTransactions.objects.filter(order_id__in=order_ids).delete()
        PointsLedger.objects.filter(order_vendor_id__in=ov_ids).delete()
        OrderItems.objects.filter(id__in=oi_ids).delete()
        OrderVendors.objects.filter(id__in=ov_ids).delete()
        Orders.objects.filter(id__in=order_ids).delete()


def benchmark_checkout_vnpay(base_url, auth_headers, tour_id, schedule_id, iterations=5):
    book_ms, book_codes = [], []
    vnpay_ms, vnpay_codes = [], []
    created_order_ids = []
    sched_before = TourSchedules.objects.filter(id=schedule_id).values_list('booked_count', 'status').first()

    try:
        for idx in range(iterations):
            st_b, res_b, ms_b = http_json(
                f'{base_url}/api/v1/tours/booking/',
                payload={
                    'tour_id': tour_id,
                    'schedule_id': schedule_id,
                    'adults_count': 1,
                    'children_count': 0,
                    'customer_name': f'Bench User {idx}',
                    'customer_phone': '0905123456',
                    'customer_email': 'bench@sontrareloop.vn',
                    'payment_method': 'vnpay',
                    'health_declared': True,
                },
                headers=auth_headers,
            )
            book_codes.append(st_b)
            book_ms.append(ms_b)
            order_id = (res_b.get('data') or {}).get('order_id')
            if not order_id:
                continue
            created_order_ids.append(order_id)

            st_v, _, ms_v = http_json(
                f'{base_url}/api/v1/payments/vnpay/create-payment/',
                payload={'order_id': order_id},
                headers=auth_headers,
            )
            vnpay_codes.append(st_v)
            vnpay_ms.append(ms_v)
    finally:
        cleanup_synthetic_orders(created_order_ids)
        if sched_before:
            TourSchedules.objects.filter(id=schedule_id).update(booked_count=sched_before[0], status=sched_before[1])

    return {
        'book_tour': summarize(book_ms, book_codes, sum(book_ms) / 1000.0),
        'vnpay_create_checkout': summarize(vnpay_ms, vnpay_codes, sum(vnpay_ms) / 1000.0),
    }


def benchmark_gps_checkin(base_url, challenge_id=5, tour_id=23, concurrency=5, loops=4):
    # Pick a customer without a completed attempt on challenge_id so the full GPS Haversine
    # + CheckinLogs validation path runs; out-of-radius coords trigger rollback cleanly
    # without writing immutable rows to points_ledger.
    completed_ids = set(
        ChallengeAttempts.objects.filter(challenge_id=challenge_id, status='completed').values_list('customer_id', flat=True)
    )
    customer = (
        Users.objects.filter(role='customer', status='active', deleted_at__isnull=True)
        .exclude(id__in=completed_ids)
        .order_by('id')
        .first()
    )
    tokens = TokenService.generate_tokens_for_user(customer)
    gps_headers = {'Authorization': f"Bearer {tokens['access']}"}

    tour = Tours.objects.get(id=tour_id)
    temp_order_id = None

    try:
        with transaction.atomic():
            order = Orders.objects.create(
                customer=customer,
                order_code=f'BENCH-GPS-{int(time.time())}',
                grand_total=Decimal('100000.00'),
                payment_status='paid',
                shipping_address={'payment_method': 'vnpay'},
            )
            temp_order_id = order.id
            ov = OrderVendors.objects.create(
                order=order,
                vendor=tour.vendor,
                subtotal=Decimal('100000.00'),
                price_vendor_net=Decimal('100000.00'),
                status='confirmed',
            )
            OrderItems.objects.create(
                order_vendor=ov,
                item_type='tour',
                tour=tour,
                quantity=1,
                unit_price=Decimal('100000.00'),
                price_at_sale_time=Decimal('100000.00'),
            )

        summary = run_concurrent_load(
            base_url,
            f'/api/v1/challenging/missions/{challenge_id}/complete/',
            concurrency=concurrency,
            loops=loops,
            method='POST',
            payload={
                'order_vendor_id': ov.id,
                'latitude': '16.05440000',
                'longitude': '108.20220000',
                'gps_accuracy_m': '15.0',
                'note': 'Benchmark GPS Haversine validation',
            },
            headers=gps_headers,
        )
        # Expect HTTP 400 validation response (outside 30m radius) with 0 HTTP 500s.
        return summary
    finally:
        if temp_order_id:
            cleanup_synthetic_orders([temp_order_id])


def start_backend(port):
    log_path = Path(__file__).resolve().parent / '.bench_server.log'
    log_file = open(log_path, 'w', encoding='utf-8')
    proc = subprocess.Popen(
        [sys.executable, 'manage.py', 'runserver', f'127.0.0.1:{port}', '--noreload'],
        cwd=str(BACKEND_DIR),
        stdout=subprocess.DEVNULL,
        stderr=log_file,
    )
    base_url = f'http://127.0.0.1:{port}'
    for _ in range(40):
        code, _ = http_call(f'{base_url}/')
        if code == 200:
            return proc, log_file, log_path, base_url
        time.sleep(0.5)
    proc.terminate()
    log_file.close()
    err = log_path.read_text(encoding='utf-8', errors='replace')
    raise RuntimeError(f'Backend failed to start on {base_url}: {err}')


def main():
    target_url = os.getenv('BENCH_BASE_URL', '').strip().rstrip('/')
    if not target_url and len(sys.argv) > 1 and sys.argv[1].startswith('http'):
        target_url = sys.argv[1].strip().rstrip('/')

    proc = log_file = log_path = None
    if target_url:
        base_url = target_url
        server_label = f'External server at {base_url} (Docker Gunicorn + Redis)'
    else:
        port = 8010
        proc, log_file, log_path, base_url = start_backend(port)
        server_label = f'Django threaded runserver on {base_url} (DB_PORT={os.getenv("DB_PORT")}, CONN_MAX_AGE=0)'

    try:
        customer = Users.objects.filter(role='customer', status='active', deleted_at__isnull=True).order_by('id').first()
        tokens = TokenService.generate_tokens_for_user(customer)
        auth_headers = {'Authorization': f"Bearer {tokens['access']}"}

        results = {
            'timestamp': time.strftime('%Y-%m-%d %H:%M:%S'),
            'server': server_label,
            'concurrent_read_api': {
                'tours_list_c10_n50': run_concurrent_load(base_url, '/api/v1/tours/', 10, 5),
                'tours_list_c25_n100': run_concurrent_load(base_url, '/api/v1/tours/', 25, 4),
                'tours_list_c50_n200': run_concurrent_load(base_url, '/api/v1/tours/', 50, 4),
                'tour_detail_c25_n100': run_concurrent_load(base_url, '/api/v1/tours/33/', 25, 4),
                'flash_active_c10_n50': run_concurrent_load(base_url, '/api/v1/flash-sales/active-session/', 10, 5),
                'flash_active_c25_n100': run_concurrent_load(base_url, '/api/v1/flash-sales/active-session/', 25, 4),
                'flash_active_c50_n200': run_concurrent_load(base_url, '/api/v1/flash-sales/active-session/', 50, 4),
                'flash_active_with_sessions_c25_n100': run_concurrent_load(
                    base_url, '/api/v1/flash-sales/active-session/?include_sessions=true', 25, 4
                ),
            },
            'booking_quote_c10_n50': run_concurrent_load(
                base_url,
                '/api/v1/orders/booking/quote/',
                concurrency=10,
                loops=5,
                method='POST',
                payload={'tour_id': 33, 'schedule_id': 48, 'adults_count': 1, 'children_count': 0},
                headers=auth_headers,
            ),
            'checkout_vnpay_e2e_5_runs': benchmark_checkout_vnpay(base_url, auth_headers, tour_id=33, schedule_id=48, iterations=5),
            'checkin_gps_validation_c5_n20': benchmark_gps_checkin(base_url, challenge_id=5, tour_id=23, concurrency=5, loops=4),
        }

        OUT_JSON.write_text(json.dumps(results, indent=2, ensure_ascii=False), encoding='utf-8')
        print(json.dumps(results, indent=2, ensure_ascii=False))
    finally:
        if proc is not None:
            proc.terminate()
            proc.wait(timeout=10)
        if log_file is not None:
            log_file.close()
        if log_path is not None:
            try:
                log_path.unlink(missing_ok=True)
            except OSError:
                pass


if __name__ == '__main__':
    main()
