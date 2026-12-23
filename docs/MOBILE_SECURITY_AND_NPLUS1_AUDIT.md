# Báo cáo Kiểm toán Bảo mật & Hiệu năng (N+1) — Mobile App (`mobile/`)

**Dự án:** SonTra ReLoop (`son_tra_trail_quest` — Flutter)  
**Phạm vi:** Toàn bộ mã nguồn dưới `mobile/lib/`, `mobile/android/`, `mobile/pubspec.yaml`  
**Ngày kiểm tra:** 2026-12-23

---

## Tóm tắt nhanh

| Nhóm vấn đề | Số lượng phát hiện | Mức độ nghiêm trọng cao nhất |
| :--- | :---: | :--- |
| **N+1 & Hiệu năng mạng / Polling** | 5 | Trung bình – Cao (N+1 gọi `getTour` theo danh sách trip; polling 5s không kiểm tra lifecycle) |
| **Bảo mật (Security)** | 12 | **Cao** (`usesCleartextTraffic="true"`, lưu plaintext password, cache dữ liệu nhạy cảm vào `SharedPreferences`, thiếu token refresh đồng bộ, lộ `facebook_client_token`) |

---

## Phần 1: Các lỗi N+1 & Vấn đề Hiệu năng Mạng

### 1. [Cao] N+1 API calls khi tải Dashboard Hướng dẫn viên
- **Vị trí:** [`mobile/lib/guide/pages/guide_dashboard_page.dart`](../mobile/lib/guide/pages/guide_dashboard_page.dart#L95-L102) và [`_ensureTourMeta`](../mobile/lib/guide/pages/guide_dashboard_page.dart#L142-L172)
- **Chi tiết:**
  Sau khi gọi API lấy danh sách lịch trình (`guide/schedules/`), ứng dụng lặp qua `trips.take(8)` (và `nearest`) rồi gọi riêng lẻ `_tourRepository.getTour(tourId)` cho từng `tourId` khác nhau:
  ```dart
  if (widget.guide) {
    final nearest = _pickNearestTrip(trips);
    if (nearest != null) _ensureTourMeta(nearest);
    for (final trip in trips.take(8)) {
      _ensureTourMeta(trip);
    }
  }
  ```
  Điều này tạo ra **1 + N request HTTP** (tối đa 9 request) mỗi lần mở Dashboard Guide chỉ để lấy ảnh cover và tên checkpoint đầu tiên.
- **Khuyến nghị:** API `guide/schedules/` ở backend nên trả kèm sẵn `cover_image_url` (hoặc `images`) và `first_location` cho mỗi lịch trình để mobile hiển thị ngay trong 1 request.

---

### 2. [Trung bình] Reverse-Geocoding xếp hàng tuần tự (`1.1s / request`)
- **Vị trí:** [`mobile/lib/vendor/data/map_place_repository.dart`](../mobile/lib/vendor/data/map_place_repository.dart#L12-L67)
- **Chi tiết:**
  `getPlaceName()` dùng `_queue` tuần tự và ép `Future.delayed(1100ms)` giữa các lần gọi `nominatim.osm.org/reverse`. Nếu UI gọi tra cứu nhiều tọa độ, thời gian chờ tăng tuyến tính `N × 1.1s`. Ngoài ra, khi `_cache.length > 200`, hàm gọi `_cache.clear()` xóa toàn bộ cache thay vì xóa phần tử cũ nhất (LRU).
- **Khuyến nghị:** Dùng cơ chế LRU cache (ví dụ giữ tối đa 200 entries bằng cách xóa entry đầu tiên) và debounce ở UI picker trước khi gọi API.

---

### 3. [Trung bình] HTTP Polling 5 giây liên tục (không kiểm tra Lifecycle ở Vendor Chat)
- **Vị trí:**
  - [`mobile/lib/vendor/pages/vendor_portal_page.dart`](../mobile/lib/vendor/pages/vendor_portal_page.dart#L937) (`VendorTripChatPage`: `Timer.periodic(const Duration(seconds: 5), (_) => _load())`)
  - [`mobile/lib/guide/pages/schedule_chat_page.dart`](../mobile/lib/guide/pages/schedule_chat_page.dart#L40-L45) (`ScheduleChatPage`: `Timer.periodic` 5s)
  - [`mobile/lib/vendor/pages/vendor_portal_page.dart`](../mobile/lib/vendor/pages/vendor_portal_page.dart#L56-L58) (`VendorPortalPage` tab thông báo: `Timer.periodic` 30s)
- **Chi tiết:**
  `VendorTripChatPage` poll API `vendors/inbox/messages/` mỗi 5 giây **không kiểm tra** `AppLifecycleState.resumed` hay `ModalRoute.of(context)?.isCurrent == true`. Khi người dùng đưa app xuống nền hoặc chuyển màn hình khác đè lên, app vẫn tiếp tục bắn request liên tục.
- **Khuyến nghị:** Kiểm tra trạng thái foreground/route hiện tại trước khi poll (như `ScheduleChatPage` đã làm), hoặc nâng cấp lên WebSocket/Push Notification cho chat realtime.

---

### 4. [Trung bình] Rò rỉ `http.Client` & Không tái sử dụng Connection Pool
- **Vị trí:**
  - [`mobile/lib/missions/data/mission_repository.dart`](../mobile/lib/missions/data/mission_repository.dart#L17-L20): `getMissions()` gọi `(_client ?? http.Client()).get(...)` nhưng **không gọi `.close()`** khi `_client == null` -> rò rỉ socket/client mỗi lần tải danh sách nhiệm vụ.
  - [`mobile/lib/dashboard/data/user_home_data.dart`](../mobile/lib/dashboard/data/user_home_data.dart#L106-L189): tạo mới và đóng `http.Client()` ở mỗi lần `fetch()`.
- **Khuyến nghị:** Dùng singleton/shared `http.Client` ở tầng DI hoặc đảm bảo `try { ... } finally { if (_client == null) client.close(); }` ở mọi phương thức.

---

### 5. [Thấp] Tải lại dữ liệu Dashboard & Thiếu Timeout ở một số API
- **Vị trí:**
  - [`mobile/lib/dashboard/pages/dashboard.dart`](../mobile/lib/dashboard/pages/dashboard.dart#L287-L324): `_loadHomeData()` gọi 5 API song song, và `_loadTrips()` có thể gọi thêm 1 request `getTour(featured.tourId)` nếu thiếu `coverImageUrl`.
  - [`mobile/lib/missions/data/mission_repository.dart`](../mobile/lib/missions/data/mission_repository.dart#L17-L20): `getMissions()` **không có `.timeout(...)`**, dễ treo vô hạn khi mạng chập chờn.

---

## Phần 2: Các Lỗ hổng & Rủi ro Bảo mật (All Security Issues)

### Mức độ Cao (High)

#### 1. Bật `usesCleartextTraffic="true"` và mặc định dùng `http://`
- **Vị trí:**
  - [`mobile/android/app/src/main/AndroidManifest.xml`](../mobile/android/app/src/main/AndroidManifest.xml#L10): `android:usesCleartextTraffic="true"`
  - [`mobile/lib/core/constants/app_config.dart`](../mobile/lib/core/constants/app_config.dart#L8-L9): `defaultValue: 'http://$ipAddress:$port'`
- **Rủi ro:** Cho phép toàn bộ lưu lượng HTTP không mã hóa trên Android. JWT `accessToken`, `refreshToken`, mật khẩu đăng nhập/đăng ký, thông tin cá nhân và giao dịch có thể bị nghe lén hoặc tấn công Man-in-the-Middle (MITM).
- **Khuyến nghị:** Tắt `usesCleartextTraffic` ở bản release (dùng `network_security_config.xml` chỉ cho phép `10.0.2.2` / `localhost` ở build debug) và ép sử dụng `https://` qua `--dart-define=API_BASE_URL=https://...` cho staging/production.

#### 2. Lưu mật khẩu gốc (Plaintext Password) trong "Ghi nhớ đăng nhập"
- **Vị trí:** [`mobile/lib/auth/data/services/remembered_login_service.dart`](../mobile/lib/auth/data/services/remembered_login_service.dart#L36-L41)
- **Chi tiết:**
  Dù đã dùng `FlutterSecureStorage`, ứng dụng lại lưu trực tiếp `credentials.password` (mật khẩu gốc của người dùng):
  ```dart
  value: jsonEncode({
    'email': credentials.email.trim(),
    'password': credentials.password,
  })
  ```
- **Rủi ro:** Nếu thiết bị bị root, trích xuất keystore hoặc lộ bản sao lưu, kẻ tấn công có được mật khẩu gốc (dùng được ở cả các dịch vụ khác nếu người dùng dùng chung mật khẩu). Không thể thu hồi từ phía server như token.
- **Khuyến nghị:** Chỉ lưu `refreshToken` (hoặc biometric-protected session token) trong `FlutterSecureStorage` để tự động làm mới phiên, tuyệt đối không lưu mật khẩu gốc.

#### 3. Cache dữ liệu nhạy cảm & hàng đợi offline trong `SharedPreferences` (không mã hóa)
- **Vị trí:**
  - [`mobile/lib/guide/data/trip_repository.dart`](../mobile/lib/guide/data/trip_repository.dart#L73-L143): Lưu `trips`, `detail(id)` (thông tin hành khách, SĐT, lịch trình) và `_queueKey` (hàng đợi điểm danh, sự cố, tọa độ GPS) dưới dạng JSON thuần trong `SharedPreferences` tới 24 giờ.
  - [`mobile/lib/chat/pages/chat_sheet.dart`](../mobile/lib/chat/pages/chat_sheet.dart#L32-L36): Lưu `chat_session_<userId>` trong `SharedPreferences`.
  - [`mobile/lib/dashboard/data/user_home_data.dart`](../mobile/lib/dashboard/data/user_home_data.dart#L94-L98): Lưu trạng thái đã xem chat đoàn kèm `userEmail`.
- **Rủi ro:** `SharedPreferences` lưu dạng XML plaintext trên Android (`shared_prefs/*.xml`), có thể bị đọc bởi thiết bị root hoặc qua ADB backup (`android:allowBackup`).
- **Khuyến nghị:** Chuyển cache dữ liệu cá nhân/hành khách/hàng đợi có chứa PII sang `FlutterSecureStorage` hoặc SQLite mã hóa (SQLCipher), đồng thời cấu hình `android:allowBackup="false"` trong `AndroidManifest.xml`.

#### 4. Thiếu cơ chế Token Refresh thống nhất & Bug giữ token cũ trong `TripRepository`
- **Vị trí:**
  - [`mobile/lib/auth/data/services/auth_session.dart`](../mobile/lib/auth/data/services/auth_session.dart#L5-L61)
  - [`mobile/lib/guide/data/trip_repository.dart`](../mobile/lib/guide/data/trip_repository.dart#L21-L26)
  - [`mobile/lib/vendor/data/vendor_repository_impl.dart`](../mobile/lib/vendor/data/vendor_repository_impl.dart#L13-L37)
- **Chi tiết:**
  - Chỉ `VendorRepositoryImpl` có xử lý `401` + gọi `/accounts/token/refresh/`. Toàn bộ các repository của User & Guide (`BookingRepository`, `TourRepositoryImpl`, `ProfileRepository`, `CommunityRepositoryImpl`, `MissionRepositoryImpl`, `RewardRepository`, `TripRepository`, `ChatRepository`) **không tự refresh token** và **không gọi `AuthSession.clear()` + điều hướng về Login khi gặp `401`**.
  - Đặc biệt, `TripRepository` chụp cứng `_headers = Map<String, String>.from(AuthSession.headers)` ngay lúc khởi tạo instance (`trip_repository.dart:25`). Nếu token hết hạn hoặc thay đổi phiên đăng nhập, instance đó tiếp tục gửi token cũ.
- **Khuyến nghị:** Tạo một HTTP client wrapper dùng chung (interceptor) tự động gắn `AuthSession.headers` tại thời điểm gửi request, tự refresh token khi nhận `401`, và xóa session + đẩy về `LoginPage` nếu refresh thất bại.

#### 5. Hardcode `facebook_client_token` và OAuth Client ID trong mã nguồn
- **Vị trí:**
  - [`mobile/android/app/src/main/res/values/strings.xml`](../mobile/android/app/src/main/res/values/strings.xml#L3-L5): Hardcode `facebook_app_id` và `facebook_client_token`.
  - [`mobile/lib/core/constants/app_config.dart`](../mobile/lib/core/constants/app_config.dart#L5-L6): Hardcode `googleServerClientId`.
- **Rủi ro:** Bất kỳ ai có quyền đọc repo hoặc dịch ngược APK đều lấy được `facebook_client_token` để giả mạo request gọi Facebook Graph API dưới danh nghĩa ứng dụng.
- **Khuyến nghị:** Tách các token/secret khỏi Git, inject lúc build qua Gradle `local.properties` / environment variables / CI secrets.

---

### Mức độ Trung bình (Medium)

#### 6. WebView VNPay bật `JavaScriptMode.unrestricted` & thiếu whitelist domain đích
- **Vị trí:** [`mobile/lib/booking/pages/vnpay_payment_page.dart`](../mobile/lib/booking/pages/vnpay_payment_page.dart#L89-L90) và [`#L166-L195`](../mobile/lib/booking/pages/vnpay_payment_page.dart#L166-L195)
- **Chi tiết:**
  - `callback` cho phép cả `http://` (`!['https', 'http'].contains(callback.scheme)`).
  - `onNavigationRequest` cho phép WebView điều hướng tới **bất kỳ URL `https://` nào** (`uri.scheme == 'https' ? NavigationDecision.navigate : NavigationDecision.prevent`), không giới hạn host thuộc VNPay (`*.vnpayment.vn`) hoặc ngân hàng liên kết, trong khi `JavaScriptMode.unrestricted` đang bật.
- **Khuyến nghị:** Kiểm tra chặt host của `payment_url` (ví dụ chỉ cho phép `sandbox.vnpayment.vn` / `pay.vnpay.vn`), ưu tiên `https` cho callback, và hạn chế điều hướng ra domain lạ.

#### 7. Phụ thuộc kiểm tra Role ở Client khi điều hướng
- **Vị trí:** [`mobile/lib/auth/pages/login.dart`](../mobile/lib/auth/pages/login.dart#L524-L539) và [`mobile/lib/vendor/data/vendor_repository_impl.dart`](../mobile/lib/vendor/data/vendor_repository_impl.dart#L54-L56)
- **Chi tiết:** Client kiểm tra `AuthSession.isGuide`, `AuthSession.isVendor`, `AuthSession.userRole == 'customer'` để chặn/điều hướng màn hình. Ngoài ra trong `AuthSession.start()`, `userId = '${user['id'] ?? user['email']}'` sẽ biến thành chuỗi `'null'` nếu cả 2 trường bị thiếu.
- **Khuyến nghị:** Đây chỉ là lớp bảo vệ UI — bắt buộc backend phải xác thực JWT + role/permission trên mọi API endpoint. Ở client nên validate `user['id']` hoặc `user['email']` khác null trước khi gán `userId`.

#### 8. Thiếu SSL/TLS Certificate Pinning
- **Vị trí:** Toàn bộ các lớp gọi `http` trong `mobile/lib/`.
- **Rủi ro:** Trên môi trường production, nếu thiết bị bị cài CA certificate giả (hoặc người dùng vô tình chấp nhận proxy), ứng dụng không phát hiện được chứng chỉ giả mạo.
- **Khuyến nghị:** Cấu hình Certificate Pinning (qua `SecurityContext` / `HttpClient` custom hoặc `network_security_config.xml` trên Android) cho domain production.

#### 9. Gửi `'consent': true` cứng khi Tracking GPS định kỳ
- **Vị trí:** [`mobile/lib/guide/data/trip_repository.dart`](../mobile/lib/guide/data/trip_repository.dart#L236-L246) và [`mobile/lib/guide/pages/trip_detail_page.dart`](../mobile/lib/guide/pages/trip_detail_page.dart#L381)
- **Chi tiết:** Hàm `position()` luôn gắn cứng `'consent': true` vào payload gửi lên server mỗi 15 giây.
- **Khuyến nghị:** Đảm bảo cờ `consent` phản ánh đúng trạng thái người dùng đã bấm đồng ý chia sẻ vị trí trong phiên hiện tại, tránh ghi nhận sai dữ liệu tuân thủ quyền riêng tư.

#### 10. Nuốt lỗi `401`/`403` âm thầm và hiển thị raw `Exception` lên UI
- **Vị trí:**
  - [`mobile/lib/dashboard/pages/dashboard.dart`](../mobile/lib/dashboard/pages/dashboard.dart#L305-L330): `catch (_) {}` bỏ qua mọi lỗi khi tải trips/chat groups -> khi token hết hạn, người dùng chỉ thấy màn hình trống mà không được nhắc đăng nhập lại.
  - [`mobile/lib/vendor/pages/vendor_portal_page.dart`](../mobile/lib/vendor/pages/vendor_portal_page.dart#L99-L103): gán `_error = '$e'` hiển thị trực tiếp thông báo exception ra màn hình.

---

### Mức độ Thấp / Vệ sinh mã nguồn (Low)

#### 11. Cho phép URL ảnh `http://` (Mixed Content)
- **Vị trí:** [`mobile/lib/core/utils/media_url.dart`](../mobile/lib/core/utils/media_url.dart#L14-L23) và [`mobile/lib/chat/data/chat_repository.dart`](../mobile/lib/chat/data/chat_repository.dart#L55-L58)
- **Chi tiết:** Cho phép và giữ nguyên scheme `http://` cho URL media. Khi chạy bản production (đặc biệt trên iOS ATS), ảnh `http://` sẽ bị chặn hoặc gây cảnh báo Mixed Content.

#### 12. Còn sót code template mặc định trong `main.dart`
- **Vị trí:** [`mobile/lib/main.dart`](../mobile/lib/main.dart#L36-L109) (`MyHomePage`, `_incrementCounter`)
- **Chi tiết:** Code mẫu của Flutter chưa được dọn dẹp, không ảnh hưởng trực tiếp bảo mật nhưng cần xóa để giữ codebase sạch.

---

## Thứ tự ưu tiên khắc phục đề xuất

1. **Khẩn cấp (Trước khi build Release):**
   - Tắt `android:usesCleartextTraffic="true"` cho bản release, ép `https://` ở `Appconfig`.
   - Ngưng lưu `password` gốc trong `RememberedLoginService` (chuyển sang dùng `refreshToken`).
   - Đưa `facebook_client_token` ra khỏi `strings.xml` (inject khi build).
2. **Quan trọng (Sprint kế tiếp):**
   - Tạo HTTP client wrapper dùng chung có auto-refresh token, xử lý `401` tập trung, và sửa lỗi chụp cứng `_headers` trong `TripRepository`.
   - Dời cache PII/hàng đợi offline của `TripRepository` từ `SharedPreferences` sang `FlutterSecureStorage` (và đặt `android:allowBackup="false"`).
   - Loại bỏ N+1 `getTour` trong `GuideDashboardPage` bằng cách trả metadata tour từ API `guide/schedules/`.
   - Thêm kiểm tra lifecycle cho polling 5s trong `VendorTripChatPage` và đóng `http.Client` đúng cách trong `MissionRepositoryImpl`.
3. **Tối ưu & Củng cố:**
   - Siết whitelist domain VNPay trong `VNPayPaymentPage`.
   - Bổ sung SSL Pinning cho domain production và timeout cho `MissionRepositoryImpl.getMissions()`.
