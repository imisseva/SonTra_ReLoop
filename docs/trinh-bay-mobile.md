# Trình bày mobile Son Tra ReLoop

> **Thông điệp chính** · Son Tra ReLoop đồng hành với du khách trước, trong và sau chuyến trekking ở Sơn Trà. Du khách đặt tour trước khi đi, kết nối với đoàn trên tuyến và tham gia nhiệm vụ bảo tồn để tích RE-Points.

## Lời mở đầu · 30 giây

“Khi đi trekking, du khách cần biết mình sẽ đi tuyến nào, liên lạc với ai nếu cần hỗ trợ và có thể làm gì để góp phần bảo vệ môi trường. Ứng dụng mobile Son Tra ReLoop gom những việc đó vào một hành trình. Em sẽ demo từ lúc chọn chuyến, đến lúc tham gia đoàn và mở một nhiệm vụ xanh.”

## Ba phần cốt lõi để demo · 3 phút

| Phần | Thao tác trên app | Lời trình bày |
| --- | --- | --- |
| **Trước chuyến đi · Khám phá và đặt tour** | Mở **Khám phá** → chọn một tour → xem tuyến và lịch khởi hành → thêm vào giỏ → mở giỏ hàng. | “Khách chọn lịch và số người, có thể áp voucher hoặc RE-Points khi đủ điều kiện. Backend kiểm tra giá và chỗ trống tại thời điểm đặt. App hỗ trợ VietQR qua PayOS và VNPay Sandbox.” |
| **Trong chuyến đi · Quản lý đoàn và hỗ trợ** | Mở **Đoàn của tôi** với chuyến đã đặt sẵn → xem thông tin đoàn, bản đồ và mục liên lạc. Nếu có tài khoản hướng dẫn viên, mở một chuyến được phân công để cho xem màn điểm danh. | “Hướng dẫn viên điểm danh lúc xuất phát, tại checkpoint và khi về. Khách có thể chủ động chia sẻ GPS hoặc gửi SOS trong chuyến. Ứng dụng dùng dữ liệu vị trí còn mới để cảnh báo hướng dẫn viên khi có thiết bị ở xa nhóm.” |
| **Tham gia bảo tồn · Nhiệm vụ xanh** | Mở **Nhiệm vụ** → chọn một nhiệm vụ tại checkpoint → mở màn chụp ảnh và ghi nhận GPS → chuyển sang **Đổi thưởng** để minh họa. | “Khách gửi ảnh minh chứng và vị trí cho nhiệm vụ tại checkpoint. Sau khi hệ thống xác thực, khách nhận RE-Points và có thể dùng điểm để đổi ưu đãi.” |

**Chuyển đoạn khi demo** · “Đặt tour giúp khách lên kế hoạch. Khi ra thực địa, quản lý đoàn và nhiệm vụ xanh là hai phần cho thấy vì sao dự án cần một ứng dụng mobile.”

## Ai dùng app · 30 giây

- **Du khách** khám phá, đặt tour, tham gia đoàn, làm nhiệm vụ và đổi thưởng.
- **Hướng dẫn viên** xem chuyến được phân công, quản lý danh sách thành viên, điểm danh và tiếp nhận yêu cầu hỗ trợ.
- **Đơn vị lữ hành (Vendor)** quản lý trải nghiệm, tuyến và checkpoint, lịch khởi hành, đơn đặt và doanh thu.

“Cùng một APK, app mở giao diện tương ứng với vai trò backend trả về sau khi đăng nhập.”

## Kiến trúc và điểm kỹ thuật · 45 giây

**Flutter/Dart trên Android → REST API qua HTTPS → Django REST Framework trên Railway → PostgreSQL**

- **Đăng nhập và phiên làm việc.** Mobile hỗ trợ Google và Facebook. Với Google, app lấy ID token qua SDK rồi gửi Django xác thực và cấp phiên của hệ thống. API client dùng access token và thử làm mới phiên khi nhận mã `401`.
- **Đặt tour.** Mobile gửi lịch, số khách và ưu đãi đã chọn đến API. Backend kiểm tra lại thông tin, tính số tiền và tạo đơn. App cập nhật kết quả dựa trên trạng thái thanh toán mà hệ thống xác nhận.
- **Dữ liệu thực địa.** App dùng GPS và camera để lấy dữ liệu trên thiết bị. Một số thao tác như điểm danh được lưu vào hàng đợi khi mất mạng và đồng bộ lại với cùng mã yêu cầu để tránh ghi trùng.

## Câu hỏi thường gặp

**Vì sao làm mobile khi đã có web?**  
Mobile theo người dùng đến thực địa. GPS, camera, điểm danh tại checkpoint và liên lạc với hướng dẫn viên là các thao tác cần thực hiện ngay trên tuyến. Web có thể phục vụ thêm các công việc quản lý và theo dõi trên màn hình lớn.

**Nếu lên tuyến mà mất mạng thì sao?**  
Dữ liệu chuyến đã tải có thể xem lại trong 24 giờ. Điểm danh có thể chờ đồng bộ. Bản đồ nền cần mạng, còn SOS chỉ được báo đã gửi khi server xác nhận. App cung cấp thao tác gọi hướng dẫn viên khi không gửi được.

**App có theo dõi GPS khi đóng ứng dụng không?**  
Khách phải bật chia sẻ. App cập nhật GPS khi màn hình chuyến đang mở và ứng dụng ở tiền cảnh. Vị trí quá cũ hoặc sai số lớn được loại khỏi tính cảnh báo tách đoàn.

**Nếu hai khách cùng đặt chỗ cuối hoặc số tiền trên app đã cũ thì sao?**  
Backend kiểm tra lại chỗ trống và giá khi đặt. Đơn chờ thanh toán giữ chỗ có thời hạn, sau đó chỗ được giải phóng theo luồng xử lý hết hạn của backend.

**Tại sao bấm Google có thể vào thẳng?**  
SDK có thể dùng lại tài khoản Google đang lưu trên thiết bị. Có thể đối chiếu email trong **Hồ sơ** để xác nhận tài khoản đã đăng nhập. Ảnh đại diện hiển thị theo hồ sơ đã lưu trên hệ thống.

## Lời kết · 15 giây

“Phần mobile đưa khách từ khâu đặt tour đến lúc tham gia đoàn và làm nhiệm vụ bảo tồn. Giá trị khác biệt nằm ở việc kết hợp quản lý chuyến đi tại thực địa với cơ chế RE-Points để khuyến khích khách tham gia bảo vệ Sơn Trà.”

## Chuẩn bị trước buổi demo

- Cài [APK Android có logo Sơn Trà](../mobile/build/app/outputs/flutter-apk/SonTra-ReLoop-Railway-logo.apk). Mở thử bằng mạng sẽ dùng khi trình bày và kiểm tra đúng tài khoản demo.
- Chuẩn bị một tour có lịch còn chỗ, một chuyến đã đặt để mở **Đoàn của tôi**, và một nhiệm vụ có sẵn để vào đến màn hình xác thực. Nếu demo hướng dẫn viên, dùng tài khoản đã có chuyến được phân công.
- Dừng ở màn xác nhận thanh toán hoặc dùng dữ liệu thử đã chuẩn bị. Chỉ minh họa màn SOS và màn gửi minh chứng nếu đang trình bày trên môi trường Railway có dữ liệu thật.
- Lưu sẵn ảnh màn hình của giỏ tour, bản đồ đoàn và nhiệm vụ xanh để trình bày tiếp nếu Wi-Fi phòng gặp sự cố.

**Tài liệu trong dự án** · [Kiến trúc hệ thống](../README.md) · [Luồng dẫn đoàn và giới hạn GPS](mobile-guide.md) · [Cấu hình và chạy mobile](../mobile/README.md)
