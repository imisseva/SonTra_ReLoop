# SONTRA RELOOP – Admin UI/UX Refactor Report

## 1. Phạm vi

Đã refactor nền tảng giao diện cho các module Admin theo yêu cầu: shell trang, header, spacing, responsive KPI, sidebar active state, quỹ bảo tồn, toast/modal và vùng bảng.

## 2. Foundation mới

- `web/src/components/admin/AdminPageShell.jsx`
  - `AdminPageShell`: giới hạn chiều rộng 1680px, padding responsive, spacing thống nhất.
  - `AdminPageHeader`: title, subtitle, context/breadcrumb và action buttons thống nhất.
- `web/src/styles/admin-saas.css`
  - Token hóa layout Admin, header, toast, table scroll và responsive breakpoint.

## 3. Module đã chuyển sang Admin Design System

1. Tổng quan.
2. Quỹ bảo tồn.
3. Kiểm duyệt Vendor.
4. Duyệt Tour.
5. Reviews & Chất lượng.
6. Đối soát/Payout.
7. Báo cáo & Thống kê.
8. Nội dung/Sự cố.
9. Chiến dịch & Giờ vàng.
10. Voucher.
11. Nhiệm vụ xanh.
12. Quản lý tài khoản.
13. REloop Assistant.
14. Staff Dashboard được giữ layout nghiệp vụ riêng để không ép vào Admin Dashboard.

## 4. Lỗi đã xử lý

- Loại bỏ sự khác biệt giữa `sr-page`, `m3-app-page` và header tùy biến ở các page Admin chính.
- Mobile tab “Sự cố” đã đọc cả `pathname` và query `tab=incidents` để active đúng khi refresh.
- KPI Reviews, Nhiệm vụ xanh và Voucher chuyển sang `1 / 2 / 4` cột theo breakpoint.
- Toast Campaign/Vendor không còn cố định đè lên topbar; chuyển vào flow của page.
- Modal Vendor giới hạn theo `100dvh`, giảm nguy cơ cắt nội dung trên màn hình nhỏ.
- Vùng bảng Admin có scroll ngang cục bộ và không làm tràn toàn bộ page.
- Dashboard đổi “Nhật ký tuần tra & sự cố” thành “Sự cố mới nhất” vì endpoint hiện tại chỉ trả dữ liệu sự cố.
- Loại bỏ thông báo hardcode “100% lệnh giải ngân kèm chứng từ”. Tỷ lệ hiện được tính từ `evidence_url` thực tế; không có dữ liệu thì hiển thị trạng thái chưa xác thực.
- Không thay đổi API contract, database schema hoặc business logic.

## 5. Quyền và route

- Backend hiện dùng `IsBQL` cho nhiều module Staff/Admin như vendor, tour, sự cố và nhiệm vụ; `IsSystemAdmin` cho payout/allocate và quản lý tài khoản.
- Sidebar tiếp tục ẩn Payout và Quản lý tài khoản với Staff theo quyền backend hiện có.
- Staff Dashboard vẫn là route riêng `/staff/dashboard` với layout nghiệp vụ riêng, không bị ép vào shell Admin.

## 6. Kiểm thử

- `npm run build`: PASS.
- Frontend test: 27/29 PASS.
- 2 test còn FAIL là lỗi có sẵn ngoài phạm vi refactor:
  - `admin-customer-reviews.test.mjs`: không tìm thấy dữ liệu test `Tuyến Bàn Cờ`.
  - `vendor-flash-sale.test.mjs`: modal state test không khớp kỳ vọng.

## 7. API còn thiếu

Backend chưa có endpoint chuỗi thời gian thu/chi quỹ bảo tồn và chưa có trường xác nhận chứng từ theo toàn bộ batch. UI không tạo dữ liệu thay thế; chỉ dùng các trường API hiện có như `allocations`, `allocated_amount` và `evidence_url`.

## 8. Còn tồn tại

- Chưa thực hiện screenshot runtime tự động ở toàn bộ 6 viewport vì môi trường hiện không có phiên JWT Admin hợp lệ cho browser automation.
- Một số nội dung Tailwind cũ trong các panel nghiệp vụ vẫn còn màu/radius riêng; cần tiếp tục chuyển dần sang token nếu muốn đạt 100% đồng nhất.
- Bảng Payout vẫn cần kiểm thử dữ liệu thật ở tablet để quyết định cột nào nên ẩn và cột nào đưa vào detail drawer.
