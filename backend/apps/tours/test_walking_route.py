from unittest.mock import Mock, patch
from django.core.cache import cache
from django.test import SimpleTestCase
from rest_framework.exceptions import ValidationError
from rest_framework.test import APIRequestFactory
from .services.walking_route_service import walking_route, cached_walking_route, WalkingRouteUnavailable
from .views.walking_route_views import WalkingRouteView


class WalkingRouteTests(SimpleTestCase):
    def setUp(self):
        cache.clear()

    @patch('apps.tours.services.walking_route_service.requests.get')
    def test_preview_matches_web_and_does_not_reuse_live_route(self, get):
        points = [[16.1018, 108.253], [16.1105, 108.261], [16.118, 108.272], [16.1215, 108.281]]
        get.return_value = Mock(json=lambda: {'code': 'Ok', 'routes': [{
            'distance': 18630.4, 'geometry': {'coordinates': [[108.253, 16.1018], [108.309, 16.097]]},
        }]})
        live = walking_route(points)
        self.assertIsNone(cached_walking_route(points, preview=True))
        get.return_value = Mock(json=lambda: {'code': 'Ok', 'routes': [{
            'distance': 15539.7, 'geometry': {'coordinates': [
                [108.253, 16.1018], [108.245, 16.135], [108.281, 16.1215],
            ]},
        }]})
        request = APIRequestFactory().get('/', {'points': str(points), 'mode': 'preview'})
        preview = WalkingRouteView.as_view()(request).data['data']
        self.assertEqual(get.call_args.args[0], 'https://router.project-osrm.org/route/v1/foot/'
                         '108.253,16.1018;108.261,16.1105;108.272,16.118;108.281,16.1215')
        self.assertEqual(get.call_args.kwargs['params'], {'overview': 'full', 'geometries': 'geojson'})
        self.assertEqual(preview['coordinates'][1], [16.135, 108.245])
        self.assertEqual(preview['distance_km'], 15.54)
        self.assertEqual(cached_walking_route(points, preview=True), preview)
        self.assertEqual(cached_walking_route(points), live)

    @patch('apps.tours.services.walking_route_service.requests.get')
    def test_returns_full_walking_geometry_and_caches_it(self, get):
        get.return_value = Mock(json=lambda: {'code': 'Ok', 'routes': [{
            'distance': 1250, 'geometry': {'coordinates': [[108.25, 16.10], [108.26, 16.105], [108.27, 16.11]]},
        }]})
        points = [[16.10, 108.25], [16.11, 108.27]]
        route = walking_route(points)
        self.assertEqual(len(route['coordinates']), 3)
        self.assertEqual(route['distance_km'], 1.25)
        self.assertEqual(cached_walking_route(points)['distance_km'], 1.25)
        self.assertEqual(route['coordinates'][1], [16.105, 108.26])
        self.assertIn('routed-foot', get.call_args.args[0])
        self.assertEqual(get.call_args.kwargs['params']['overview'], 'full')
        self.assertEqual(walking_route(points), route)
        get.assert_called_once()

    @patch('apps.tours.services.walking_route_service.requests.get')
    def test_no_path_never_returns_a_straight_line(self, get):
        get.return_value = Mock(json=lambda: {'code': 'NoRoute'})
        with self.assertRaises(WalkingRouteUnavailable):
            walking_route([[16.1, 108.2], [16.2, 108.3]])

    def test_invalid_input_rejected(self):
        for points in [[], [[16, 108]], [[999, 108], [16, 108]], ['bad', [16, 108]]]:
            with self.assertRaises(ValidationError):
                walking_route(points)
        request = APIRequestFactory().get('/', {'points': 'bad-json'})
        self.assertEqual(WalkingRouteView.as_view()(request).status_code, 400)
