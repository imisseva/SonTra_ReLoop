# SONTRARELOOP – System Overview

## Test scope

Source reviewed: `web/src` (159 files), `backend/apps` (243 files), and `mobile/lib` (97 files). The system has a React/Vite web portal, a Django/DRF API, PostgreSQL/Supabase persistence, and a Flutter mobile client.

## Architecture

- Web: React 18, Vite, React Router, Axios, Supabase client, Leaflet, Recharts.
- Backend: Django 5.2, Django REST Framework, PostgreSQL/Supabase, JWT authentication, CORS.
- Mobile: Flutter application with customer, guide and vendor flows.
- Public SSR: landing page, tour list, tour details, partner page and 404 page are prerendered by Vite.

## Roles found in source

| Role | Main responsibility | Protected areas |
|---|---|---|
| `customer` | Browse tours, book, community, missions, points, vouchers, chat and profile | `/dashboard/*` |
| `vendor_admin` / `vendor` | Vendor dashboard, company profile, tours, schedules, guides, bookings, inbox, reviews and Flash Sale registration | `/vendor/*`, `/partner/*` |
| `staff` | Field/admin operational review, incidents, missions and staff dashboard | `/staff/*`, selected admin APIs |
| `system_admin` / `admin` | User management, vendors, tours, reviews, CMS, ESG, payouts, vouchers and reports | `/admin/*`, `/bql-portal/*` |
| `guide` | Assigned trips, participants, attendance and field operations | mobile guide flows and guide APIs |

## Backend modules

`accounts`, `vendors`, `tours`, `orders`, `payments`, `challenging`, `gamification`, `flash_sales`, and `cms_chatbot`.

## Major business functions

- Authentication, registration, refresh token, profile and role authorization.
- Public tour discovery, tour detail, routes, checkpoints and schedules.
- Vendor onboarding, vendor profile, tour/schedule/guide/booking management.
- Customer booking, booking history, completion and refund request.
- VNPay, PayPal and PayOS payment flows, payout, refund and conservation allocation.
- Missions, check-ins, eco points, rewards, vouchers, badges and certificates.
- Flash Sale sessions, vendor registration, customer booking and admin review.
- Community posts, likes, comments, incidents, notifications and chatbot.

## Environment findings

- `backend/.env` exists and currently uses `DB_PORT=6543`.
- `.env.local` is absent at root, `web/`, and `backend/`; the supplied `TEST_*_PASSWORD` values therefore could not be resolved.
- Backend startup succeeds, but the full backend test database migration fails at `apps/challenging/migrations/0001_challenge_attempt_status_enum.py` because `public.challenge_attempt_status` does not exist.
- Playwright is not installed; browser E2E, console capture, network capture and screenshot-based role testing were not executable.
