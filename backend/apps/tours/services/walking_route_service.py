import hashlib
import json
import math
import os

import requests
from django.core.cache import cache
from rest_framework.exceptions import APIException, ValidationError


class WalkingRouteUnavailable(APIException):
    status_code = 503
    default_detail = 'Chưa tải được đường đi bộ. Vui lòng thử lại.'


def _router_url(preview):
    # Match RouteMapPreview.jsx for tour previews. Live trips use the foot router.
    if preview:
        return 'https://router.project-osrm.org/route/v1/foot'
    return os.getenv('WALKING_ROUTER_URL', 'https://routing.openstreetmap.de/routed-foot/route/v1/driving').rstrip('/')


def _coordinate(lat, lng, preview):
    precision = 8 if preview else 6
    return [round(float(lat), precision), round(float(lng), precision)]


def route_cache_key(points, *, preview=False):
    clean = []
    for lat, lng in points:
        coordinate = _coordinate(lat, lng, preview)
        if not clean or clean[-1] != coordinate:
            clean.append(coordinate)
    prefix = 'tour-preview:' if preview else 'walking-route:'
    return prefix + hashlib.sha256(json.dumps([_router_url(preview), clean]).encode()).hexdigest()


def cached_walking_route(points, *, preview=False):
    return cache.get(route_cache_key(points, preview=preview)) if len(points) >= 2 else None


def walking_route(points, *, preview=False):
    if not isinstance(points, list) or not 2 <= len(points) <= 25:
        raise ValidationError('Cần từ 2 đến 25 điểm để tìm đường đi bộ.')
    clean = []
    for point in points:
        if not isinstance(point, (list, tuple)) or len(point) != 2:
            raise ValidationError('Tọa độ không hợp lệ.')
        try:
            lat, lng = map(float, point)
            if not math.isfinite(lat + lng) or not -85 <= lat <= 85 or not -180 <= lng <= 180:
                raise ValueError()
        except (ValueError, TypeError):
            raise ValidationError('Tọa độ không hợp lệ.')
        coordinate = _coordinate(lat, lng, preview)
        if not clean or clean[-1] != coordinate:
            clean.append(coordinate)
    if len(clean) < 2:
        raise ValidationError('Cần ít nhất hai điểm khác nhau.')
    endpoint = _router_url(preview)
    key = route_cache_key(clean, preview=preview)
    saved = cache.get(key)
    if saved is not None:
        return saved
    # Respect the public routing service's maximum of one request per second.
    if not cache.add('walking-router:request:' + endpoint, True, timeout=2):
        raise WalkingRouteUnavailable()
    coordinates = ';'.join(f'{lng},{lat}' for lat, lng in clean)
    try:
        params = {'overview': 'full', 'geometries': 'geojson'}
        if not preview:
            params.update(steps='false', radiuses=';'.join(['150'] * len(clean)))
        response = requests.get(f'{endpoint}/{coordinates}', params=params,
                                headers={'User-Agent': 'SonTraReLoop/0.1 (walking route preview)'}, timeout=12)
        response.raise_for_status()
        body = response.json()
        if not isinstance(body, dict):
            raise ValueError()
        if body.get('code') != 'Ok' or not body.get('routes'):
            raise WalkingRouteUnavailable('Không tìm thấy lối đi bộ nối các checkpoint này.')
        route = body['routes'][0]
        geometry = route['geometry']['coordinates']
        if len(geometry) < 2:
            raise ValueError()
        result = {
            'coordinates': [[float(lat), float(lng)] for lng, lat in geometry],
            'distance_km': round(float(route['distance']) / 1000, 2),
            'source': 'OSRM · preview' if preview else 'OpenStreetMap / FOSSGIS · walking',
        }
        if not math.isfinite(result['distance_km']) or result['distance_km'] <= 0:
            raise ValueError()
        if not all(math.isfinite(lat + lng) and -85 <= lat <= 85 and -180 <= lng <= 180
                   for lat, lng in result['coordinates']):
            raise ValueError()
    except (requests.RequestException, ValueError, KeyError, TypeError, IndexError) as exc:
        raise WalkingRouteUnavailable() from exc
    cache.set(key, result, timeout=86400)
    return result
