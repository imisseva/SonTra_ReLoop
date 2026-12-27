import 'package:flutter/foundation.dart';

class Appconfig {
  static const googleServerClientId =
      String.fromEnvironment('GOOGLE_CLIENT_ID');
  static const facebookAppId = String.fromEnvironment('FACEBOOK_APP_ID',
      defaultValue: '1741111640521083');
  static const _apiOrigin = String.fromEnvironment('API_BASE_URL');
  static const _debugHosts = {'10.0.2.2', 'localhost', '127.0.0.1'};

  static bool allowsLocalHttp(Uri uri) =>
      kDebugMode && uri.scheme == 'http' && _debugHosts.contains(uri.host);

  static String get baseUrl {
    final value =
        _apiOrigin.isEmpty && kDebugMode ? 'http://10.0.2.2:8000' : _apiOrigin;
    final uri = Uri.tryParse(value);
    if (uri == null ||
        uri.host.isEmpty ||
        uri.userInfo.isNotEmpty ||
        uri.hasQuery ||
        uri.hasFragment ||
        (uri.path.isNotEmpty && uri.path != '/') ||
        (uri.scheme != 'https' && !allowsLocalHttp(uri))) {
      throw StateError(
          'Cấu hình API_BASE_URL phải là một origin HTTPS hợp lệ.');
    }
    return uri.origin;
  }

  static String get apiBaseUrl => '$baseUrl/api/v1';
  static String get accountsBaseUrl => '$apiBaseUrl/accounts';
  static String get toursBaseUrl => '$apiBaseUrl/tours';
  static String get ordersBaseUrl => '$apiBaseUrl/orders';
  static String get paymentsBaseUrl => '$apiBaseUrl/payments';
  static String get challengingBaseUrl => '$apiBaseUrl/challenging';
  static String get gamificationBaseUrl => '$apiBaseUrl/gamification';
  static String get flashSalesBaseUrl => '$apiBaseUrl/flash-sales';
  static String get activeFlashSaleUrl => '$flashSalesBaseUrl/active-session/';
  static String get rewardsUrl => '$gamificationBaseUrl/rewards/';
  static String get statsUrl => '$gamificationBaseUrl/stats/';
  static String get vouchersUrl => '$gamificationBaseUrl/my-vouchers/';
  static String get bookingUrl => '$ordersBaseUrl/booking/';
  static String get cartQuoteUrl => '$ordersBaseUrl/cart-quote/';
  static String get cartCheckoutUrl => '$ordersBaseUrl/cart-checkout/';
  static String get myBookingsUrl => '$ordersBaseUrl/my-bookings/';
  static String refundRequestUrl(int id) =>
      '$toursBaseUrl/my-bookings/$id/refund-request/';
  static String get chatbotBaseUrl => '$apiBaseUrl/cms-chatbot/agent';
  static String get communityPostsUrl =>
      '$apiBaseUrl/cms-chatbot/community/posts/';
  static String get notificationsUrl =>
      '$apiBaseUrl/cms-chatbot/community/notifications/';
  static String get notificationsMarkReadUrl =>
      '$apiBaseUrl/cms-chatbot/community/notifications/mark-read/';
  static String get chatbotChatUrl => '$chatbotBaseUrl/chat/';
  static String get chatbotHistoryUrl => '$chatbotBaseUrl/history/';
  // payOS credentials are managed in backend/.env. The app calls our backend.
  static String get payosCreateUrl => '$paymentsBaseUrl/payos/create-link/';
  static String get payosCancelUrl => '$paymentsBaseUrl/payos/cancel-link/';
  static String get vnpayCreateUrl => '$paymentsBaseUrl/vnpay/create-payment/';
  static String get vnpayCancelUrl => '$paymentsBaseUrl/vnpay/cancel/';
  static String get vnpayReturnUrl => '$paymentsBaseUrl/vnpay/return/';
  static String get vnpayCallbackOrigin {
    const configured = String.fromEnvironment('VNPAY_RETURN_ORIGIN');
    if (configured.isNotEmpty) return configured;
    return kDebugMode ? 'http://localhost:5173' : baseUrl;
  }

  static String vnpayStatusUrl(int id) => '$paymentsBaseUrl/vnpay/status/$id/';
  static String scheduleChatUrl(int id) => '$toursBaseUrl/field/$id/chat/';
  static String payosStatusUrl(int code) =>
      '$paymentsBaseUrl/payos/check-status/$code/';

  static String get loginUrl => '$accountsBaseUrl/login/';
  static String get forgotPasswordUrl => '$accountsBaseUrl/forgot-password/';
  static String get registerUrl => '$accountsBaseUrl/register/';
  static String get profileUrl => '$accountsBaseUrl/me/';
  static String get googleLoginUrl => '$accountsBaseUrl/google/';
  static String get facebookLoginUrl => '$accountsBaseUrl/facebook/';
}
