# ERD 03 — Green Quest và điểm thưởng

```mermaid
erDiagram
    USERS {
        bigint id PK
    }
    VENDORS {
        bigint id PK
    }
    TOURS {
        bigint id PK
    }
    ROUTES {
        bigint id PK
    }
    CHECKPOINTS {
        bigint id PK
    }
    ORDER_VENDORS {
        bigint id PK
    }
    ORDERS {
        bigint id PK
    }
    CHALLENGES {
        bigint id PK
        bigint tour_id FK
        bigint vendor_id FK
        bigint approved_by_admin_id FK
    }
    CHALLENGE_CHECKPOINTS {
        bigint challenge_id PK_FK
        bigint checkpoint_id PK_FK
        int order_index
        string unique_challenge_order "UQ challenge_id + order_index"
    }
    CHALLENGE_ATTEMPTS {
        bigint id PK
        bigint challenge_id FK
        bigint customer_id FK
        bigint order_vendor_id FK
    }
    CHECKIN_LOGS {
        bigint id PK
        bigint challenge_attempt_id FK
        bigint checkpoint_id FK
        bigint verified_by_guide_id FK
        bigint reviewed_by_user_id FK
    }
    CERTIFICATES {
        bigint id PK
        bigint challenge_attempt_id FK_UK
        bigint customer_id FK
        string certificate_code UK
    }
    BADGES {
        bigint id PK
        bigint customer_id FK
        bigint vendor_id FK
        bigint challenge_id FK
        string unique_customer_challenge "UQ customer_id + challenge_id"
    }
    POINT_RATE_VERSIONS {
        bigint id PK
    }
    ECO_TRASH_SUBMISSIONS {
        bigint id PK
        bigint customer_id FK
        bigint staff_id FK
        bigint challenge_attempt_id FK
        bigint point_rate_version_id FK
    }
    POINTS_LEDGER {
        bigint id PK
        bigint user_id FK
        bigint vendor_id FK
        bigint eco_trash_submission_id FK
        bigint challenge_attempt_id FK
        bigint order_vendor_id FK
        bigint user_voucher_id FK
        bigint point_rate_version_id FK
    }
    VOUCHERS {
        bigint id PK
    }
    USER_VOUCHERS {
        bigint id PK
    }

    TOURS o|--o{ CHALLENGES : mission_for
    VENDORS o|--o{ CHALLENGES : creates
    USERS o|--o{ CHALLENGES : approves
    CHALLENGES ||--o{ CHALLENGE_CHECKPOINTS : requires
    CHECKPOINTS ||--o{ CHALLENGE_CHECKPOINTS : included
    CHALLENGES ||--o{ CHALLENGE_ATTEMPTS : attempted
    USERS ||--o{ CHALLENGE_ATTEMPTS : customer
    ORDER_VENDORS o|--o{ CHALLENGE_ATTEMPTS : booking_context
    CHALLENGE_ATTEMPTS ||--o{ CHECKIN_LOGS : records
    CHECKPOINTS ||--o{ CHECKIN_LOGS : location
    CHALLENGE_ATTEMPTS ||--o| CERTIFICATES : earns
    USERS ||--o{ CERTIFICATES : receives
    USERS ||--o{ BADGES : earns
    CHALLENGES ||--o{ BADGES : badge_for
    VENDORS o|--o{ BADGES : issuer
    USERS ||--o{ ECO_TRASH_SUBMISSIONS : submits
    USERS ||--o{ ECO_TRASH_SUBMISSIONS : staff_review
    CHALLENGE_ATTEMPTS o|--o{ ECO_TRASH_SUBMISSIONS : supports
    POINT_RATE_VERSIONS o|--o{ ECO_TRASH_SUBMISSIONS : rate_snapshot
    USERS ||--o{ POINTS_LEDGER : owns_points
    ECO_TRASH_SUBMISSIONS o|--o{ POINTS_LEDGER : source_submission
    CHALLENGE_ATTEMPTS o|--o{ POINTS_LEDGER : source_mission
    ORDER_VENDORS o|--o{ POINTS_LEDGER : source_booking
    USER_VOUCHERS o|--o{ POINTS_LEDGER : redemption
    POINT_RATE_VERSIONS o|--o{ POINTS_LEDGER : applied_rate
```

`CHALLENGE_CHECKPOINTS` có composite primary key `(challenge_id, checkpoint_id)` và unique `(challenge_id, order_index)`. `BADGES` unique `(customer_id, challenge_id)`.
