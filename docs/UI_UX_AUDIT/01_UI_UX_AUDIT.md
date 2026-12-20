# 01. BÁO CÁO AUDIT UI/UX – SONTRA RELOOP (ROLE USER)

> **Ngày audit:** 20/12/2026  
> **Phạm vi:** Toàn bộ giao diện thuộc Role User (Customer) trong `web/src/`  
> **Môi trường kiểm thử trực tiếp:** Frontend `http://localhost:6543`, Backend `http://127.0.0.1:8000` (viewport `1440×900`, tài khoản Customer `Jali Lu` / `nearu@example.com`, ID `53`)  
> **Trạng thái thực thi:** Chỉ audit và lập kế hoạch — **không chỉnh sửa source code, CSS, API hay database**.

> [!IMPORTANT]
> **Ghi chú minh bạch về 2 ảnh tham chiếu:** Trong yêu cầu ban đầu có nhắc đến *"2 ảnh tham chiếu tôi cung cấp"*, tuy nhiên **không có file ảnh tham chiếu nào được đính kèm** trong lượt yêu cầu này. Do đó, các chuẩn định hướng thiết kế trong bộ tài liệu này được xây dựng dựa trên: (1) mô tả phong cách trong yêu cầu (*Modern, Minimalist, Professional, Nature & Eco Tourism*), (2) bộ chuẩn đã triển khai thành công ở trang Phòng chat chuyến đi mới nhất (`/dashboard/inbox` — `trip-chat.css`), và (3) hệ sinh thái Sơn Trà ReLoop hiện tại. Khi bạn gửi bổ sung 2 ảnh tham chiếu, bộ Design System có thể được hiệu chỉnh thêm cho khớp 100% chi tiết thị giác.

---

## 1. Kiểm kê phạm vi (Inventory)

### 1.1. Các trang Role User đang hoạt động (11 module / route chính)

| # | Module | Route (`AppRoutes.jsx`) | File chính | Dòng code | Trạng thái xác minh |
|---|---|---|---|---:|---|
| 1 | Shell & Điều hướng | Layout chung `/dashboard/*` | [UserDashboardLayout.jsx](file:///d:/SonTra_ReLoop/web/src/layouts/UserDashboardLayout.jsx) | 363 | Source + Live `1440×900` |
| 2 | Tổng quan (Dashboard) | `/dashboard/home` | [DashboardFigmaPage.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/DashboardFigmaPage.jsx) | 865 | Source + Live `1440×900` |
| 3 | Khám phá Tour & Chi tiết Tour | `/dashboard/trekking`, `/dashboard/trekking/:tourId` | [TrekkingFigmaPage.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/TrekkingFigmaPage.jsx) | 3,122 | Source + Live danh sách (`:tourId` chưa xác minh runtime do DB có 0 tour) |
| 4 | Flash Sale | `/dashboard/flash-sale` | [FlashSaleFigmaPage.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/FlashSaleFigmaPage.jsx) → render `TrekkingFigmaPage flashOnly` | 6 | Source + Live `1440×900` |
| 5 | Đơn đặt của tôi | `/dashboard/bookings` | [BookingsPage.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/BookingsPage.jsx) | 771 | Source + Live empty state (dữ liệu bảng/chi tiết/hủy/đánh giá chưa xác minh runtime do 0 đơn) |
| 6 | Điểm thưởng & Ví Voucher | `/dashboard/marketplace` | [MarketplaceFigmaPage.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/MarketplaceFigmaPage.jsx) | 816 | Source + Live `1440×900` |
| 7 | Cộng đồng | `/dashboard/community` | [CommunityFigmaPage.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/CommunityFigmaPage.jsx) | 638 | Source + Live `1440×900` |
| 8 | Nhiệm vụ xanh | `/dashboard/tasks` (`/dashboard/missions` redirect) | [MissionsFigmaPage.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/MissionsFigmaPage.jsx) | 111 | Source + Live `1440×900` |
| 9 | Phòng chat chuyến đi | `/dashboard/inbox` | [UserTripChatPage.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/UserTripChatPage.jsx) | 2,108 | Source + Live `1440/1920/820/390` (nhiều phòng/gửi tin/upload chưa xác minh runtime do 0 đơn) |
| 10 | Trợ lý AI | `/dashboard/assistant` *(dùng chung cả `/admin/assistant`)* | [ReLoopAssistantPage.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/ReLoopAssistantPage.jsx) | 315 | Source + Live `1440×900` |
| 11 | Tài khoản cá nhân | `/dashboard/profile` | [ProfileFigmaPage.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/ProfileFigmaPage.jsx) | 116 | Source + Live `1440×900` |

### 1.2. Trang kết quả thanh toán của Customer (2 trang)

| Module | Route | File | Dòng code | Trạng thái xác minh |
|---|---|---|---:|---|
| Kết quả thanh toán VNPay | `/payment/vnpay/return` | [VNPayReturnPage.jsx](file:///d:/SonTra_ReLoop/web/src/pages/payments/VNPayReturnPage.jsx) | 255 | Source (live giao dịch thực chưa xác minh) |
| Kết quả thanh toán PayPal | `/payment/paypal/return`, `/cancel` | [PayPalReturnPage.jsx](file:///d:/SonTra_ReLoop/web/src/pages/payments/PayPalReturnPage.jsx) | 91 | Source (live giao dịch thực chưa xác minh) |

### 1.3. Modal & Sub-component thuộc Role User (12 component)

- [ProfileEditModal.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/components/ProfileEditModal.jsx) (711 dòng)
- [MyTrekkingBookingsModal.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/components/MyTrekkingBookingsModal.jsx) (398 dòng)
- [NotificationBell.jsx](file:///d:/SonTra_ReLoop/web/src/components/notifications/NotificationBell.jsx) (451 dòng)
- [PayOSPaymentModal.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/components/PayOSPaymentModal.jsx) (358 dòng)
- [IncidentReportModal.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/components/IncidentReportModal.jsx) (374 dòng)
- [CertificateModal.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/components/CertificateModal.jsx) (161 dòng)
- [MyIncidentReportsModal.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/components/MyIncidentReportsModal.jsx) (146 dòng)
- [VendorProfileModal.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/components/VendorProfileModal.jsx) (105 dòng)
- [TourGuideReviewForm.jsx](file:///d:/SonTra_ReLoop/web/src/components/reviews/TourGuideReviewForm.jsx) (349 dòng)
- [TourDraftCard.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/components/TourDraftCard.jsx) (436 dòng)
- [AssistantParts.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/components/AssistantParts.jsx) (34 dòng)
- [DynamicChartRenderer.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/components/DynamicChartRenderer.jsx) (179 dòng)

### 1.4. File legacy / không còn được route (7 file — cần kiểm tra import 0 trước khi dọn dẹp)

- [DashboardPage.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/DashboardPage.jsx) (731 dòng, 172 mã màu hex)
- [TrekkingPage.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/TrekkingPage.jsx) (1,092 dòng, 165 hex, 3 `alert()`)
- [MarketplacePage.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/MarketplacePage.jsx) (1,012 dòng, 185 hex)
- [CommunityPage.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/CommunityPage.jsx) (892 dòng, 171 hex, 2 `alert()`)
- [MissionsPage.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/MissionsPage.jsx) (296 dòng, 32 hex)
- [ProfilePage.jsx](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/ProfilePage.jsx) (389 dòng, 88 hex)
- [UserTripChatPage.css](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/UserTripChatPage.css) (20 dòng, 83 hex — không còn được import sau khi thay bằng `trip-chat.css`)

---

## 2. Phân tích định lượng code UI (Source Audit)

| File | Dòng | `sr-*` | `figma-*` | `tc-*` | Hex cứng | `text-[8–11px]` | `PageHeader` | `alert()` |
|---|---:|---:|---:|---:|---:|---:|:---:|---:|
| `UserDashboardLayout.jsx` | 363 | 36 | 0 | 0 | 0 | 0 | No | 1 |
| `DashboardFigmaPage.jsx` | 865 | 174 | 0 | 0 | 0 | 1 | Yes | 0 |
| `TrekkingFigmaPage.jsx` | 3,122 | 419 | 0 | 0 | 0 | 24 | Yes | 0 |
| `FlashSaleFigmaPage.jsx` | 6 | 0 | 0 | 0 | 0 | 0 | No | 0 |
| `BookingsPage.jsx` | 771 | 104 | 0 | 0 | 0 | 8 | Yes | 0 |
| `MarketplaceFigmaPage.jsx` | 816 | 131 | 0 | 0 | 0 | 11 | Yes | 0 |
| `CommunityFigmaPage.jsx` | 638 | 97 | 0 | 0 | 0 | 1 | Yes | 0 |
| `MissionsFigmaPage.jsx` | 111 | 3 | 17 | 0 | 0 | 0 | No | 0 |
| `ProfileFigmaPage.jsx` | 116 | 0 | 13 | 0 | 0 | 0 | No | 0 |
| `ReLoopAssistantPage.jsx` | 315 | 54 | 0 | 0 | 0 | 1 | No | 0 |
| `UserTripChatPage.jsx` | 2,108 | 0 | 0 | 217 | 150 | 16 | No | 0 |
| `ProfileEditModal.jsx` | 711 | 0 | 0 | 0 | 125 | 6 | No | 0 |
| `MyTrekkingBookingsModal.jsx` | 398 | 0 | 0 | 0 | 56 | 19 | No | 0 |
| `NotificationBell.jsx` | 451 | 0 | 0 | 0 | 50 | 12 | No | 0 |
| `PayOSPaymentModal.jsx` | 358 | 0 | 0 | 0 | 48 | 5 | No | 0 |
| `IncidentReportModal.jsx` | 374 | 0 | 0 | 0 | 44 | 2 | No | 0 |
| `CertificateModal.jsx` | 161 | 0 | 0 | 0 | 38 | 5 | No | 0 |
| `MyIncidentReportsModal.jsx` | 146 | 0 | 0 | 0 | 22 | 5 | No | 0 |
| `VendorProfileModal.jsx` | 105 | 23 | 0 | 0 | 0 | 0 | No | 0 |
| `TourGuideReviewForm.jsx` | 349 | 36 | 0 | 0 | 0 | 6 | No | 0 |
| `TourDraftCard.jsx` | 436 | 69 | 0 | 0 | 1 | 0 | No | 0 |
| `VNPayReturnPage.jsx` | 255 | 0 | 0 | 0 | 12 | 0 | No | 0 |
| `PayPalReturnPage.jsx` | 91 | 0 | 0 | 0 | 12 | 0 | No | 0 |

*(Ghi chú: `UserTripChatPage.jsx` ghi nhận 2,108 dòng theo đếm mảng dòng raw CRLF / 1,977 dòng non-empty; 150 hex chủ yếu nằm trong JSX SVG minh họa/inline icon.)*

---

## 3. Các vấn đề hệ thống (Systemic Inconsistencies)

1. **5+ màu xanh chủ đạo và 6 "phương ngữ" CSS song song:**
   - `#176B50` (`user-saas.css` / `.sr-*`) — Dashboard, Trekking, Bookings, Marketplace, Community.
   - `#356B55` (`trip-chat.css` / `.tc-*`) — Trip Chat mới redesign.
   - `#4A6B5D` (`user-figma.css` / `.figma-*`) — Nhiệm vụ xanh & Hồ sơ cá nhân.
   - `#2F5D4A` (`tokens.css` / inline hex trong modal & trang thanh toán).
   - `#0E5A46` (`user-dashboard.css` / `.st-*` legacy).
   - `AdminPageShell` (`admin-saas.css`) **bị rò rỉ trực tiếp vào Customer** ở `/dashboard/assistant`.
2. **4 họ font chữ xung đột:** `Inter` (`user-saas.css`, `trip-chat.css`), `Be Vietnam Pro` (`tokens.css`, modal), `Roboto` (`user-figma.css` / `admin-figma.css`), `Fraunces` (`CertificateModal`, modal legacy).
3. **Lệch chuẩn bo góc (Border Radius):** `10–16px` ở `.sr-*`/`.tc-*`, `24px` ở `.figma-*`, `28px` (`rounded-3xl`) ở các modal & trang kết quả thanh toán.
4. **Hơn 115 vị trí chữ siêu nhỏ (`text-[8px..11px]`):** tập trung mạnh ở `TrekkingFigmaPage.jsx` (24), `MyTrekkingBookingsModal.jsx` (19), `UserTripChatPage.jsx` (16), `NotificationBell.jsx` (12), `MarketplaceFigmaPage.jsx` (11), `BookingsPage.jsx` (8). Gây giảm khả năng đọc và vi phạm chuẩn dễ đọc tiếng Việt có dấu.
5. **Lỗ hổng điều hướng (Navigation gaps):**
   - Route `/dashboard/tasks` (Nhiệm vụ xanh) **không xuất hiện trong sidebar** của `UserDashboardLayout.jsx`.
   - Mobile dock mục `"AI & Chat"` chỉ trỏ về `/dashboard/assistant`, khiến người dùng mobile **khó thấy/vào `/dashboard/inbox`**.
   - `ProfileFigmaPage.jsx` lặp lại chức năng Đơn đặt & Ví Voucher bằng modal legacy (`.figma-simple-modal`, `MyTrekkingBookingsModal`) thay vì điều hướng sang `/dashboard/bookings` và `/dashboard/marketplace`.
6. **Tồn tại `alert()` gốc trình duyệt:** `UserDashboardLayout.jsx` còn 1 lần `alert()`, và 2 file legacy còn 5 lần `alert()`.

---

## 4. Đánh giá chi tiết từng module theo 9 tiêu chí

Quy ước 9 tiêu chí: **(1) Layout**, **(2) Typography**, **(3) Color & Contrast**, **(4) Spacing**, **(5) Components**, **(6) Icons & Tương tác**, **(7) Navigation & UX**, **(8) Responsive**, **(9) Loading / Empty / Error / Success State**.

### 4.1. Shell & Điều hướng — `UserDashboardLayout.jsx`
1. **Layout:** Khung sidebar + topbar + vùng nội dung `sr-main` ổn định; có hỗ trợ `.sr-main.is-flush` cho Trip Chat. Tuy nhiên chiều cao phối hợp với trang AI (`AdminPageShell`) gây tràn dọc và đẩy topbar ra khỏi màn hình.
2. **Typography:** Dùng `Inter` đồng nhất trong shell, nhưng nhãn mobile dock nhỏ và thiếu đồng bộ với tiêu đề từng trang con (một số trang dùng `.figma-*` không có `PageHeader`).
3. **Color & Contrast:** Bảng màu `.sr-*` (`#176B50`) khác với `.tc-*` (`#356B55`) và `.figma-*` (`#4A6B5D`), khiến người dùng thấy đổi sắc độ khi chuyển menu.
4. **Spacing:** Khoảng đệm content tương đối thoáng trên desktop, nhưng trên mobile bottom bar chiếm `3.875rem` cần đồng bộ mọi trang.
5. **Components:** Chưa đồng bộ notification dropdown (`NotificationBell.jsx` còn 50 hex cứng và 12 `text-[8–11px]`).
6. **Icons & Tương tác:** Icon Lucide sạch, rõ; vẫn còn **1 lời gọi `alert()`** cần thay bằng toast/inline feedback.
7. **Navigation & UX:** Thiếu liên kết `/dashboard/tasks` trong sidebar; mobile dock `"AI & Chat"` che mất đường vào `/dashboard/inbox`.
8. **Responsive:** Khá ổn trên desktop và mobile cơ bản; cần chuẩn hóa drawer/bottom-nav để truy cập đủ module.
9. **States:** Không áp dụng trực tiếp empty state; phần lỗi hành động nhanh dùng `alert()` chưa đạt chuẩn UX.

### 4.2. Tổng quan (Dashboard) — `DashboardFigmaPage.jsx` (`/dashboard/home`)
1. **Layout:** Bố cục thẻ hiện đại theo hệ `.sr-*`, dễ quét thông tin.
2. **Typography:** Chỉ có 1 `text-[8–11px]`, nhưng khi kiểm tra trực tiếp không ghi nhận `<h1>`/`<h2>` ngữ nghĩa rõ ràng từ `PageHeader` (cần kiểm tra heading level trong `PageHeader`).
3. **Color & Contrast:** 0 mã hex cứng, tuân thủ biến CSS `.sr-*`; cần đồng nhất về token `#356B55` chung.
4. **Spacing:** Cân đối giữa hero/summary card và lưới nội dung.
5. **Components:** Đã dùng `PageHeader` và primitive `.sr-*`; thanh tiến trình RE-Points có lỗi hiển thị logic: **khi `0` điểm vẫn hiển thị `6%`** do `Math.max(6, ...)` ([DashboardFigmaPage.jsx:L277](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/DashboardFigmaPage.jsx#L277)).
6. **Icons & Tương tác:** Trạng thái hover/CTA rõ ràng; cần tách rõ hành động phụ/chính.
7. **Navigation & UX:** Liên kết sang tour, bookings, flash sale, marketplace thuận tiện.
8. **Responsive:** Hiển thị tốt tại `1440×900`; tablet/mobile cần rà soát lại độ cao card và nút hành động.
9. **States:** Live audit ghi nhận **1 request lỗi mạng: `GET http://localhost:8000/api/v1/flash-sales/stream/` trả về HTTP `406`** (SSE content negotiation lỗi — ảnh hưởng cập nhật flash sale realtime).

### 4.3. Khám phá Tour & Chi tiết Tour — `TrekkingFigmaPage.jsx` (`/dashboard/trekking`, `/:tourId`)
1. **Layout:** File monolithic **3,122 dòng** gộp cả catalog, bộ lọc, flash sale view, chi tiết tour và checkout — khó bảo trì và dễ phát sinh lệch layout giữa các chế độ.
2. **Typography:** **24 vị trí `text-[8–11px]`** (cao nhất trong toàn bộ active pages), chữ phụ/badge dày đặc khó đọc.
3. **Color & Contrast:** 0 mã hex cứng (đã chuyển sang `.sr-*`), nhưng còn pha trộn nhãn trạng thái nổi bật quá mức trong flash sale.
4. **Spacing:** Khá dày ở các card có nhiều thông số kỹ thuật (độ khó, thời lượng, giá, slot).
5. **Components:** Dùng `PageHeader` nhưng tự quản lý quá nhiều card/filter/tab/checkout inline thay vì tái sử dụng primitive chung.
6. **Icons & Tương tác:** Xem mục Flash Sale bên dưới về lỗi click card không chuyển `view` sang `"detail"`.
7. **Navigation & UX:** Người dùng có thể bị rối khi một file gánh quá nhiều bước từ khám phá → xem chi tiết → đặt tour.
8. **Responsive:** Danh sách hiển thị gọn ở `1440×900`; trang chi tiết & checkout **chưa xác minh runtime** do DB đang có **0 tour mở bán**.
9. **States:** Empty state sai ngữ cảnh: dù chưa áp dụng bộ lọc nào vẫn hiện *"Không tìm thấy tuyến trekking phù hợp với bộ lọc."* thay vì trạng thái chưa có tour mở bán.

### 4.4. Flash Sale — `FlashSaleFigmaPage.jsx` (`/dashboard/flash-sale`)
1. **Layout:** Chỉ là wrapper 6 dòng gọi `TrekkingFigmaPage flashOnly` nên kế thừa toàn bộ độ phức tạp của monolith.
2. **Typography:** Kế thừa 24 vị trí `text-[8–11px]` từ `TrekkingFigmaPage.jsx`.
3. **Color & Contrast:** Lạm dụng màu đỏ/badge trùng lặp khi phiên đã kết thúc (**trùng pill `"Đã kết thúc"` + nhãn đỏ `"Phiên đã kết thúc"`**).
4. **Spacing:** Khá ổn ở khung ngoài, nhưng header phiên và card deal bị dày chữ.
5. **Components:** Hiển thị *"0 suất khởi hành trong phiên 15:00"* trong khi tab khung giờ chỉ render 3 slot `07:00`, `09:00`, `11:00` (`FLASH_SLOTS.slice(0, 3)` quanh dòng 2417 của `TrekkingFigmaPage.jsx`) — gây mâu thuẫn thị giác rõ ràng.
6. **Icons & Tương tác:** **Bug tương tác nghiêm trọng:** click vào ảnh hoặc tiêu đề card gọi `chooseTour(deal)` nhưng không chuyển `view` sang `"detail"` (quanh dòng 2532/2543 của `TrekkingFigmaPage.jsx`).
7. **Navigation & UX:** Thiếu phản hồi rõ ràng khi người dùng bấm vào một deal đã đóng.
8. **Responsive:** Chưa kiểm tra hết các khung giờ trên mobile khi có nhiều deal.
9. **States:** Empty/ended state bị trùng lặp thông điệp và lệch giữa tiêu đề phiên (`15:00`) với tab đang chọn.

### 4.5. Đơn đặt của tôi — `BookingsPage.jsx` (`/dashboard/bookings`)
1. **Layout:** Bố cục theo `.sr-*` gọn, rõ ràng.
2. **Typography:** Còn **8 vị trí `text-[8–11px]`** ở nhãn/meta/badge.
3. **Color & Contrast:** 0 mã hex cứng, màu theo `.sr-*`; cần thống nhất bảng màu semantic với toàn hệ thống.
4. **Spacing:** Empty state hiển thị thoáng, dễ nhìn ở `1440×900`.
5. **Components:** Sử dụng `PageHeader`, `.sr-*`; khi tích hợp modal (chứng nhận, báo cáo sự cố, thanh toán PayOS, đánh giá HDV) sẽ gặp **cú sốc giao diện** vì các modal dùng `Be Vietnam Pro` / `Fraunces` + hex cứng `#2F5D4A` + `rounded-3xl`.
6. **Icons & Tương tác:** Luồng CTA empty state rõ ràng.
7. **Navigation & UX:** Cần liên kết hai chiều tốt hơn với `/dashboard/inbox` (chat chuyến đi) và `/dashboard/profile`.
8. **Responsive:** Empty state đẹp ở `1440×900`; **chưa xác minh runtime** cho bảng/danh sách có dữ liệu, modal chi tiết, hủy/hoàn tiền và đánh giá do DB có **0 đơn đặt**.
9. **States:** Empty state sạch và hợp ngữ cảnh; cần kiểm thử lại loading/error/populated state khi có dữ liệu thực.

### 4.6. Điểm thưởng & Ví Voucher — `MarketplaceFigmaPage.jsx` (`/dashboard/marketplace`)
1. **Layout:** Cấu trúc chia khu đổi điểm / ví voucher rõ ràng bằng `.sr-*`.
2. **Typography:** Còn **11 vị trí `text-[8–11px]`**, nhiều nhãn điều kiện/hạn sử dụng quá nhỏ.
3. **Color & Contrast:** 0 mã hex cứng; tương phản cơ bản tốt, cần chuẩn hóa màu badge điểm/ưu đãi.
4. **Spacing:** Khoảng cách thẻ tương đối hợp lý; một số thẻ voucher có nội dung lặp tạo cảm giác trống/ngớ ngẩn.
5. **Components:** **Lệch chuẩn pill/tab:** `walletFilter` dùng kiểu pill riêng khác với `sr-tabs`. Ngoài ra thẻ voucher lặp tiêu đề làm mô tả (`"Bù thời tiết"` / `"Bù thời tiết"`).
6. **Icons & Tương tác:** Nút đổi/sao chép mã rõ ràng.
7. **Navigation & UX:** Nên là nguồn duy nhất cho ví voucher (loại bỏ modal voucher trùng lặp bên `ProfileFigmaPage.jsx`).
8. **Responsive:** Ổn ở `1440×900`; cần tinh chỉnh lưới voucher trên tablet/mobile.
9. **States:** Phát hiện **lệch dữ liệu backend trên voucher `ECO15`**: badge hiển thị `GIẢM 15%` nhưng tiêu đề lại ghi `"Giảm 10% khi trekking"` (ghi nhận để đội backend kiểm tra, không sửa ở đây).

### 4.7. Cộng đồng — `CommunityFigmaPage.jsx` (`/dashboard/community`)
1. **Layout:** Dùng layout `sr-split-detail` hiện đại, phân tách danh sách bài và chi tiết rất rõ ràng.
2. **Typography:** Sạch sẽ, chỉ còn 1 `text-[8–11px]`.
3. **Color & Contrast:** 0 mã hex cứng, tương phản ổn định.
4. **Spacing:** Thoáng, cân đối ở `1440×900`.
5. **Components:** Tái sử dụng tốt `PageHeader` và `.sr-*`.
6. **Icons & Tương tác:** Tương tác chọn bài, xem chi tiết mượt, 0 lỗi console, 0 ảnh vỡ khi live audit.
7. **Navigation & UX:** Cần đồng bộ phong cách badge/button với design token chung `#356B55`.
8. **Responsive:** Khung split-detail cần kiểm tra kỹ việc chuyển đổi 2 cột → 1 cột/drawer trên tablet và mobile.
9. **States:** Chất lượng dữ liệu mẫu backend có vài điểm nhỏ (ảnh lệch địa điểm, bài test `"avx"`) — không phải lỗi frontend.

### 4.8. Nhiệm vụ xanh — `MissionsFigmaPage.jsx` (`/dashboard/tasks`)
1. **Layout:** **Còn kẹt ở hệ legacy `.figma-screen`**, gây lỗi **lồng `<main>` trong `<main>`** (vi phạm semantic HTML). Nền trắng bị cắt cụt phía trên dải màu `#f3f5ec` ở cuối trang.
2. **Typography:** Kế thừa font `Roboto` từ `user-figma.css` — lệch hoàn toàn so với `Inter` của các trang `.sr-*`.
3. **Color & Contrast:** Dùng `#4A6B5D` thay vì `#176B50` / `#356B55`.
4. **Spacing:** **Empty state bị bóp nghẹt vào 1 cột lưới hẹp (`356×66.5px`)** thay vì trải toàn chiều rộng vùng nội dung.
5. **Components:** Không dùng `PageHeader`, chỉ có 3 class `sr-*` trộn lẫn với 17 class `figma-*`.
6. **Icons & Tương tác:** Phản hồi hoàn thành/nhận thưởng còn thô.
7. **Navigation & UX:** **Không có mục truy cập trên sidebar** của `UserDashboardLayout.jsx`.
8. **Responsive:** Lưới legacy và khoảng cắt nền tạo trải nghiệm xấu trên màn hình cao/rộng.
9. **States:** Skeleton hiển thị thành các khối chữ nhật trắng trơn, thiếu shimmer và cấu trúc rõ ràng.

### 4.9. Phòng chat chuyến đi — `UserTripChatPage.jsx` (`/dashboard/inbox`)
1. **Layout:** **Chuẩn tham chiếu (benchmark) mới nhất** — layout 3 cột + panel thông tin phải thu gọn được, không tràn ngang ở `1440`, `1920`, `820`, `390`.
2. **Typography:** Dùng `Inter`, nhưng còn **16 vị trí `text-[8–11px]`** cần nâng lên sàn tối thiểu `12px`.
3. **Color & Contrast:** Dùng bộ token `.tc-*` (`#356B55`, `#F7F8F5`, `#FFFFFF`, `#26352E`, `#84918A`, `#E5EAE5`) rất hài hòa; còn **150 mã hex** chủ yếu trong SVG/inline minh họa cần quy về token khi có thể.
4. **Spacing:** Thoáng, cân đối, có `.sr-main.is-flush` khử khoảng trống thừa phía dưới trên desktop.
5. **Components:** Đã chuẩn hóa riêng với `.tc-*`; về lâu dài cần đồng bộ biến màu với `.sr-*` để tránh duy trì 2 hệ token gần giống nhau.
6. **Icons & Tương tác:** Hỗ trợ Empty State chuyên nghiệp, Enter/Shift+Enter, đính kèm.
7. **Navigation & UX:** Mobile dock hiện tại không dẫn trực tiếp tới `/dashboard/inbox`.
8. **Responsive:** Đã kiểm thử thực tế tại `1440×900`, `1920×1080`, `820×1024`, `390×844` — 0 lỗi console, 0 thanh cuộn ngang.
9. **States:** Empty state đã xác minh đẹp; **trạng thái nhiều phòng chat, gửi/nhận tin nhắn, upload file thực tế chưa xác minh runtime** do tài khoản test có 0 đơn đặt.

### 4.10. Trợ lý AI — `ReLoopAssistantPage.jsx` (`/dashboard/assistant`)
1. **Layout:** **LỖI NGHIÊM TRỌNG (CRITICAL)** — bọc bằng `<AdminPageShell>` ([ReLoopAssistantPage.jsx:L8](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/ReLoopAssistantPage.jsx#L8)), kéo theo CSS của Admin (`admin-saas.css`), khiến chiều cao tài liệu nhảy lên **`951.8px`** (`bodyBox.y = -52`), **đẩy toàn bộ global topbar (`0 RE-Points`, chuông thông báo) ra khỏi màn hình** ngay khi tải trang.
2. **Typography:** Dùng `.sr-*` nhưng chịu ảnh hưởng cascade từ `AdminPageShell`; còn 1 `text-[8–11px]`.
3. **Color & Contrast:** Không dùng hex cứng trong file, nhưng sidebar lịch sử chat trên desktop thiếu viền phân cách rõ ràng với vùng hội thoại.
4. **Spacing:** Vùng trên bị kéo lệch lên do `AdminPageShell`.
5. **Components:** Tái sử dụng `TourDraftCard`, `AssistantParts` tốt, nhưng **chứa dữ liệu tour mẫu hardcode (`id: 1, 2`)** ngay trong UI ([ReLoopAssistantPage.jsx:L125-L140](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/ReLoopAssistantPage.jsx#L125-L140)) — có thể dẫn người dùng tới route tour không tồn tại khi DB trống.
6. **Icons & Tương tác:** Prompt starters hữu ích; cần tách rõ shell theo role vì file này **đang dùng chung cho cả `/admin/assistant`**!
7. **Navigation & UX:** Cần giữ lại trải nghiệm liền mạch không mất topbar của Customer.
8. **Responsive:** Dưới `1024px`, **sidebar lịch sử hội thoại bị ẩn hoàn toàn mà không có nút mở drawer**.
9. **States:** Cần phân biệt rõ tour gợi ý mẫu (prompt/preview) với tour thật từ API.

### 4.11. Tài khoản cá nhân — `ProfileFigmaPage.jsx` (`/dashboard/profile`)
1. **Layout:** **Còn kẹt ở hệ legacy `.figma-screen`**, **lồng `<main>` trong `<main>`**, nền trắng bị cắt cụt phía trên dải `#f3f5ec`, card trái thừa rất nhiều khoảng trắng trống.
2. **Typography:** Dùng `Roboto` của `user-figma.css`, lệch chuẩn toàn app.
3. **Color & Contrast:** Dùng `#4A6B5D` thay vì xanh chuẩn; các ô KPI dạng wireframe xám phẳng thiếu phân cấp thị giác.
4. **Spacing:** Không cân đối giữa cột hồ sơ trái và cột KPI/huy hiệu phải.
5. **Components:** Không dùng `PageHeader`; vẫn gọi modal inline `.figma-simple-modal` cho voucher và `MyTrekkingBookingsModal.jsx` (56 hex, 19 chữ siêu nhỏ) cho đơn đặt.
6. **Icons & Tương tác:** Có **fallback hardcode nguy hiểm** gây hiểu nhầm dữ liệu thật: tên `"Phương Thảo"`, điểm `450`, hạng `"Xanh Enthusiast"` ([ProfileFigmaPage.jsx:L49](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/ProfileFigmaPage.jsx#L49), [L52](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/ProfileFigmaPage.jsx#L52), [L74](file:///d:/SonTra_ReLoop/web/src/features/dashboard/pages/ProfileFigmaPage.jsx#L74)).
7. **Navigation & UX:** Nên dẫn liên kết thẳng sang `/dashboard/bookings` và `/dashboard/marketplace` thay vì mở modal trùng lặp.
8. **Responsive:** Bố cục `.figma-profile-layout` cần thay hoàn toàn bằng grid responsive chuẩn.
9. **States:** Fallback giả khiến khó phân biệt lỗi tải API với dữ liệu thực của tài khoản mới (`0` điểm).

### 4.12. Các Modal, Bell & Trang kết quả thanh toán (Nhóm High/Medium)
- **7 modal & bell dùng hex cứng + font lệch:** `ProfileEditModal.jsx` (125 hex), `MyTrekkingBookingsModal.jsx` (56 hex, 19 `text-[8–11px]`), `NotificationBell.jsx` (50 hex, 12 `text-[8–11px]`), `PayOSPaymentModal.jsx` (48 hex), `IncidentReportModal.jsx` (44 hex), `CertificateModal.jsx` (38 hex, dùng `Fraunces`), `MyIncidentReportsModal.jsx` (22 hex).
- **2 trang thanh toán:** `VNPayReturnPage.jsx` (12 hex) và `PayPalReturnPage.jsx` (12 hex) dùng `rounded-3xl`, `#2F5D4A` và `Be Vietnam Pro` — chưa đồng bộ với Design System chung. **Chưa xác minh runtime** với giao dịch cổng thanh toán thực tế.
- **2 component đã khá chuẩn:** `VendorProfileModal.jsx` (0 hex, `.sr-*`), `TourDraftCard.jsx` (1 hex, `.sr-*`). `TourGuideReviewForm.jsx` (0 hex, `.sr-*`) chỉ cần nâng 6 chỗ `text-[8–11px]`.

---

## 5. Tổng hợp các mục chưa thể xác minh runtime

| Hạng mục | Lý do chưa xác minh | Cách kiểm chứng ở bước triển khai |
|---|---|---|
| Trang chi tiết tour & checkout (`/dashboard/trekking/:tourId`) | Database hiện có 0 tour mở bán | Seed/tạo 1 tour test trong môi trường dev và kiểm tra full flow |
| Danh sách `/dashboard/bookings` có dữ liệu (bảng, hủy, hoàn tiền, đánh giá HDV) | Tài khoản Customer `id=53` có 0 đơn đặt | Test với tài khoản có đơn ở các trạng thái `pending`, `confirmed`, `completed`, `cancelled` |
| Phòng chat `/dashboard/inbox` có nhiều phòng, gửi tin, upload ảnh/tệp | Tài khoản Customer `id=53` có 0 đơn đặt | Test với 2+ phòng chat, gửi text + ảnh + file trên desktop & mobile |
| Live `PayOSPaymentModal`, `VNPayReturnPage`, `PayPalReturnPage` | Không thực hiện giao dịch thật trong đợt audit read-only | Test sandbox callback & UI state `success` / `pending` / `failed` |
| Đối chiếu 2 ảnh tham chiếu người dùng | Không có ảnh đính kèm trong prompt | Nhận lại 2 ảnh và tinh chỉnh token/layout nếu cần |
