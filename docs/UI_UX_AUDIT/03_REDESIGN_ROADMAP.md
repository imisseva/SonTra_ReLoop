# 03. LỘ TRÌNH REDESIGN THEO GIAI ĐOẠN – SONTRA RELOOP (USER ROLE)

> **Mục tiêu:** Chuẩn hóa toàn bộ Role User sang **Design System v3 (`#356B55`, `Inter`, `12px+`)** mà **không làm hỏng nghiệp vụ, API, WebSocket, thanh toán hay ảnh hưởng Admin/Staff/Vendor**.  
> **Tổng thời lượng dự kiến:** `9 – 14 ngày công` (chia 5 giai đoạn độc lập, dễ review & rollback).

---

## Tổng quan 5 giai đoạn

```mermaid
flowchart LR
  P0["Phase 0: Foundation & Tokens (1-2d)"] --> P1["Phase 1: Critical & Legacy Figma (2-3d)"]
  P1 --> P2["Phase 2: Core Booking Journey (3-4d)"]
  P2 --> P3["Phase 3: Engagement & Modals (2-3d)"]
  P3 --> P4["Phase 4: Cleanup & QA (1-2d)"]
```

---

## Phase 0 — Nền tảng Design Tokens & Component dùng chung (`1 – 2 ngày`)

**Mục tiêu:** Xây dựng "khung xương" chuẩn trước khi động vào từng trang để tránh sửa chắp vá lặp lại.

- **Component dùng chung cần chuẩn hóa trước:**
  1. Cập nhật token màu/radius/shadow/font (`#356B55`, `#F7F8F5`, `#E5EAE5`, `#26352E`, `#5E6B64`, `Inter`) trong lớp CSS User (`user-saas.css`).
  2. Chuẩn hóa **`PageHeader`** (đảm bảo render đúng 1 `<h1>` ngữ nghĩa).
  3. Tạo/chuẩn hóa **`ModalShell`** (bo `16px`, overlay chuẩn, scroll lock, `Esc` đóng) để thay 7 modal hardcode.
  4. Tạo/chuẩn hóa **`EmptyState`**, **`LoadingSkeleton`** (có shimmer), **`ErrorState`** và cơ chế **`Toast`** (loại bỏ `alert()`).
  5. Cập nhật **`UserDashboardLayout.jsx`**: thêm mục **Nhiệm vụ xanh (`/dashboard/tasks`)** vào sidebar, mở rõ lối vào **Phòng chat (`/dashboard/inbox`)** trên mobile dock, thay `1 alert()` bằng toast.
- **File dự kiến thay đổi:**
  - `web/src/styles/user-saas.css`
  - `web/src/styles/tokens.css` *(chỉ bổ sung alias nếu cần, không phá Admin/Vendor)*
  - `web/src/layouts/UserDashboardLayout.jsx`
  - Component primitives dùng chung (`PageHeader`, `ModalShell`, `EmptyState`, `LoadingSkeleton`, `ErrorState`)
- **Rủi ro chức năng:**
  - Thay đổi token chung có thể vô tình ảnh hưởng Admin/Vendor/Public. → **Giảm thiểu:** cô lập selector trong `.sr-user-scope` hoặc chỉ đổi token được Role User tiêu thụ.
  - Đổi menu mobile có thể làm tràn chiều ngang dock trên `390px`.
- **Tiêu chí nghiệm thu:**
  - Sidebar Desktop hiển thị đủ các route gồm `/dashboard/tasks` & `/dashboard/inbox`.
  - Mobile `390px` vào được cả `/dashboard/assistant` và `/dashboard/inbox` không tràn ngang.
  - Không còn `alert()` trong `UserDashboardLayout.jsx`.
  - Build pass và các trang Admin/Vendor không thay đổi thị giác.

---

## Phase 1 — Khắc phục lỗi Critical & Xóa bỏ Legacy `.figma-*` (`2 – 3 ngày`)

**Thứ tự ưu tiên:**
1. **`/dashboard/assistant` — [ReLoopAssistantPage.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/ReLoopAssistantPage.jsx)** *(Triển khai đầu tiên)*:
   - Gỡ `<AdminPageShell>` khi render trong Role User (hoặc truyền prop `variant="user" | "admin"` để **giữ nguyên `/admin/assistant`** cho Admin/Staff!).
   - Khắc phục triệt để lỗi đẩy topbar ra khỏi màn hình (`bodyBox.y = -52`, height `951.8px`).
   - Thêm viền phân cách sidebar lịch sử trên desktop + nút **drawer lịch sử hội thoại** cho màn hình `<1024px`.
   - Loại bỏ/gắn nhãn rõ dữ liệu tour mẫu hardcode (`id: 1, 2` tại L125–L140), không điều hướng mù sang route tour không tồn tại.
2. **`/dashboard/profile` — [ProfileFigmaPage.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/ProfileFigmaPage.jsx)**:
   - Chuyển hẳn từ `.figma-screen` sang `.sr-*` + `PageHeader`.
   - Bỏ thẻ `<main>` lồng nhau và xử lý triệt để dải cắt nền `#f3f5ec`.
   - **Xóa fallback giả** `"Phương Thảo"`, `450`, `"Xanh Enthusiast"` (L49, L52, L74) — dùng trạng thái loading/empty trung thực.
   - Bỏ modal trùng lặp (`.figma-simple-modal` voucher & `MyTrekkingBookingsModal`), thay bằng liên kết chuẩn sang `/dashboard/marketplace` và `/dashboard/bookings`.
3. **`/dashboard/tasks` — [MissionsFigmaPage.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/MissionsFigmaPage.jsx)**:
   - Chuyển hẳn từ `.figma-screen` sang `.sr-*` + `PageHeader`.
   - Bỏ `<main>` lồng nhau, fix dải cắt nền `#f3f5ec`.
   - Cho `EmptyState` trải toàn chiều rộng (`col-span-full`), thay khối trắng trơn bằng `LoadingSkeleton` có shimmer.

- **File dự kiến thay đổi:**
  - `web/src/features/dashboard/pages/ReLoopAssistantPage.jsx`
  - `web/src/features/dashboard/pages/ProfileFigmaPage.jsx`
  - `web/src/features/dashboard/pages/MissionsFigmaPage.jsx`
  - *(Kiểm tra route `/admin/assistant` trong `AppRoutes.jsx` để đảm bảo tương thích ngược)*
- **Rủi ro chức năng:**
  - **`ReLoopAssistantPage.jsx` dùng chung với `/admin/assistant`!** Nếu xóa trực tiếp `AdminPageShell` sẽ làm hỏng giao diện Admin. → **Bắt buộc** tách wrapper theo prop hoặc route.
  - Bỏ fallback giả ở Profile cần test cả trường hợp user mới chưa có đủ thông tin sức khỏe / điểm.
- **Tiêu chí nghiệm thu:**
  - `/dashboard/assistant` giữ nguyên global topbar (`RE-Points`, chuông) trên cả `1440×900` và `390×844`; mở được lịch sử chat trên mobile/tablet; `/admin/assistant` vẫn nguyên vẹn.
  - `/dashboard/profile` & `/dashboard/tasks` không còn class `.figma-*`, không lồng `<main>`, không bị cắt nền trắng.
  - Empty state Nhiệm vụ xanh trải rộng cân đối, skeleton có shimmer.

---

## Phase 2 — Chuẩn hóa Hành trình Đặt Tour Cốt lõi (`3 – 4 ngày`)

**Thứ tự ưu tiên:**
1. **Tách nhỏ monolith [TrekkingFigmaPage.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/TrekkingFigmaPage.jsx) (3,122 dòng)** thành các module rõ ràng (giữ nguyên toàn bộ API & state/logic):
   - Danh sách tour & bộ lọc (`TrekkingCatalogView`)
   - Chi tiết tour & đánh giá (`TrekkingDetailView`)
   - Chế độ Flash Sale (`FlashSaleView` — dùng bởi `FlashSaleFigmaPage.jsx`)
   - Panel/luồng Checkout (`TrekkingCheckoutView`)
2. **Sửa lỗi chức năng/UI tại Flash Sale & Catalog:**
   - Sửa click ảnh/tiêu đề card gọi `chooseTour(deal)` **nhưng thiếu chuyển `view = "detail"`** (L2532/L2543).
   - Đồng bộ `FLASH_SLOTS` đang hiển thị tab (`slice(0, 3)`) với khung giờ thực tế của phiên (`15:00`).
   - Bỏ trùng lặp badge `"Đã kết thúc"` + nhãn đỏ `"Phiên đã kết thúc"`.
   - Sửa empty state sai ngữ cảnh (*chưa có tour mở bán* vs *không khớp bộ lọc*).
   - Nâng **24 chỗ `text-[8–11px]`** lên tối thiểu `12px`.
3. **Tinh chỉnh [DashboardFigmaPage.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/DashboardFigmaPage.jsx):**
   - Sửa progress bar RE-Points: hiển thị đúng **`0%`** khi `points === 0` (bỏ `Math.max(6, ...)` tại L277).
   - Đảm bảo 1 `<h1>` ngữ nghĩa qua `PageHeader`.
   - Phối hợp đội backend kiểm tra lỗi **SSE `GET /api/v1/flash-sales/stream/` trả HTTP `406`** (phía frontend fallback polling/hiển thị ổn định nếu SSE lỗi).
4. **Tinh chỉnh [BookingsPage.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/BookingsPage.jsx):**
   - Nâng **8 chỗ `text-[8–11px]`** lên `12px+`.
   - Đồng bộ badge trạng thái, bảng, card & liên kết nhanh sang `/dashboard/inbox`.

- **File dự kiến thay đổi:**
  - `web/src/features/dashboard/pages/TrekkingFigmaPage.jsx` *(và các sub-component mới tách cùng thư mục)*
  - `web/src/features/dashboard/pages/FlashSaleFigmaPage.jsx`
  - `web/src/features/dashboard/pages/DashboardFigmaPage.jsx`
  - `web/src/features/dashboard/pages/BookingsPage.jsx`
- **Rủi ro chức năng:**
  - **Rủi ro cao** khi tách monolith 3,122 dòng (state thanh toán, voucher, điểm RE-Points, query params). → **Giảm thiểu:** tách theo ranh giới giao diện từng bước nhỏ, giữ nguyên handler và test lại toàn bộ luồng đặt tour với dữ liệu test.
- **Tiêu chí nghiệm thu:**
  - Click card Flash Sale mở đúng trang chi tiết; tab khung giờ khớp 100% phiên đang xem.
  - Khi `0` RE-Points thanh tiến trình hiển thị `0%`.
  - Không còn `text-[8–11px]` ở 4 module này.
  - Luồng catalog → detail → booking chạy đúng trên dữ liệu test.

---

## Phase 3 — Đồng bộ Engagement, Modal, Bell & Thanh toán (`2 – 3 ngày`)

1. **[MarketplaceFigmaPage.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/MarketplaceFigmaPage.jsx):**
   - Thống nhất `walletFilter` dùng chung component `Tabs` của `.sr-*`.
   - Xử lý hiển thị tránh lặp tiêu đề làm mô tả (`"Bù thời tiết"` / `"Bù thời tiết"`).
   - Nâng **11 chỗ `text-[8–11px]`** lên `12px+`.
   - Ghi nhận ticket backend rà soát dữ liệu voucher `ECO15` (badge 15% vs tiêu đề 10%).
2. **[CommunityFigmaPage.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/CommunityFigmaPage.jsx):**
   - Đồng bộ token màu `#356B55`, nâng 1 chỗ `text-[8–11px]`, kiểm tra responsive `sr-split-detail` trên tablet/mobile.
3. **Đồng bộ 7 Modal + `NotificationBell` sang `ModalShell` + token `--sr-*` (loại bỏ hex cứng, `Be Vietnam Pro`, `Fraunces` ở chrome UI, `text-[8–11px]`):**
   - `ProfileEditModal.jsx` (125 hex)
   - `MyTrekkingBookingsModal.jsx` (56 hex, 19 chữ nhỏ) *(kiểm tra nơi còn dùng sau khi Profile bỏ duplicate)*
   - `NotificationBell.jsx` (50 hex, 12 chữ nhỏ)
   - `PayOSPaymentModal.jsx` (48 hex)
   - `IncidentReportModal.jsx` (44 hex)
   - `CertificateModal.jsx` (38 hex)
   - `MyIncidentReportsModal.jsx` (22 hex)
   - `TourGuideReviewForm.jsx` (6 chữ nhỏ)
4. **2 Trang kết quả thanh toán:**
   - [VNPayReturnPage.jsx](file:///d:/SonTra_ReLoop/web/src/pages/payments/VNPayReturnPage.jsx) & [PayPalReturnPage.jsx](file:///d:/SonTra_ReLoop/web/src/pages/payments/PayPalReturnPage.jsx): chuyển `#2F5D4A` / `rounded-3xl` / `Be Vietnam Pro` sang chuẩn `--sr-*` (`#356B55`, `rounded-2xl`, `Inter`).
5. **Đồng bộ nhẹ [trip-chat.css](file:///d:/SonTra_ReLoop/web/src/styles/trip-chat.css) & [UserTripChatPage.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/UserTripChatPage.jsx):**
   - Map biến `--tc-*` kế thừa trực tiếp từ `--sr-*` (đảm bảo 1 nguồn màu duy nhất).
   - Nâng **16 chỗ `text-[8–11px]`** lên `12px+`.

- **Rủi ro chức năng:**
  - `PayOSPaymentModal`, `VNPayReturnPage`, `PayPalReturnPage` ảnh hưởng trực tiếp cảm nhận thanh toán → không chạm logic polling/verify query params, chỉ thay lớp styling.
  - `NotificationBell` dùng ở nhiều layout (có thể cả Admin/Vendor) → kiểm tra mọi nơi import trước khi đổi màu.
- **Tiêu chí nghiệm thu:**
  - 0 hex cứng cho chrome UI trong các modal User Role.
  - Font chữ đồng nhất `Inter` xuyên suốt từ trang chính đến popup/bell/return page.

---

## Phase 4 — Dọn dẹp Legacy & QA Toàn diện (`1 – 2 ngày`)

1. Kiểm tra `grep`/import đảm bảo **0 tham chiếu** rồi mới xóa 7 file orphan:
   - `DashboardPage.jsx`, `TrekkingPage.jsx`, `MarketplacePage.jsx`, `CommunityPage.jsx`, `MissionsPage.jsx`, `ProfilePage.jsx`, `UserTripChatPage.css`.
2. Đánh giá gỡ bỏ `user-figma.css` nếu không còn trang nào dùng.
3. Chạy kiểm thử end-to-end (frontend build, unit tests, browser audit ở `1440×900`, `1920×1080`, `820×1024`, `390×844`) với **dữ liệu đầy đủ** (seed tour, đơn đặt, phòng chat, voucher) và kiểm tra hồi quy cho Admin/Vendor/Staff.
- **Tiêu chí nghiệm thu:**
  - `npm run build` & `npm run build:spa` exit `0`.
  - 0 lỗi console, 0 thanh cuộn ngang trên 4 viewport chuẩn.
  - Mọi route trong mục 1.4 của `01_UI_UX_AUDIT.md` được xác minh runtime đầy đủ.
  - Kiểm tra contrast WCAG AA, heading hierarchy (`h1 -> h2 -> h3`) và focus bàn phím.
