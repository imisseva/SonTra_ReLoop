from unittest.mock import patch
from django.core.cache import cache
from django.test import SimpleTestCase
from rest_framework.test import APIRequestFactory

from apps.tours.services.tour_cache import (
    build_list_cache_key,
    get_tour_cache_version,
    invalidate_public_tour_cache,
)
from apps.tours.views.tour_views import (
    PublicTourBySlugView,
    PublicTourDetailView,
    PublicTourListView,
)


class PublicTourCacheTests(SimpleTestCase):
    def setUp(self):
        cache.clear()
        self.factory = APIRequestFactory()

    @patch('apps.tours.views.tour_views.TourService.get_published_tours')
    def test_list_view_caches_response_and_forwards_valid_limit(self, mock_list):
        mock_list.return_value = [{'id': 1, 'title': 'Tour A'}]
        view = PublicTourListView.as_view()

        req1 = self.factory.get('/api/v1/tours/', {'limit': '4'})
        res1 = view(req1)
        req2 = self.factory.get('/api/v1/tours/', {'limit': '4'})
        res2 = view(req2)

        self.assertEqual(res1.status_code, 200)
        self.assertEqual(res1.data, {'status': 'success', 'data': [{'id': 1, 'title': 'Tour A'}]})
        self.assertEqual(res2.data, res1.data)
        self.assertIn('max-age=30', res1['Cache-Control'])
        mock_list.assert_called_once_with(difficulty=None, search=None, tour_type=None, limit=4)

    @patch('apps.tours.views.tour_views.TourService.get_published_tours')
    def test_list_view_ignores_invalid_limit(self, mock_list):
        mock_list.return_value = []
        view = PublicTourListView.as_view()
        view(self.factory.get('/api/v1/tours/', {'limit': 'abc'}))
        cache.clear()
        view(self.factory.get('/api/v1/tours/', {'limit': '-2'}))
        self.assertEqual(mock_list.call_args_list[0].kwargs['limit'], None)
        self.assertEqual(mock_list.call_args_list[1].kwargs['limit'], None)

    @patch('apps.tours.views.tour_views.TourService.get_recent_approved_reviews')
    @patch('apps.tours.views.tour_views.TourService.get_tour_detail')
    def test_detail_view_embeds_recent_reviews_and_caches(self, mock_detail, mock_reviews):
        mock_detail.return_value = {'id': 33, 'title': 'Bàn Cờ', 'is_expired': False}
        mock_reviews.return_value = [{'id': 9, 'rating': 5, 'comment': 'Đẹp'}]
        view = PublicTourDetailView.as_view()

        res1 = view(self.factory.get('/api/v1/tours/33/'), pk=33)
        res2 = view(self.factory.get('/api/v1/tours/33/'), pk=33)

        self.assertEqual(res1.status_code, 200)
        self.assertEqual(res1.data['data']['recent_reviews'], [{'id': 9, 'rating': 5, 'comment': 'Đẹp'}])
        self.assertEqual(res2.data, res1.data)
        mock_detail.assert_called_once_with(33)
        mock_reviews.assert_called_once_with(33, limit=5)

    @patch('apps.tours.views.tour_views.TourService.get_recent_approved_reviews')
    @patch('apps.tours.views.tour_views.TourService.get_published_tour_by_slug')
    def test_slug_view_embeds_recent_reviews_and_caches(self, mock_slug, mock_reviews):
        mock_slug.return_value = {'id': 33, 'slug': 'ban-co', 'title': 'Bàn Cờ'}
        mock_reviews.return_value = []
        view = PublicTourBySlugView.as_view()

        res1 = view(self.factory.get('/api/v1/tours/slug/ban-co/'), slug='ban-co')
        res2 = view(self.factory.get('/api/v1/tours/slug/ban-co/'), slug='ban-co')

        self.assertEqual(res1.status_code, 200)
        self.assertEqual(res1.data['data']['recent_reviews'], [])
        self.assertEqual(res2.data, res1.data)
        mock_slug.assert_called_once_with('ban-co')
        mock_reviews.assert_called_once_with(33, limit=5)

    def test_invalidation_bumps_version_and_changes_list_key(self):
        v1 = get_tour_cache_version()
        k1 = build_list_cache_key(difficulty='easy', limit=4)
        v2 = invalidate_public_tour_cache(tour_id=33, slug='ban-co')
        k2 = build_list_cache_key(difficulty='easy', limit=4)
        self.assertGreater(v2, v1)
        self.assertNotEqual(k1, k2)
