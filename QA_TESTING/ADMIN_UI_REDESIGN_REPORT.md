# SONTRA RELOOP – Admin UI Redesign Report

## Tổng quan

Đã triển khai lớp giao diện Modern Eco SaaS cho Admin, giữ nguyên API, dữ liệu, route và business logic hiện tại.

## Component mới

- `web/src/components/admin/AdminPageShell.jsx`
  - AdminPageShell
  - AdminPageHeader
- `web/src/components/admin/AdminPrimitives.jsx`
  - AdminStatCard
  - AdminSearchInput
  - AdminStatusBadge
  - AdminEmptyState
  - AdminLoadingState
- `web/src/styles/admin-saas.css`
  - layout max-width 1680px
  - header thống nhất
  - stat card 3 cột responsive
  - search input, status badge, empty/loading state
  - toast inline và table scroll cục bộ

## Module đã chỉnh sửa

- Kiểm duyệt Vendor: KPI 3 cột, search component dùng chung, giữ nguyên filter/table/modal/phê duyệt.
- Duyệt Tour: KPI 3 cột, giữ filter/search/detail modal và các action nghiệp vụ.
- Đối soát & Payout: dùng AdminPageShell/Header, chuẩn hóa spacing và bảng scroll trong container.
- Tin tức, Sự kiện & Sự cố: KPI moderation 3 cột, giữ tabs, search, CRUD và điều phối sự cố.
- Các module Admin còn lại đã sử dụng AdminPageShell/Header từ đợt refactor trước.

## Responsive

- Shell desktop giới hạn 1680px, tránh kéo giãn quá rộng trên 1920px.
- Padding giảm theo viewport.
- KPI chuyển 3 cột → 1 cột trên mobile.
- Modal sử dụng giới hạn viewport với `100dvh`.
- Bảng giữ scroll ở container, không tạo overflow ngang cho toàn trang.

## Dữ liệu và nghiệp vụ

- Không đổi API contract hoặc công thức tài chính.
- Không thêm KPI giả.
- Không tạo giao dịch payout thật.
- Giữ nguyên chế độ mô phỏng payout của backend.
- Thông tin chứng từ quỹ dùng `evidence_url`; không còn thông báo hardcode 100%.
- Empty/loading/error state vẫn dựa trên trạng thái API hiện tại.

## Kiểm thử

- `npm run build`: PASS.
- Các route Admin chính đã smoke test trước đó và trả HTTP 200.
- Frontend regression hiện có: 27/29 PASS; 2 test cũ còn fail ở Admin Reviews và Vendor Flash Sale, không phát sinh từ redesign này.

## Còn tồn tại

- Chưa có screenshot runtime tự động ở đủ 6 viewport vì môi trường chưa có phiên JWT Admin thật cho browser automation.
- Một số bảng nghiệp vụ vẫn cần quyết định thêm cột ẩn/detail drawer sau khi xem dữ liệu thật ở tablet.
- Một số panel cũ trong Fund Allocation/Voucher vẫn còn class màu trực tiếp; có thể tiếp tục chuyển dần sang token chung ở vòng polish tiếp theo.

## Bổ sung – Redesign Đối soát & Payout

- Đã thay hero 8/4 cũ bằng 4 KPI tài chính: doanh thu chờ quyết toán, đối tác chờ thanh toán, quỹ bảo tồn khấu trừ và phí nền tảng.
- Đã thêm breakdown dòng tiền theo các trường backend `gross_amount`, `vendor_net_amount`, `platform_fee`, `conservation_fund`.
- Đã thêm trạng thái payout, tổng đợt hoàn tất và chế độ mô phỏng/thủ công từ capability backend.
- Giữ nguyên tabs Chờ quyết toán, Lịch sử đợt và Yêu cầu hoàn tiền.
- Giữ nguyên xuất CSV, xem chi tiết, tạo lệnh giải ngân bị disable theo capability và xử lý hoàn tiền.
- Empty state có tiêu đề, mô tả theo tab và hướng dẫn lọc/search; không sinh dữ liệu giả.
