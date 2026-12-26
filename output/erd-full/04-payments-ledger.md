# ERD 04 — Thanh toán, ledger, chi trả và quỹ

```mermaid
erDiagram
    USERS {
        bigint id PK
    }
    VENDORS {
        bigint id PK
    }
    ORDERS {
        bigint id PK
    }
    ORDER_VENDORS {
        bigint id PK
        bigint order_id FK
    }
    PAYMENT_TRANSACTIONS {
        bigint id PK
        bigint order_id FK
        string payment_gateway
        string transaction_code
        string unique_gateway_transaction "UQ payment_gateway + transaction_code"
    }
    LEDGER_ENTRIES {
        bigint id PK
        bigint order_vendor_id FK
        bigint payout_transaction_id FK
        bigint reversed_entry_id FK
        string entry_type
        string unique_vendor_entry "UQ order_vendor_id + entry_type"
    }
    PAYOUT_BATCHES {
        bigint id PK
        string batch_code UK
    }
    PAYOUT_TRANSACTIONS {
        bigint id PK
        bigint payout_batch_id FK
        bigint vendor_id FK
    }
    CONSERVATION_ALLOCATIONS {
        bigint id PK
        bigint approved_by_admin_id FK
        bigint recipient_vendor_id FK
    }

    ORDERS ||--o{ PAYMENT_TRANSACTIONS : payment_attempts
    ORDERS ||--o{ ORDER_VENDORS : split_order
    ORDER_VENDORS ||--o{ LEDGER_ENTRIES : sale_and_reversal
    LEDGER_ENTRIES o|--o| LEDGER_ENTRIES : reverses
    PAYOUT_BATCHES ||--o{ PAYOUT_TRANSACTIONS : contains
    VENDORS ||--o{ PAYOUT_TRANSACTIONS : paid_to
    PAYOUT_TRANSACTIONS o|--o{ LEDGER_ENTRIES : settles
    USERS ||--o{ CONSERVATION_ALLOCATIONS : approves
    VENDORS o|--o{ CONSERVATION_ALLOCATIONS : recipient
```

Theo kiểm tra database live do nhóm cung cấp: `ledger_entries` không có unique riêng trên `order_vendor_id`; index đơn cột đó không unique. Constraint `entry_type IN ('sale','reversal')` và phép cân bằng split là check constraints của PostgreSQL, không phải entity/relationship nên ghi ở chú thích sơ đồ.
