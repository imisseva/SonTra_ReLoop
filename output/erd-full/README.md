# ERD chi tiết SONTRA RELOOP

Các sơ đồ Mermaid dưới đây tách theo phân hệ để có thể đọc và in rõ hơn một sơ đồ gộp tất cả bảng. Chúng được dựng từ Django models trong `backend/apps/*/models`; quan hệ `||--o{` là một–nhiều, `||--||` là một–một, `o|--o{` là tùy chọn–nhiều.

Đây là ERD chi tiết theo các entity nghiệp vụ chính, không liệt kê mọi cột timestamp/trạng thái. Với các model `managed=False`, đối chiếu cuối cùng nên dựa trên schema PostgreSQL live. Các bảng log/chat cộng đồng ít liên hệ được đặt trong sơ đồ riêng.

## Danh sách sơ đồ

- [01. Tài khoản, nhà cung cấp, tuyến và tour](01-identity-tours.md)
- [02. Đặt hàng, voucher và Flash Sale](02-orders-flash-sales.md)
- [03. Nhiệm vụ xanh và điểm thưởng](03-green-quest.md)
- [04. Thanh toán, ledger và chi trả](04-payments-ledger.md)
- [05. Đánh giá, cộng đồng, thông báo và AI](05-community-ai.md)

## Quy ước và ràng buộc quan trọng

- `reviews` có hai partial unique index: `(order_vendor_id, tour_id)` khi `tour_id IS NOT NULL`, và `(order_vendor_id, product_id)` khi `product_id IS NOT NULL`; DB có check chỉ một trong hai cột mục tiêu được có giá trị.
- `payment_transactions` unique `(payment_gateway, transaction_code)`.
- `ledger_entries` unique `(order_vendor_id, entry_type)`; một order vendor có thể có bút toán sale và reversal.
- `challenge_checkpoints` dùng composite primary key `(challenge_id, checkpoint_id)` và unique `(challenge_id, order_index)`.
- `notification_user_states.user_id` là số nguyên có unique ghép với `notification_key`, không được Django model khai báo là ForeignKey.
- Các quan hệ chỉ có trong code/model nhưng không xác minh DDL ở đây cần được xác nhận với PostgreSQL trước khi gọi đây là bản phản ánh tuyệt đối schema live.
