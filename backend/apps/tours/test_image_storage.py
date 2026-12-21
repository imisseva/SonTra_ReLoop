import tempfile
from contextlib import nullcontext
from pathlib import Path
from unittest.mock import Mock, patch

import requests
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase, override_settings

from .services.image_storage import ImageStorageUnavailable, save_tour_image


@override_settings(SUPABASE_STORAGE_URL='', SUPABASE_SERVICE_ROLE_KEY='')
class TourImageStorageTests(SimpleTestCase):
    def test_replacing_existing_tour_cover_is_saved(self):
        from .services.tour_service import TourService
        tour = Mock(status='published', id=32, cover_image_url='/media/tours/missing.jpg')
        module = 'apps.tours.services.tour_service.'
        with patch(module + 'Tours') as tours, \
                patch(module + 'transaction.atomic', return_value=nullcontext()), \
                patch.object(TourService, 'get_tour_detail', return_value={'id': 32}) as detail:
            tours.objects.filter.return_value.first.return_value = tour
            TourService.update_vendor_tour(1, 32, {'cover_image_url': '/media/tours/replacement.jpg'})
        self.assertEqual(tour.cover_image_url, '/media/tours/replacement.jpg')
        tour.save.assert_called_once()
        detail.assert_called_once_with(32)

    def test_local_image_returns_portable_url_and_existing_file(self):
        with tempfile.TemporaryDirectory() as directory:
            with override_settings(MEDIA_ROOT=directory, MEDIA_URL='/media/'):
                result = save_tour_image(SimpleUploadedFile('a.jpg', b'photo'), '.jpg')
                self.assertTrue(result['url'].startswith('/media/tours/'))
                self.assertEqual((Path(directory) / 'tours' / result['filename']).read_bytes(), b'photo')

    @override_settings(SUPABASE_STORAGE_URL='https://project.supabase.co',
                       SUPABASE_SERVICE_ROLE_KEY='server-key', SUPABASE_TOUR_BUCKET='tour-images')
    @patch('apps.tours.services.image_storage.requests.post')
    def test_cloud_upload_returns_shared_public_url(self, post):
        post.return_value = Mock()
        result = save_tour_image(SimpleUploadedFile('a.jpg', b'photo', content_type='image/jpeg'), '.jpg')
        self.assertTrue(result['url'].startswith('https://project.supabase.co/storage/v1/object/public/tour-images/tours/'))
        self.assertEqual(post.call_args.kwargs['data'], b'photo')
        self.assertEqual(post.call_args.kwargs['headers']['Authorization'], 'Bearer server-key')

    @override_settings(SUPABASE_STORAGE_URL='https://project.supabase.co',
                       SUPABASE_SERVICE_ROLE_KEY='server-key')
    @patch('apps.tours.services.image_storage.requests.post', side_effect=requests.Timeout)
    def test_cloud_failure_does_not_fall_back_to_local_disk(self, post):
        with self.assertRaises(ImageStorageUnavailable):
            save_tour_image(SimpleUploadedFile('a.jpg', b'photo'), '.jpg')

    @override_settings(SUPABASE_STORAGE_URL='https://project.supabase.co')
    def test_incomplete_cloud_configuration_is_rejected(self):
        with self.assertRaises(ImageStorageUnavailable):
            save_tour_image(SimpleUploadedFile('a.jpg', b'photo'), '.jpg')
