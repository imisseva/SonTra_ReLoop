# SONTRARELOOP – QA Testing Report

Ngày lập: 2026-12-19  
Commit kiểm thử: `102abfa` — `main` khớp `origin/main`  
Phạm vi: Frontend React/Vite, backend Django/DRF, PostgreSQL/Supabase, API, CRUD, phân quyền và các luồng customer/vendor/admin.

## Kết luận điều hành

**Mức độ sẵn sàng demo: KHÔNG ĐẠT / chỉ có thể demo tĩnh frontend.**

Frontend build thành công và các public route trả app shell, nhưng backend không khởi động được vì cấu hình PostgreSQL/Supabase hiện tại bị từ chối (`FATAL: (ENOTFOUND) tenant/user ... not found`). Vì vậy không thể xác nhận đăng nhập, phân quyền, CRUD, Database, API, booking, Safe Trekking, Green Quest, điểm, voucher hay payment end-to-end. Không đánh dấu Pass cho các chức năng này.

## Bằng chứng đã thực thi

1. `git fetch origin`: local `102abfa77920bfd17250baaa6c950975a9ab6034` = `origin/main`.
2. `python manage.py check`: Pass, không có lỗi system check.
3. `python manage.py showmigrations --plan`: Fail kết nối DB.
4. `python manage.py runserver 127.0.0.1:8000`: Fail tại `check_migrations`, không bind backend.
5. `python manage.py test --noinput`: phát hiện **351 test**, nhưng fail khi create test DB.
6. `npm ci`: hoàn tất; npm audit báo **7 vulnerabilities** (3 moderate, 3 high, 1 critical).
7. `npm run build`: Pass; SSR/prerender tạo landing, tour list, 3 tour detail, partner, 404, robots và sitemap.
8. `npm test` sau build: **20 Pass / 9 Fail / 29 total**.
9. Vite runtime :5173: 12 route HTTP smoke đã gọi; các route trả 200 app shell. Đây chưa phải bằng chứng UI tương tác/responsive.

## Danh sách bug

| Bug ID | Mức độ | Khu vực | Hiện tượng / nguyên nhân bằng chứng | Hướng khắc phục |
|---|---|---|---|---|
| BUG-001 | Blocker / Critical | Database/Backend | Supabase PostgreSQL trả `ENOTFOUND tenant/user ... not found`; `runserver`, migration và 351 backend test không chạy | Cấp lại DB connection string/user/password/tenant đúng trong `backend/.env`, kiểm tra bằng `psql`/Django, chạy migrate và test lại |
| BUG-002 | High | Frontend testability/UI | `SaasSelect` truy cập `document` trong effect; React test renderer throw `ReferenceError: document is not defined`, làm hỏng admin review và toàn bộ nhóm vendor flash-sale | Guard DOM API (`typeof document !== 'undefined'`) hoặc dùng test environment DOM; chạy lại cả browser test và unit test |
| BUG-003 | Medium | Auth UI/test contract | Login copy thực tế khác expected; register copy thực tế khác expected | Chốt một source of truth cho copy/UI spec và cập nhật component hoặc expectation; xác nhận lại product wording |
| BUG-004 | Medium | Flash Sale pricing contract | Quote có thêm `adults_count`, `children_count` khiến deep-equal schema fail dù subtotal đang tính | Chuẩn hóa DTO response hoặc cập nhật contract/test; bảo đảm API và client cùng schema |
| BUG-005 | High | Environment/config | Không có `web/.env`; frontend fallback API là `http://localhost:8000/api/v1`, trong khi backend không chạy | Tạo env theo template với API base URL hợp lệ, Supabase URL/key hợp lệ và kiểm tra không commit secret |
| BUG-006 | High | Security/dependency | `npm ci` báo 7 vulnerability: 3 moderate, 3 high, 1 critical | Chạy audit triage, nâng dependency tương thích; không dùng `npm audit fix --force` mù quáng, phải build/test regression |

## Chức năng chưa hoàn thiện/chưa thể xác nhận

- Backend/API/Database toàn bộ chưa thể nghiệm thu do blocker DB.
- Đăng nhập, đăng ký, reset password và phân quyền chưa có runtime result; chỉ có auth render/mocked test một phần.
- User management, vendor approval, tour CRUD/review, Safe Trekking, Green Quest, missions, points, voucher, booking/order, payment, chat/notification và đồng bộ dữ liệu chưa được kiểm thử E2E.
- Responsive desktop/tablet/mobile, keyboard/accessibility và click từng button/form chưa được xác nhận bằng browser thực.
- Admin review và vendor flash-sale UI đang có lỗi `document` trong test renderer.
- Flash-sale quote schema chưa ổn định.

## Khuyến nghị điều kiện demo lại

1. Sửa/cấp lại credential PostgreSQL/Supabase và xác nhận `manage.py migrate` + `manage.py test` chạy được.
2. Sửa `SaasSelect`, chốt auth copy và quote schema.
3. Tạo `web/.env` hợp lệ cho API/Supabase trong môi trường demo.
4. Chạy lại API test theo role customer/vendor/staff/admin, sau đó chạy 4 E2E chính trong bảng test case.
5. Dùng browser automation để kiểm tra toàn bộ route, form, button, redirect và viewport responsive.
6. Không demo các luồng transaction/payment/reward khi chưa có kết quả Pass với dữ liệu test sạch và kiểm tra idempotency.

Chi tiết từng test case và trạng thái: [TEST_CASES.md](./TEST_CASES.md).
