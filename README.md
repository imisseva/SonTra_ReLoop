<div align="center">

# 🌿 Son Tra ReLoop

**Nền tảng du lịch sinh thái bền vững, đặt tour trekking & quản trị bảo tồn cho khu vực bán đảo Sơn Trà (Đà Nẵng)**

*Đồ án PBL6 — Trường Đại học Bách Khoa, Đại học Đà Nẵng*

[![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![Django](https://img.shields.io/badge/Django-5.2+-092E20?style=for-the-badge&logo=django&logoColor=white)](https://www.djangoproject.com/)
[![DRF](https://img.shields.io/badge/Django_REST-3.15+-A30000?style=for-the-badge&logo=django&logoColor=white)](https://www.django-rest-framework.org/)
[![PostgreSQL](https://img.shields.io/badge/Supabase_PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://supabase.com/)
[![Redis](https://img.shields.io/badge/Redis-7_Alpine-DC382D?style=for-the-badge&logo=redis&logoColor=white)](https://redis.io/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)

[![React](https://img.shields.io/badge/React-18.2-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-5.0-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Flutter](https://img.shields.io/badge/Flutter-3.x-02569B?style=for-the-badge&logo=flutter&logoColor=white)](https://flutter.dev/)
[![Leaflet](https://img.shields.io/badge/Leaflet-1.9-199900?style=for-the-badge&logo=leaflet&logoColor=white)](https://leafletjs.com/)

</div>

---

## Mục lục

- [Giới thiệu](#-giới-thiệu)
- [Tính năng chính theo vai trò](#-tính-năng-chính-theo-vai-trò)
- [Kiến trúc & Công nghệ sử dụng](#-kiến-trúc--công-nghệ-sử-dụng)
- [Cấu trúc thư mục](#-cấu-trúc-thư-mục)
- [Hướng dẫn cài đặt & Khởi chạy](#-hướng-dẫn-cài-đặt--khởi-chạy)
  - [1. Chạy Backend với Docker Compose](#1-chạy-backend-với-docker-compose)
  - [2. Chạy Backend thủ công (Local)](#2-chạy-backend-thủ-công-local)
  - [3. Chạy Web Frontend (React + Vite)](#3-chạy-web-frontend-react--vite)
  - [4. Chạy Mobile App (Flutter)](#4-chạy-mobile-app-flutter)
- [Kiểm thử (Testing)](#-kiểm-thử-testing)
- [Trợ lý AI & Thanh toán](#-trợ-lý-ai--thanh-toán)
- [Quy ước nhánh Git](#-quy-ước-nhánh-git)
- [Tài liệu liên quan](#-tài-liệu-liên-quan)

---

## 📖 Giới thiệu

**Son Tra ReLoop** (Sơn Trà REloop) là hệ sinh thái số kết nối **Du khách**, **Đơn vị lữ hành (Đối tác/Vendor)** và **Ban Quản lý Bán đảo Sơn Trà (BQL)** nhằm chuẩn hóa hoạt động du lịch trekking sinh thái, minh bạch hóa dữ liệu bảo tồn và nâng cao an toàn thực địa.

Mọi hoạt động trên hệ thống—từ đặt tour, điểm danh tại trạm kiểm soát bằng QR/GPS, hoàn thành nhiệm vụ xanh, đến thanh toán tách dòng cho quỹ bảo tồn—đều được ghi nhận đồng bộ để tạo ra **Green Points**, **Adventure Passport** cho du khách và bảng điều khiển **ESG & Giám sát sự cố** theo thời gian thực cho Ban Quản lý.

---

## ✨ Tính năng chính theo vai trò

| Vai trò | Cổng / Ứng dụng | Tính năng nổi bật |
| :--- | :--- | :--- |
| **Du khách (Eco-Tourist)** | Web (`/` & `/dashboard/*`)<br>Mobile App | • Tìm kiếm & đặt tour trekking, săn Flash Sale<br>• Trợ lý AI **ReLoop** tư vấn tour phù hợp thể trạng & lịch trình<br>• Check-in trạm kiểm soát bằng **QR/GPS**, hoàn thành **Nhiệm vụ xanh** & tích lũy **Green Points**<br>• Quyên góp quỹ bảo tồn & báo cáo sự cố thực địa kèm ảnh/tọa độ GPS |
| **Đối tác / Lữ hành (Vendor)** | Web (`/partner/*` & `/vendor/*`) | • Quản lý **Trải nghiệm**, xây dựng tuyến đường & điểm checkpoint trên bản đồ **Leaflet/OSM**<br>• Quản lý **Chuyến khởi hành**, **Đơn đặt**, phân công hướng dẫn viên & hộp thư khách hàng<br>• Theo dõi doanh thu, đối soát thanh toán & đánh giá từ du khách |
| **Ban Quản lý (BQL Admin & Staff)** | Web (`/bql-portal/login`, `/admin/*`, `/staff/*`) | • Dashboard tác động **ESG**, quản lý quỹ bảo tồn & phân bổ ngân sách<br>• Xét duyệt đối tác, kiểm duyệt nhiệm vụ cộng đồng & xử lý báo cáo sự cố<br>• Theo dõi chi trả (payout) & báo cáo vận hành |
| **Hướng dẫn viên (Tour Guide)** | Mobile App (`mobile/`) | • Điểm danh đoàn tại điểm xuất phát / trạm kiểm soát / kết thúc tuyến<br>• Cảnh báo tách đoàn theo khoảng cách GPS (`100m–1000m`) & hỗ trợ **SOS** thực địa |

---

## 🛠 Kiến trúc & Công nghệ sử dụng

### Backend (`backend/`)
- **Framework:** Python 3.12, Django `>=5.2,<6.0`, Django REST Framework `>=3.15`
- **Cơ sở dữ liệu & Cache:** PostgreSQL (Supabase PostgreSQL via `psycopg2-binary`), Redis `7-alpine` (fallback `LocMemCache`)
- **Xác thực & Lưu trữ:** PyJWT, Supabase Auth JWT, Supabase Storage (`tour-images`, `community-images`, `vendor-licenses`), Google & Facebook OAuth
- **AI Services:** DeepSeek API (`deepseek-chat`) cho chatbot tìm kiếm tour & gợi ý nháp tour; Google Gemini (`gemini-embedding-001`) cho bộ lọc ngữ cảnh (Role Intent Guard)
- **Thanh toán:** VNPay, PayOS (VietQR & Payout), PayPal Sandbox, MoMo
- **Triển khai:** Gunicorn + Docker / Docker Compose

### Web Frontend (`web/`)
- **Core:** React 18, Vite 5 (hỗ trợ build SPA & SSR prerender), React Router v6
- **UI & Styling:** Tailwind CSS v4 (`@tailwindcss/vite`), Lucide Icons, Font `Be Vietnam Pro` & `Fraunces`
- **State & Data:** TanStack React Query v5 (`persist-client` + `idb-keyval`), Axios, Supabase JS
- **Bản đồ & Biểu đồ:** Leaflet + React-Leaflet (bản đồ tuyến trekking), Recharts (biểu đồ ESG & doanh thu)

### Mobile App (`mobile/`)
- **Framework:** Flutter (Dart SDK `>=3.0.0 <4.0.0`)
- **Thiết bị & Tích hợp:** `geolocator` (GPS tracking), `qr_flutter`, `image_picker`, `webview_flutter`, `flutter_secure_storage`, Google Sign-In & Facebook Auth

---

## 📁 Cấu trúc thư mục

```text
SonTra_ReLoop/
├── backend/                  # Django REST API (9 modular apps)
│   ├── apps/
│   │   ├── accounts/         # Tài khoản, phân quyền, xác thực OAuth/JWT
│   │   ├── vendors/          # Cổng đối tác, hồ sơ & phê duyệt vendor
│   │   ├── tours/            # Trải nghiệm trekking, tuyến đường, checkpoint, review
│   │   ├── orders/           # Đơn đặt tour & quản lý chuyến khởi hành
│   │   ├── payments/         # VNPay, PayOS, PayPal, MoMo & đối soát payout
│   │   ├── challenging/      # Nhiệm vụ xanh, check-in QR/GPS & sự cố thực địa
│   │   ├── gamification/     # Green Points, huy hiệu & Adventure Passport
│   │   ├── flash_sales/      # Chương trình ưu đãi & Flash Sale
│   │   └── cms_chatbot/      # Trợ lý AI (DeepSeek) & bộ lọc ý định (Gemini)
│   ├── common/               # Email service, Supabase storage, permissions, pagination
│   ├── core/                 # Settings, URLs, WSGI/ASGI, authentication
│   ├── Dockerfile
│   └── requirements.txt
├── web/                      # React + Vite (3 Portals: Tourist / Partner / BQL Admin)
│   ├── scripts/              # Prerender SSR & tối ưu hình ảnh
│   ├── src/
│   └── tests/                # Unit & integration tests (node --test)
├── mobile/                   # Flutter App (Du khách & Hướng dẫn viên)
│   ├── lib/
│   └── test/
├── docs/                     # ERD, API contract, AI schema, UI/UX audit & hướng dẫn
├── QA_TESTING/               # Tài liệu & kịch bản kiểm thử QA
├── docker-compose.yml        # Khởi chạy Redis + Django Backend
└── PRODUCT.md                # Đặc tả định hướng sản phẩm & thuật ngữ chuẩn
```

---

## 🚀 Hướng dẫn cài đặt & Khởi chạy

### Yêu cầu tiên quyết
- **Python 3.12+** (hoặc **Docker & Docker Compose**)
- **Node.js 18+** & **npm**
- **Flutter SDK 3.x+** (nếu chạy mobile app)
- Tài khoản / kết nối **Supabase PostgreSQL** (hoặc PostgreSQL local)

---

### 1. Chạy Backend với Docker Compose

Cách nhanh nhất để khởi chạy `backend` (cổng `8000`) cùng `redis`:

```bash
cp backend/.env.example backend/.env
# Điền thông tin DB (Supabase PostgreSQL), SECRET_KEY và các API key cần thiết vào backend/.env

docker compose up --build
```

Sau khi container chạy, thực hiện migrate database:

```bash
docker compose exec backend python manage.py migrate
```

---

### 2. Chạy Backend thủ công (Local)

```bash
cd backend
python -m venv venv

# Kích hoạt môi trường ảo:
# Linux/macOS:
source venv/bin/activate
# Windows (PowerShell):
.\venv\Scripts\Activate.ps1

pip install -r requirements.txt
cp .env.example .env        # Cấu hình DB_NAME, DB_USER, DB_PASSWORD, DB_HOST, DB_PORT...
python manage.py migrate
python manage.py runserver
```

API mặc định chạy tại `http://localhost:8000` (API base: `http://localhost:8000/api/v1/`).

---

### 3. Chạy Web Frontend (React + Vite)

```bash
cd web
npm install
cp .env.example .env        # Kiểm tra VITE_API_BASE_URL=http://localhost:8000/api/v1
npm run dev
```

Ứng dụng web chạy tại `http://localhost:5173`.

Build production (bao gồm SSR prerender):

```bash
npm run build
# Hoặc chỉ build SPA:
npm run build:spa
```

---

### 4. Chạy Mobile App (Flutter)

```bash
cd mobile
flutter pub get
flutter run
```

---

## 🧪 Kiểm thử (Testing)

- **Backend (Django):**
  ```bash
  cd backend
  python manage.py test
  ```
- **Web (Node Test Runner):**
  ```bash
  cd web
  npm test
  ```
- **Mobile (Flutter):**
  ```bash
  cd mobile
  flutter test
  ```

---

## 🤖 Trợ lý AI & Thanh toán

### AI Chat Assistant
- **Endpoint:** `POST /api/v1/cms-chatbot/agent/chat/` (yêu cầu JWT Bearer token).
- **Cấu hình:** Đặt `AI_AGENT_DEEPSEEK_API_KEY` và `AI_INTENT_GEMINI_API_KEY` trong `backend/.env`. Không truyền API key từ phía client.
- **Phạm vi:** Tư vấn và tìm kiếm các tour đang ở trạng thái *published*, hỗ trợ gợi ý theo thể trạng sức khỏe (chỉ đọc dữ liệu, không tự ý đặt tour hay thay đổi DB). Xem chi tiết tại [docs/api-contract.md](docs/api-contract.md).

### Cổng thanh toán
Backend hỗ trợ tích hợp sandbox/live cho **VNPay**, **PayOS (VietQR & Payout)**, **PayPal Sandbox** và **MoMo**. Cấu hình biến môi trường tương ứng trong `backend/.env` (tham khảo `backend/.env.example` và [docs/paypal-sandbox.md](docs/paypal-sandbox.md)).

---

## 🔀 Quy ước nhánh Git

- `main` — Code ổn định, đã qua review và kiểm thử
- `dev` — Nhánh tích hợp chung cho các tính năng mới
- `feature/<ten-tinh-nang>` — Tách từ `dev`, mở Pull Request về `dev` sau khi hoàn thành

---

## 📚 Tài liệu liên quan

- **Định hướng sản phẩm & thuật ngữ:** [PRODUCT.md](PRODUCT.md)
- **API Contract & AI Schema:** [docs/api-contract.md](docs/api-contract.md), [docs/ai-user-response-schema.md](docs/ai-user-response-schema.md), [docs/frontend-chat-schema-handover.md](docs/frontend-chat-schema-handover.md)
- **Hướng dẫn Mobile & Audit:** [docs/mobile-guide.md](docs/mobile-guide.md), [docs/MOBILE_SECURITY_AND_NPLUS1_AUDIT.md](docs/MOBILE_SECURITY_AND_NPLUS1_AUDIT.md)
- **Lưu trữ ảnh & Thanh toán:** [docs/tour-image-storage.md](docs/tour-image-storage.md), [docs/paypal-sandbox.md](docs/paypal-sandbox.md)
- **Thiết kế UI/UX & Figma:** [docs/UI_UX_AUDIT/01_UI_UX_AUDIT.md](docs/UI_UX_AUDIT/01_UI_UX_AUDIT.md), [docs/figma-link.md](docs/figma-link.md)
