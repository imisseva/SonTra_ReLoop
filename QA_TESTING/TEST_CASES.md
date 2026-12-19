# SONTRARELOOP – Test Case & Execution Log

Ngày kiểm thử: 2026-12-19  |  Môi trường: Windows, Python 3.13.9, Node v24.11.0, npm 11.6.1  
Commit: `102abfa` (đã đồng bộ với `origin/main`)  
Quy ước: **PASS** chỉ khi đã chạy và quan sát được kết quả; **FAIL** là kiểm thử chạy được nhưng phát hiện lỗi; **BLOCKED** là không thể thực hiện vì lỗi môi trường/phụ thuộc.

## A. Test case đã chạy

| ID | Chức năng | Bước / dữ liệu đầu vào | Kết quả mong đợi | Kết quả thực tế | Trạng thái |
|---|---|---|---|---|---|
| FE-001 | Build web production | `npm run build` | Build, SSR và prerender thành công | Vite SPA, SSR, 7 route prerender, robots/sitemap đều sinh thành công | PASS |
| FE-002 | Landing page HTTP | GET `/` trên Vite :5173 | HTTP 200, trả app shell | 200, 2,560 bytes | PASS |
| FE-003 | Danh sách tour HTTP | GET `/tour` | HTTP 200 | 200 | PASS |
| FE-004 | Chi tiết tour HTTP | GET `/tour/trekking-dinh-ban-co` | HTTP 200 | 200 | PASS |
| FE-005 | Login route HTTP | GET `/login` | HTTP 200 | 200 | PASS |
| FE-006 | Register route HTTP | GET `/register` | HTTP 200 | 200 | PASS |
| FE-007 | Forgot password route | GET `/forgot-password` | HTTP 200 | 200 | PASS |
| FE-008 | Partner routes | GET `/partner`, `/partner/login` | HTTP 200 | Cả hai 200 | PASS |
| FE-009 | Admin login route | GET `/bql-portal/login` | HTTP 200 | 200 | PASS |
| FE-010 | Protected route fallback | GET `/dashboard`, `/admin/users` không token | SPA trả về và client redirect login | HTTP 200 app shell; chưa thể xác nhận redirect do không có browser session | BLOCKED |
| FE-011 | 404 route | GET route không tồn tại | Hiển thị NotFoundPage | HTTP 200 app shell; cần browser để xác nhận component | BLOCKED |
| FE-012 | SEO prerender | Chạy test `seo-prerender.test.mjs` sau build | HTML, canonical, JSON-LD, robots/sitemap đúng | 6 test SEO PASS | PASS |
| FE-013 | Auth render – login | Test render không có Google config | Form email hiện đúng nội dung kỳ vọng | Assertion copy thực tế `Tiếp tục hành trình xanh` khác expected `Tham gia cộng đồng xanh` | FAIL |
| FE-014 | Auth render – register | Test render không có Google config | Form đăng ký hiện đúng nội dung kỳ vọng | Assertion copy thực tế `Tạo tài khoản Eco-Explorer` khác expected `Trải nghiệm thiên nhiên đích thực` | FAIL |
| FE-015 | Auth render – forgot password | Test render không có Google config | Form khôi phục hiện đúng | Test PASS | PASS |
| FE-016 | Admin review page | Render page, load review queue, approve pending review | Page render và approve thành công | `SaasSelect` throw `ReferenceError: document is not defined` trong test renderer | FAIL |
| FE-017 | Vendor experiences page | Render trang experience | Trang render được | Cùng lỗi `SaasSelect`/`document` | FAIL |
| FE-018 | Flash Sale pending tour | Render tour pending, không cho đăng ký | Hiển thị approval state, chặn đăng ký | Bị dừng bởi lỗi `SaasSelect` trước assertion | FAIL |
| FE-019 | Flash Sale registration valid | Mở modal, chọn session, token vendor | Gửi API đúng token/session | Bị dừng bởi lỗi `SaasSelect` | FAIL |
| FE-020 | Flash Sale API rejection | API trả lỗi | Modal giữ input và hiển thị lỗi | Bị dừng bởi lỗi `SaasSelect` | FAIL |
| FE-021 | Flash Sale expired auth | Token hết hạn | Hiện action partner login | Bị dừng bởi lỗi `SaasSelect` | FAIL |
| FE-022 | Flash Sale invalid price | Promo price không hợp lệ | Client chặn trước khi gửi | Bị dừng bởi lỗi `SaasSelect` | FAIL |
| FE-023 | Tier state | `computeClientTierState` với `sold_quantity` | Tính remaining/next tier | Test PASS | PASS |
| FE-024 | Tier quote | Số khách vượt ranh giới tier | Chia giá đúng và object đúng schema | Giá tính được nhưng dư fields `adults_count`, `children_count`, deepEqual fail | FAIL |
| FE-025 | Tier single price | Flash sale một giá | Quote đúng | Test PASS | PASS |
| FE-026 | Admin review API behavior | Mock authenticated queue/approve/reject/conflict/filter | Queue và trạng thái xử lý đúng | 5 test review behavior PASS; chỉ page render fail | PASS |
| FE-027 | Vendor review dashboard | Mock list/reply/empty reviews | Hiển thị/reply/empty state đúng | 3 test PASS | PASS |
| FE-028 | Google OAuth guard | Không có config, loading/failed/configured SDK | Không init sai; configured gọi auth | 3 test PASS | PASS |
| FE-029 | Optimized assets | Kiểm tra WebP/AVIF kích thước | Asset tồn tại, nhỏ hơn source | Test PASS | PASS |
| BE-001 | Django system check | `python manage.py check` | Không có lỗi cấu hình code | `System check identified no issues` | PASS |
| BE-002 | Database connection | `showmigrations`, kết nối `.env` | Kết nối PostgreSQL thành công | Supabase trả `FATAL: (ENOTFOUND) tenant/user ... not found` | FAIL |
| BE-003 | Backend startup | `python manage.py runserver 127.0.0.1:8000` | Server bind port 8000 | Dừng tại `check_migrations` vì DB không kết nối | FAIL |
| BE-004 | Django test suite | `python manage.py test --noinput` | Tạo test DB và chạy 351 test | Found 351, nhưng không create test DB vì cùng lỗi PostgreSQL | BLOCKED |
| BE-005 | API root | GET `/` backend | JSON status `ok` | Không có backend listener để gọi | BLOCKED |
| BE-006 | Auth success/failure | POST login/register sai/đúng dữ liệu | JWT hoặc validation error đúng | Không thể thực hiện do backend/DB không chạy | BLOCKED |
| BE-007 | Authorization | Gọi endpoint customer/vendor/admin bằng token sai role | 401/403 đúng | Không thể thực hiện | BLOCKED |
| BE-008 | Tours CRUD/validation | GET/POST/PATCH/DELETE tour, dữ liệu invalid | CRUD và validation đúng | Không thể thực hiện | BLOCKED |
| BE-009 | User management CRUD | Admin list/create/update/deactivate | Phân quyền và dữ liệu đồng bộ | Không thể thực hiện | BLOCKED |
| BE-010 | Safe Trekking | Tạo/đọc checkpoint, route, trạng thái trek | Luồng trekking đúng | Không thể thực hiện | BLOCKED |
| BE-011 | Green Quest/Missions | List mission, submit/approve/reject | Điểm và trạng thái cập nhật đúng | Không thể thực hiện | BLOCKED |
| BE-012 | Rewards/Vouchers | Earn/redeem/list voucher, invalid/expired | Không double-spend, validation đúng | Không thể thực hiện | BLOCKED |
| BE-013 | Orders/booking | Tạo booking, trạng thái, invalid capacity | Transaction và lỗi đúng | Không thể thực hiện | BLOCKED |
| BE-014 | Payments | VNPay/PayPal/PayOS callback success/failure | Signature, idempotency, status đúng | Không thể thực hiện; không dùng payment thật | BLOCKED |
| BE-015 | Vendor/admin CRUD | Vendor approval, tour review, payout | Role và sync đúng | Không thể thực hiện | BLOCKED |
| BE-016 | Chat/notification | Chat, notification read/unread | Auth, lưu và đồng bộ đúng | Không thể thực hiện | BLOCKED |
| BE-017 | Database migrations | `migrate`, kiểm tra schema | Migration đầy đủ, không lỗi | Không thể truy cập DB | BLOCKED |
| E2E-001 | Customer end-to-end | Register → login → tour → booking → payment → reward | Hoàn tất và dữ liệu nhất quán | BLOCKED từ backend/DB | BLOCKED |
| E2E-002 | Vendor end-to-end | Onboard → approval → create tour → flash sale → booking | Hoàn tất theo role | BLOCKED từ backend/DB; UI flash-sale còn lỗi DOM | BLOCKED |
| E2E-003 | Admin end-to-end | Login → approve vendor/tour → mission/voucher/user | Quyền và cập nhật đúng | BLOCKED từ backend/DB; admin review render FAIL | BLOCKED |
| E2E-004 | Responsive/accessibility | Browser desktop/tablet/mobile, click toàn bộ control/form | Không overflow, thao tác được | Chưa có browser automation trong workspace; chưa đánh dấu Pass | BLOCKED |

## B. Tổng hợp execution

- Web automated: **29 test: 20 Pass, 9 Fail** (sau khi build trước).
- Web HTTP route smoke: **9 route Pass ở mức HTTP app-shell**, 3 route cần browser để xác nhận hành vi client nên Blocked.
- Backend: `check` Pass; **351 test được phát hiện nhưng bị Blocked** trước khi chạy do database.
- Tổng test case trong bảng: **50** — **18 Pass**, **12 Fail**, **20 Blocked**. Ngoài bảng này, bộ automated web có 20/29 Pass vì một số assertion/mocked cases chi tiết hơn bảng chức năng; các PASS HTTP chỉ xác nhận response/app shell, không thay thế kiểm thử tương tác UI.
