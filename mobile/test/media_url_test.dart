import 'package:flutter_test/flutter_test.dart';
import 'package:son_tra_trail_quest/core/constants/app_config.dart';
import 'package:son_tra_trail_quest/core/utils/media_url.dart';
import 'package:son_tra_trail_quest/tours/domain/entities/tour.dart';

void main() {
  final origin = Uri.parse(Appconfig.baseUrl).origin;

  test('uploaded media uses the mobile API host', () {
    expect(resolveMediaUrl('/media/tours/photo.jpg'),
        '$origin/media/tours/photo.jpg');
    expect(resolveMediaUrl('media/tours/photo.jpg'),
        '$origin/media/tours/photo.jpg');
    expect(resolveMediaUrl('http://localhost:8000/media/tours/photo.jpg'),
        '$origin/media/tours/photo.jpg');
    expect(resolveMediaUrl('http://127.0.0.1:8000/media/tours/photo.jpg?v=2'),
        '$origin/media/tours/photo.jpg?v=2');
  });

  test('external and embedded image URLs remain intact', () {
    for (final url in [
      'https://example.com/photo.jpg',
      'https://project.supabase.co/storage/v1/object/public/tours/photo.jpg',
      'data:image/png;base64,abc'
    ]) {
      expect(resolveMediaUrl(url), url);
    }
    expect(resolveMediaUrl(null), '');
    expect(resolveMediaUrl('  '), '');
  });

  test('remote HTTP and non-image schemes never resolve as media', () {
    expect(resolveMediaUrl('http://example.com/photo.jpg'), '');
    expect(resolveMediaUrl('file:///data/photo.jpg'), '');
    expect(resolveMediaUrl('https://user@example.com/photo.jpg'), '');
    expect(resolveMediaUrl('//example.com/photo.jpg'),
        'https://example.com/photo.jpg');
  });

  test('tour list and detail resolve covers and gallery fallback', () {
    expect(
        Tour.fromJson({'cover_image_url': '/media/tours/cover.jpg'}).imageUrl,
        '$origin/media/tours/cover.jpg');
    expect(
        Tour.fromJson({
          'cover_image_url': '',
          'images': ['/media/tours/gallery.jpg']
        }).imageUrl,
        '$origin/media/tours/gallery.jpg');
  });
}
