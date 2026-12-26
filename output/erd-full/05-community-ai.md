# ERD 05 — Cộng đồng, đánh giá, thông báo và AI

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
    ORDERS {
        bigint id PK
    }
    ORDER_VENDORS {
        bigint id PK
    }
    TOURS {
        bigint id PK
    }
    PRODUCTS {
        bigint id PK
    }
    REVIEWS {
        bigint id PK
        bigint customer_id FK
        bigint order_vendor_id FK
        bigint tour_id FK
        bigint product_id FK
        bigint vendor_id FK
        bigint guide_id FK
    }
    FEEDBACKS {
        bigint id PK
        bigint customer_id FK
        bigint order_vendor_id FK
        bigint vendor_id FK
        bigint tour_id FK
        bigint handled_by_staff_id FK
    }
    POSTS {
        bigint id PK
        bigint author_id FK
        string slug UK
    }
    CHAT_HISTORIES {
        bigint id PK
        bigint user_id FK
    }
    CHAT_FEEDBACKS {
        bigint id PK
        bigint chat_history_id FK
    }
    NOTIFICATIONS {
        bigint id PK
        bigint user_id FK
    }
    NOTIFICATION_USER_STATES {
        bigint id PK
        bigint user_id "integer; not model FK"
        string notification_key
        string unique_user_notification "UQ user_id + notification_key"
    }
    TRIP_CHAT_MESSAGES {
        bigint id PK
        bigint tour_id FK
        bigint sender_id FK
    }

    USERS ||--o{ REVIEWS : writes
    ORDER_VENDORS ||--o{ REVIEWS : review_context
    TOURS o|--o{ REVIEWS : target_tour
    PRODUCTS o|--o{ REVIEWS : target_product
    VENDORS ||--o{ REVIEWS : rated_vendor
    GUIDES o|--o{ REVIEWS : rated_guide
    USERS ||--o{ FEEDBACKS : sends
    ORDER_VENDORS o|--o{ FEEDBACKS : context
    VENDORS o|--o{ FEEDBACKS : about_vendor
    TOURS o|--o{ FEEDBACKS : about_tour
    USERS o|--o{ FEEDBACKS : staff_handles
    USERS ||--o{ POSTS : authors
    USERS o|--o{ CHAT_HISTORIES : chats
    CHAT_HISTORIES ||--o{ CHAT_FEEDBACKS : receives_feedback
    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o{ TRIP_CHAT_MESSAGES : sends
    TOURS ||--o{ TRIP_CHAT_MESSAGES : trip_discussion
```

`REVIEWS` dùng hai partial unique index và một check constraint trên PostgreSQL; xem README. `NOTIFICATION_USER_STATES` chỉ có `user_id` dạng số và không khai báo FK trong model.
