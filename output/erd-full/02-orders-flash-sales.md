# ERD 02 — Đặt hàng, Voucher và Flash Sale

```mermaid
erDiagram
    USERS {
        bigint id PK
    }
    VENDORS {
        bigint id PK
    }
    GUIDES {
        bigint id PK
    }
    TOURS {
        bigint id PK
    }
    TOUR_SCHEDULES {
        bigint id PK
    }
    PRODUCTS {
        bigint id PK
    }
    CAMPAIGNS {
        bigint id PK
    }
    CAMPAIGN_SESSIONS {
        bigint id PK
        bigint campaign_id FK
    }
    CAMPAIGN_ITEMS {
        bigint id PK
        bigint session_id FK
        bigint vendor_id FK
        bigint tour_id FK
        bigint product_id FK
    }
    ORDERS {
        bigint id PK
        bigint customer_id FK
        string order_code UK
    }
    VOUCHERS {
        bigint id PK
        bigint vendor_id FK
        bigint applicable_tour_id FK
        bigint approved_by_admin_id FK
        string code UK
    }
    USER_VOUCHERS {
        bigint id PK
        bigint user_id FK
        bigint voucher_id FK
        bigint gifted_by_user_id FK
    }
    ORDER_VENDORS {
        bigint id PK
        bigint order_id FK
        bigint vendor_id FK
        bigint guide_id FK
        bigint user_voucher_id FK
        bigint platform_user_voucher_id FK
        bigint vendor_user_voucher_id FK
    }
    ORDER_ITEMS {
        bigint id PK
        bigint order_vendor_id FK
        bigint tour_id FK
        bigint product_id FK
        bigint campaign_item_id FK
        bigint tour_schedule_id FK
    }
    VOUCHER_CLAIMS {
        bigint id PK
        bigint user_id FK
    }

    USERS ||--o{ ORDERS : places
    ORDERS ||--|{ ORDER_VENDORS : split_by_vendor
    VENDORS ||--o{ ORDER_VENDORS : receives
    GUIDES o|--o{ ORDER_VENDORS : assigned
    ORDER_VENDORS ||--|{ ORDER_ITEMS : contains
    TOURS o|--o{ ORDER_ITEMS : booked_tour
    PRODUCTS o|--o{ ORDER_ITEMS : purchased_product
    TOUR_SCHEDULES o|--o{ ORDER_ITEMS : selected_schedule
    CAMPAIGN_ITEMS o|--o{ ORDER_ITEMS : sale_item
    CAMPAIGNS ||--o{ CAMPAIGN_SESSIONS : opens
    CAMPAIGN_SESSIONS ||--o{ CAMPAIGN_ITEMS : offers
    VENDORS ||--o{ CAMPAIGN_ITEMS : registers
    TOURS o|--o{ CAMPAIGN_ITEMS : discounted_tour
    PRODUCTS o|--o{ CAMPAIGN_ITEMS : discounted_product
    VENDORS o|--o{ VOUCHERS : issues
    TOURS o|--o{ VOUCHERS : applies_to
    USERS ||--o{ VOUCHERS : approves
    USERS ||--o{ USER_VOUCHERS : owns
    VOUCHERS ||--o{ USER_VOUCHERS : grants
    USERS o|--o{ USER_VOUCHERS : gifts
    USER_VOUCHERS o|--o{ ORDER_VENDORS : applied_to_order
    USERS ||--o{ VOUCHER_CLAIMS : claims
```

`CAMPAIGN_ITEMS` có `tour_id` hoặc `product_id` tùy loại hàng. Xác nhận constraint database để ghi rõ điều kiện loại trừ nếu schema live có check constraint.
