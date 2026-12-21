import 'package:flutter/material.dart';

import '../domain/entities/tour.dart';

class TourCover extends StatelessWidget {
  const TourCover(
      {super.key,
      required this.tour,
      required this.height,
      this.width = double.infinity});

  final Tour tour;
  final double height;
  final double width;

  @override
  Widget build(BuildContext context) {
    final urls = {tour.imageUrl, ...tour.galleryUrls}
        .where((url) => url.isNotEmpty)
        .toList();
    return SizedBox(width: width, height: height, child: _load(urls, 0));
  }

  Widget _load(List<String> urls, int index) {
    if (index == urls.length) {
      return Stack(fit: StackFit.expand, children: [
        Image.asset('assets/images/son-tra-trail.webp',
            fit: BoxFit.cover,
            semanticLabel: 'Ảnh minh họa Sơn Trà',
            errorBuilder: (_, __, ___) =>
                const ColoredBox(color: Color(0xFFDCE8E1))),
        const Positioned(
          bottom: 0,
          left: 0,
          right: 0,
          child: ColoredBox(
            color: Colors.black54,
            child: Text('Ảnh minh họa',
                textAlign: TextAlign.center,
                style: TextStyle(color: Colors.white, fontSize: 10)),
          ),
        ),
      ]);
    }
    return Image.network(urls[index],
        key: ValueKey(urls[index]),
        fit: BoxFit.cover,
        errorBuilder: (_, __, ___) => _load(urls, index + 1));
  }
}
