# ERD 01 — Tài khoản, Vendor, tuyến và tour

```mermaid
erDiagram
    USERS {
        bigint id PK
        uuid auth_id UK
        string phone UK
        string qr_token UK
        string role
    }
    STAFFS {
        bigint id PK
        bigint user_id FK_UK
        bigint created_by_admin_id FK
        string employee_code UK
    }
    VENDORS {
        bigint id PK
        bigint user_id FK_UK
        bigint verified_by_admin_id FK
        string brand_name
        decimal commission_rate
    }
    GUIDES {
        bigint id PK
        bigint vendor_id FK
        bigint user_id FK_UK
    }
    ALLOWED_ROUTES {
        bigint id PK
        string code UK
    }
    CANCELLATION_POLICY {
        bigint id PK
        string code UK
    }
    TOURS {
        bigint id PK
        bigint vendor_id FK
        bigint allowed_route_id FK
        bigint cancellation_policy_id FK
        bigint approved_by_admin_id FK
        bigint suspended_by_admin_id FK
        string tour_code UK
        string slug UK
    }
    ROUTES {
        bigint id PK
        bigint tour_id FK_UK
    }
    CHECKPOINTS {
        bigint id PK
        bigint route_id FK
        int order_index
        string unique_route_order "UQ route_id + order_index"
    }
    TOUR_SCHEDULES {
        bigint id PK
        bigint tour_id FK
        bigint guide_id FK
        string schedule_code UK
    }
    TOUR_PARTICIPANTS {
        bigint id PK
        bigint tour_schedule_id FK
        bigint order_item_id FK
        int participant_no
        string unique_item_participant "UQ order_item_id + participant_no"
    }
    TOUR_ATTENDANCE_LOGS {
        bigint id PK
        bigint participant_id FK
        bigint checkpoint_id FK
        bigint confirmed_by_guide_id FK
    }
    PRODUCTS {
        bigint id PK
        bigint vendor_id FK
    }
    TRIP_CHAT_MESSAGES {
        bigint id PK
        bigint tour_id FK
        bigint sender_id FK
    }

    USERS ||--o| STAFFS : staff_profile
    USERS ||--o| VENDORS : vendor_profile
    USERS ||--o| GUIDES : guide_profile
    USERS ||--o{ VENDORS : verifies
    USERS ||--o{ TOURS : approves_or_suspends
    VENDORS ||--o{ GUIDES : employs
    VENDORS ||--o{ TOURS : publishes
    VENDORS ||--o{ PRODUCTS : offers
    ALLOWED_ROUTES o|--o{ TOURS : permits
    CANCELLATION_POLICY o|--o{ TOURS : applies
    TOURS ||--o| ROUTES : has_route
    ROUTES ||--o{ CHECKPOINTS : contains
    TOURS ||--o{ TOUR_SCHEDULES : schedules
    GUIDES o|--o{ TOUR_SCHEDULES : assigned
    TOUR_SCHEDULES ||--o{ TOUR_PARTICIPANTS : includes
    TOUR_PARTICIPANTS ||--o{ TOUR_ATTENDANCE_LOGS : attendance
    CHECKPOINTS o|--o{ TOUR_ATTENDANCE_LOGS : at_checkpoint
    GUIDES ||--o{ TOUR_ATTENDANCE_LOGS : confirms
    TOURS ||--o{ TRIP_CHAT_MESSAGES : trip_chat
    USERS ||--o{ TRIP_CHAT_MESSAGES : sends
```

Ghi chú: `staffs.created_by_admin_id`, `vendors.verified_by_admin_id`, và các khóa duyệt tour đều trỏ về `users`. Sơ đồ gom các vai trò này thành quan hệ users để giữ bố cục gọn.
