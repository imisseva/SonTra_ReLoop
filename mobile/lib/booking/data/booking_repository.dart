import 'dart:convert';

import 'package:http/http.dart' as http;

import '../../auth/data/services/auth_session.dart';
import '../../core/constants/app_config.dart';
import '../../core/network/api_client.dart';
import '../domain/entities/booking.dart';

class BookingRepository {
  const BookingRepository({http.Client? client}) : _client = client;

  final http.Client? _client;

  Future<Map<String, dynamic>> quoteBooking({
    required int tourId,
    required String scheduleId,
    required int adults,
    required int children,
    required String voucherCode,
    int? campaignItemId,
  }) =>
      _postData('${Appconfig.bookingUrl}quote/', {
        'tour_id': tourId,
        'schedule_id': scheduleId,
        'adults_count': adults,
        'children_count': children,
        'voucher_code': voucherCode.trim(),
        if (campaignItemId != null) 'campaign_item_id': campaignItemId,
      });

  Future<BookingResult> createBooking(BookingRequest request) async {
    final post = ApiClient.using(_client).post;
    final response = await post(Uri.parse(Appconfig.bookingUrl),
        headers: AuthSession.headers,
        body: jsonEncode({
          'tour_id': request.tourId,
          'health_declared': request.healthDeclared,
          if (request.voucherCode?.trim().isNotEmpty ?? false)
            'voucher_code': request.voucherCode!.trim(),
          if (request.campaignItemId != null)
            'campaign_item_id': request.campaignItemId,
          'schedule_id': request.scheduleId,
          'adults_count': request.adults,
          'children_count': request.children,
          'customer_name': request.name,
          'customer_phone': request.phone,
          'customer_email': request.email,
          'pickup_location': request.pickupLocation,
          'payment_method': request.payment.name,
        })).timeout(const Duration(seconds: 30));
    _check(response);
    return BookingResult.fromJson(_data(response),
        scheduleId: int.tryParse(request.scheduleId) ?? 0);
  }

  Future<Map<String, dynamic>> createPaymentLink(int orderId) async {
    final post = ApiClient.using(_client).post;
    final response = await post(Uri.parse(Appconfig.payosCreateUrl),
            headers: AuthSession.headers,
            body: jsonEncode({'order_id': orderId}))
        .timeout(const Duration(seconds: 30));
    _check(response);
    final body = Map<String, dynamic>.from(
        jsonDecode(utf8.decode(response.bodyBytes)) as Map);
    return Map<String, dynamic>.from(body['data'] as Map);
  }

  Future<String> checkPayment(int orderCode) async {
    final get = ApiClient.using(_client).get;
    final response = await get(Uri.parse(Appconfig.payosStatusUrl(orderCode)),
            headers: AuthSession.headers)
        .timeout(const Duration(seconds: 15));
    _check(response);
    final body = Map<String, dynamic>.from(
        jsonDecode(utf8.decode(response.bodyBytes)) as Map);
    return '${body['payment_status'] ?? 'PENDING'}';
  }

  Future<Map<String, dynamic>> vnpayStatus(int orderId) async {
    final get = ApiClient.using(_client).get;
    final response = await get(Uri.parse(Appconfig.vnpayStatusUrl(orderId)),
            headers: AuthSession.headers)
        .timeout(const Duration(seconds: 15));
    return _data(response);
  }

  Future<Map<String, dynamic>> createVNPay(int orderId) =>
      _postData(Appconfig.vnpayCreateUrl, {'order_id': orderId});

  Future<Map<String, dynamic>> confirmVNPay(Map<String, String> params) =>
      _postData(Appconfig.vnpayReturnUrl, params);

  Future<Map<String, dynamic>> cancelVNPay(int orderId) =>
      _postData(Appconfig.vnpayCancelUrl, {'order_id': orderId});

  Future<Map<String, dynamic>> quoteCart({
    required List<Map<String, dynamic>> items,
    String voucherCode = '',
    bool usePointsDiscount = false,
  }) =>
      _postData(Appconfig.cartQuoteUrl, {
        'items': items,
        'voucher_code': voucherCode.trim(),
        'use_points_discount': usePointsDiscount,
      });

  Future<BookingResult> checkoutCart({
    required List<Map<String, dynamic>> items,
    required String name,
    required String phone,
    required String email,
    required String pickupLocation,
    required BookingPayment payment,
    required bool healthDeclared,
    String voucherCode = '',
    bool usePointsDiscount = false,
    int? expectedTotalPrice,
  }) async {
    final post = ApiClient.using(_client).post;
    final response = await post(
      Uri.parse(Appconfig.cartCheckoutUrl),
      headers: AuthSession.headers,
      body: jsonEncode({
        'items': items,
        'customer_name': name,
        'customer_phone': phone,
        'customer_email': email,
        'pickup_location': pickupLocation,
        'payment_method': payment.name,
        'health_declared': healthDeclared,
        if (voucherCode.trim().isNotEmpty) 'voucher_code': voucherCode.trim(),
        'use_points_discount': usePointsDiscount,
        if (expectedTotalPrice != null)
          'expected_total_price': expectedTotalPrice,
      }),
    ).timeout(const Duration(seconds: 30));
    _check(response);
    return BookingResult.fromJson(_data(response));
  }

  Future<void> cancelPayOS(int orderCode,
      {String reason = 'Khách hủy thanh toán'}) async {
    final post = ApiClient.using(_client).post;
    final response = await post(
      Uri.parse(Appconfig.payosCancelUrl),
      headers: AuthSession.headers,
      body: jsonEncode({'order_code': orderCode, 'reason': reason}),
    ).timeout(const Duration(seconds: 15));
    _check(response);
  }

  Future<Map<String, dynamic>> _postData(
      String url, Map<String, dynamic> body) async {
    final post = ApiClient.using(_client).post;
    final response = await post(Uri.parse(url),
            headers: AuthSession.headers, body: jsonEncode(body))
        .timeout(const Duration(seconds: 20));
    return _data(response);
  }

  Map<String, dynamic> _data(http.Response response) {
    _check(response);
    final body = jsonDecode(utf8.decode(response.bodyBytes)) as Map;
    return Map<String, dynamic>.from(body['data'] as Map);
  }

  void _check(http.Response response) {
    if (response.statusCode < 200 || response.statusCode >= 300) {
      dynamic body;
      try {
        body = jsonDecode(utf8.decode(response.bodyBytes));
      } on FormatException {
        throw Exception(
            'Máy chủ đang gặp sự cố (${response.statusCode}). Vui lòng thử lại.');
      }
      final nested = body is Map ? body['error'] : null;
      final message = body is Map
          ? body['message'] ??
              body['detail'] ??
              (nested is Map ? nested['detail'] : null)
          : null;
      throw Exception(
          message ?? 'Không thể xử lý yêu cầu (${response.statusCode}).');
    }
  }
}
