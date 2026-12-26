# Nhận xét báo cáo SONTRA RELOOP

Tài liệu: `D:\FORMATBAOCAO_DA_CHUAN_HOA.pdf` — 161 trang PDF, gồm 150 trang nội dung đánh số.

Ngày rà soát: 26/12/2026. Đã đọc phần văn bản trích xuất, kiểm tra trực quan một số trang và đối chiếu các mô tả kỹ thuật liên quan với mã nguồn trong workspace. Đây là rà soát tài liệu, không phải kết quả chạy lại toàn bộ kiểm thử hay nghiệm thu thực địa. Chưa chỉnh sửa PDF hoặc mã nguồn ứng dụng.

**Cách tra trang:** “tr.” là số in trên báo cáo; “PDF” là thứ tự trang trong trình đọc PDF. Với phần nội dung, PDF = tr. + 11.

## Các điểm nên sửa trước khi nộp

### 1. Phạm vi thanh toán chưa thống nhất với quyết định bỏ PayOS

- **Vị trí:** tr. 4, 7, 13–15, 24, 42, 78, 87–88, 95, 98–99, 115, 137, 146; đặc biệt Hình 26 và Bảng 44, 49, B.1.
- Báo cáo vẫn trình bày PayOS là chức năng hiện hành, thậm chí là phương thức mặc định trên Web/Mobile. Trong khi đó UC05, FR17 và nhiều đoạn thiết kế chỉ nêu VNPay/PayPal.
- Theo yêu cầu mới của bạn, cần chốt phạm vi còn dùng VNPay/PayPal rồi đồng bộ các bảng, API, ảnh, ca kiểm thử và kết luận. Hình 26 đang minh họa PayOS nên cần thay bằng ảnh cổng còn sử dụng.
- **Lưu ý đối chiếu:** code hiện tại vẫn chọn PayOS mặc định ở `web/src/features/dashboard/pages/TrekkingFigmaPage.jsx:160` và `mobile/lib/booking/pages/booking_page.dart:58`. Vì thế cần ghi rõ phiên bản/commit mà báo cáo mô tả; việc quyết định bỏ PayOS chưa đồng nghĩa code đã bỏ xong.

### 2. Bảng 5 mô tả sai nguồn xác nhận thanh toán

- **Vị trí:** tr. 8 (PDF 19).
- Dòng IPN/Webhook ghi đây là “Căn cứ duy nhất để chuyển đơn sang PAID”. Điều này không khớp UC05 ở tr. 30, vốn cho phép backend tra cứu API cổng, và không khớp luồng PayPal hiện tại.
- `paypal_service.py:103–167` có `accept_provider_result`, `capture_checkout`, `reconcile_checkout`; backend kiểm tra kết quả API PayPal rồi gọi settlement để ghi nhận khoản thu.
- **Đề xuất:** “Backend chỉ ghi nhận thanh toán sau khi xác minh kết quả từ cổng qua IPN/Webhook hoặc API server-to-server, đối chiếu mã đơn, số tiền và trạng thái. Không căn cứ riêng vào trang chuyển hướng phía trình duyệt.”

### 3. Mục Green Quest dùng sai ảnh minh chứng và tiêu đề vượt phạm vi triển khai

- **Vị trí:** mục 3.2.5, tr. 108 (PDF 119), Hình 23.
- Tiêu đề là “Green Quest – check-in QR + GPS và duyệt minh chứng”, nhưng ảnh và đoạn giải thích đều là kiểm duyệt **đánh giá tour/HDV**, không phải duyệt minh chứng nhiệm vụ. Đoạn giải thích ngay dưới ảnh cũng xác nhận hai nghiệp vụ này tách biệt.
- UC07 ở tr. 29–30 và phần kết luận nói quét QR checkpoint chưa triển khai. Vì vậy tiêu đề hiện tại dễ khiến người đọc hiểu đã có chức năng này.
- **Đề xuất:** đổi tiêu đề thành “Green Quest – xác thực GPS/ảnh và duyệt minh chứng”; thay ảnh bằng danh sách nhiệm vụ, nộp GPS/ảnh, hàng đợi duyệt và kết quả cấp điểm. Chuyển ảnh hiện tại sang mục kiểm duyệt đánh giá.

### 4. Nhiều tiêu đề/chú thích ảnh chưa khớp nội dung

| Vị trí | Điểm chưa khớp | Cách sửa |
|---|---|---|
| Hình 21, tr. 105 | “Danh sách tuyến được phép”, trong khi phần diễn giải là danh sách tour của đối tác; chưa phải bằng chứng tuyến được cơ quan quản lý cho phép | Đổi thành “Danh sách tour” hoặc bổ sung nguồn xác nhận tuyến nếu thực sự có |
| Hình 22, tr. 107–108 | Chú thích có cảnh báo khu vực cấm nhưng diễn giải ảnh chỉ mô tả bản đồ, checkpoint; báo cáo xác nhận geofence vùng cấm là hướng phát triển | Bỏ phần chức năng chưa được minh họa hoặc bổ sung ảnh/bằng chứng đúng |
| Mục 3.2.7, tr. 112–113 | Tiêu đề “Gian hàng nhà cung cấp và duyệt tin đăng”, ảnh là dashboard đối tác | Đổi tiêu đề theo ảnh hoặc thêm màn hình tạo/duyệt tin |
| Hình 27, tr. 117 | Chú thích “web (a) và app (b)”, đoạn dưới ghi cả hai là màn hình Web: kết quả PayPal và đơn đặt | Gắn nhãn theo nội dung thực tế của từng ảnh |
| Hình 28, tr. 119 | Chú thích “web (a) và app (b)”, đoạn dưới ghi cả hai là Web của Vendor và BQL | Đổi thành “Vendor (a), BQL (b)” nếu đúng ảnh |
| Mục 3.2.11, tr. 121–122 | Tiêu đề quản trị tuyến/cảnh báo/nhiệm vụ, ảnh chỉ là phản ánh sự cố và thông báo xử lý | Đổi tên mục hoặc bổ sung ảnh quản trị tương ứng |

### 5. Ràng buộc dữ liệu trong Bảng 27 không khớp model

- **Vị trí:** tr. 62 (PDF 73).
- `ledger_entries` được ghi unique `order_vendor_id`, quan hệ “1–1 theo sub-order”. Model hiện tại dùng unique **(`order_vendor`, `entry_type`)**, có thêm `reversed_entry` để tham chiếu bút toán đảo. Một sub-order có thể có các loại bút toán khác nhau, không phải duy nhất một dòng ledger.
- `payment_transactions` được ghi không có unique, trong khi model khai báo unique **(`payment_gateway`, `transaction_code`)**.
- **Đề xuất:** cập nhật bảng và các sơ đồ liên quan. Tỷ lệ 85/10/5 nên ghi là cấu hình minh họa/mặc định nếu hệ thống cho phép thay đổi, thay vì trình bày như hằng số bất biến.
- **Căn cứ:** `backend/apps/payments/models/payment_models.py:20,75`. Các model có `managed=False`; khi chốt tài liệu cần kiểm tra thêm DDL của database dùng cho demo để xác nhận schema thực tế đồng bộ với model.

### 6. Kết quả kiểm thử đang trộn các lần chạy khác nhau

- **Vị trí:** tr. 130–135 và phụ lục tr. 147 (PDF 141–146, 158).
- TC-VEN-03 và phụ lục nói test form Web chưa đạt do thiếu `document`/DOM. TC-WEB-01 và Bảng 47 lại nói 5 lỗi đều thuộc `storage-upload.test.mjs` do thiếu `.env`, còn Flash Sale đã đạt. Có thể đây là hai lần chạy khác nhau nhưng tài liệu chưa phân biệt rõ.
- Bảng 46 ghi nhiều ca PayPal đạt, trong khi Bảng 47 ghi lần chạy 28 ca PayPal chỉ đạt 3, lỗi 25 do fixture ngày cũ. Cần chỉ ra kết quả nào thuộc commit/ngày/môi trường nào.
- **396 hàm `test_*` tìm thấy trong source không phải 396 ca đã chạy thành công.** `manage.py check` cũng không thay thế chạy test nghiệp vụ.
- **Đề xuất:** mỗi bộ kết quả ghi commit, thời gian, lệnh chạy, môi trường, số pass/fail/blocked và đường dẫn log. Nếu giữ lịch sử nhiều lần chạy, lập các dòng riêng và chọn một lần làm kết quả nghiệm thu cuối.
- Các số liệu tại commit `ef80166` ngày 21/12/2026 có thể là số liệu lịch sử hợp lệ; không nên tự thay chúng bằng số mới nếu chưa chạy và lưu bằng chứng tương ứng.

### 7. Kết luận “Đạt” vượt mức kiểm chứng đã trình bày

- **Vị trí:** Bảng 2 tr. 4; Bảng 49 tr. 137; đối chiếu TC-RPT-02 tr. 132, Bảng 47 tr. 135, phụ lục tr. 147.
- Báo cáo theo ngày/tuần/quý/năm/khoảng thời gian được ghi “Đạt”, nhưng phần kiểm thử nói chưa đối chiếu đầy đủ năm kỳ trên bộ dữ liệu chuẩn.
- Phần phân công tr. 5 ghi công việc mobile gồm “quét QR” và đánh giá hoàn thành, trong khi các phần nghiệp vụ nói QR checkpoint chưa triển khai.
- **Đề xuất:** tách trạng thái “đã triển khai”, “đã kiểm thử mock”, “đã thử tích hợp”, “chưa nghiệm thu”. Ví dụ: “Đã triển khai bộ lọc kỳ; chưa đối chiếu đầu-cuối đủ năm kỳ.”

### 8. Bảng dữ liệu thử nghiệm có sai loại dữ liệu và còn ghi chú nội bộ

- **Vị trí:** Bảng 45, tr. 129–130 (PDF 140–141).
- Dòng “Tài khoản thử theo vai trò” lại chứa số hàm test backend và số test Web/Mobile; đây không phải số tài khoản thử.
- Dòng nhiệm vụ xanh còn câu “Cần Member 2/3 chuẩn bị dữ liệu và ảnh E2E…”. Đây là ghi chú giao việc, không phù hợp bản nộp chính thức.
- Snapshot giao dịch chỉ có một đơn PayOS pending, không có paid, trong khi phần hình có kết quả PayPal thành công. Hai bộ dữ liệu có thể khác thời điểm nhưng cần chú thích ngày chụp/snapshot và môi trường.
- **Đề xuất:** thay dòng tài khoản bằng số tài khoản customer/vendor/guide/staff/admin; đưa số test sang mục 3.4. Đổi ghi chú nội bộ thành hạn chế kiểm chứng hoặc bổ sung dữ liệu rồi cập nhật kết quả.

### 9. Mô tả AI chưa thống nhất giữa chỉ đọc và thao tác ghi có phê duyệt

- **Vị trí:** tr. 15–16, 73 và 129 (PDF 26–27, 84, 140).
- Tr. 129 mô tả tool read-only, trong khi tr. 16/73 và bảng API có luồng preview/approve; code cũng có tool ghi để duyệt đối tác, bài cộng đồng, mục Flash Sale.
- Tr. 73 gộp mọi thao tác Vendor/BQL thành tạo bản ghi ở trạng thái chờ duyệt. Các thao tác duyệt bản ghi có sẵn không phải đều là tạo bản ghi pending mới.
- Câu “đảm bảo trợ lý chỉ đưa ra câu trả lời đúng dữ liệu thật” khẳng định quá mức so với bằng chứng. Kiểm tra schema đầu ra không chứng minh nội dung trả lời luôn đúng.
- **Đề xuất:** mô tả riêng tool tra cứu, tool sinh nháp, và thao tác ghi sau phê duyệt; nêu trạng thái sau thao tác theo từng nghiệp vụ. Đổi khẳng định tuyệt đối thành “giảm rủi ro trả lời sai bằng truy xuất dữ liệu, phân quyền và xác thực đầu ra”.
- **Căn cứ code:** `backend/apps/cms_chatbot/agent_pipeline/tools/vendor_adapter.py:32`, `community_adapter.py:80`, `campaign_adapter.py:22` khai báo `read_only=False`.
- TC-AI-01..03 ở tr. 133 nên bổ sung đầu vào, kết quả quan sát được, pass/fail và log/ảnh; hiện chủ yếu là mô tả hành vi mong muốn, thiếu bằng chứng để đánh giá mức đạt.

### 10. Kiến trúc Redis/hàng đợi cần ghi đúng cơ chế đang chạy

- **Vị trí:** tr. 46 (PDF 57).
- Báo cáo nói Redis dùng làm “bộ nhớ đệm và hàng đợi”. Cấu hình `docker-compose.yml:11` chạy tiến trình `python manage.py expire_booking_holds --watch`; cấu hình này chưa chứng minh tác vụ hết hạn được lấy từ một Redis job queue.
- **Đề xuất:** mô tả worker theo đúng command và cơ chế thực thi hiện tại. Nếu thực sự có hàng đợi Redis ở luồng khác, bổ sung producer/consumer và nơi sử dụng; không suy ra có queue chỉ vì có Redis và worker.

### 11. Trích dẫn [27] và [30] bị dùng nhầm nguồn

- **Vị trí:** tr. 12–13; danh mục tài liệu tham khảo tr. 143–144.
- Tr. 12 dùng [27] cho hệ sinh thái package Flutter, nhưng [27] là tiêu chuẩn QR ISO/IEC 18004:2015.
- Tr. 13 dùng [30] cho OpenStreetMap/tile server, nhưng [30] là bài “Virtues of the Haversine”.
- **Đề xuất:** thêm nguồn chính thức tương ứng và cập nhật số tham chiếu. Giữ [27] cho QR, [30] cho công thức Haversine.
- Nguồn [20] hiện trình bày như tên ngắn kèm URL, chưa đồng bộ định dạng tác giả/tổ chức, tiêu đề, năm và ngày truy cập. Các công trình AI được dẫn theo tên tác giả–năm trong thân bài cũng nên thống nhất với cách đánh số tài liệu của báo cáo.

### 12. Hướng dẫn cài đặt chưa đủ để dựng lại demo

- **Vị trí:** tr. 136 (PDF 147), Bảng 48.
- Sáu bước hiện chỉ là mô tả chung, thiếu phiên bản, lệnh cụ thể, env mẫu, tạo schema, seed và cách khởi động các thành phần.
- Chính tr. 134 nói migration trên DB sạch còn lỗi enum; do đó hướng dẫn “tạo CSDL, chạy migration” chưa giải thích được cách dựng môi trường demo hoạt động.
- **Đề xuất:** bổ sung commit/tag bàn giao, phiên bản runtime, lệnh cài/chạy, biến cấu hình mẫu không chứa bí mật, bootstrap schema/enum, seed, khởi động worker, tài khoản demo theo vai trò và lệnh kiểm tra. Có thể đưa hướng dẫn dài vào phụ lục hoặc README gắn với commit cố định.

## Biên tập và trình bày

### 13. Có trang trắng và ảnh tách khỏi chú thích

- Tr. **123 (PDF 134)** là trang trắng hoàn toàn; đã kiểm tra ảnh render. Cần xóa ngắt trang/ngắt đoạn gây dư trang.
- Hình 20 trải qua tr. 101–103; tr. 102 chỉ có một ảnh nhỏ ở đầu, để trống phần lớn trang. Nên nhóm ảnh thành các hình con rõ ràng, giữ chú thích gần ảnh.
- Sơ đồ ERD Hình 10 tại tr. 53 có chữ nhỏ khi xem theo khổ trang. Nên kiểm tra bản in A4; cân nhắc tăng kích thước hoặc đưa bản lớn vào phụ lục.

### 14. Danh sách bảng chưa cập nhật

- Danh sách bảng ở PDF 8 ghi Bảng 13 tại tr. 31, nhưng bảng thực tế bắt đầu tr. 29 (PDF 40).
- Tên Bảng 7 trong danh sách và trong thân bài cũng chưa thống nhất.
- **Đề xuất:** sau khi chỉnh nội dung, cập nhật toàn bộ mục lục, danh sách hình/bảng và tham chiếu chéo từ file soạn thảo; xuất PDF lại rồi kiểm tra.

### 15. Mốc thời gian bìa chưa khớp nội dung

- Bìa ghi **11/2026**; Bảng 47 sử dụng kết quả ngày **21/12/2026**.
- Nếu đây là bản hoàn thiện sau kiểm thử tháng 12, nên cập nhật ngày/tháng phiên bản trên bìa hoặc giải thích rõ phiên bản sửa đổi. Không nên để bản mang ngày tháng 11 chứa kết quả tháng 12 mà không chú thích.

### 16. Phụ lục KPI tự mâu thuẫn

- **Vị trí:** tr. 145 (PDF 156).
- Phần dẫn nói dòng “Sẵn sàng chi trả” không được dùng, nhưng Bảng A.1 vẫn giữ dòng này.
- Một giao dịch phát sinh cũng chưa đủ để kết luận mức sẵn sàng chi trả của người dùng nói chung. Có thể đổi tên thành “Số giao dịch trả phí trong pilot” nếu đó là đại lượng thực sự định đo.
- H1–H4 xuất hiện trong bảng KPI nhưng chưa thấy phần định nghĩa rõ các giả thuyết tương ứng trong văn bản trích xuất; nên bổ sung định nghĩa hoặc bỏ ký hiệu.

### 17. Một số lỗi nhỏ có thể sửa ngay

- Tr. 30: `TC-PRV-0` → `TC-PRV-01`.
- Tr. 31: “phạm vị quyền” → “phạm vi quyền”.
- Tr. 40, NFR-01: bỏ cụm lặp “cho API đọc ở một client cho API đọc ở mức một client”.
- Tr. 127: “3.2.13 Guide” → “3.2.13. Giao diện hướng dẫn viên”.
- Phân biệt tiền kết xuất HTML ở bước build với SSR theo từng request trong phần SEO; mô tả theo đúng cơ chế dự án đang dùng.

## Thứ tự chỉnh đề xuất

1. Chốt phiên bản và phạm vi chức năng: PayOS, QR checkpoint, geofence, AI.
2. Sửa các mô tả kỹ thuật sai: nguồn xác nhận thanh toán, ràng buộc ledger, vai trò worker.
3. Đồng bộ bằng chứng kiểm thử và mức kết luận; ghi rõ phần chưa nghiệm thu.
4. Thay ảnh/chú thích đúng chức năng, sửa bảng dữ liệu và trích dẫn.
5. Xóa trang trắng, cập nhật mục lục và mốc thời gian, xuất lại PDF.

Không coi lỗi mất khoảng trắng trong văn bản trích xuất PDF là lỗi trình bày của bản gốc. Các nhận xét hình thức nêu trên dựa trên trang đã kiểm tra trực quan hoặc đối chiếu được trực tiếp giữa danh mục và thân bài.
