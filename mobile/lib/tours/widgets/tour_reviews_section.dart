import 'package:flutter/material.dart';

import '../data/tour_repository.dart';
import '../domain/entities/tour_reviews.dart';

class TourReviewsSection extends StatefulWidget {
  const TourReviewsSection(
      {super.key, required this.tourId, required this.repository});

  final int tourId;
  final TourRepositoryImpl repository;

  @override
  State<TourReviewsSection> createState() => _TourReviewsSectionState();
}

class _TourReviewsSectionState extends State<TourReviewsSection> {
  late Future<TourReviews> _reviews =
      widget.repository.getTourReviews(widget.tourId);
  int _visible = 3;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return FutureBuilder<TourReviews>(
      future: _reviews,
      builder: (context, snapshot) {
        final data = snapshot.data;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Divider(),
            const SizedBox(height: 12),
            Text(
              'Đánh giá từ du khách${data == null ? '' : ' (${data.total})'}',
              style: theme.textTheme.titleLarge
                  ?.copyWith(fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 12),
            if (snapshot.connectionState != ConnectionState.done)
              const LinearProgressIndicator(semanticsLabel: 'Đang tải đánh giá')
            else if (data == null) ...[
              const Text('Chưa tải được đánh giá.'),
              Align(
                alignment: Alignment.centerLeft,
                child: TextButton(
                  onPressed: () => setState(() {
                    _reviews = widget.repository.getTourReviews(widget.tourId);
                  }),
                  child: const Text('Tải lại đánh giá'),
                ),
              ),
            ] else ...[
              _RatingSummary(data: data),
              if (data.reviews.isEmpty)
                const Padding(
                  padding: EdgeInsets.only(top: 14),
                  child: Text('Chưa có du khách nào đánh giá tour này.'),
                )
              else
                for (final review in data.reviews.take(_visible))
                  _ReviewCard(review: review),
              if (data.reviews.length > _visible)
                OutlinedButton(
                  onPressed: () => setState(() => _visible += 3),
                  child: const Text('Xem thêm đánh giá'),
                ),
            ],
          ],
        );
      },
    );
  }
}

class _RatingSummary extends StatelessWidget {
  const _RatingSummary({required this.data});

  final TourReviews data;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: colors.surface,
        border: Border.all(color: colors.outlineVariant),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: 12,
            runSpacing: 4,
            children: [
              Text('${data.average.toStringAsFixed(1)} / 5',
                  style: theme.textTheme.headlineSmall
                      ?.copyWith(fontWeight: FontWeight.w800)),
              _Stars(rating: data.average),
            ],
          ),
          const SizedBox(height: 12),
          for (var stars = 5; stars >= 1; stars--)
            _RatingRow(
              stars: stars,
              count: data.breakdown[stars] ?? 0,
              total: data.total,
            ),
        ],
      ),
    );
  }
}

class _RatingRow extends StatelessWidget {
  const _RatingRow(
      {required this.stars, required this.count, required this.total});

  final int stars;
  final int count;
  final int total;

  @override
  Widget build(BuildContext context) {
    final fraction = total > 0 ? (count / total).clamp(0.0, 1.0) : 0.0;
    final percent = (fraction * 100).round();
    final colors = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Semantics(
        label: '$stars sao, $count đánh giá, $percent phần trăm',
        excludeSemantics: true,
        child: Row(children: [
          Text('$stars'),
          const Icon(Icons.star_rounded, size: 16, color: Color(0xFF9B6200)),
          const SizedBox(width: 8),
          Expanded(
            child: LinearProgressIndicator(
              value: fraction,
              minHeight: 7,
              borderRadius: BorderRadius.circular(8),
              backgroundColor: colors.surfaceContainerHighest,
              color: colors.primary,
            ),
          ),
          const SizedBox(width: 8),
          SizedBox(
            width: MediaQuery.textScalerOf(context).scale(84),
            child: Text('$count ($percent%)', textAlign: TextAlign.end),
          ),
        ]),
      ),
    );
  }
}

class _Stars extends StatelessWidget {
  const _Stars({required this.rating});

  final double rating;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
        child: Wrap(
          children: [
            for (var star = 1; star <= 5; star++)
              Icon(
                rating >= star
                    ? Icons.star_rounded
                    : rating >= star - 0.5
                        ? Icons.star_half_rounded
                        : Icons.star_outline_rounded,
                color: const Color(0xFF9B6200),
                size: 20,
              ),
          ],
        ),
      );
}

class _ReviewCard extends StatelessWidget {
  const _ReviewCard({required this.review});

  final TourReview review;

  @override
  Widget build(BuildContext context) => Card(
        margin: const EdgeInsets.only(top: 12),
        elevation: 0,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(review.customerName,
                  style: const TextStyle(fontWeight: FontWeight.w800)),
              const SizedBox(height: 4),
              Wrap(
                spacing: 8,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  Semantics(
                    label: '${review.rating} trên 5 sao',
                    child: _Stars(rating: review.rating.toDouble()),
                  ),
                  if (review.date.isNotEmpty) Text(review.date),
                ],
              ),
              if (review.comment.isNotEmpty) ...[
                const SizedBox(height: 8),
                Text(review.comment),
              ],
            ],
          ),
        ),
      );
}
