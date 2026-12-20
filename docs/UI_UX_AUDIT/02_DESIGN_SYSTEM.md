# 02. DESIGN SYSTEM ĐỀ XUẤT – SONTRA RELOOP (USER ROLE v3)

> **Định hướng phong cách:** *Modern Eco Travel SaaS* — tối giản, thoáng, chuyên nghiệp, tôn vinh sắc xanh rừng biển Sơn Trà và dễ đọc cho tiếng Việt có dấu.  
> **Cơ sở tham chiếu:** Lấy hệ token đã được kiểm chứng thực tế tại `/dashboard/inbox` ([trip-chat.css](file:///d:/SonTra_ReLoop/web/src/styles/trip-chat.css)) làm điểm hội tụ, hợp nhất các mảnh `.sr-*`, `.figma-*` và modal về **một nguồn chân lý duy nhất** cho Role User.  
> **Phạm vi cô lập:** Áp dụng dưới phạm vi Role User (`[data-user-theme]` hoặc `.sr-user-scope` / biến `--sr-*` được cập nhật có kiểm soát), **không làm thay đổi giao diện Admin, Staff và Vendor**.

> [!NOTE]
> Nếu bạn gửi bổ sung 2 ảnh tham chiếu, các thông số màu sắc phụ, mật độ khoảng trắng và tỷ lệ bo góc trong tài liệu này sẽ được rà soát và hiệu chỉnh lại trước khi code.

---

## 1. Hệ thống màu sắc (Color Palette)

### 1.1. Màu thương hiệu & Nền trung tính

| Token CSS | Giá trị Hex | Mục đích sử dụng | Ghi chú tương phản (WCAG) |
|---|---|---|---|
| `--sr-primary` | `#356B55` | CTA chính, tab active, link quan trọng, icon nổi bật | Đạt **AA** với chữ trắng `#FFFFFF` (≈ 6.1:1) |
| `--sr-primary-hover` | `#2A5745` | Hover nút chính / interactive active | Đạt **AA/AAA** với chữ trắng |
| `--sr-primary-active` | `#214637` | Pressed state | — |
| `--sr-primary-soft` | `#EBF3EF` | Nền active nav item, badge nhẹ, highlight chip | Dùng kèm chữ `#214637` hoặc `#356B55` |
| `--sr-primary-border` | `#C5DDD2` | Viền thẻ nổi bật nhẹ, outline chip | — |
| `--sr-secondary` | `#8B6B3E` | Màu nhấn đất/gỗ Sơn Trà (điểm thưởng, huy hiệu eco, cảnh báo nhẹ) | Đạt **AA** khi dùng làm chữ trên nền sáng |
| `--sr-secondary-soft` | `#FAF6EE` | Nền thẻ RE-Points, badge hạng thành viên | Dùng kèm chữ `#6B502C` |
| `--sr-bg` | `#F7F8F5` | Nền tổng thể toàn ứng dụng User | Giữ không gian dịu mắt, tự nhiên |
| `--sr-surface` | `#FFFFFF` | Nền card, modal, panel, sidebar, input | — |
| `--sr-surface-subtle` | `#F2F4F0` | Nền hover hàng bảng, thanh công cụ phụ, skeleton base | — |
| `--sr-border` | `#E5EAE5` | Viền card, divider, input mặc định | Nhẹ, tinh tế, không nặng mắt |
| `--sr-border-strong` | `#CFD8D0` | Viền hover, viền focus phụ, table header separator | — |

### 1.2. Màu chữ (Text Hierarchy)

| Token CSS | Giá trị Hex | Sử dụng | Tương phản trên `#FFFFFF` |
|---|---|---|---|
| `--sr-text` | `#26352E` | Tiêu đề, nội dung chính, giá trị KPI | ~12.8:1 (AAA) |
| `--sr-text-secondary` | `#516159` | Mô tả, metadata quan trọng, label form | ~6.4:1 (AA+) |
| `--sr-text-muted` | `#5E6B64` | Chú thích nhỏ, caption, timestamp *(ưu tiên cho chữ `12–13px`)* | ~5.4:1 (AA) |
| `--sr-text-subtle` | `#84918A` | Placeholder input, icon phụ, disabled *(không dùng cho văn bản cần đọc chính)* | ~3.2:1 (Large/UI only) |

### 1.3. Màu ngữ nghĩa (Semantic Colors)

| Nhóm | Main (Text/Icon) | Soft (Background) | Border | Dùng cho |
|---|---|---|---|---|
| **Success** | `#2E6F4E` | `#EAF4EE` | `#BFE0CD` | Đã xác nhận, hoàn thành, thanh toán thành công |
| **Warning** | `#9A6B26` | `#FCF5E8` | `#EAD5AD` | Chờ xác nhận, sắp khởi hành, cảnh báo nhẹ |
| **Danger** | `#B4433A` | `#FCEEEA` | `#EAC3BD` | Đã hủy, lỗi hệ thống, hết hạn, nút nguy hiểm |
| **Info** | `#2E637A` | `#EDF4F7` | `#C1D7E0` | Thông tin hành trình, hướng dẫn, trạng thái trung tính |

> **Quy tắc dọn màu cũ:** Loại bỏ dần `#176B50`, `#4A6B5D`, `#2F5D4A`, `#0E5A46` và mọi mã hex viết cứng trong JSX/Tailwind tùy ý (`bg-[#...]`, `text-[#...]`) ở các file Role User.

---

## 2. Typography (Chuẩn chữ tiếng Việt)

### 2.1. Font Family
```css
--sr-font-sans: 'Inter', 'Be Vietnam Pro', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
```
- **Bỏ hẳn** `Roboto` (từ `user-figma.css`) và `Fraunces` (từ `CertificateModal` / modal legacy — chỉ giữ serif cho phần *tên người nhận trên bằng chứng nhận in PDF* nếu thực sự cần).
- Bắt buộc bật `font-variant-numeric: tabular-nums` cho giá tiền, điểm RE-Points, số lượng, đếm ngược Flash Sale và cột bảng.

### 2.2. Typography Scale (Sàn tối thiểu `12px` — cấm `8px–11px`)

| Vai trò | Size | Weight | Line Height | Letter Spacing | Ghi chú |
|---|---:|---:|---:|---:|---|
| **Display / Hero KPI** | `28px–32px` | `700` | `1.2` | `-0.02em` | Chỉ dùng ở KPI chính hoặc Empty hero |
| **H1 (Page Title)** | `24px` (`1.5rem`) | `700` | `1.3` | `-0.015em` | **Mỗi trang đúng 1 thẻ `<h1>`** qua `PageHeader` |
| **H2 (Section Title)** | `18px` (`1.125rem`) | `600` | `1.35` | `-0.01em` | Tiêu đề section, modal title |
| **H3 (Card Title)** | `15px–16px` | `600` | `1.4` | `0` | Tên tour, tên voucher, card header |
| **Body** | `14px` (`0.875rem`) | `400` | `1.55` | `0` | Văn bản đọc chính, input, cell bảng |
| **Body Small / Meta** | `13px` (`0.8125rem`) | `400–500` | `1.45` | `0` | Mô tả phụ, metadata, nav phụ |
| **Caption / Badge** | `12px` (`0.75rem`) | `500–600` | `1.3` | `0.01em` | **Kích thước nhỏ nhất được phép** (badge, timestamp, helper text) |

---

## 3. Khoảng cách, Lưới & Responsive (Spacing & Grid)

### 3.1. Spacing Scale (bội số `4px`)
`4px` (xs) · `8px` (sm) · `12px` (md-) · `16px` (md) · `20px` (lg-) · `24px` (lg) · `32px` (xl) · `40px` (2xl) · `48px` (3xl)

- Padding ngoài vùng nội dung: `16px` (mobile), `24px` (tablet/laptop), `28px–32px` (desktop `≥1280px`).
- Padding trong card: `16px` (compact/mobile), `20px` (mặc định), `24px` (hero/summary card).
- Khoảng cách giữa các section dọc: `24px`.
- Gap mặc định trong grid card: `16px` (mobile/tablet), `20px` (desktop).

### 3.2. Container & Breakpoints
- **Max-width trang nội dung chuẩn:** `1360px`, căn giữa trong `.sr-main`.
- **Trang dạng ứng dụng (full-bleed flush):** `/dashboard/inbox` và `/dashboard/assistant` dùng `.sr-main.is-flush` (fluid 100%, không bị padding thừa hay tràn dọc đẩy topbar).
- **Lưới:** `12 cột` trên desktop; tự rút còn `2 cột` hoặc `1 cột` trên tablet/mobile.

| Breakpoint | Kích thước | Quy tắc layout |
|---|---|---|
| Mobile | `< 768px` | 1 cột; bottom dock cố định; danh sách chat/AI history dạng drawer/view switch; không ép 3 cột |
| Tablet | `768px – 1023px` | 2 cột card; sidebar thu gọn thành drawer |
| Laptop | `1024px – 1279px` | Sidebar trái cố định (`240px`); panel phụ (chat info / AI history) có thể thu gọn |
| Desktop | `≥ 1280px` | Đầy đủ layout chuẩn; kiểm thử bắt buộc tại `1440×900` và `1920×1080` |

---

## 4. Bo góc & Đổ bóng (Border Radius & Elevation)

| Token | Giá trị | Áp dụng |
|---|---|---|
| `--sr-radius-sm` | `10px` | Input, select, button, icon box |
| `--sr-radius-md` | `12px–14px` | Card con, bubble chat, toast, alert box |
| `--sr-radius-lg` | `16px` | Card chính, panel, modal, table container *(bỏ `24px`/`28px` legacy)* |
| `--sr-radius-pill` | `9999px` | Badge, avatar, chip filter, tab pill |

| Token Shadow | Giá trị | Áp dụng |
|---|---|---|
| `--sr-shadow-none` | `none` | Card mặc định (ưu tiên border `1px solid #E5EAE5`) |
| `--sr-shadow-sm` | `0 1px 2px rgba(38, 53, 46, 0.05)` | Hover nhẹ, dropdown nhỏ, button primary |
| `--sr-shadow-md` | `0 6px 20px rgba(38, 53, 46, 0.08)` | Popover, notification dropdown, sticky panel |
| `--sr-shadow-lg` | `0 16px 40px rgba(38, 53, 46, 0.14)` | Modal dialog, drawer |

---

## 5. Quy chuẩn Component dùng chung

| Component | Quy chuẩn thiết kế |
|---|---|
| **`PageHeader`** | Đúng **1 thẻ `<h1>` (`24px/700`)**, mô tả phụ `13px–14px` màu `--sr-text-secondary`, breadcrumb tùy chọn, khe action bên phải. Dùng cho mọi trang thường (kể cả Nhiệm vụ xanh & Hồ sơ cá nhân). |
| **`Button`** | Cao `36px` (`sm`), `40px` (`md`), `44px` (`lg`). Bo `10px`. Biến thể: `primary` (`#356B55`), `secondary` (trắng + viền `#CFD8D0`), `ghost`, `danger`. Trạng thái hover, disabled (`opacity: 0.55`), loading spinner rõ ràng. |
| **`Input` / `Textarea` / `SaasSelect`** | Cao `40px`, bo `10px`, nền `#FFFFFF`, viền `#E5EAE5`, focus ring `0 0 0 3px rgba(53,107,85,0.14)` + border `#356B55`. Luôn có label rõ và dòng helper/error `12px`. |
| **`Card` / `Surface`** | Nền `#FFFFFF`, viền `1px solid #E5EAE5`, bo `16px`, padding `20px–24px`, hạn chế lồng card quá 2 cấp (card-in-card). |
| **`Badge`** | Bo pill `9999px`, cao `24px`, chữ `12px/600`, padding ngang `10px`. Đúng 4 sắc semantic (`success/warning/danger/info`) + `neutral` + `eco` (`#FAF6EE`). Không nhân đôi badge cùng nghĩa (như ở Flash Sale). |
| **`Tabs`** | Dùng **1 kiểu thống nhất** (underline hoặc segmented pill nền `#F2F4F0` active `#FFFFFF`) cho toàn app — thay thế kiểu `walletFilter` rời rạc. |
| **`Table`** | Header `12px/600` chữ hoa nhẹ hoặc title-case màu `--sr-text-secondary`, nền `#F7F8F5`, dòng cao tối thiểu `52px`, hover `#F2F4F0`, số dùng `tabular-nums`, cuộn ngang bọc trong container `overflow-x-auto` trên mobile. |
| **`ModalShell`** | Nền overlay `rgba(38,53,46,0.45)` + blur nhẹ, hộp bo `16px`, header có title + nút `X`, body cuộn độc lập, footer căn phải chứa CTA. **Dùng chung cho 7 modal đang hardcode hex.** |
| **`Toast` / Feedback** | Thay thế **toàn bộ `alert()`** bằng toast góc phải trên (auto-dismiss 4s, nút đóng, 4 sắc semantic). |
| **`Sidebar` & `Topbar`** | Sidebar rộng `240px` (desktop), nền `#FFFFFF`, viền phải `1px solid #E5EAE5`, item cao `40px`, bo `10px`, active nền `#EBF3EF` + chữ/icon `#214637`. Phải hiển thị đủ mọi route chính gồm cả **Nhiệm vụ xanh** và **Phòng chat**. Topbar cao `64px`, cố định trên cùng — **tuyệt đối không để trang con che/đẩy mất topbar**. |

---

## 6. Quy chuẩn Trạng thái (Empty, Loading Skeleton, Error, Success)

1. **Empty State:**
   - Phải **trải toàn vùng container (`col-span-full`)**, tuyệt đối không bị nhốt vào 1 cột grid hẹp (lỗi ở `/dashboard/tasks`).
   - Gồm: Icon/illustration nhẹ màu `--sr-primary` trong vòng nền `--sr-primary-soft` + Tiêu đề `16px/600` + Mô tả `13px–14px` **đúng ngữ cảnh** (phân biệt *"chưa có dữ liệu"* vs *"không khớp bộ lọc"*) + 1 CTA chính.
2. **Loading Skeleton:**
   - Nền `#ECEFEA` với hiệu ứng shimmer mượt (`#F4F6F3`), bo góc khớp layout thật (card/row/text line). **Không** dùng khối chữ nhật trắng trơn như ở `/dashboard/tasks` hiện tại.
3. **Error State:**
   - Box nền `#FCEEEA`, viền `#EAC3BD`, icon cảnh báo `#B4433A`, thông điệp ngắn gọn tiếng Việt + nút `"Thử lại"`. Không hiển thị dữ liệu fallback giả (như `"Phương Thảo"` / `450` ở `/dashboard/profile`).
4. **Success State:**
   - Thông báo inline hoặc toast `#EAF4EE` / `#2E6F4E`, kèm hành động tiếp theo rõ ràng (vd: *"Xem đơn đặt"* / *"Mở ví voucher"*).

---

## 7. Checklist kiểm tra khi triển khai từng trang

- [ ] Chỉ 1 `<h1>` ngữ nghĩa mỗi trang.
- [ ] Không còn `text-[8px..11px]`, không còn `alert()`.
- [ ] Không còn class `.figma-*` hoặc `<AdminPageShell>` ở trang Role User.
- [ ] Không còn hex cứng cho UI chrome (chỉ dùng biến `--sr-*`).
- [ ] Không lồng `<main>` trong `<main>`.
- [ ] Kiểm thử `1440×900`, `1920×1080`, `820×1024`, `390×844` không có horizontal scrollbar.
