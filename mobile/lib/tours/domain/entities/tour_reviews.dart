class TourReviews {
  const TourReviews({
    required this.average,
    required this.total,
    required this.breakdown,
    required this.reviews,
  });

  factory TourReviews.fromJson(Map<String, dynamic> json) {
    final breakdown = json['rating_breakdown'];
    return TourReviews(
      average: (json['avg_rating'] as num).toDouble(),
      total: (json['total_reviews'] as num).toInt(),
      breakdown: {
        for (var stars = 1; stars <= 5; stars++)
          stars: breakdown is Map
              ? (breakdown['$stars'] as num?)?.toInt() ?? 0
              : 0,
      },
      reviews: (json['results'] as List)
          .cast<Map<String, dynamic>>()
          .map(TourReview.fromJson)
          .toList(),
    );
  }

  final double average;
  final int total;
  final Map<int, int> breakdown;
  final List<TourReview> reviews;
}

class TourReview {
  const TourReview({
    required this.customerName,
    required this.rating,
    required this.date,
    required this.comment,
  });

  factory TourReview.fromJson(Map<String, dynamic> json) {
    final name = (json['customer_name'] as String?)?.trim() ?? '';
    return TourReview(
      customerName: name.isEmpty ? 'Du khách' : name,
      rating: ((json['tour_rating'] ?? json['rating']) as num).toInt(),
      date: json['created_at'] as String? ?? '',
      comment: (json['comment'] as String?)?.trim() ?? '',
    );
  }

  final String customerName;
  final int rating;
  final String date;
  final String comment;
}
