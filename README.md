# Son Tra ReLoop — Sustainable Eco-Trekking & Conservation Platform

[![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)](https://www.python.org/) [![Django](https://img.shields.io/badge/Django-5.2%2B-092E20?logo=django&logoColor=white)](https://www.djangoproject.com/) [![DRF](https://img.shields.io/badge/DRF-3.15%2B-A30000?logo=django&logoColor=white)](https://www.django-rest-framework.org/) [![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL%20%26%20Storage-3ECF8E?logo=supabase&logoColor=white)](https://supabase.com/) [![Redis](https://img.shields.io/badge/Redis-7%20Alpine-DC382D?logo=redis&logoColor=white)](https://redis.io/) [![React](https://img.shields.io/badge/React-18.2-61DAFB?logo=react&logoColor=black)](https://react.dev/) [![Vite](https://img.shields.io/badge/Vite-5.0-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/) [![Flutter](https://img.shields.io/badge/Flutter-3.x-02569B?logo=flutter&logoColor=white)](https://flutter.dev/) [![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)

**Son Tra ReLoop** (Đồ án PBL6 — Đại học Bách Khoa, Đại học Đà Nẵng) là nền tảng du lịch sinh thái bền vững cho khu vực bán đảo Sơn Trà. Hệ thống kết nối **Du khách**, **Đơn vị lữ hành (Vendor)** và **Ban Quản lý Bán đảo Sơn Trà (BQL)** thông qua đặt tour trekking, check-in QR/GPS tại trạm kiểm soát, nhiệm vụ xanh (Green Points), báo cáo sự cố thực địa, trợ lý AI và bảng điều khiển ESG.

> **Phạm vi:** Dự án phục vụ đồ án PBL6 với các cổng thanh toán cấu hình ở chế độ sandbox/mock (VNPay, PayOS, PayPal, MoMo). Phân hệ Eco-Marketplace hiện ở mức nguyên mẫu (prototype) cho giai đoạn mở rộng tiếp theo.

## Architecture

```mermaid
flowchart LR
    W["Web App (React + Vite)<br/>Tourist · Partner · BQL Admin"] --> API["Django REST API (/api/v1/)<br/>9 Modular Apps · Gunicorn"]
    M["Mobile App (Flutter)<br/>Tourist · Tour Guide (GPS/QR)"] --> API

    API --> DB[("Supabase PostgreSQL<br/>PgBouncer")]
    API --> ST["Supabase Storage<br/>tour-images · licenses"]
    API --> RD[("Redis 7<br/>Cache & Rate Limit")]
    API --> AI["AI Services<br/>DeepSeek Chat · Gemini Guard"]
    API --> PAY["Payment Gateways<br/>VNPay · PayOS · PayPal · MoMo"]
```

| Giao diện / Ứng dụng | Đường dẫn / Nền tảng | Đối tượng & Chức năng chính |
| :--- | :--- | :--- |
| **Tourist Web Portal** | `/` & `/dashboard/*` | Tìm kiếm & đặt tour, Flash Sale, nhiệm vụ xanh, Green Points, Adventure Passport, AI chat |
| **Partner / Vendor Portal** | `/partner/*` & `/vendor/*` | Quản lý Trải nghiệm, vẽ tuyến & checkpoint (Leaflet/OSM), Chuyến khởi hành, Đơn đặt, doanh thu |
| **BQL Admin & Staff Portal** | `/bql-portal/login`, `/admin/*`, `/staff/*` | Dashboard ESG, duyệt đối tác, quản lý quỹ bảo tồn, xử lý sự cố thực địa, đối soát payout |
| **Companion Mobile App** | `mobile/` (Flutter) | Check-in QR/GPS trên tuyến, báo cáo sự cố, điểm danh đoàn & cảnh báo tách đoàn (`100m–1000m`), SOS |

## Business value

Hoạt động trekking truyền thống thiếu liên kết giữa đặt tour thương mại, kiểm soát an toàn trên tuyến và minh bạch đóng góp bảo tồn. Son Tra ReLoop khép kín vòng giá trị này: mỗi đơn đặt tour, lượt quét QR/GPS tại trạm kiểm soát, nhiệm vụ bảo vệ môi trường và giao dịch thanh toán đều được ghi nhận thành **Green Points** cho du khách, doanh thu minh bạch cho đối tác địa phương và dữ liệu **ESG / giám sát sự cố** theo thời gian thực cho Ban Quản lý.

## Challenges and solutions

| Thách thức | Giải pháp áp dụng |
| :--- | :--- |
| Kết nối Supabase PgBouncer với Django dễ lỗi server-side cursor | Bật `DISABLE_SERVER_SIDE_CURSORS=True`, `CONN_HEALTH_CHECKS=True` và `CONN_MAX_AGE=60` |
| Môi trường dev có thể chưa cài sẵn Redis | `build_caches()` tự động dùng `RedisCache` khi có `REDIS_URL` và fallback về `LocMemCache` |
| Chatbot AI có nguy cơ trả lời lạc đề hoặc tự ý thay đổi dữ liệu | Kết hợp Role Intent Guard (`gemini-embedding-001`) lọc ngữ cảnh và tool-calling chỉ đọc (`deepseek-chat`) |
| Rò rỉ thông tin nhạy cảm của cổng thanh toán ở client | Toàn bộ secret VNPay, PayOS, PayPal, MoMo và `SUPABASE_SERVICE_ROLE_KEY` chỉ lưu ở backend |
| Tốc độ tải trang web & SEO cho các trang công khai | Kết hợp TanStack React Query persist (`idb-keyval`) và SSR prerender (`scripts/prerender.mjs`) |
| Sóng di động chập chờn trên các tuyến trekking bán đảo | Xác thực checkpoint bằng mã QR kết hợp tọa độ GPS tại chỗ và hỗ trợ luồng đồng bộ thực địa |

## Technology choices

| Công nghệ | Lý do sử dụng |
| :--- | :--- |
| **Django 5.2 + DRF** | Tổ chức 9 module nghiệp vụ rõ ràng (`accounts`, `tours`, `orders`, `payments`, `challenging`, `gamification`, ...) |
| **Supabase (PostgreSQL + Storage)** | Lưu trữ dữ liệu quan hệ, xác thực JWT và phân tách bucket ảnh công khai/giấy phép |
| **Redis 7** | Cache truy vấn và giới hạn tần suất request (rate limiting) cho API và AI chat |
| **React 18 + Vite + Tailwind v4** | Xây dựng 3 cổng web trên cùng codebase với hiệu năng build nhanh và SSR prerender |
| **Leaflet & Recharts** | Trực quan hóa bản đồ tuyến trekking/checkpoint (OSM) và biểu đồ phân tích ESG, doanh thu |
| **Flutter** | Ứng dụng di động đa nền tảng hỗ trợ GPS (`geolocator`), quét QR và thao tác thực địa |
| **DeepSeek & Gemini Embeddings** | Hỗ trợ gợi ý tour theo nhu cầu/thể trạng sức khỏe và kiểm soát ý định hội thoại |
| **Docker Compose** | Đóng gói `backend` (Gunicorn) và `redis` đồng nhất giữa các môi trường |

## Quick start

### Prerequisites

- Git
- Python `3.12+` (hoặc Docker Desktop)
- Node.js `18+` & `npm`
- Flutter SDK `3.x+` (nếu chạy ứng dụng di động)
- Database **Supabase PostgreSQL** (hoặc PostgreSQL local)

### 1. Run Backend with Docker Compose

```powershell
git clone https://github.com/thaocute1/SonTra_ReLoop.git
cd SonTra_ReLoop
Copy-Item backend\.env.example backend\.env
```

Cập nhật thông tin kết nối database (`DB_*`), `SECRET_KEY` và các khóa dịch vụ trong `backend/.env`, sau đó khởi chạy:

```powershell
docker compose up -d --build
docker compose exec backend python manage.py migrate
```

Dừng container khi không sử dụng:

```powershell
docker compose down
```

### 2. Run Backend locally (without Docker)

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1    # Linux/macOS: source venv/bin/activate
pip install -r requirements.txt
Copy-Item .env.example .env
python manage.py migrate
python manage.py runserver
```

API chạy tại `http://localhost:8000` (API base: `http://localhost:8000/api/v1/`).

### 3. Run Web Frontend

```powershell
cd web
npm install
Copy-Item .env.example .env
npm run dev
```

Web chạy tại `http://localhost:5173`. Build production (kèm SSR prerender):

```powershell
npm run build       # Build client + SSR prerender
npm run build:spa   # Chỉ build SPA
```

### 4. Run Mobile App

```powershell
cd mobile
flutter pub get
flutter run
```

## Testing

```powershell
# Backend (Django test suite)
cd backend
python manage.py test

# Web (Node built-in test runner)
cd web
npm test

# Mobile (Flutter widget & unit tests)
cd mobile
flutter test
```

## Project structure

```text
backend/
  apps/           9 Django modules (accounts, vendors, tours, orders, payments,
                  challenging, gamification, flash_sales, cms_chatbot)
  common/         Email service, Supabase storage, permissions, pagination
  core/           Settings, URL routing, authentication, WSGI/ASGI
web/
  src/            Tourist, Partner/Vendor, and BQL Admin portals
  scripts/        SSR prerender and image optimization scripts
  tests/          Unit and integration tests (node --test)
mobile/
  lib/            Flutter app for trekkers and tour guides
  test/           Widget and repository unit tests
docs/             API contract, AI schemas, SQL scripts, UI/UX audit
QA_TESTING/       QA test plans and verification reports
PRODUCT.md        Product definition, user roles, and canonical terminology
docker-compose.yml
```

## Limitations & Documentation

- Các cổng thanh toán (**VNPay**, **PayOS**, **PayPal**, **MoMo**) trong cấu hình mẫu chạy ở chế độ sandbox/mock; không commit thông tin credentials thật lên Git.
- Tham số quy đổi chi tiết của **Green Points** (hệ số cá nhân/nhóm và mức quy đổi ưu đãi) và phân hệ **Eco-Marketplace** đang ở phạm vi mở rộng theo [PRODUCT.md](PRODUCT.md).
- Tài liệu chi tiết:
  - API & AI Chat Contract: [docs/api-contract.md](docs/api-contract.md), [docs/ai-user-response-schema.md](docs/ai-user-response-schema.md)
  - Mobile Guide & Security Audit: [docs/mobile-guide.md](docs/mobile-guide.md), [docs/MOBILE_SECURITY_AND_NPLUS1_AUDIT.md](docs/MOBILE_SECURITY_AND_NPLUS1_AUDIT.md)
  - Payment & Storage Setup: [docs/paypal-sandbox.md](docs/paypal-sandbox.md), [docs/tour-image-storage.md](docs/tour-image-storage.md)
  - UI/UX Audit & Design System: [docs/UI_UX_AUDIT/01_UI_UX_AUDIT.md](docs/UI_UX_AUDIT/01_UI_UX_AUDIT.md)
