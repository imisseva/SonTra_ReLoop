# Báo cáo khắc phục audit mobile Sơn Trà ReLoop

Ngày cập nhật 24/12/2026. Báo cáo đối chiếu 17 phát hiện trong `MOBILE_SECURITY_AND_NPLUS1_AUDIT.md` ngày 23/12/2026.

Mã sửa nằm trên nhánh `fix_mobierror`, gồm commit `206dc57` cho bản sửa audit và `f5a9ad3` cho phần tải sẵn Facebook SDK trên Flutter Web.

## Hiệu năng và truy cập mạng

| Mục trong audit | Thay đổi |
| --- | --- |
| 1. N+1 khi tải dashboard hướng dẫn viên | API `guide/schedules/` trả kèm ảnh bìa, thư viện ảnh và checkpoint đầu tiên. Dashboard dùng dữ liệu từ danh sách lịch trình. Django gom số liệu điểm danh theo lịch bằng truy vấn tổng hợp. [API lịch trình](../backend/apps/tours/views/tour_views.py) · [Tổng hợp điểm danh](../backend/apps/tours/services/guide_trip_service.py) · [Dashboard Guide](../mobile/lib/guide/pages/guide_dashboard_page.dart) |
| 2. Reverse geocoding xếp hàng lâu và xóa toàn bộ cache | Dùng lại HTTP client, gộp request đang chờ cho cùng tọa độ và giữ cache LRU tối đa 200 mục. Trình chọn điểm bản đồ debounce 450 ms. Các request riêng biệt tới dịch vụ cách nhau tối thiểu 1,1 giây. [Tra cứu địa điểm](../mobile/lib/vendor/data/map_place_repository.dart) · [Trình chọn điểm](../mobile/lib/vendor/pages/checkpoint_map_picker.dart) |
| 3. Polling khi ứng dụng chạy nền | Vendor Chat và thông báo Vendor kiểm tra trạng thái foreground và màn hình hiện tại trước khi poll. Màn chat lịch trình có cùng điều kiện. Timer được hủy khi đóng màn hình. [Vendor Portal](../mobile/lib/vendor/pages/vendor_portal_page.dart) · [Schedule Chat](../mobile/lib/guide/pages/schedule_chat_page.dart) |
| 4. Rò rỉ HTTP client và mất connection pool | Các repository API của ứng dụng dùng chung HTTP client. Danh sách nhiệm vụ và dữ liệu trang chủ lấy kết nối từ lớp này. [HTTP client](../mobile/lib/core/network/api_client.dart) · [Nhiệm vụ](../mobile/lib/missions/data/mission_repository.dart) · [Dữ liệu trang chủ](../mobile/lib/dashboard/data/user_home_data.dart) |
| 5. Dashboard tải lặp và thiếu timeout | Gộp lần refresh dashboard nếu lần trước vẫn đang chạy. Dùng ảnh bìa từ API chuyến đi và đặt timeout 15 giây cho danh sách nhiệm vụ. [Dashboard](../mobile/lib/dashboard/pages/dashboard.dart) · [API chuyến đi](../backend/apps/tours/views/field_views.py) |

## Bảo mật và vệ sinh mã nguồn

| Mục trong audit | Thay đổi và tình trạng |
| --- | --- |
| 1. Android cho phép HTTP cleartext | Android chặn cleartext mặc định. Bản debug cho phép HTTP tới `10.0.2.2`, `localhost` và `127.0.0.1`. Cấu hình API của bản release yêu cầu HTTPS. [Manifest](../mobile/android/app/src/main/AndroidManifest.xml) · [Ngoại lệ debug](../mobile/android/app/src/debug/res/xml/network_security_config.xml) · [Cấu hình API](../mobile/lib/core/constants/app_config.dart) |
| 2. Ghi nhớ mật khẩu gốc | Tính năng ghi nhớ đăng nhập lưu refresh token trong Flutter Secure Storage. Ứng dụng xóa các khóa lưu thông tin đăng nhập đời cũ và làm mới phiên khi khôi phục. [RememberedLoginService](../mobile/lib/auth/data/services/remembered_login_service.dart) |
| 3. Cache và hàng đợi offline chứa dữ liệu cá nhân | Chuyển cache chuyến đi, hàng đợi thao tác, phiên chat và trạng thái đọc sang vùng lưu trữ bảo mật. Android tắt backup dữ liệu ứng dụng. [PrivateCache](../mobile/lib/core/storage/private_cache.dart) · [TripRepository](../mobile/lib/guide/data/trip_repository.dart) · [Manifest](../mobile/android/app/src/main/AndroidManifest.xml) |
| 4. Token cũ và cơ chế làm mới phiên rời rạc | HTTP client dùng token của phiên hiện tại khi gửi request. Nhiều request gặp `401` dùng chung một lần làm mới. Client gửi lại request một lần sau khi có token mới. Khi phiên hết hạn, ứng dụng xóa phiên và mở lại màn đăng nhập. [ApiClient](../mobile/lib/core/network/api_client.dart) · [Điều hướng phiên](../mobile/lib/main.dart) |
| 5. OAuth token hardcode | Android đọc `FACEBOOK_CLIENT_TOKEN` từ `local.properties` hoặc biến môi trường khi build. Flutter đọc `GOOGLE_CLIENT_ID` từ cấu hình build. App ID Facebook công khai là `1741111640521083`, còn App Secret nằm trong file môi trường của Django. Cấu hình local nằm ngoài Git. [Gradle](../mobile/android/app/build.gradle.kts) · [Cấu hình Flutter](../mobile/lib/core/constants/app_config.dart) |
| 6. WebView VNPay điều hướng quá rộng | Giới hạn cổng thanh toán theo danh sách host HTTPS của VNPay. Kiểm tra origin, đường dẫn callback và mã giao dịch. Android WebView chặn nội dung trộn, truy cập file và content. JavaScript vẫn phục vụ trang thanh toán của VNPay. [VNPayPaymentPage](../mobile/lib/booking/pages/vnpay_payment_page.dart) |
| 7. Kiểm tra vai trò và định danh người dùng | Phiên yêu cầu ID hoặc email hợp lệ. Phần điều hướng dùng role do backend trả về. Các endpoint lịch trình Guide yêu cầu quyền Guide. Các endpoint Vendor liên quan kiểm tra quyền hoặc đối chiếu vendor sở hữu dữ liệu ở backend. [AuthSession](../mobile/lib/auth/data/services/auth_session.dart) · [API Guide](../backend/apps/tours/views/tour_views.py) · [API Vendor](../backend/apps/vendors/views/vendor_views.py) |
| 8. TLS certificate pinning | HTTP client native hỗ trợ nạp bộ chứng chỉ tin cậy riêng qua `API_TRUSTED_CERTIFICATES`. Kiểm thử cục bộ đã xác nhận client chấp nhận chứng chỉ trong bộ cấu hình và từ chối chứng chỉ còn lại. **Bản production vẫn cần bộ chứng chỉ hiện tại và dự phòng của API, rồi kiểm thử kết nối trên bản release.** [TLS transport](../mobile/lib/core/network/api_transport_io.dart) · [Hướng dẫn build](../mobile/README.md) |
| 9. Đồng ý chia sẻ GPS bị gán cứng | Luồng gửi vị trí dùng trạng thái đồng ý của người dùng trong phiên hiện tại. Vị trí định kỳ chỉ được gửi khi đang chia sẻ, ứng dụng ở foreground và màn hình chuyến đi đang hiển thị. [TripDetailPage](../mobile/lib/guide/pages/trip_detail_page.dart) · [TripRepository](../mobile/lib/guide/data/trip_repository.dart) |
| 10. Lỗi quyền truy cập và lỗi kỹ thuật trên UI | Xử lý `401` qua cơ chế phiên. Dashboard và Vendor Portal hiển thị thông báo phù hợp khi thiếu quyền hoặc tải dữ liệu thất bại. [Dashboard](../mobile/lib/dashboard/pages/dashboard.dart) · [Vendor Portal](../mobile/lib/vendor/pages/vendor_portal_page.dart) |
| 11. URL ảnh HTTP | Chuẩn hóa URL ảnh bằng bộ xử lý chung. URL HTTP bên ngoài bị loại bỏ, với ngoại lệ localhost trong debug. Các màn hình ảnh đại diện, chat, cộng đồng, tour và flash sale dùng bộ xử lý này. [Media URL](../mobile/lib/core/utils/media_url.dart) |
| 12. Template Flutter mặc định | Xóa màn hình đếm số mẫu. `main.dart` giữ cấu hình app, điều hướng khi phiên hết hạn và khởi động chuyển dữ liệu sang vùng lưu trữ bảo mật. [main.dart](../mobile/lib/main.dart) |

## Đăng nhập Facebook

- Web và Flutter gửi token của người dùng tới cùng endpoint `POST /api/v1/accounts/facebook/`. Django kiểm tra token thuộc App ID đã cấu hình, đối chiếu người dùng với hồ sơ từ Meta và tạo phiên SonTra ReLoop. Flutter Web tải sẵn SDK trên màn đăng nhập và đăng ký. [Web Auth Service](../web/src/features/auth/api/authService.js) · [Flutter Social Auth](../mobile/lib/auth/data/services/social_auth_service.dart) · [Django OAuth](../backend/apps/accounts/services/oauth_service.py)
- Meta đã chấp nhận App Secret của app `1741111640521083` khi cấp app access token. Django tải được cấu hình local và trả `400` khi nhận token người dùng không hợp lệ. Phép thử này xác nhận bước cấu hình backend và nhánh từ chối token.
- Nên đổi App Secret trước khi triển khai production vì giá trị cũ đã được gửi trong cuộc trò chuyện. Cập nhật giá trị mới trong biến môi trường của Django sau khi đổi.
- Meta hiện chỉ liệt kê nền tảng Web cho app này. Để xác nhận đăng nhập thật trên Android, đăng ký package `com.example.son_tra_trail_quest` và key hash của bản Android trong Meta, lưu `FACEBOOK_CLIENT_TOKEN` vào `mobile/android/local.properties`, build lại APK rồi đăng nhập với tài khoản kiểm thử. [Hướng dẫn cấu hình](../mobile/README.md)

## Kiểm thử và phần còn lại

- Lần chạy kiểm tra ngày 24/12/2026 có `flutter analyze` sạch, 156 test Flutter, 52 test web và 51 test backend thuộc nhóm tài khoản và xác thực hiện trường đi qua.
- Kiểm thử SQL trên snapshot commit `206dc57` cho kết quả cố định khi tăng từ 1 lên 4 chuyến. Endpoint của Guide chạy 2 truy vấn và endpoint của khách chạy 1 truy vấn. Phép đo dùng cơ sở dữ liệu kiểm thử cục bộ.
- APK debug được build và cài lên emulator, mở được màn đăng nhập và hiển thị thông báo khi cấu hình Facebook Android còn thiếu. Flutter Web build thành công. Build Web báo cảnh báo tương thích Wasm từ `geolocator_web`.
- Hai bước còn lại để chốt nghiệm thu là kiểm thử Facebook bằng tài khoản thật sau khi Android có cấu hình Meta, và kiểm thử TLS pinning bằng chứng chỉ thật của API production.
