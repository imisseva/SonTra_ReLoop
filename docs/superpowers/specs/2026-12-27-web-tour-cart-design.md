# Thiết kế Giỏ hàng Tour trên Web (Cách A: Topbar + Cart Drawer)

**Ngày:** 2026-12-27
**Phạm vi:** Web (`/dashboard/*`) + Backend (`orders` / `tours`)

## 1. Mục tiêu & Ranh giới
- **Mục tiêu:** Cho phép du khách trên Web gom nhiều tour / nhiều lịch khởi hành vào giỏ hàng rồi thanh toán **1 lần duy nhất** qua PayOS VietQR, VNPay Sandbox hoặc PayPal Sandbox.
- **Không làm trong đợt này (Non-goals):**
  - Chưa làm cho Mobile (Flutter).
  - Không tạo bảng giỏ hàng mới trong Database (`localStorage` theo user trên trình duyệt).
  - Không hỗ trợ đặt cọc (`pay_deposit`) khi thanh toán theo giỏ (giỏ hàng thu 100%; đặt lẻ 1 tour vẫn giữ nguyên nút "Xác nhận & Thanh toán" và đặt cọc như cũ).

## 2. Phương án đã chọn
- **Giao diện (Cách A):** Đặt nút **icon Giỏ hàng + badge đếm số lượng** trên thanh Header (`sr-topbar-right`) của `UserDashboardLayout.jsx` để mở **Cart Drawer** trượt từ bên phải. Ở trang chi tiết/đặt tour (`TrekkingFigmaPage.jsx`), thêm nút **"Thêm vào giỏ"** cạnh nút **"Xác nhận & Thanh toán"**.
  - *Lý do:* Sidebar trái đã có 9 mục; đặt ở Header + Drawer giúp thêm/xem/thanh toán liền mạch từ mọi trang `/dashboard/*` mà không đổi trang.
- **Lưu trữ:** `localStorage` gắn theo `user.id` / `user.email` (tránh lẫn giỏ khi đổi tài khoản).
- **Backend:** Giữ nguyên kiến trúc bảng `Orders` → `OrderVendors` → `OrderItems` (`managed = False`). Khi checkout giỏ hàng, tạo **1 `Orders`** tổng và **mỗi `(tour_id, schedule_id)` thành 1 dòng `OrderVendors` riêng** (kèm 1 `OrderItems`).
  - *Lý do:* `get_customer_bookings`, QR check-in, hướng dẫn viên, đánh giá và hoàn tiền từng chuyến (`refund_service`) hiện hoạt động ở cấp `OrderVendors`, nên tách mỗi chuyến 1 `OrderVendors` giúp toàn bộ luồng hậu thanh toán chạy nguyên vẹn.

## 3. Luồng dữ liệu & API Backend
1. **`POST /api/v1/orders/cart-quote/`** (yêu cầu đăng nhập):
   - Nhận `items: [{ tour_id, schedule_id, adults_count, children_count, campaign_item_id? }]`, `voucher_code?` / `platform_voucher_code?`, `use_points_discount?`.
   - Tính lại giá thực tế từ DB (kể cả bậc giá Flash Sale, giá trẻ em, gói gia đình/nhóm), kiểm tra slot còn trống, kiểm tra điều kiện voucher & 200 RE-Points.
   - Trả về `subtotal`, `discount_amount`, `grand_total`, chi tiết từng item (để Cart Drawer luôn hiển thị đúng giá mới nhất trước khi bấm trả tiền).
2. **`POST /api/v1/orders/cart-checkout/`** (yêu cầu đăng nhập):
   - Validate tương tự `TourBookingRequestSerializer` + danh sách `items` (tối thiểu 1 item, không trùng `schedule_id`).
   - Trong `transaction.atomic()`:
     - Gọi `expire_unpaid_bookings()`.
     - Khóa toàn bộ `TourSchedules` và `CampaignItems` theo `id` tăng dần (`select_for_update().order_by('id')`).
     - Kiểm tra chỗ trống, `cutoff_hours`, khai báo sức khỏe (`health_declared`), hạn mức Flash Sale mỗi khách và `expected_total_price` (trả `409 FLASH_SALE_PRICE_CHANGED` nếu giá nhảy bậc).
     - Áp dụng voucher sàn (hoặc voucher riêng nếu mọi item trong giỏ cùng vendor/tour phù hợp) và 200 RE-Points (-40.000đ), phân bổ `platform_discount` theo tỷ lệ `price_vendor_net` xuống từng `OrderVendors` để `LedgerEntries` hạch toán chính xác.
     - Tạo 1 `Orders` (giữ chỗ `hold_minutes` = 15 phút) + N `OrderVendors` + N `OrderItems` + `TourParticipants`.
     - Nếu `payment_method == 'payos'`, tạo 1 link PayOS cho `grand_total`; nếu `vnpay` / `paypal`, trả `order_id` để frontend gọi endpoint tạo phiên thanh toán sẵn có (`/payments/vnpay/create-payment/` hoặc `/payments/paypal/create-order/`).
3. **Hoàn/hủy & đối soát:**
   - Khi khách hủy hoặc hết hạn 15 phút, `booking_expiry` / `payos` / `vnpay` / `paypal` lặp qua toàn bộ `OrderVendors` của `Orders` đó để nhả slot, hoàn voucher và hoàn 200 RE-Points.
   - Khi `Orders` thanh toán thành công, `confirm_transaction_payment` / `confirm_order_payment` duyệt qua từng `OrderVendors` để xác nhận chuyến, gán nhiệm vụ xanh và ghi `LedgerEntries`.

## 4. Thay đổi ở Frontend Web
- **`web/src/context/TourCartContext.jsx` (hoặc hook + context trong `UserDashboardLayout.jsx`):** Quản lý `items`, `addItem`, `updateItemCounts`, `removeItem`, `clearCart`, đồng bộ `localStorage` theo user, mở/đóng Cart Drawer.
- **`web/src/layouts/UserDashboardLayout.jsx`:**
  - Nút icon Giỏ hàng + badge số lượng trên `sr-topbar-right`.
  - Component `TourCartDrawer` + `PayOSPaymentModal` khi checkout bằng PayOS (hoặc redirect VNPay/PayPal).
- **`web/src/features/dashboard/pages/TrekkingFigmaPage.jsx`:**
  - Nút **"Thêm vào giỏ"** ở màn chi tiết tour (và thêm nhanh từ danh sách/Flash Sale nếu chọn lịch mặc định, hoặc từ form chọn lịch/số khách).
- **`web/src/lib/queryInvalidation.js`:** Bổ sung `/orders/cart-checkout` và `vnpay` vào rule làm mới cache `user-bookings`, `public-tours`, `flash-active-session`.

## 5. Kiểm thử tối thiểu
- Backend unit tests cho `cart-quote` và `cart-checkout`: nhiều tour/nhiều vendor trong 1 đơn, phân bổ `platform_discount` + `LedgerEntries`, lỗi 1 tour hết chỗ làm rollback cả giao dịch, xung đột giá Flash Sale (`409`), và nhả chỗ khi hết hạn.
- Frontend check: `npm run build` / kiểm tra tương tác thêm, sửa, xóa giỏ và checkout qua Cart Drawer.
