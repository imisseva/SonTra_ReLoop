<!-- converted from BAO_CAO_PBL06_HTTT_CK (1).docx -->


TRƯỜNG ĐẠI HỌC BÁCH KHOA
KHOA CÔNG NGHỆ THÔNG TIN

BÁO CÁO ĐỒ ÁN CHUYÊN NGÀNH
HỆ THỐNG THÔNG TIN


ĐỀ TÀI:
SONTRA RELOOP – HỆ THỐNG HỖ TRỢ DU LỊCH SINH THÁI
VÀ TREKKING BỀN VỮNG TẠI BÁN ĐẢO SƠN TRÀ



NHÓM SINH VIÊN THỰC HIỆN
| Trần Đình Phương Thảo | MSSV: 102230374 |
| --- | --- |
| Dương Phước Thành | MSSV: 102230373 |
| Nguyễn Hữu An | MSSV: 102230226 |
| Nguyễn Tuấn Phong | MSSV: 102230260 |
| Nguyễn Khắc Trí | MSSV: 102230274 |

Giảng viên hướng dẫn: TS. Võ Đức Hoàng


Đà Nẵng, 11/2026

HƯỚNG DẪN SỬ DỤNG BẢN LÀM VIỆC NHÓM
| Đọc trang này trước khi bắt đầu (xóa trang này, các hộp tag và Phần C–E trước khi nộp) Tài liệu gồm 5 phần trong một file: Phần A – báo cáo đã tái cấu trúc (từ trang bìa đến phụ lục); Phần B – các hộp nhiệm vụ gắn trực tiếp tại từng chương, mục; Phần C – bảng phân công tổng hợp; Phần D – danh sách nội dung còn thiếu; Phần E – checklist nghiệm thu. Mỗi thành viên tìm tag của mình bằng Ctrl + F (ví dụ gõ "@MEMBER_3") hoặc nhìn màu hộp. Hộp có viền trái đậm là việc bạn chịu trách nhiệm chính. Khi hoàn thành một nhiệm vụ: sửa nội dung ngay trong báo cáo, xóa nhãn [CẦN ...] đã xử lý, đổi "Trạng thái: [CHƯA HOÀN THÀNH]" thành "ĐÃ HOÀN THÀNH – tên – ngày", và cập nhật Phần C. Bản này đã được sắp xếp lại theo mẫu báo cáo thầy gửi (BaoCao_DoAn_HTTT.docx): Chương 0 Mở đầu → Chương 1 Cơ sở lý thuyết → Chương 2 Phân tích thiết kế hệ thống → Chương 3 Triển khai và đánh giá → Chương 4 Kết luận và hướng phát triển; hình và bảng đánh số liên tục (Hình 1, Hình 2...). Phần thay đổi so với bản trước được tóm tắt ở Phần D.5. Nên bật Track Changes (Review → Track Changes) khi sửa để trưởng nhóm duyệt. Nếu Mục lục, Danh mục bảng/hình trống hoặc sai số trang: nhấp chuột phải vào mục lục → Update Field → Update entire table. |
| --- |

Bảng HD.1. Quy ước tag và màu
| Tag | Gợi ý người phụ trách (theo vai trò trong nhóm) | Phạm vi chính |
| --- | --- | --- |
| @MEMBER_1 | Trần Đình Phương Thảo – BA, UI/UX, trưởng nhóm | Chương 0; mục 1.1, 1.7; 2.1.1–2.1.5; 2.2.4; Chương 4; tài liệu tham khảo; rà soát thống nhất toàn báo cáo |
| @MEMBER_2 | Dương Phước Thành – Mobile | Mục 1.5, 1.6; 2.2.3 (Green Quest); 2.3.2; 2.3.5 (check-in); giao diện Mobile (2.3.8); ảnh App ở 3.2 |
| @MEMBER_3 | Nguyễn Hữu An – Backend, API, Chatbot | Mục 1.2, 1.3; 2.2.6; 2.3.1; 2.3.3; 2.3.4; 2.3.5 (thanh toán); 2.3.7 |
| @MEMBER_4 | Nguyễn Tuấn Phong – Web Full-Stack | Mục 1.4; 2.2.3 (đặt dịch vụ); 2.3.6; giao diện Web (2.3.8); 2.3.9; 3.1; 3.6; ảnh Web ở 3.2 |
| @MEMBER_5 | Nguyễn Khắc Trí – Backend, Tester | Mục 2.1.6; 2.2.1; 2.2.2; 2.2.5; 3.2 (gom minh chứng); 3.3–3.5; Phụ lục B; checklist Phần E |
| @ALL | Cả nhóm | Quyết định mô hình TMĐT (mục 2.1.4), duyệt bản cuối |

Bảng HD.2. Quy ước nhãn trong báo cáo
| Nhãn | Ý nghĩa | Cách xử lý |
| --- | --- | --- |
| [CẦN BỔ SUNG DỮ LIỆU] | Thiếu số liệu, ảnh, lệnh... chỉ nhóm có | Thay bằng dữ liệu thật; không bịa |
| [CẦN XÁC MINH] | Nội dung đã viết nhưng chưa chắc khớp sản phẩm/nguồn | Kiểm tra, sửa nếu sai, rồi xóa nhãn |
| [GIẢ ĐỊNH PHÂN TÍCH] | Nhận định của nhóm, chưa có bằng chứng | Bổ sung bằng chứng hoặc giữ cách diễn đạt "nhóm nhận định" |
| [CẦN NHÓM QUYẾT ĐỊNH] | Cần cả nhóm/GVHD chốt | Họp, ghi quyết định vào Phần D |
| [ĐỀ XUẤT] / [ĐÃ CÓ] | Thiết kế do biên tập viên đề xuất / đã có trong tài liệu gốc | Đối chiếu với sản phẩm thật |
| Trạng thái: [CHƯA HOÀN THÀNH] | Trạng thái nhiệm vụ trong hộp tag | Đổi thành ĐÃ HOÀN THÀNH khi xong |

MỤC LỤC
MỞ ĐẦU	1
0.1. Tổng quan đề tài	1
0.2. Mục đích	1
0.3. Phương pháp thực hiện	2
0.4. Yêu cầu đề tài và kế hoạch thực hiện	3
0.5. Nội dung báo cáo	5
0.6. Phân công nhiệm vụ	5
CHƯƠNG 1: CƠ SỞ LÝ THUYẾT	7
1.1. Thương mại điện tử đa nhà cung cấp và thanh toán trực tuyến	7
1.1.1. Mô hình single-vendor và multi-vendor	7
1.1.2. Thanh toán qua cổng thanh toán điện tử	7
1.2. Kiến trúc REST, xác thực JWT và mô hình MVC	8
1.3. Django và Django REST Framework	9
1.4. ReactJS và SEO cho ứng dụng một trang	10
1.5. Flutter	11
1.6. Định vị GPS, geofence và mã QR	11
1.7. Kết chương	12
CHƯƠNG 2: PHÂN TÍCH THIẾT KẾ HỆ THỐNG	13
2.1. Tổng quan hệ thống	13
2.1.1. Mô tả hệ thống	13
2.1.2. Khảo sát hiện trạng và các giải pháp tương tự	13
2.1.3. Các vấn đề cần giải quyết	16
2.1.4. Phạm vi và mô hình thương mại điện tử	17
2.1.5. Mô hình kinh doanh, ràng buộc pháp lý và rủi ro	17
2.1.6. Các tác nhân tham gia hệ thống	19
2.2. Phân tích chức năng	20
2.2.1. Sơ đồ phân rã chức năng	20
2.2.2. Sơ đồ Use Case và đặc tả	21
2.2.3. Quy trình nghiệp vụ	25
2.2.4. Yêu cầu chức năng	28
2.2.5. Yêu cầu phi chức năng	29
2.2.6. Quy tắc nghiệp vụ	30
2.3. Thiết kế hệ thống	31
2.3.1. Kiến trúc tổng thể và mô hình MVC	32
2.3.2. Giải pháp truyền thông và thiết bị	33
2.3.3. Thiết kế cơ sở dữ liệu	35
2.3.4. Sơ đồ luồng dữ liệu	38
2.3.5. Thiết kế luồng xử lý chính	39
2.3.6. Thống kê và báo cáo	43
2.3.7. Thiết kế API và phân quyền	45
2.3.8. Thiết kế giao diện	46
2.3.9. Bảo mật, quyền riêng tư và SEO	48
2.4. Kết chương	49
CHƯƠNG 3: TRIỂN KHAI VÀ ĐÁNH GIÁ	50
3.1. Môi trường triển khai	50
3.2. Kết quả triển khai	51
3.2.1. Tổng hợp trạng thái triển khai	52
3.2.2. Đăng nhập, đăng ký và phân quyền	53
3.2.3. Safe Trekking – danh sách tuyến và cảnh báo	53
3.2.4. Bản đồ, checkpoint và cảnh báo geofence	53
3.2.5. Green Quest – check-in QR + GPS và duyệt minh chứng	54
3.2.6. Điểm thưởng và đổi voucher	54
3.2.7. Gian hàng nhà cung cấp và duyệt tin đăng	55
3.2.8. Đặt dịch vụ và thanh toán	55
3.2.9. Lịch sử giao dịch	56
3.2.10. Báo cáo và thống kê	56
3.2.11. Quản trị tuyến, cảnh báo, nhiệm vụ	57
3.3. Dữ liệu thử nghiệm	57
3.4. Kiểm thử	58
3.5. Đánh giá theo tiêu chí	60
3.6. Hướng dẫn cài đặt và chạy lại hệ thống	60
3.7. Kết chương	61
CHƯƠNG 4: KẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN	62
4.1. Kết quả đạt được	62
4.2. Hạn chế	63
4.3. Hướng phát triển	63

DANH SÁCH HÌNH ẢNH
Hình 1. Luồng xử lý yêu cầu trong Django REST Framework theo mô hình MTV (nguồn: nhóm thiết kế)	10
Hình 2. Luồng vận hành tổng quát của hệ thống (nguồn: PDF 2, nhóm thiết kế)	13
Hình 3. Sơ đồ phân rã chức năng của hệ thống SONTRA RELOOP (nguồn: nhóm thiết kế)	19
Hình 4. Sơ đồ Use Case tổng quát (nguồn: nhóm thiết kế)	20
Hình 5. Quy trình nghiệp vụ thực hiện Green Quest (nguồn: nhóm thiết kế)	24
Hình 6. Quy trình duyệt nhà cung cấp, đặt dịch vụ và thanh toán (nguồn: nhóm thiết kế)	25
Hình 7. Kiến trúc phân lớp Modular Monolith (nguồn: nhóm thiết kế)	30
Hình 8. Sơ đồ khối kết nối và truyền thông của hệ thống (nguồn: nhóm thiết kế)	32
Hình 9. ERD đề xuất – phân hệ tài khoản, Safe Trekking, Green Quest và điểm thưởng (nguồn: nhóm thiết kế)	34
Hình 10. ERD đề xuất – phân hệ nhà cung cấp và thương mại điện tử (nguồn: nhóm thiết kế)	35
Hình 11. Sơ đồ luồng dữ liệu mức ngữ cảnh (nguồn: nhóm thiết kế)	36
Hình 12. Sơ đồ luồng dữ liệu mức 1 (nguồn: nhóm thiết kế)	37
Hình 13. Lưu đồ xác minh check-in và ghi điểm (nguồn: nhóm thiết kế)	38
Hình 14. Biểu đồ tuần tự check-in QR + GPS (nguồn: nhóm thiết kế)	38
Hình 15. Lưu đồ đặt dịch vụ và thanh toán (nguồn: nhóm thiết kế)	39
Hình 16. Biểu đồ tuần tự thanh toán qua cổng điện tử (nguồn: nhóm thiết kế)	40
Hình 17. Biểu đồ tuần tự lập báo cáo theo kỳ (nguồn: nhóm thiết kế)	41
Hình 18. Giao diện Web – (a) Trang chủ giới thiệu, (b) Home Dashboard (nguồn: Figma của nhóm)	45
Hình 19. Giao diện Web – (a) Đăng nhập, (b) Nhiệm vụ xanh (nguồn: Figma của nhóm)	45
Hình 20. Giao diện Web – (a) Flash sale, (b) Hồ sơ và chỉ số tác động (nguồn: Figma của nhóm)	45
Hình 21. Giao diện Web – (a) Cộng đồng xanh, (b) Trợ lý Reloop (nguồn: Figma của nhóm)	45
Hình 22. Giao diện Mobile – (a) Trail Detail & GPS Map, (b) Quest Verification (nguồn: Figma của nhóm)	46
Hình 23. Màn hình đăng nhập, đăng ký trên web (a) và app (b) [CẦN BỔ SUNG ẢNH]	51
Hình 24. Danh sách tuyến được phép và trạng thái tuyến trên web (a) và app (b) [CẦN BỔ SUNG ẢNH]	51
Hình 25. Bản đồ tuyến, checkpoint và cảnh báo khu vực cấm trên web (a) và app (b) [CẦN BỔ SUNG ẢNH]	52
Hình 26. Check-in nhiệm vụ trên app và trang duyệt minh chứng trên web trên web (a) và app (b) [CẦN BỔ SUNG ẢNH]	52
Hình 27. Sổ điểm và đổi voucher trên web (a) và app (b) [CẦN BỔ SUNG ẢNH]	53
Hình 28. Cổng vendor và trang duyệt vendor, tin đăng của admin trên web (a) và app (b) [CẦN BỔ SUNG ẢNH]	53
Hình 29. Đặt chỗ và thanh toán qua cổng (sandbox) trên web (a) và app (b) [CẦN BỔ SUNG ẢNH]	54
Hình 30. Lịch sử giao dịch trên web (a) và app (b) [CẦN BỔ SUNG ẢNH]	54
Hình 31. Báo cáo theo ngày, tuần, quý, năm, khoảng thời gian trên web (a) và app (b) [CẦN BỔ SUNG ẢNH]	55
Hình 32. Trang quản trị tuyến, cảnh báo, nhiệm vụ trên web (a) và app (b) [CẦN BỔ SUNG ẢNH]	55
Hình 33. Chu trình thử nghiệm – đo lường – cải tiến – mở rộng có điều kiện (nguồn: PDF 2)	62
Hình C.1. Wireframe Mobile – Onboarding, đăng nhập, đăng ký (nguồn: Figma của nhóm)	68
Hình C.2. Wireframe Mobile – Trail Detail, Green Quest, Quest Verification, Marketplace & Rewards (nguồn: Figma của nhóm)	68
Hình C.3. Wireframe Mobile – Cộng đồng và Hồ sơ (nguồn: Figma của nhóm)	69

DANH SÁCH BẢNG
Bảng HD.1. Quy ước tag và màu	i
Bảng HD.2. Quy ước nhãn trong báo cáo	ii
Bảng 1. Kiến thức các môn học được áp dụng	2
Bảng 2. Ma trận đối chiếu yêu cầu PBL6	3
Bảng 3. Sản phẩm bàn giao theo yêu cầu PBL6	4
Bảng 4. Kế hoạch và tiến độ thực hiện 16 tuần	4
Bảng 5. Phân công nhiệm vụ	6
Bảng 6. Các khái niệm chính khi tích hợp cổng thanh toán	8
Bảng 7. So sánh SONTRA RELOOP với các giải pháp hiện có	14
Bảng 8. Vấn đề, bằng chứng và yêu cầu nghiệp vụ	15
Bảng 9. Phạm vi hệ thống trong PBL6 và trong giai đoạn pilot thực địa	16
Bảng 10. Nguồn thu dự kiến (giả thuyết, cần kiểm chứng)	17
Bảng 11. Ma trận rủi ro pháp lý, vận hành và biện pháp giảm thiểu	17
Bảng 12. Tác nhân và quyền chính	18
Bảng 13. Danh sách Use Case	20
Bảng 14. Đặc tả UC05 – Check-in QR + GPS	21
Bảng 15. Đặc tả UC08 – Thanh toán điện tử	22
Bảng 16. Đặc tả UC15 – Xem báo cáo theo kỳ	22
Bảng 17. Yêu cầu chức năng	26
Bảng 18. Yêu cầu phi chức năng	27
Bảng 19. Quy tắc nghiệp vụ	28
Bảng 20. Ánh xạ thành phần MVC	30
Bảng 21. Bốn góc nhìn kiến trúc doanh nghiệp	31
Bảng 22. Thành phần, thiết bị và tham số	32
Bảng 23. Bảng kê chi phí	33
Bảng 24. Thực thể cơ sở dữ liệu theo nhóm nghiệp vụ	35
Bảng 25. Cổng thanh toán	40
Bảng 26. Trạng thái đơn và điều kiện chuyển trạng thái	40
Bảng 27. Chỉ số thống kê và quyết định hỗ trợ	42
Bảng 28. Quy ước kỳ báo cáo	42
Bảng 29. Nhóm API dự kiến	43
Bảng 30. Danh mục màn hình theo giao diện	44
Bảng 31. Nguy cơ bảo mật và biện pháp thiết kế	46
Bảng 32. Danh mục SEO cho trang công khai	47
Bảng 33. Công cụ và framework	48
Bảng 34. Điều kiện thực nghiệm	48
Bảng 35. Trạng thái triển khai và minh chứng	50
Bảng 36. Dữ liệu mẫu dùng để chạy thử	56
Bảng 37. Test case tiêu biểu	57
Bảng 38. Tiêu chí, độ đo và kết quả	58
Bảng 39. Các bước dựng lại hệ thống	59
Bảng 40. Mức đáp ứng yêu cầu PBL6	60
Bảng 41. Lộ trình phát triển dự kiến và điều kiện chuyển giai đoạn	61
Bảng A.1. KPI thử nghiệm	66
Bảng B.1. Truy vết từ yêu cầu PBL6 đến chức năng, Use Case và test case	67
Bảng C.1. Phân công tổng hợp theo thành viên	70
Bảng C.2. Nhiệm vụ rà soát tính thống nhất toàn báo cáo (người chịu trách nhiệm: @MEMBER_1)	71

DANH MỤC TỪ VIẾT TẮT
| Viết tắt | Nghĩa đầy đủ |
| --- | --- |
| API | Application Programming Interface – giao diện lập trình ứng dụng |
| BPMN | Business Process Model and Notation – ký hiệu mô hình quy trình nghiệp vụ |
| BQL | Ban Quản lý bán đảo Sơn Trà và các bãi biển du lịch Đà Nẵng |
| BR / BRL | Business Requirement / Business Rule – yêu cầu nghiệp vụ / quy tắc nghiệp vụ |
| CSDL | Cơ sở dữ liệu |
| CSR | Corporate Social Responsibility – trách nhiệm xã hội doanh nghiệp |
| DFD | Data Flow Diagram – sơ đồ luồng dữ liệu |
| ERD | Entity Relationship Diagram – sơ đồ thực thể – liên kết |
| FR / NFR | Functional / Non-functional Requirement – yêu cầu chức năng / phi chức năng |
| GPS | Global Positioning System – hệ thống định vị toàn cầu |
| IPN | Instant Payment Notification – thông báo kết quả thanh toán từ cổng |
| JWT | JSON Web Token |
| MVC / MTV | Model – View – Controller / Model – Template – View |
| MVP | Minimum Viable Product – sản phẩm khả dụng tối thiểu |
| PBL | Project-Based Learning – học tập dựa trên dự án |
| QR | Quick Response code – mã phản hồi nhanh |
| RBAC | Role-Based Access Control – phân quyền theo vai trò |
| SEO | Search Engine Optimization – tối ưu hóa công cụ tìm kiếm |
| TMĐT | Thương mại điện tử |
| UC | Use Case – ca sử dụng |

# MỞ ĐẦU
## 0.1. Tổng quan đề tài
Du lịch trải nghiệm thiên nhiên tại Đà Nẵng đang tăng nhanh; năm 2025 thành phố đón hơn 17,3 triệu lượt khách [12], [13]. Bán đảo Sơn Trà là điểm đến nổi bật nhưng đồng thời là khu bảo tồn thiên nhiên, nơi chỉ một số tuyến tham quan được phép hoạt động. Các tuyến mới được mở lại từ 15/9/2025 sau gần ba năm tạm dừng, hiện có ba tuyến đã công bố [7]–[9], và có thể tạm đóng khi thời tiết xấu [10], [11]. Trong khi đó, thông tin tham quan còn phân tán trên báo chí và mạng xã hội, nơi các tour trekking tự phát vào rừng đặc dụng vẫn được quảng bá [4], [5].
Từ thực tế đó, nhóm xây dựng SONTRA RELOOP – nền tảng thương mại điện tử đa nhà cung cấp cho du lịch sinh thái có trách nhiệm tại Sơn Trà. Điểm khác biệt của hệ thống là gắn giao dịch với thông tin tham quan đã được xác nhận: du khách xem tuyến được phép và cảnh báo (Safe Trekking), tham gia nhiệm vụ xanh để tích điểm đổi ưu đãi (Green Quest), và đặt dịch vụ của nhà cung cấp đã được duyệt, thanh toán trực tuyến.
Sản phẩm gồm Website cho du khách, cổng nhà cung cấp, trang quản trị và ứng dụng di động, dùng chung một hệ thống máy chủ. Trang quản trị cung cấp báo cáo thống kê theo ngày, tuần, quý, năm và khoảng thời gian tùy chọn, giúp đơn vị vận hành theo dõi giao dịch và hoạt động xanh để định hướng phát triển. Trong phạm vi đồ án, thanh toán được thực hiện ở môi trường thử nghiệm (sandbox).
## 0.2. Mục đích
Đề tài hướng tới ba nhóm người dùng với mục đích cụ thể:
- Du khách: có một kênh tập trung, đáng tin cậy để biết tuyến nào được phép, tình trạng đường và khu vực cần tránh; được ghi nhận khi tham gia hoạt động bảo vệ môi trường.
- Nhà cung cấp dịch vụ đủ điều kiện: có kênh niêm yết, nhận đơn, thanh toán và đối soát trực tuyến.
- Ban Quản lý và quản trị viên nền tảng: truyền đạt cảnh báo kịp thời, kiểm soát nội dung được công khai và có báo cáo theo kỳ để ra quyết định.
Mục tiêu cụ thể (được đánh giá ở Chương 3):
- Đáp ứng 100% chức năng bắt buộc của PBL6: đăng nhập và phân quyền, thanh toán điện tử (ít nhất một cổng trong nước), lịch sử giao dịch, báo cáo ngày/tuần/quý/năm/khoảng thời gian.
- Hoàn thành các luồng cốt lõi Safe Trekking và Green Quest trên cả Web và Mobile.
- Có bộ test case cho các luồng rủi ro cao và kết quả chạy thực tế.
## 0.3. Phương pháp thực hiện
Đề tài được thực hiện qua các bước:
- Khảo sát hiện trạng: tìm hiểu quy định của Ban Quản lý bán đảo Sơn Trà và các giải pháp tương tự (mục 2.1).
- Tìm hiểu cơ sở lý thuyết và công nghệ: thương mại điện tử đa nhà cung cấp, thanh toán trực tuyến, REST, Django, ReactJS, Flutter, GPS và mã QR (Chương 1).
- Phân tích và thiết kế hệ thống: Use Case, BPMN, yêu cầu chức năng, ERD, DFD, sơ đồ tuần tự (mục 2.2, 2.3).
- Cài đặt hệ thống theo hai vòng lặp; quản lý mã nguồn bằng Git/GitHub, quản lý task bằng Trello và Jira.
- Kiểm thử theo test case, đánh giá theo tiêu chí và hoàn thiện báo cáo (Chương 3).
Hệ thống được phát triển theo hai phần Front-end (Website ReactJS, ứng dụng Flutter) và Back-end (Django REST API). Bảng dưới đây tóm tắt kiến thức các môn học được vận dụng.
Bảng 1. Kiến thức các môn học được áp dụng
| Môn học | Nội dung áp dụng trong đồ án | Mục |
| --- | --- | --- |
| Công nghệ phần mềm | Quy trình theo tuần, quản lý yêu cầu, kiểm thử, quản lý mã nguồn | 0.4, 3.1, 3.4 |
| Phân tích và thiết kế hướng đối tượng | Tác nhân, Use Case, Sequence, mô hình MVC | 2.1.6–2.2.2, 2.3.1, 2.3.5 |
| Lập trình mạng | REST, HTTPS, JWT, callback thanh toán | 2.3.2, 2.3.5, 2.3.7 |
| Kiến trúc doanh nghiệp | Bốn góc nhìn kinh doanh, dữ liệu, ứng dụng, công nghệ [24]; BPMN | 2.2.3, 2.3.1 |
| Cơ sở hệ thống thông tin | ERD, DFD, thống kê, hỗ trợ ra quyết định | 2.3.3, 2.3.4, 2.3.6 |

## 0.4. Yêu cầu đề tài và kế hoạch thực hiện
Bảng 2 đối chiếu từng yêu cầu của đề tài với nội dung báo cáo. Bảng này là căn cứ để kiểm tra mức độ đáp ứng ở mục 4.1 và Phần E.
Bảng 2. Ma trận đối chiếu yêu cầu PBL6
| Yêu cầu PBL6 | Cách đáp ứng | Mục | Trạng thái |
| --- | --- | --- | --- |
| Có báo cáo, slides, mã nguồn | Bảng 3 | 0.4 | Đạt |
| Nhóm 4–5 sinh viên | 5 thành viên, Bảng phân công | Đầu báo cáo | Đạt |
| Đề tài TMĐT của doanh nghiệp; qua GVHD | Nền tảng multi-vendor trải nghiệm xanh | 2.1.4, 2.1.5 | Đạt |
| Áp dụng kiến thức các môn học | Bảng 1 | 0.4 | Đạt |
| Website + App di động | ReactJS, Flutter | 2.3.1, 2.3.8 | Đạt |
| Web Admin và Web End-user | Hai (ba) giao diện Web | 2.3.8, 3.2 | Đạt |
| Thống kê, phân tích theo tiêu chí, định hướng chiến lược | Bộ chỉ số, dashboard | 2.3.6 | Đạt |
| Front-end tối thiểu Bootstrap (ưu tiên React/Vue/Angular) | ReactJS + Tailwind CSS | 3.1 | Đạt |
| Login, phân quyền, kết nối CSDL | JWT, RBAC, CSDL quan hệ | 2.1.6, 2.3.7 | Đạt |
| Áp dụng mô hình MVC | Ánh xạ MVC (Bảng 23) | 2.3.1 | Đạt |
| Tài liệu kỹ thuật: đặc tả, thiết kế | Chương 2 (phân tích, thiết kế) | 2.2, 2.3 | Đạt |
| Công cụ quản lý mã nguồn, task (khuyến khích) | Git/GitHub, Trello, Jira | 3.1 | Đạt |
| Website chuẩn SEO | Danh mục SEO (mới đạt mức cơ bản: title/viewport tĩnh; chưa SSR/Lighthouse) | 2.3.9 | Đạt một phần (cơ bản) |
| Thanh toán: VN (VNPay, OnePay, Payoo, MoMo…) và quốc tế (PayPal, Stripe) | VNPay + PayOS (VietQR) + PayPal (Sandbox) | 2.3.5 | Đạt (sandbox) |
| Multi-vendor (khuyến khích) | Cổng nhà cung cấp, duyệt vendor | 2.1.5, 2.2.3 | Đạt |
| Giỏ hàng (tùy loại hình) | Đặt tour trực tiếp theo lịch (chưa triển khai giỏ hàng gom nhiều lượt) | 2.3.5 | Đạt một phần (đặt trực tiếp) |
| Lịch sử giao dịch (bắt buộc) | Màn hình lịch sử, bảng giao dịch | 2.3.5, 3.2 | Đạt |
| Báo cáo ngày, tuần, quý, năm, từ ngày đến ngày (bắt buộc) | Bộ lọc kỳ dùng chung | 2.3.6, 3.2 | Đạt |
| Thời gian tuần 1–16 | Bảng 4 | 0.4 | Đạt |

Thời gian thực hiện từ tuần 1 đến tuần 16. Bảng 4 trình bày kế hoạch và tiến độ thực hiện; các giai đoạn đều hoàn thành đúng kế hoạch.
Bảng 3. Kế hoạch và tiến độ thực hiện 16 tuần
| Giai đoạn | Tuần (đề xuất) | Kết quả chính | Tuần thực tế |
| --- | --- | --- | --- |
| Khảo sát, phân tích nghiệp vụ | 1–3 | Khảo sát, pain point, Use Case, BPMN, yêu cầu | Đúng kế hoạch |
| Thiết kế hệ thống | 3–5 | Kiến trúc, ERD, API, Thiết kế Figma | Đúng kế hoạch |
| Xây dựng vòng 1 | 5–9 | Tài khoản, Safe Trekking, Green Quest | Đúng kế hoạch |
| Xây dựng vòng 2 | 9–12 | Vendor, đặt chỗ, thanh toán sandbox, báo cáo | Đúng kế hoạch |
| Kiểm thử, hoàn thiện | 12–14 | Chạy test case, sửa lỗi, SEO, bảo mật | Đúng kế hoạch |
| Báo cáo, bảo vệ | 14–16 | Báo cáo, slides, demo | Đúng kế hoạch |

## 0.6. Phân công nhiệm vụ
Bảng 5. Phân công nhiệm vụ
| STT | Thành viên | Vai trò | Công việc | Tự đánh giá |
| --- | --- | --- | --- | --- |
| 1 | Trần Đình Phương Thảo (trưởng nhóm) | UI/UX Designer & Business Analyst | Điều phối, khảo sát, phân tích yêu cầu, User Flow, Use Case, thiết kế Figma | Đã hoàn thành |
| 2 | Dương Phước Thành | Mobile Developer | Ứng dụng Flutter, GPS, bản đồ trekking, quét QR, thông báo an toàn | Đã hoàn thành |
| 3 | Nguyễn Hữu An | Backend & API / Chatbot Developer | Thiết kế CSDL, RESTful API, logic hệ thống, chatbot AI, tích hợp dữ liệu | Đã hoàn thành |
| 4 | Nguyễn Tuấn Phong | Web Developer, Full-Stack | Giao diện website, các trang chức năng, quản lý nội dung, kết nối API | Đã hoàn thành |
| 5 | Nguyễn Khắc Trí | Tester & Frontend Support | Kiểm thử Web/Mobile, báo lỗi, hỗ trợ Frontend, tài liệu kiểm thử | Đã hoàn thành |

Ghi chú: chỉ chọn "Đã hoàn thành" khi sản phẩm tương ứng chạy được và có minh chứng (commit, task, tài liệu).
# CHƯƠNG 1: CƠ SỞ LÝ THUYẾT
## 1.1. Thương mại điện tử đa nhà cung cấp và thanh toán trực tuyến
| [ @MEMBER_1 – KIỂM TRA VÀ HOÀN THIỆN MỤC 1.1 ] Nội dung cần thực hiện: Phối hợp @MEMBER_3 đối chiếu mô tả luồng thanh toán với tài liệu kỹ thuật của cổng nhóm thực sự dùng. Sản phẩm cần bàn giao: Mục 1.1 có trích dẫn, khớp với cổng thanh toán đã tích hợp. Ưu tiên: Trung bình \| Phối hợp: @MEMBER_3 \| Hạn: [CẦN BỔ SUNG: tuần] Trạng thái: [CHƯA HOÀN THÀNH] |
| --- |

### 1.1.1. Mô hình single-vendor và multi-vendor
Thương mại điện tử là việc tiến hành hoạt động mua bán hàng hóa, dịch vụ qua phương tiện điện tử và mạng Internet [31], [32]. Theo số lượng người bán, ứng dụng thương mại điện tử chia thành hai loại: single-vendor – một doanh nghiệp bán sản phẩm của chính mình; và multi-vendor (sàn, marketplace) – nhiều nhà cung cấp cùng niêm yết trên một nền tảng do bên thứ ba vận hành [31]. Kế hoạch PBL6 khuyến khích mô hình multi-vendor [17].
Trong mô hình multi-vendor, nền tảng đảm nhận các chức năng dùng chung: định danh và duyệt nhà cung cấp, kiểm duyệt tin đăng, giỏ hàng/đặt chỗ, thanh toán, đối soát, đánh giá và báo cáo. Mỗi nhà cung cấp chỉ quản lý dữ liệu của mình (tin đăng, lịch, đơn, doanh thu). Với SONTRA RELOOP, bước duyệt có thêm điều kiện nghiệp vụ đặc thù: dịch vụ phải gắn với tuyến hoặc điểm đã được cơ quan quản lý công bố.
### 1.1.2. Thanh toán qua cổng thanh toán điện tử
Cổng thanh toán (payment gateway) là dịch vụ trung gian giữa website bán hàng, ngân hàng và tổ chức thẻ. Các cổng phổ biến như VNPay, PayOS (trong nước) hay PayPal, Stripe (quốc tế) đều dùng chung một mô hình: hệ thống bán hàng tạo yêu cầu thanh toán, người dùng xác nhận trên trang của cổng, sau đó cổng báo kết quả về hệ thống. Bảng 6 tóm tắt các khái niệm cần nắm khi tích hợp.
Bảng 6. Các khái niệm chính khi tích hợp cổng thanh toán
| Khái niệm | Ý nghĩa | Áp dụng trong hệ thống |
| --- | --- | --- |
| Redirect / Return URL | Địa chỉ cổng chuyển người dùng về sau khi thanh toán | Chỉ dùng để hiển thị kết quả, không dùng để xác nhận đơn |
| IPN / Webhook | Cổng gọi trực tiếp tới máy chủ hệ thống để báo kết quả, độc lập với trình duyệt | Căn cứ duy nhất để chuyển đơn sang PAID |
| Chữ ký số (checksum) | Chuỗi băm có khóa bí mật (HMAC) gắn kèm dữ liệu, chứng minh dữ liệu do cổng gửi và không bị sửa | Kiểm tra chữ ký, mã đơn, số tiền trước khi ghi giao dịch |
| Idempotency | Xử lý nhiều lần cùng một thông báo cho kết quả như một lần | Callback lặp không tạo giao dịch trùng |
| Sandbox | Môi trường thử nghiệm của cổng, không trừ tiền thật | Toàn bộ thanh toán trong phạm vi PBL6 |

## 1.2. Kiến trúc REST, xác thực JWT và mô hình MVC
| [ @MEMBER_3 – KIỂM TRA VÀ HOÀN THIỆN MỤC 1.2, 1.3 ] Nội dung cần thực hiện: Bổ sung trích dẫn (Fielding [18], RFC 7519 [25], tài liệu Django [19], DRF [26]). Ghi đúng phiên bản Django/DRF và thư viện JWT nhóm dùng (ví dụ djangorestframework-simplejwt) [CẦN XÁC MINH]. Sản phẩm cần bàn giao: Mục 1.2, 1.3 hoàn chỉnh, khớp công nghệ thật. Ưu tiên: Trung bình \| Hạn: [CẦN BỔ SUNG: tuần] Trạng thái: [CHƯA HOÀN THÀNH] |
| --- |

REST (Representational State Transfer) là phong cách kiến trúc cho hệ thống phân tán do R. T. Fielding đề xuất [18], với các ràng buộc chính: tách client – server, giao tiếp không trạng thái (mỗi yêu cầu tự mang đủ thông tin), tài nguyên được định danh bằng URI và thao tác qua các phương thức HTTP chuẩn (GET đọc, POST tạo, PUT/PATCH cập nhật, DELETE xóa). Nhờ không trạng thái, cùng một API phục vụ được cả Website và ứng dụng di động.
JWT (JSON Web Token, chuẩn RFC 7519 [25]) là chuỗi mã hóa gồm ba phần header.payload.signature, trong đó payload chứa các thông tin xác nhận (claims) như định danh người dùng, vai trò, thời điểm hết hạn và signature bảo đảm tính toàn vẹn, chống giả mạo dữ liệu. Hệ thống sử dụng cơ chế xác thực JWT tích hợp với Supabase Auth (SupabaseJWTAuthentication), cấp phát access token ngắn hạn kèm refresh token dài hạn để làm mới phiên làm việc; máy chủ backend chỉ cần xác minh chữ ký token mà không phải lưu trạng thái phiên trong bộ nhớ. Kết hợp với cơ chế kiểm soát truy cập theo vai trò (RBAC), mỗi điểm cuối API đều kiểm tra vai trò từ token và ràng buộc quyền sở hữu dữ liệu theo từng đối tượng người dùng.
MVC (Model – View – Controller) tách ứng dụng thành dữ liệu và nghiệp vụ (Model), giao diện (View) và bộ điều phối yêu cầu (Controller). Django dùng biến thể MTV (Model – Template – View), trong đó "View" của Django đóng vai trò Controller và "Template" đóng vai trò View [19]. Khi giao diện tách thành ứng dụng React/Flutter gọi API, Template gần như chỉ còn dùng cho trang quản trị.
## 1.3. Django và Django REST Framework
Django là web framework mã nguồn mở viết bằng Python, cung cấp sẵn các thành phần thường dùng: ORM ánh xạ lớp Python sang bảng cơ sở dữ liệu, cơ chế migration quản lý thay đổi lược đồ, hệ thống xác thực và phân quyền, trang quản trị tự sinh, middleware và các biện pháp bảo vệ mặc định trước SQL injection, XSS, CSRF [19]. Django REST Framework (DRF) mở rộng Django để xây dựng REST API với serializer (kiểm tra và chuyển đổi dữ liệu JSON), ViewSet và router (sinh nhóm endpoint), lớp permission, phân trang và giới hạn tần suất [26]. Hình 1 minh họa luồng xử lý một yêu cầu API.

Hình 1. Luồng xử lý yêu cầu trong Django REST Framework theo mô hình MTV (nguồn: nhóm thiết kế)
Nhóm lựa chọn nền tảng Django và DRF vì mức độ phù hợp cao với kiến trúc Modular Monolith của hệ thống SONTRA REloop: toàn bộ nghiệp vụ được phân tách gọn gàng thành 9 ứng dụng con (Django apps) độc lập (accounts, vendors, tours, orders, payments, challenging, gamification, flash_sales, cms_chatbot) nhưng dùng chung một cơ sở dữ liệu PostgreSQL; cơ chế giao dịch nguyên tử (transaction.atomic()) kết hợp khóa mức dòng (select_for_update()) của Django ORM đảm bảo tính nhất quán dữ liệu (ACID) và xử lý lũy đẳng cho các nghiệp vụ nhạy cảm như giữ chỗ đặt tour, trừ suất Flash Sale thời gian thực, phân tách doanh thu và ghi sổ cái điểm thưởng; đồng thời trang quản trị Django Admin có sẵn giúp rút ngắn đáng kể thời gian xây dựng các chức năng quản lý dữ liệu nền.
## 1.4. ReactJS và SEO cho ứng dụng một trang
ReactJS là thư viện JavaScript dùng để xây dựng giao diện web bằng cách chia trang web thành từng khối nhỏ độc lập, có thể tái sử dụng lại ở nhiều nơi. Mỗi khối này nhận dữ liệu đầu vào để hiển thị và tự lưu giữ trạng thái hoạt động riêng của mình. Khi dữ liệu thay đổi, React không tải lại toàn bộ trang mà chỉ so sánh và cập nhật đúng phần giao diện bị thay đổi, giúp trang web phản hồi nhanh và mượt mà hơn [22].
Trong đồ án Son Tra ReLoop, phần giao diện web được xây dựng bằng React 18 kết hợp công cụ Vite. Để hoàn thiện giao diện và luồng xử lý, nhóm sử dụng các thư viện chính sau:
- Thiết kế giao diện: Nhóm sử dụng Tailwind CSS cùng các thành phần giao diện tự xây dựng (không dùng Bootstrap hay MUI), kết hợp thư viện biểu tượng (Lucide React), bản đồ (Leaflet) và biểu đồ (Recharts). So với yêu cầu tối thiểu dùng Bootstrap của môn học, việc dùng React và Tailwind CSS đáp ứng mức khuyến khích về công nghệ hiện đại và linh hoạt hơn trong trình bày [17].
- Chuyển trang (định tuyến): Nhóm dùng thư viện React Router (react-router-dom) để điều hướng giữa các trang ngay trên trình duyệt mà không cần tải lại trang, đồng thời kiểm tra quyền đăng nhập để tách biệt 3 khu vực sử dụng: khách du lịch, đối tác và ban quản lý.
- Quản lý dữ liệu trên giao diện: Nhóm không dùng các thư viện quản lý dữ liệu bên ngoài như Redux hay Zustand mà sử dụng trực tiếp công cụ có sẵn của React là Hooks và Context API để chia sẻ thông tin đăng nhập, điểm thưởng hay dữ liệu đối tác giữa các màn hình, kết hợp với Axios để gửi và nhận dữ liệu từ máy chủ.
Do được xây dựng theo kiểu ứng dụng một trang (nội dung chỉ được tạo ra trên trình duyệt bằng JavaScript sau khi người dùng mở trang), các công cụ tìm kiếm như Google có thể khó đọc hết nội dung nếu trang không được tạo sẵn mã HTML từ máy chủ. Hiện tại, nhóm chưa sử dụng Next.js, cơ chế tạo trang từ máy chủ (SSR) hay tạo sẵn trang tĩnh (tiền kết xuất) vì phần lớn chức năng của hệ thống (đặt tour, làm nhiệm vụ, quản trị đối tác và ban quản lý) đều yêu cầu đăng nhập mới sử dụng được; các trang công khai chỉ tập trung ở trang giới thiệu và trang đăng nhập. Trang web hiện mới đặt tiêu đề và cấu hình hiển thị cơ bản trong tệp HTML gốc, chưa có mô tả riêng cho từng trang hay tệp sơ đồ trang web (sitemap.xml). Để đáp ứng tốt hơn yêu cầu "website chuẩn SEO" của PBL6 trong giai đoạn hoàn thiện, nhóm cần bổ sung đầy đủ thẻ mô tả, tiêu đề riêng theo từng trang, sơ đồ trang web, đường dẫn thân thiện và hướng tới áp dụng kết xuất từ máy chủ hoặc tạo sẵn trang tĩnh bằng Next.js cho các trang công khai [29].
## 1.5. Flutter
Flutter là bộ công cụ phát triển ứng dụng di động đa nền tảng do Google phát triển, sử dụng ngôn ngữ lập trình Dart. Từ một bộ mã nguồn duy nhất, Flutter có thể đóng gói thành ứng dụng chạy trên cả Android và iOS. Giao diện trong Flutter được lắp ghép từ các thành phần có sẵn (widget) và được tự vẽ trực tiếp lên màn hình nên hiển thị đồng nhất trên nhiều dòng điện thoại khác nhau. Ngoài ra, tính năng tải lại nhanh (hot reload) giúp lập trình viên xem ngay thay đổi giao diện trong lúc viết code mà không cần chạy lại toàn bộ ứng dụng [23].
Để sử dụng các tính năng phần cứng như định vị GPS, máy ảnh hay lưu trữ trên điện thoại, ứng dụng kết hợp hệ sinh thái thư viện mở rộng (package) của Flutter [27]. Trong đồ án Son Tra ReLoop, ứng dụng di động sử dụng các thư viện thực tế sau:
- Định vị và xin quyền vị trí: Sử dụng thư viện geolocator để kiểm tra trạng thái GPS, xin quyền truy cập vị trí theo phiên, cập nhật tọa độ người dùng theo thời gian thực và tính khoảng cách giữa các điểm. Khi khách đang đi tour trên app, hệ thống tự động nhận diện đã tới điểm dừng (checkpoint) khi khoảng cách nằm trong bán kính 50 m. Ở phía máy chủ, mỗi điểm dừng được cấu hình bán kính cho phép mặc định 30 m (hoặc 100 m nếu chưa thiết lập riêng) để tự động duyệt lượt check-in. Riêng với chế độ dẫn đoàn của hướng dẫn viên, vị trí được gửi mỗi 30 giây khi mở màn hình chuyến đi (chỉ xét các vị trí cập nhật trong 2 phút với sai số tối đa 100 m), và hướng dẫn viên có thể chỉnh ngưỡng cảnh báo đi lạc đoàn từ 100 m đến 1.000 m (mặc định 300 m).
- Hiển thị bản đồ: Nhóm không dùng thư viện bản đồ nặng bên ngoài mà tải trực tiếp các mảnh bản đồ nền của OpenStreetMap (tile.openstreetmap.org) kết hợp tự vẽ lộ trình và vị trí các thành viên lên trên [30]. Hiện tại bản đồ nền cần có kết nối mạng để tải; khi mất sóng trên núi, người dùng vẫn xem được toàn bộ thông tin chuyến đi và danh sách các điểm dừng đã lưu tạm trước đó.
- Xử lý mã QR và chụp ảnh xác thực: Nhóm sử dụng thư viện qr_flutter để tạo và hiển thị mã QR thanh toán VietQR từ dữ liệu có chữ ký bảo mật do cổng PayOS trả về qua máy chủ. Ở phiên bản hiện tại, ứng dụng chưa tích hợp tính năng quét mã QR trực tiếp bằng camera tại điểm dừng; thay vào đó, người dùng xác thực nhiệm vụ và điểm dừng bằng tọa độ GPS kết hợp chụp ảnh minh chứng trực tiếp thông qua thư viện image_picker
- Lưu dữ liệu ngoại tuyến và kết nối máy chủ: Nhóm dùng shared_preferences để lưu phiên đăng nhập, bộ nhớ đệm dữ liệu chuyến đi (trong vòng 24 giờ) và hàng đợi các thao tác điểm danh, thông báo hay gửi tín hiệu SOS khi mất mạng (mỗi thao tác gắn một mã duy nhất để tránh gửi trùng khi đồng bộ lại). Việc trao đổi dữ liệu và gửi ảnh minh chứng với máy chủ backend được thực hiện thông qua thư viện http (kèm http_parser), cùng với webview_flutter để mở cổng thanh toán VNPay và url_launcher để gọi điện hỗ trợ trực tiếp cho hướng dẫn viên.

## 1.6. Định vị GPS, geofence và mã QR
Định vị GPS xác định tọa độ thiết bị dựa trên tín hiệu vệ tinh. Độ chính xác trên điện thoại phụ thuộc vào số vệ tinh thu được, độ che phủ của tán cây rừng, địa hình dốc và các công trình xung quanh; trong khu vực rừng rậm như bán đảo Sơn Trà, sai số định vị thường lớn hơn đáng kể so với ngoài trời trống trải. Vì vậy, bên cạnh việc ghi nhận sai số GPS tại thời điểm gửi lên, hệ thống chỉ dùng các vị trí có sai số tối đa 100 m cho tính năng theo dõi đoàn và cấu hình bán kính chấp nhận check-in ở mức thực tế (30 m mặc định trên dữ liệu điểm dừng, 50 m khi nhận diện đến điểm dừng trên ứng dụng di động và tối đa 100 m dự phòng trên máy chủ).
Khoảng cách giữa vị trí người dùng và điểm dừng trên mặt cầu được hệ thống tính bằng công thức Haversine [30]:
d = 2R · arcsin( √( sin²(Δφ/2) + cos φ₁ · cos φ₂ · sin²(Δλ/2) ) ),
Trong đó φ là vĩ độ, λ là kinh độ (radian), R ≈ 6.371 km là bán kính Trái Đất. Check-in hợp lệ khi d nhỏ hơn bán kính cho phép của checkpoint.
Geofence là ranh giới địa lý ảo (thường có dạng hình tròn quanh một tọa độ tâm hoặc hình đa giác) dùng để so sánh với vị trí hiện tại của thiết bị nhằm phát hiện khi người dùng đi vào hoặc đi ra khỏi vùng quy định. Trong đồ án Son Tra ReLoop, cơ chế vùng tròn (circular geofence) hiện được áp dụng cho hai mục đích chính: (1) xác định vùng hợp lệ quanh các điểm dừng trekking để mở khóa check-in, và (2) thiết lập ngưỡng cảnh báo thành viên đi tách đoàn cho hướng dẫn viên trong phạm vi tùy chỉnh từ 100 m đến 1.000 m (mặc định 300 m). Việc mở rộng geofence để cảnh báo khi du khách đi gần các khu vực cấm hoặc vùng nguy hiểm sẽ được xem xét trong giai đoạn phát triển tiếp theo..
Mã QR là mã vạch hai chiều theo chuẩn ISO/IEC 18004 [27], hỗ trợ bốn mức sửa lỗi L, M, Q, H (khôi phục được khoảng 7%, 15%, 25%, 30% dữ liệu bị che hoặc hư hỏng), rất phù hợp cho vé điện tử hoặc bảng chỉ dẫn đặt ngoài trời dễ bám bẩn. Do mã QR tĩnh dễ bị chụp ảnh và sao chép lại, nguyên tắc an toàn là mã hóa chuỗi định danh kèm chữ ký bảo mật phía máy chủ và đối chiếu chéo với tọa độ GPS tại điểm dừng. Trong phiên bản hiện tại, mã QR được ứng dụng ở khâu hiển thị thông tin vé điện tử và thanh toán qua cổng VNPay, còn khâu xác thực tại điểm dừng trên điện thoại thực hiện bằng tọa độ GPS kết hợp ảnh chụp minh chứng (cơ sở dữ liệu đã thiết kế sẵn trường lưu phương thức xác thực QR và cờ is_mock_location để mở rộng). Cần lưu ý một hạn chế của việc kiểm tra GPS phía thiết bị là người dùng có thể sử dụng phần mềm giả lập vị trí (mock location); ở phiên bản hiện tại hệ thống chưa tích hợp lớp kiểm tra chống giả lập GPS trên thiết bị mà mới hỗ trợ hậu kiểm thông qua ảnh minh chứng và xác nhận của hướng dẫn viên.
## 1.7. Kết chương
Chương 1 đã trình bày cơ sở lý thuyết cho ba lớp của hệ thống: mô hình kinh doanh (thương mại điện tử đa nhà cung cấp, thanh toán qua cổng), kiến trúc và công nghệ phần mềm (REST, JWT, MVC/MTV, Django, ReactJS, Flutter) và kỹ thuật xác minh tại hiện trường (GPS, Haversine, geofence, mã QR). Đây là nền tảng để Chương 2 phân tích yêu cầu và thiết kế hệ thống SONTRA RELOOP.
# CHƯƠNG 2: PHÂN TÍCH THIẾT KẾ HỆ THỐNG
## 2.1. Tổng quan hệ thống
### 2.1.1. Mô tả hệ thống
SONTRA RELOOP là nền tảng hỗ trợ du lịch sinh thái có trách nhiệm tại bán đảo Sơn Trà, kết nối du khách với thông tin tham quan đã được xác nhận, với các hoạt động bảo vệ môi trường và với dịch vụ của các nhà cung cấp đủ điều kiện. Hệ thống gồm Website (End-user, Admin, cổng nhà cung cấp) và ứng dụng di động, dùng chung một backend và một cơ sở dữ liệu.
Hệ thống tuân theo ba nguyên tắc thiết kế: chỉ đăng tuyến, điểm, nhiệm vụ trong phạm vi được cơ quan quản lý cho phép; mọi thông tin ghi rõ nguồn và thời điểm cập nhật; chỉ thu dữ liệu vị trí khi người dùng đồng ý và ở mức tối thiểu.
Hình 2 thể hiện chuỗi vận hành tổng quát, trong đó cơ quan quản lý là mắt xích xác nhận đầu tiên trước khi thông tin, nhiệm vụ hay dịch vụ được công khai cho du khách.

Hình 2. Luồng vận hành tổng quát của hệ thống (nguồn: nhóm thiết kế)
Quy ước trạng thái dùng thống nhất trong báo cáo: Đã hoàn thành (chạy được, có minh chứng ở mục 3.2), Đang phát triển, Chưa triển khai, Định hướng tương lai.
### 2.1.2. Khảo sát hiện trạng và các giải pháp tương tự
Bảng 7 tổng hợp các nhóm giải pháp du khách đang sử dụng mà nhóm đã tìm hiểu. Cột "Hạn chế" là nhận định của nhóm, chưa phải kết luận đã kiểm chứng.
Bảng 7. So sánh SONTRA RELOOP với các giải pháp hiện có
| Giải pháp | Điểm mạnh | Hạn chế với bối cảnh Sơn Trà | Khác biệt của SONTRA RELOOP |
| --- | --- | --- | --- |
| Danang FantastiCity (ứng dụng du lịch Đà Nẵng) [14], [15] | Nội dung điểm đến toàn thành phố, nhật ký chuyến đi, chatbot hỏi đáp | Thiên về thông tin điểm đến chung; chưa chuyên sâu về an toàn tuyến và chưa có nhiệm vụ xanh được kiểm chứng | Tập trung một khu bảo tồn; cảnh báo theo tuyến; Green Quest có xác minh |
| Ứng dụng trekking toàn cầu (AllTrails, Komoot, Wikiloc) [16] | Cơ sở dữ liệu tuyến lớn, theo dõi GPS; bản đồ ngoại tuyến thường thuộc gói trả phí | Tuyến chủ yếu do người dùng đóng góp; chưa có cơ chế xác nhận theo quy định của BQL Sơn Trà; có thể hiển thị tuyến không được phép | Chỉ hiển thị tuyến đã công bố, ghi nguồn và thời điểm cập nhật; geofence cảnh báo khu vực cấm |
| Mạng xã hội, hội nhóm (TikTok, Facebook) | Dễ tiếp cận; nhiều trải nghiệm thực tế | Thông tin rải rác, khó kiểm chứng; có thể quảng bá tuyến hoặc tour trái phép | Một nguồn tập trung, có kiểm duyệt; dùng mạng xã hội làm kênh dẫn người dùng |
| Kênh thông tin của BQL (thông báo, biển báo, trạm kiểm soát) | Có thẩm quyền; kiểm soát tại hiện trường | Thông tin chủ yếu qua báo chí và biển báo; chưa có công cụ cá nhân hóa, ngoại tuyến | Bổ trợ kênh chính thức: đưa thông báo tới người dùng trước và trong hành trình |
| Nền tảng đặt trải nghiệm, tour trực tuyến (Klook, Traveloka Xperience) | Kho dịch vụ lớn; thanh toán trực tuyến và đánh giá tích hợp | Không kiểm soát tuyến được phép trong khu bảo tồn; không có nhiệm vụ xanh | Chỉ niêm yết dịch vụ của đơn vị đủ điều kiện, gắn với tuyến được phép |

Từ đối chiếu trên, chưa thấy giải pháp nào kết hợp đồng thời bốn khía cạnh: thông tin an toàn đã được xác nhận theo tuyến, hành vi xanh có kiểm chứng, giao dịch với nhà cung cấp đủ điều kiện và dữ liệu tổng hợp cho đơn vị quản lý.
### 2.1.3. Các vấn đề cần giải quyết
Bảng 8 liên kết từng vấn đề với bằng chứng và yêu cầu nghiệp vụ (BR). Các BR này là đầu vào cho yêu cầu chức năng ở mục 2.2.4. Vấn đề nào không có bằng chứng được ghi rõ là giả định.
Bảng 8. Vấn đề, bằng chứng và yêu cầu nghiệp vụ
| Mã | Vấn đề | Bằng chứng | Yêu cầu nghiệp vụ |
| --- | --- | --- | --- |
| P01 | Thông tin tuyến, quy định phân tán, khó kiểm chứng | Thông tin chủ yếu qua báo chí, mạng xã hội; tour tự phát vẫn được quảng bá [4], [5] | BR-01 Cung cấp thông tin tuyến được phép, có nguồn và thời điểm cập nhật |
| P02 | Điều kiện tuyến thay đổi nhanh (đóng/mở do thời tiết) | Đóng cửa 8–14/10/2026 [10], [11] | BR-02 Cảnh báo và trạng thái tuyến kịp thời |
| P03 | Du khách đi lạc, mất sóng, đi vào khu vực cấm | Tai nạn Mũi Nghê [6] | BR-03 Bản đồ ngoại tuyến, checkpoint, cảnh báo geofence |
| P04 | Hành vi du lịch có trách nhiệm khó ghi nhận, kiểm chứng | [GIẢ ĐỊNH PHÂN TÍCH] | BR-04 Ghi nhận và truy vết hoạt động xanh |
| P05 | Thiếu động lực tham gia bảo vệ môi trường | [GIẢ ĐỊNH PHÂN TÍCH] | BR-05 Cơ chế điểm, phần thưởng do đối tác tài trợ |
| P06 | Giao dịch với nhà cung cấp rời rạc, khó đối soát, dễ gặp đơn vị không đủ điều kiện | Khuyến cáo tour trái phép [4], [5] | BR-06 Đặt dịch vụ của đơn vị đã duyệt, thanh toán điện tử, lịch sử giao dịch |
| P07 | Dữ liệu phân tán, thiếu báo cáo hỗ trợ quyết định | [GIẢ ĐỊNH PHÂN TÍCH] | BR-07 Báo cáo theo ngày, tuần, quý, năm, khoảng thời gian |
| P08 | Lo ngại quyền riêng tư khi dùng GPS | [GIẢ ĐỊNH PHÂN TÍCH] | BR-08 Đồng ý rõ ràng, tối thiểu hóa dữ liệu vị trí |
| P09 | Thiếu kênh phản ánh sự cố | [GIẢ ĐỊNH PHÂN TÍCH] | BR-09 Tiếp nhận phản ánh sự cố |

### 2.1.4. Phạm vi và mô hình thương mại điện tử
Đối chiếu yêu cầu của học phần với giới hạn pháp lý trong khu bảo tồn, nhóm chọn mô hình multi-vendor cho "trải nghiệm xanh hợp lệ": nhà cung cấp phải được duyệt hồ sơ; mỗi tin đăng gắn với tuyến, điểm đã công bố hoặc nằm ngoài rừng đặc dụng. Hệ thống có giỏ hàng áp dụng cho dịch vụ tour, cho phép gom nhiều lượt đặt trước khi thanh toán trong môi trường sandbox. Eco Marketplace (sản phẩm tái chế, đặc sản) là hướng mở rộng sau PBL6. Phạm vi cụ thể nêu ở Bảng 9.
Bảng 9. Phạm vi hệ thống trong PBL6 và trong giai đoạn pilot thực địa
| Phân hệ | Nội dung | Phạm vi PBL6 (sản phẩm học phần) | Phạm vi pilot thực địa | Trạng thái |
| --- | --- | --- | --- | --- |
| Tài khoản & phân quyền | Đăng ký, đăng nhập, RBAC, đồng ý dữ liệu | Có | Có | Đã hoàn thành |
| Safe Trekking | Danh mục tuyến được phép, cảnh báo, bản đồ ngoại tuyến, checkpoint, geofence | Có | Có (ưu tiên 1) | Đã hoàn thành |
| Green Quest | Nhiệm vụ, check-in QR + GPS, minh chứng, sổ cái điểm, voucher, huy hiệu | Có | Có, quy mô nhỏ, có giám sát | Đã hoàn thành |
| Thương mại điện tử | Gian hàng vendor, tin đăng, đặt chỗ, giỏ hàng tour, thanh toán, lịch sử giao dịch, flash sale | Có (sandbox) | Chỉ khi BQL chấp thuận và vendor đủ điều kiện | Đã hoàn thành |
| Báo cáo & thống kê | Ngày, tuần, quý, năm, khoảng thời gian; dashboard | Có | Có (dữ liệu tổng hợp ẩn danh) | Đã hoàn thành |
| Cộng đồng & trợ lý | Bảng tin cộng đồng, bảng xếp hạng, trợ lý Reloop (chatbot) | Có | Chưa xác định | Đã hoàn thành |
| Eco Marketplace | Sản phẩm tái chế, thủ công, đặc sản | Tùy phương án (B) | Giai đoạn mở rộng (từ 2028) | Định hướng |

### 2.1.5. Mô hình kinh doanh, ràng buộc pháp lý và rủi ro
Theo Kế hoạch triển khai PBL6 [17], đề tài thuộc nhóm ứng dụng thương mại điện tử; SONTRA RELOOP được định vị là nền tảng trung gian nhiều phía theo hướng multi-vendor: nhiều nhà cung cấp (doanh nghiệp lữ hành đủ điều kiện, hộ kinh doanh, nghệ nhân) cùng niêm yết dịch vụ trên một nền tảng; du khách đặt và thanh toán; quản trị viên nền tảng và Ban Quản lý duyệt nội dung và theo dõi báo cáo. Hệ thống phục vụ hai nhóm ra quyết định: nhà cung cấp (đơn đặt, doanh thu) và Ban Quản lý (lượng khách, mức tham gia hoạt động xanh, sự cố).
Bảng 10. Nguồn thu dự kiến (giả thuyết, cần kiểm chứng)
| Nguồn thu | Mô tả | Điều kiện / trạng thái |
| --- | --- | --- |
| Tài trợ CSR cho Green Quest | Doanh nghiệp tài trợ phần thưởng, nhiệm vụ để gắn thương hiệu với hoạt động môi trường | Ưu tiên giai đoạn đầu; chưa có phản hồi đối tác |
| Hoa hồng đặt trải nghiệm | Đề xuất 8–15% trên giá trị đơn | Chỉ với đơn vị đủ điều kiện, tuyến được phép, sau khi có chấp thuận; chưa kiểm chứng |
| Phí niêm yết ưu tiên | Freemium: niêm yết cơ bản miễn phí, thu phí vị trí nổi bật | Giai đoạn mở rộng |
| Phí giới thiệu lưu trú, ẩm thực | Nguồn thu thứ yếu | Chưa triển khai |

Nhóm đã tính một kịch bản minh họa: ở quy mô pilot 30–200 lượt đặt, doanh thu hoa hồng chỉ từ 240.000 đ đến 7.500.000 đ, không đủ bù chi phí vận hành. Do đó mục tiêu của giai đoạn thử nghiệm là kiểm chứng quy trình và mức sẵn sàng chi trả, không phải tạo lợi nhuận. Các rủi ro chính được tổng hợp ở Bảng 11.
Bảng 11. Ma trận rủi ro pháp lý, vận hành và biện pháp giảm thiểu
| Rủi ro | Mức độ | Biện pháp giảm thiểu (phản ánh vào thiết kế) |
| --- | --- | --- |
| Quảng bá hoặc dẫn khách vào rừng đặc dụng khi chưa được phép [4] | Cao | Chỉ đăng ba tuyến đã công bố; quản trị viên duyệt mọi tin đăng (BRL-08, BRL-09); điều khoản vendor cam kết tuân thủ |
| Người dùng tìm đến khu vực cấm, nguy hiểm (Hục Lỡ, Mũi Nghê, bãi Đá Đen) [6] | Cao | Không đặt checkpoint ở khu vực nhạy cảm; geofence cảnh báo; điểm thưởng chỉ ở điểm được phép |
| An toàn và thời tiết (đóng cửa 8–14/10/2026) [10], [11] | Cao | Trạng thái tuyến từ BQL; tự động khóa đặt chỗ khi tuyến đóng (BRL-10); bản đồ ngoại tuyến; đầu mối khẩn cấp |
| Dữ liệu cá nhân và vị trí GPS | Trung bình – Cao | Đồng ý rõ ràng; chỉ lưu vị trí tại checkpoint; cho phép xóa dữ liệu theo Luật 91/2025/QH15 và Nghị định 356/2025/NĐ-CP [2], [3] |
| Gian lận để lấy điểm | Trung bình | QR + GPS + thời gian; ảnh có kiểm duyệt; giới hạn điểm theo ngày |
| Giả mạo kết quả thanh toán | Trung bình | Xác thực chữ ký callback, đối chiếu mã đơn và số tiền, xử lý idempotent |
| Nguồn lực đội ngũ hạn chế (5 người, 16 tuần) | Trung bình | Modular Monolith; ưu tiên chức năng bắt buộc; mở rộng theo điều kiện |

### 2.1.6. Các tác nhân tham gia hệ thống
| [ @MEMBER_5 – VIẾT LẠI VÀ BỔ SUNG MỤC 2.1.6, 2.2.1, 2.2.2, 2.2.5 ] Cần đọc trước: Bảng 8, Bảng 9; wireframe ở mục 2.3.8. Nội dung cần thực hiện: Đối chiếu danh sách tác nhân (Bảng 12) và Use Case (Bảng 13) với chức năng thực sự có trong mã nguồn; xóa hoặc đánh dấu "Chưa triển khai" những UC không làm. Hoàn thiện đặc tả cho tối thiểu 6 UC quan trọng (đã có mẫu UC05, UC08, UC15); bổ sung UC01, UC07, UC14 theo cùng khuôn mẫu. Rà soát yêu cầu phi chức năng (Bảng 21): thay giá trị mục tiêu [CẦN XÁC MINH] bằng con số nhóm cam kết đo được ở mục 3.5. Vẽ lại Hình 4 bằng công cụ UML của nhóm (StarUML/draw.io) nếu GVHD yêu cầu đúng ký hiệu UML. Sản phẩm cần bàn giao: Mục 2.1.6, 2.2.1, 2.2.2, 2.2.5 hoàn chỉnh. File nguồn sơ đồ Use Case (.mdj/.drawio) lưu trong thư mục docs của repo. Ưu tiên: Cao \| Phối hợp: @MEMBER_1 \| Hạn: [CẦN BỔ SUNG: tuần] Trạng thái: [CHƯA HOÀN THÀNH] |
| --- |

Bảng 12. Tác nhân và quyền chính
| Tác nhân | Đặc điểm | Quyền và giới hạn đã đối chiếu |
| --- | --- | --- |
| Khách (chưa đăng nhập) | Chưa có phiên JWT | Xem trang giới thiệu và danh sách/chi tiết tour công khai; đăng ký tài khoản. API quản trị, đặt tour và dữ liệu cá nhân vẫn yêu cầu xác thực. |
| Du khách (End-user) | Vai trò customer | Quản lý hồ sơ; đặt tour theo lịch, thanh toán và xem đơn của mình; nộp minh chứng nhiệm vụ, đổi voucher, đánh giá sau chuyến đi và tham gia cộng đồng. Không được gọi API quản trị hoặc đọc đơn của người khác. |
| Nhà cung cấp (Vendor) | Vai trò vendor_admin; hồ sơ vendor phải được duyệt | Quản lý tour, lịch, hướng dẫn viên, đơn và báo cáo thuộc đơn vị; gửi tour chờ BQL duyệt, đăng ký Flash Sale với tour đã xuất bản. Không tự duyệt tour hoặc sửa dữ liệu vendor khác. |
| Hướng dẫn viên / người tổ chức | Vai trò guide; gắn với vendor và lịch được phân công | Xem đoàn, danh sách khách, điểm danh, bắt đầu/kết thúc chuyến đi và chat theo lịch. Quyền điều phối chuyến đi không đồng nghĩa với quyền duyệt vendor, thanh toán hay hoàn tiền. |
| Quản trị viên (BQL / nền tảng) | Vai trò staff | Được truy cập các API cho IsBQL: duyệt tour/vendor theo chức năng được cấp, xử lý sự cố và duyệt minh chứng. Các API dùng IsSystemAdmin vẫn từ chối staff. |
| Quản trị viên hệ thống | Vai trò system_admin | Thực hiện quyền BQL và các chức năng quản trị tài khoản, phân bổ quỹ, quyết toán/hoàn tiền được giới hạn cho system_admin. Tài khoản bị khóa không được xác thực bằng JWT. |
| Cổng thanh toán | Hệ thống ngoài: PayOS, VNPay, PayPal Sandbox | Tạo/tra cứu yêu cầu và trả kết quả thanh toán. Backend chỉ xác nhận sau kiểm tra chữ ký hoặc truy vấn API nhà cung cấp, mã đơn, số tiền và tính lặp. Chưa thấy tích hợp Stripe trong bản mã được kiểm tra. |
| Dịch vụ bản đồ, thời tiết và định danh | Google Maps/OSRM, dịch vụ thời tiết; Google/Facebook OAuth | Cung cấp dữ liệu hoặc xác thực bên ngoài; không tự quyết định quyền nghiệp vụ. Mất mạng, thiếu khóa hoặc giới hạn dịch vụ phải được xử lý như lỗi phụ thuộc, không coi là giao dịch đã hoàn tất. t |

## 2.2. Phân tích chức năng
Phần này chuyển các yêu cầu nghiệp vụ BR-01 đến BR-09 thành đặc tả hệ thống: sơ đồ chức năng, Use Case, quy trình nghiệp vụ, yêu cầu chức năng, phi chức năng và quy tắc nghiệp vụ. Kết quả là đầu vào cho thiết kế ở mục 2.3 và test case ở Chương 3.
### 2.2.1. Sơ đồ phân rã chức năng
Hệ thống được chia thành sáu nhóm chức năng (Hình 3). Các nhóm này được hiện thực bằng các module backend ở mục 2.3.1, giúp phân công phát triển và kiểm thử độc lập.

Hình 3. Sơ đồ phân rã chức năng của hệ thống SONTRA RELOOP (nguồn: nhóm thiết kế)
### 2.2.2. Sơ đồ Use Case và đặc tả
a) Sơ đồ Use Case tổng quát
Hình 4 thể hiện 16 Use Case chính và quan hệ với các tác nhân. Hai quan hệ «include» bắt buộc: thực hiện Green Quest luôn bao gồm check-in QR + GPS; đặt dịch vụ luôn bao gồm thanh toán điện tử.

Hình 4. Sơ đồ Use Case tổng quát (nguồn: nhóm thiết kế)
Bảng 13. Danh sách Use Case
| Mã | Tên Use Case | Tác nhân chính | Ưu tiên | FR liên quan |
| --- | --- | --- | --- | --- |
| UC01 | Đăng ký, đăng nhập | Khách, mọi tác nhân | Bắt buộc | FR-01, FR-02 |
| UC02 | Xem tuyến được phép, cảnh báo, trạng thái tuyến | Khách, Du khách | Bắt buộc | FR-04, FR-05 |
| UC03 | Theo dõi hành trình, cảnh báo geofence | Du khách | Nên có | FR-06, FR-07 |
| UC04 | Nhận và thực hiện Green Quest | Du khách | Bắt buộc | FR-08 |
| UC05 | Check-in QR + GPS | Du khách | Bắt buộc | FR-09 |
| UC06 | Tích điểm, đổi voucher | Du khách | Bắt buộc | FR-11, FR-12 |
| UC07 | Đặt dịch vụ tour (giỏ hàng) | Du khách | Bắt buộc | FR-15, FR-16 |
| UC08 | Thanh toán điện tử | Du khách, Cổng thanh toán | Bắt buộc | FR-17 |
| UC09 | Xem lịch sử giao dịch | Du khách, Vendor | Bắt buộc | FR-18 |
| UC10 | Phản ánh sự cố, đánh giá | Du khách | Nên có | FR-22, FR-19 |
| UC11 | Quản lý tin đăng và đơn của vendor | Vendor | Bắt buộc | FR-14 |
| UC12 | Xác nhận minh chứng nhiệm vụ | Hướng dẫn viên, Quản trị viên | Nên có | FR-10 |
| UC13 | Quản lý tuyến, cảnh báo, nhiệm vụ | Quản trị viên | Bắt buộc | FR-04, FR-05, FR-08 |
| UC14 | Duyệt vendor và tin đăng | Quản trị viên | Bắt buộc | FR-13 |
| UC15 | Xem báo cáo ngày/tuần/quý/năm/khoảng | Quản trị viên, Vendor | Bắt buộc | FR-20, FR-21 |
| UC16 | Quản lý người dùng, phân quyền, voucher | Quản trị viên | Bắt buộc | FR-03, FR-12 |

b) Đặc tả Use Case chính
Bảng 14. Đặc tả UC05 – Check-in QR + GPS
| Thuộc tính | Nội dung |
| --- | --- |
| Tác nhân | Du khách; backend xác minh checkpoint; staff/admin duyệt ảnh khi cần. |
| Mục đích | Ghi nhận GPS/minh chứng hợp lệ, cập nhật lượt nhiệm vụ và chỉ cấp điểm khi đủ điều kiện. Trong mã hiện tại chưa xác minh được một bước quét QR bằng camera. |
| Tiền điều kiện | JWT hợp lệ; nhiệm vụ đang được cho phép; đã có booking thuộc du khách đối với nhiệm vụ checkin_gps; có ảnh với eco_action; thiết bị đã cấp quyền vị trí nếu gửi GPS. |
| Luồng chính | 1. Du khách mở nhiệm vụ và chụp ảnh/lấy GPS. 2. Mobile gửi minh chứng lên API complete. 3. Backend kiểm tra người dùng, booking, checkpoint và bán kính. 4. Với checkin_gps, phải đủ checkpoint bắt buộc; với eco_action, chuyển pending_review. 5. Khi được hoàn tất/phê duyệt, ghi ledger và snapshot phần thưởng, cập nhật huy hiệu. |
| Luồng thay thế | Thiếu booking, sai tọa độ hoặc chưa đủ checkpoint: HTTP 400, rollback dữ liệu và không cộng điểm. Minh chứng đang chờ duyệt hoặc lượt đã hoàn thành: không tạo thưởng lặp. Chưa có kiểm chứng đồng bộ minh chứng ngoại tuyến; không mô tả như chức năng đã hoàn tất. |
| Hậu điều kiện | checkin_logs/challenge_attempts và ledger nhất quán theo loại nhiệm vụ; eco_action chưa được coi là nhận điểm khi mới HTTP 202. |
| Quy tắc | TC-QUEST-01..04, TC-PRV-01; apps.challenging.tests và apps.tours.test_field. QR đầu-cuối là hạng mục chờ minh chứng riêng. |

Bảng 15. Đặc tả UC08 – Thanh toán điện tử
| Thuộc tính | Nội dung |
| --- | --- |
| Tác nhân | Du khách; VNPay hoặc PayPal Sandbox. |
| Tiền điều kiện | Đơn thuộc du khách; trạng thái pending; còn thời hạn thanh toán và chưa bị hủy. Phương thức thanh toán phải phù hợp với đơn. |
| Luồng chính | 1. Backend tạo yêu cầu/link hoặc PayPal order. 2. Du khách xác nhận tại cổng. 3. Backend nhận callback/IPN hoặc tra cứu API của cổng. 4. Đối chiếu chữ ký/nhà cung cấp, mã đơn và số tiền. 5. Khóa đơn, xác nhận một lần, tạo ledger và xác nhận lịch. 6. Kết quả xuất hiện trong lịch sử của chủ đơn. PayPal lưu VND ở amount và snapshot USD/tỷ giá trong raw_response.. |
| Luồng thay thế | Hủy/chưa nhận tiền: chỉ trả chỗ một lần theo dịch vụ cổng. Callback giả/sai số tiền: không xác nhận đơn. Timeout: đối soát/retry bằng request ID đã lưu. Tiền đến muộn hoặc đã trả qua cổng khác: đánh dấu cần đối soát; không xác nhận lại chỗ đã hủy. Trạng thái expired dùng thời hạn expires_at, không mặc định là một giá trị enum của Orders. |
| Hậu điều kiện | Đơn và payment_transactions nhất quán; ledger chỉ ghi khi đã xác nhận tiền. Kiểm thử đợt này mock cổng, không phát sinh thu tiền hay chuyển tiền thật. |
| Quy tắc | TC-PAY-01..05; apps.payments.test_paypal, apps.payments.test_vnpay và PayOSSecurityTests. Stripe chưa được kiểm chứng trong bản mã này. |

Bảng 16. Đặc tả UC15 – Xem báo cáo theo kỳ
| Thuộc tính | Nội dung |
| --- | --- |
| Tác nhân | Admin xem tổng hợp; vendor_admin xem phạm vi đơn vị của mình. |
| Luồng chính | 1. Người dùng mở dashboard/báo cáo và chọn kỳ được API hỗ trợ. 2. Backend xác định đơn vị từ tài khoản đã xác thực. 3. Kiểm tra tham số thời gian và tổng hợp đơn/ledger đủ điều kiện. 4. Trả bảng và chỉ số cho giao diện. 5. Đối chiếu kỳ trước hoặc xuất file nếu màn hình tương ứng hỗ trợ. |
| Luồng thay thế | Kỳ không hỗ trợ hoặc khoảng ngày không hợp lệ: báo lỗi. Không có dữ liệu: trả danh sách/chỉ số rỗng. Không cho chọn vendor_id khác để vượt phạm vi tài khoản. |
| Quy tắc | TC-RPT-01..03. Đã chạy kiểm thử scope vendor và loại kỳ sai; chưa có bằng chứng đối chiếu đầy đủ báo cáo ngày/tuần/quý/năm/khoảng trên một bộ dữ liệu chuẩn. |

Bảng 17. Đặc tả UC01 – Đăng ký, đăng nhập
| Thuộc tính | Nội dung |
| --- | --- |
| Tác nhân | Khách đăng ký; customer/vendor_admin/guide/staff/system_admin đăng nhập. |
| Mục đích | Tạo tài khoản du khách, xác thực bằng mật khẩu hoặc OAuth được cấu hình và duy trì phiên theo quyền. |
| Tiền điều kiện | Dịch vụ API sẵn sàng; tài khoản đăng nhập còn hoạt động. Không yêu cầu người dùng phải chưa có phiên trước mọi thao tác refresh/logout. |
| Luồng chính | 1. Nhập thông tin. 2. Backend kiểm tra dữ liệu, băm mật khẩu và ép vai trò đăng ký công khai là customer. 3. Đăng nhập hợp lệ trả access/refresh JWT. 4. Client lưu phiên và chuyển đến giao diện theo vai trò. 5. API kiểm tra token và quyền ở từng request; client dùng refresh token khi cần. |
| Luồng thay thế | Email trùng/tài khoản khóa/token giả hoặc hết hạn: từ chối. Không dùng refresh token thay access token. Google thiếu Client ID: không khởi tạo OAuth và vẫn giữ form email; OAuth phải xác minh token với nhà cung cấp. |
| Hậu điều kiện | Có tài khoản/phiên đúng vai trò; lỗi xác thực không cấp quyền quản trị. Việc hủy/xóa dữ liệu cá nhân là yêu cầu riêng, chưa được suy ra là đã hoàn tất từ chức năng đăng nhập. |
| Quy tắc | TC-AUTH-01..04; 31 test accounts đạt. Hai test Web còn dùng tiêu đề cũ nên fail assertion, không phải bằng chứng mật khẩu sai được chấp nhận. |

Bảng 18. Đặc tả UC07 – Đặt dịch vụ tour (giỏ hàng)
| Thuộc tính | Nội dung |
| --- | --- |
| Tác nhân | Du khách đã đăng nhập. |
| Mục đích | Chọn một tour/lịch khởi hành, số khách và tạo đơn chờ thanh toán; không mô tả giỏ hàng nhiều vendor nếu chưa có mã triển khai. |
| Tiền điều kiện | Lịch còn mở, chưa đến giờ khởi hành và còn đủ chỗ; tour/ưu đãi được phép tham gia; số khách, giá dự kiến và thông tin liên hệ hợp lệ. |
| Luồng chính | 1. Xem tour và chọn lịch. 2. Nhập số khách và người tham gia. 3. Chọn phương thức thanh toán. 4. Backend khóa lịch/Flash Sale, kiểm tra lại sức chứa và giá hiện hành. 5. Tạo Orders, OrderVendors, OrderItems và người tham gia; giữ chỗ, đặt pending và expires_at 15 phút cho các cổng hiện có. 6. Client chuyển đến bước UC08 khi khách tiếp tục thanh toán. |
| Luồng thay thế | Hết chỗ/lịch đóng hoặc đã khởi hành: từ chối, không tăng booked_count. Giá Flash Sale đã đổi: HTTP 409 để khách xác nhận lại. Tạo cổng bị timeout: giữ nguyên ID giao dịch để retry/đối soát; không tự coi là paid. Hết hạn giữ chỗ phải được đối soát trước khi giải phóng. |
| Hậu điều kiện | Đơn của người đăng nhập được tạo cùng chi tiết lịch và khách; chưa ghi ledger doanh thu khi pending. Giỏ hàng gom nhiều lượt đặt là khoảng trống của FR-16. |
| Quy tắc | TC-BOOK-01..03, TC-PAY-02; apps.tours.tests.BookingTests, apps.payments.test_paypal. |

Bảng 19. Đặc tả UC14 – Duyệt vendor và tin đăng
| Thuộc tính | Nội dung |
| --- | --- |
| Tác nhân | Quản trị viên (chính); Vendor (phụ, nhận kết quả) |
| Mục đích | Bảo đảm chỉ nhà cung cấp hợp lệ và tin đăng đúng quy định mới được hiển thị công khai |
| Tiền điều kiện | Quản trị viên đã đăng nhập; có hồ sơ vendor hoặc tin đăng ở trạng thái chờ duyệt |
| Luồng chính | 1. Quản trị viên mở danh sách chờ duyệt. 2. Xem hồ sơ vendor hoặc nội dung tin đăng (tuyến/điểm gắn kèm, giá, lịch). 3. Đối chiếu với danh mục tuyến/điểm được phép. 4. Chọn Duyệt; hệ thống cập nhật trạng thái, ghi người duyệt và thời điểm. 5. Hệ thống thông báo cho vendor; tin đăng đã duyệt xuất hiện trên trang công khai. |
| Luồng thay thế | 3a. Tin đăng gắn tuyến không được phép hoặc đang đóng: không cho duyệt. 4a. Từ chối: bắt buộc nhập lý do; vendor sửa và gửi lại. |
| Hậu điều kiện | Trạng thái hồ sơ/tin đăng được cập nhật kèm lịch sử duyệt |
| Quy tắc | TC-VEN-01..03; apps.tours.test_review gồm 8 test đạt; đăng ký Flash Sale được kiểm thử riêng. |


### 2.2.3. Quy trình nghiệp vụ
| [ @MEMBER_2 – KIỂM TRA HÌNH 5 VÀ VIẾT THUYẾT MINH ] Nội dung cần thực hiện: Đối chiếu quy trình Green Quest ở Hình 5 với luồng thực tế trên ứng dụng Flutter (các bước, nhánh từ chối, bước duyệt ảnh). Bổ sung tham số thực tế: bán kính GPS, thời gian hiệu lực mã QR, giới hạn điểm theo ngày. Sản phẩm cần bàn giao: Thuyết minh mục 2.2.3 khớp với sản phẩm. Ưu tiên: Trung bình \| Hạn: [CẦN BỔ SUNG: tuần] Trạng thái: [CHƯA HOÀN THÀNH] |
| --- |

a) Quy trình thực hiện Green Quest
Hình 5 mô tả quy trình theo ba làn: du khách, hệ thống và người tổ chức/quản trị viên. Quản trị viên công bố trước danh mục tuyến, nhiệm vụ và checkpoint được phép; du khách chỉ thấy nhiệm vụ trong danh mục này. Mỗi check-in phải qua hai lớp xác minh (mã QR và bán kính GPS). Với nhiệm vụ thu gom rác, cần thêm ảnh minh chứng được người tổ chức duyệt trước khi ghi điểm. GPS/checkpoint chỉ chứng minh người dùng đã tiếp cận khu vực nhiệm vụ; đây là cơ chế khuyến khích, không phải bằng chứng tuyệt đối về hành vi.

Hình 5. Quy trình nghiệp vụ thực hiện Green Quest (nguồn: nhóm thiết kế)
| [ @MEMBER_4 – KIỂM TRA HÌNH 6 VÀ VIẾT THUYẾT MINH ] Nội dung cần thực hiện: Đối chiếu quy trình duyệt vendor, đặt chỗ, thanh toán ở Hình 6 với Web End-user, Web Admin và cổng vendor đã làm. Ghi rõ thời gian giữ chỗ, hồ sơ pháp lý vendor phải nộp, tiêu chí duyệt tin đăng. Sản phẩm cần bàn giao: Thuyết minh mục 2.2.3 khớp với sản phẩm và với quyết định ở mục 2.1.4. Ưu tiên: Trung bình \| Phối hợp: @MEMBER_3 \| Hạn: [CẦN BỔ SUNG: tuần] Trạng thái: [CHƯA HOÀN THÀNH] |
| --- |

b) Quy trình duyệt nhà cung cấp, đặt dịch vụ và thanh toán
Hình 6 mô tả luồng khép kín gồm bốn làn: Nhà cung cấp (Vendor), Quản trị viên nền tảng (Admin), Du khách và hệ thống + Cổng thanh toán
Ở khâu thẩm định đối tác và tin đăng (triển khai trên Cổng đối tác và Web Admin), quy trình thực tế gồm 2 lớp kiểm duyệt liên tiếp:
- Duyệt hồ sơ pháp lý đối tác: Đơn vị lữ hành nộp hồ sơ đăng ký gồm thông tin doạnh nghiệp, hotline, email, tệp scan Giấy phép kinh doanh, logo thương hiệu cùng hai cam kết băt buộc (tuân thủ an toàn trekking và trích 10% vào quỹ bảo tồn). BQL kiểm tra và chọn Phê duyệt (kích hoạt tài khoản đối tác). Yêu cầu bổ sung và từ chối
- Duyệt tin đăng trải nghiệm: Sau khi được kích hoạt tài khoản, đối tác tour trekking (thông tin trải nghiệm, giá, sức chứa, lộ trình, toạ độ các điểm dừng trên bản đồ và lịch khởi hành). BQL chỉ duyệt xuất bản công khai khi đơn vị chủ quản đang ở trạng thái đã duyệt và tài khoản hoạt động, thông tin chuyến/checkpoint đầy đủ và phù hợp quy hoạch của bán đảo Sơn Trà; trường hợp chưa đạt sẽ bị từ chối kèm lý do để đối tác chỉnh sửa.
- Ở khâu đặt chỗ và thanh toán (trên Web End-user và Mobile)
- Du khách chọn trải nghiệm trekking, lịch khởi hành, số lượng khách (có thể áp dụng voucher hoặc đổi điểm để giảm giá), sau đó xác nhận đơn
- Hệ thống tạo đơn ở trạng thái chờ thanh toán, trừ tạm số chỗ trên lịch khởi hành và giữ chỗ trong thời hạn 15 phút, rồi chuyển hướng sang cổng thanh toán
- Khi cổng thanh toán trả kết quả về, hệ thống kiểm tra tính toàn vẹn chữ ký, mã giao dịch và thời hạn giữ chỗ. Nếu hợp lệ và thành công, đơn chuyển sang paid/confirmed, tự động gán các nhiệm vụ xanh bắt buộc của tour cho du khách và ghi nhận đối soát và sổ cái theo tỷ lệ 5% phí nền tảng – 10% quỹ bảo tồn – 85% doanh thu ròng của đối tác. Ngược lại, nếu giao dịch thất bại, bị huỷ hoặc quá hạn 15 phút, hệ thống đánh dấu không thành công, giải phóng số chỗ đã giữ về  lại lịch khởi hành và hoàn trả voucher/điểm thưởng đã tạm trừ. Đơn thành công được đồng bộ đồng thời tới đối tác (quản lý khách và tổ chức tour), du khách (vé điện tử, lịch sử giao dịch) và BQL (đối soát, báo cáo doanh thu, quỹ bảo tồn theo kỳ)

Hình 6. Quy trình duyệt nhà cung cấp, đặt dịch vụ và thanh toán (nguồn: nhóm thiết kế)
### 2.2.4. Yêu cầu chức năng
Bảng 20. Yêu cầu chức năng
| Mã | Yêu cầu | Ưu tiên | Căn cứ |
| --- | --- | --- | --- |
| FR-01 | Đăng ký, đăng nhập (email/mật khẩu; Google tùy chọn), đăng xuất, làm mới token | Bắt buộc | PBL6: login |
| FR-02 | Quản lý hồ sơ, đổi mật khẩu, quản lý đồng ý chia sẻ vị trí và yêu cầu xóa dữ liệu | Bắt buộc | BR-08; Luật 91/2025 |
| FR-03 | Phân quyền theo vai trò: khách, du khách, vendor, hướng dẫn viên, quản trị viên | Bắt buộc | PBL6: phân quyền |
| FR-04 | Quản lý danh mục tuyến được phép: mô tả, độ khó, thời gian, checkpoint, nguồn và thời điểm cập nhật | Bắt buộc | BR-01 |
| FR-05 | Đăng cảnh báo và trạng thái tuyến (mở/đóng/hạn chế); thông báo đẩy tới người dùng liên quan | Bắt buộc | BR-02 |
| FR-06 | Bản đồ tuyến có thể tải về dùng ngoại tuyến; hiển thị vị trí hiện tại | Nên có | BR-03 |
| FR-07 | Cảnh báo geofence khi tiến gần khu vực cấm; hiển thị đầu mối khẩn cấp | Nên có | BR-03 |
| FR-08 | Quản lý và hiển thị nhiệm vụ xanh gắn với tuyến, checkpoint được phép | Bắt buộc | BR-04 |
| FR-09 | Check-in bằng mã QR + GPS, chống check-in trùng | Bắt buộc | BR-04 |
| FR-10 | Nộp và duyệt ảnh minh chứng nhiệm vụ | Nên có | BR-04 |
| FR-11 | Sổ cái điểm bất biến, tỷ lệ quy đổi theo phiên bản; huy hiệu, chứng nhận | Bắt buộc | BR-05 |
| FR-12 | Quản lý và đổi voucher do đối tác tài trợ | Bắt buộc | BR-05 |
| FR-13 | Đăng ký vendor, nộp hồ sơ; quản trị viên duyệt vendor và tin đăng | Bắt buộc | PBL6: multi-vendor |
| FR-14 | Vendor quản lý tin đăng, lịch, số chỗ, giá, flash sale; xem đơn của mình | Bắt buộc | PBL6: multi-vendor |
| FR-15 | Tìm kiếm, lọc, xem chi tiết dịch vụ/sản phẩm (trang công khai chuẩn SEO) | Bắt buộc | PBL6: SEO |
| FR-16 | Đặt chỗ, tạo đơn, giữ chỗ có thời hạn; giỏ hàng cho dịch vụ tour (gom nhiều lượt đặt trước khi thanh toán) | Bắt buộc | PBL6: giỏ hàng |
| FR-17 | Thanh toán qua ít nhất một cổng trong nước (VNPay, PayOS) và một cổng quốc tế (PayPal Sandbox) | Bắt buộc | PBL6: thanh toán |
| FR-18 | Lịch sử giao dịch cho du khách, vendor, quản trị viên | Bắt buộc | PBL6: lịch sử GD |
| FR-19 | Đánh giá dịch vụ sau khi sử dụng | Nên có | BR-06 |
| FR-20 | Báo cáo theo ngày, tuần, quý, năm và từ ngày đến ngày | Bắt buộc | PBL6: báo cáo |
| FR-21 | Dashboard chỉ số chiến lược, so sánh kỳ, xuất file | Bắt buộc | PBL6: thống kê, định hướng |
| FR-22 | Phản ánh sự cố kèm vị trí, ảnh; quản trị viên xử lý | Nên có | BR-09 |
| FR-23 | Bảng tin cộng đồng, bảng xếp hạng Eco-Hero | Có thể có | Thiết kế Figma |
| FR-24 | Trợ lý Reloop (chatbot) trả lời câu hỏi về tuyến, quy định | Có thể có | Thiết kế Figma |

### 2.2.5. Yêu cầu phi chức năng
Bảng 21. Yêu cầu phi chức năng
| Mã | Nhóm | Yêu cầu | Cách đo / mục tiêu |
| --- | --- | --- | --- |
| NFR-01 | Hiệu năng | Mục tiêu thử nghiệm: trung bình ≤ 500 ms, p95 ≤ 1.000 ms cho API đọc ở một client; không suy rộng sang tải đồng thời hoặc API ghi. | 10 lượt GET /tours/: trung bình 248,20 ms, p95 260,01 ms. Health: 2,72/3,52 ms. API active-session gặp HTTP 500 do giới hạn session pool; chưa nghiệm thu hiệu năng toàn hệ thống. |
| NFR-02 | Bảo mật | Mật khẩu băm, access JWT có hạn; RBAC và scope theo đối tượng. Khóa cổng chỉ ở backend, triển khai thật phải dùng HTTPS. | 31 test accounts và test quyền ở các module đạt. Chưa thực hiện pentest/OWASP đầy đủ; môi trường local là HTTP, không ghi đạt HTTPS production. |
| NFR-03 | Toàn vẹn giao dịch | Không cộng điểm/ghi ledger/thực hiện fulfillment hai lần; giữ chỗ và Flash Sale được kiểm tra trong transaction. | Test replay webhook, timeout, callback sai tiền, hủy lặp và chống overbooking đạt. SQLite không chứng minh được hành vi khóa đồng thời của PostgreSQL. |
| NFR-04 | Quyền riêng tư | Chỉ thu GPS khi cấp quyền/đồng ý theo phiên; kiểm tra thời điểm vị trí và không đọc dữ liệu của người khác. | Có test consent/thời gian vị trí và scope người dùng. Theo dõi chuyến đi có gửi vị trí theo phiên nên không khẳng định chỉ lưu tại checkpoint. Quy trình xóa dữ liệu cá nhân đầu-cuối chưa được xác minh. |
| NFR-05 | Khả dụng ngoại tuyến | Bản đồ và thông tin tuyến đã tải xem được khi mất sóng | Chưa chứng minh cache tile và hàng đợi đồng bộ ngoại tuyến. Không có thử chế độ máy bay; trạng thái chưa nghiệm thu. |
| NFR-06 | Khả năng sử dụng | Tiếng Việt, bố cục Web thích ứng, lỗi biểu mẫu rõ; luồng nghiệp vụ không được báo thành công khi API thất bại. | Web build thành công; 12/19 test frontend đạt, 7 test chưa đạt. Chưa khảo sát người dùng hoặc đo số thao tác check-in trên thiết bị. |
| NFR-07 | SEO | Mục tiêu Lighthouse SEO ≥ 90 cho trang công khai; cần meta, URL và khả năng lập chỉ mục được kiểm chứng. | index.html có title/viewport; chưa thấy bằng chứng sitemap/SSR theo từng tour và chưa chạy Lighthouse. Đây là mục tiêu, không phải kết quả đã đạt. |
| NFR-08 | Bảo trì, mở rộng | Tách module accounts/tours/orders/payments/challenging/gamification/vendors/flash_sales/cms_chatbot; có test hồi quy. | Backend 265/265 test đạt; frontend 12/19 đạt. Ghi nhận 2 assertion tiêu đề cũ và 5 lỗi thiếu DOM ở harness sau đổi UI. |
| NFR-09 | Tương thích | Web build với React 18/Vite 5; Mobile theo ràng buộc Dart trong pubspec. Chỉ công bố nền tảng đã chạy thật. | pubspec yêu cầu Dart ≥ 3.0 và < 4.0; Android minSdk lấy từ flutter.minSdkVersion. Máy kiểm tra chưa có lệnh Flutter/Dart, chưa nghiệm thu Android/iOS/Safari/thiết bị. |
| NFR-10 | Pin và dữ liệu | GPS bật theo phiên/tính năng; xử lý từ chối quyền, GPS tắt và timeout; không suy diễn kiểm thử pin từ mã nguồn. | Có nhánh kiểm tra quyền và timeout GPS 10 giây trong Mobile. Chưa đo tiêu thụ pin, lưu lượng 4G hoặc độ chính xác GPS ngoài thực địa. |

### 2.2.6. Quy tắc nghiệp vụ
| [ @MEMBER_3 – ĐỐI CHIẾU QUY TẮC NGHIỆP VỤ VỚI MÃ NGUỒN ] Nội dung cần thực hiện: Kiểm tra từng quy tắc BRL-01 đến BRL-12 đã được hiện thực ở tầng nghiệp vụ hay chưa; ghi tên hàm/lớp tương ứng vào cột "Hiện thực". Điền tham số thật: bán kính GPS, thời gian giữ chỗ, giới hạn điểm/ngày. Sản phẩm cần bàn giao: Bảng 22 có cột "Hiện thực" đầy đủ. Ưu tiên: Cao \| Hạn: [CẦN BỔ SUNG: tuần] Trạng thái: [CHƯA HOÀN THÀNH] |
| --- |

Bảng 22. Quy tắc nghiệp vụ
| Mã | Quy tắc | Hiện thực |
| --- | --- | --- |
| BRL-01 | Mỗi lượt thực hiện thuộc một người dùng và một nhiệm vụ; điểm chỉ được cộng một lần cho mỗi lượt hoàn thành | MissionCompleteView.post() (challenge_views.py); MissionReviewView.post(): if not PointsLedger.objects.filter(challenge_attempt=attempt).exists() |
| BRL-02 | Sổ cái điểm chỉ thêm bản ghi, không sửa hoặc xóa; điều chỉnh bằng bút toán đảo | PointsLedger (gamification_models.py, append-only); ghi bút toán tại RewardService.redeem_reward(), TourService.book_tour(), ConservationDonateView.post() |
| BRL-03 | Tỷ lệ quy đổi điểm theo phiên bản hiệu lực tại thời điểm hoàn thành; điểm cá nhân và điểm nhóm tính riêng | PointRateVersions & PointsLedger.rate_snapshot (gamification_models.py); hiện lấy trực tiếp Challenges.reward_points, chưa tách điểm nhóm |
| BRL-04 | Check-in hợp lệ khi mã QR đúng, còn hiệu lực và GPS nằm trong bán kính cho phép | MissionCompleteView.post() & _distance_metres() (challenge_views.py): within_radius = distance <= float(checkpoint.radius_tolerance_m or 100) |
| BRL-05 | Voucher chỉ đổi khi đủ điểm, còn hạn và còn số lượng | RewardService.redeem_reward() (reward_service.py): kiểm tra effective_from <= now <= effective_to, quantity_redeemed < quantity_total, user.total_eco_points >= voucher.points_required |
| BRL-06 | Đơn chỉ chuyển PAID khi cổng báo thành công và callback hợp lệ (chữ ký, mã đơn, số tiền) | PayOS: PayOSWebhookView.post() → PayOSService.verify_webhook_data() → confirm_order_payment(); PayPal: process_webhook() → confirm_transaction_payment() |
| BRL-07 | Hệ thống chỉ ghi nhận số tiền phải trả vendor; việc chuyển tiền do đơn vị thanh toán được cấp phép thực hiện | confirm_transaction_payment() (payment_settlement.py) ghi LedgerEntries (5% phí, 10% quỹ, 85% vendor, payout_status='recorded'); simulate_payout_batch() (admin_payout_service.py) chỉ mô phỏng đối soát |
| BRL-08 | Chỉ quản trị viên được đăng cảnh báo an toàn; vendor phải được duyệt trước khi đăng tin | CommunityService.create_post() (community_service.py): kiểm tra role in ['system_admin', 'staff'] cho bql_alert; TourReviewService.review(): chặn nếu vendor.status != 'approved' |
| BRL-09 | Tin đăng chỉ công khai khi gắn với tuyến/điểm được phép hoặc nằm ngoài rừng đặc dụng và đã được duyệt | TourReviewService.review() & CommunityService.review_post() (duyệt thủ công published); chưa có hàm kiểm tra không gian (GIS/polygon) |
| BRL-10 | Khi tuyến chuyển trạng thái "đóng", tự động khóa đặt chỗ mới và thông báo cho đơn đã đặt | TourService.edit_vendor_tour() (status='suspended'); TourService.book_tour() chỉ lọc status='published'; chưa tự động gửi Notifications cho đơn cũ |
| BRL-11 | Chỉ lưu tọa độ tại thời điểm check-in, không lưu vết liên tục, trừ khi người dùng bật theo dõi hành trình | CheckinLogs lưu 1 điểm check-in; FieldTripView.post() (field_views.py) yêu cầu consent=True & xóa vị trí cũ khi cập nhật; GuideTripService.finish_trip() & prune_trip_field_data.py xóa GPS sau chuyến |
| BRL-12 | Giới hạn số điểm tối đa mỗi người mỗi ngày [CẦN BỔ SUNG DỮ LIỆU: ngưỡng] | [CẦN XÁC MINH] |

## 2.3. Thiết kế hệ thống
Phần thiết kế trình bày theo các nhóm: kiến trúc phần mềm, truyền thông và thiết bị, cơ sở dữ liệu, luồng dữ liệu, luồng xử lý chính, thống kê báo cáo, API, giao diện và bảo mật. Đồ án không có phần cứng riêng; thiết bị đầu cuối là điện thoại của du khách (GPS, camera) và mã QR đặt tại checkpoint.
### 2.3.1. Kiến trúc tổng thể và mô hình MVC
| [ @MEMBER_3 – XÁC NHẬN KIẾN TRÚC VÀ BỔ SUNG LÝ DO LỰA CHỌN ] Nội dung cần thực hiện: Xác nhận danh sách module trong Hình 7 khớp với các Django app thực tế (tên app, thư mục). Xác nhận Web Admin viết bằng ReactJS hay dùng Django Admin; sửa Bảng 23 cho đúng. Bổ sung 1 đoạn so sánh ngắn Modular Monolith với Microservices (lý do không chọn). Sản phẩm cần bàn giao: Mục 2.3.1 khớp mã nguồn; Bảng 23, 24 không còn nhãn [CẦN XÁC MINH]. Ưu tiên: Cao \| Hạn: [CẦN BỔ SUNG: tuần] Trạng thái: [CHƯA HOÀN THÀNH] |
| --- |

Nhóm chọn kiến trúc Modular Monolith: một khối triển khai nhưng chia module rõ ràng theo nghiệp vụ (Accounts, Trekking, Quest, Points & Rewards, Vendor/Booking, Payment, Reports). Lựa chọn này phù hợp với nhóm 5 người, thời gian 16 tuần và nhu cầu giao dịch nhất quán giữa đặt chỗ, thanh toán và điểm thưởng trong cùng một cơ sở dữ liệu; đồng thời cho phép bổ sung module Eco Marketplace ở giai đoạn sau mà không tách hệ thống. Hình 7 là kiến trúc phân lớp.

Hình 7. Kiến trúc phân lớp Modular Monolith (nguồn: nhóm thiết kế)
Về yêu cầu áp dụng mô hình MVC, Django theo biến thể MTV tương đương MVC về phân tách trách nhiệm [19]. Do giao diện tách thành ứng dụng gọi API, đây là MVC phân tách qua API, không phải MVC kết xuất phía máy chủ (Bảng 23).
Bảng 23. Ánh xạ thành phần MVC
| Thành phần MVC | Trong SONTRA RELOOP |
| --- | --- |
| Model | Django models, ORM và cơ sở dữ liệu quan hệ PostgreSQL (Supabase) |
| Controller | Django REST Framework views, serializers, lớp nghiệp vụ (services) của từng module |
| View | ReactJS (Web End-user, Web Admin, cổng Vendor), Flutter (Mobile) |

Theo góc nhìn kiến trúc doanh nghiệp [24], hệ thống được mô tả ở bốn lớp trong Bảng 24, cho thấy mối liên hệ từ quy trình nghiệp vụ (Hình 5, 6) đến công nghệ.
Bảng 24. Bốn góc nhìn kiến trúc doanh nghiệp
| Góc nhìn | Nội dung |
| --- | --- |
| Kinh doanh | Quy trình thông tin an toàn, Green Quest, duyệt vendor, đặt dịch vụ; các bên: du khách, vendor, BQL, đối tác tài trợ |
| Dữ liệu | Người dùng, tuyến, checkpoint, nhiệm vụ, check-in, sổ cái điểm, voucher, tin đăng, đơn, giao dịch, phản hồi (Hình 9, 10) |
| Ứng dụng | Các module Accounts, Trekking, Quest, Points & Rewards, Vendor/Booking, Payment, Flash Sales, Reports, Community & CMS |
| Công nghệ | Django 5.x + DRF, ReactJS 18 + Vite, Flutter, PostgreSQL(Supabase), PayOS + Paypal, Supabase Auth (JWT), HTTPS, Leaflet (bản đồ) |

### 2.3.2. Giải pháp truyền thông và thiết bị
| [ @MEMBER_2 – BỔ SUNG THAM SỐ THIẾT BỊ VÀ CHI PHÍ ] Nội dung cần thực hiện: Điền thư viện quét QR, thư viện bản đồ, cách lưu bản đồ ngoại tuyến đang dùng trong ứng dụng Flutter. Đo sai số GPS thực tế trên ít nhất 2 thiết bị (nếu có thử thực địa) hoặc ghi rõ "chưa thử thực địa". Hoàn thiện Bảng 26 chi phí (ghi 0 đ với tài khoản sandbox/miễn phí, không để trống). Sản phẩm cần bàn giao: Bảng 25, 26 có số liệu thật. Ưu tiên: Trung bình \| Phối hợp: @MEMBER_3 \| Hạn: [CẦN BỔ SUNG: tuần] Trạng thái: [CHƯA HOÀN THÀNH] |
| --- |

Hình 8 thể hiện các thành phần và đường truyền của hệ thống. Ứng dụng di động flutter và website ReactJS giao tiếp với máy chủ backend Django thông qua giao thức HTTP/HTTPS theo kiến trúc REST, trao đổi dữ liệu định dạng JSON[18] (môi trường phát triển thử nghiệm chạy HTTP cục bộ, khi triển khai chính thức sử dụng HTTPS). Khi du khách thực hiện check-in hoặc nhiệm vụ xanh tại điểm dừng, ứng dụng Flutter lấy toạ độ GPS (kinh độ, vĩ độ, sai số) kết hợp ảnh chụp màn hình, minh chứng gửi lên backend qua multipart/form data hoặc JSOn để xác minh bán kính hợp lệ và lưu vào cơ sở dữ liệu. Với thanh toán đặt tour, backend tạo yêu cầu thanh toán có chữ ký bảo mật, ứng dụng mở cổng thanh toán VNPAY, sau đó backend tiếp nhận và đối soát qua URL trả về và callback bất đồng bộ

Hình 8. Sơ đồ khối kết nối và truyền thông của hệ thống (nguồn: nhóm thiết kế)
Bảng 25. Thành phần, thiết bị và tham số
| Thành phần | Vai trò và nguyên tắc | Đầu vào / đầu ra, tham số |
| --- | --- | --- |
| Điện thoại (GPS) | Cung cấp tọa độ để đối chiếu vị trí với điểm dừng và theo dõi đoàn trekking | Thư viện: geolocator. Vào: tín hiệu GPS. Ra: kinh độ, vĩ độ, sai số (accuracy), thời điểm ghi nhận. Tham số: bán kính check-in 50 m trên app (30 m mặc định trên dữ liệu điểm dừng, dự phòng 100 m trên backend); ngưỡng cảnh báo tách đoàn 100–1.000 m (mặc định 300 m), chỉ xét vị trí có sai số ≤ 100 m trong 2 phút. |
| Camera thiết bị | Chụp ảnh minh chứng thực địa cho nhiệm vụ xanh và điểm dừng | Thư viện: image_picker Vào: thao tác chụp từ camera. Ra: tệp ảnh minh chứng (tối đa 8 MB trên backend) gửi kèm tọa độ GPS. |
| Cổng thanh toán | Xử lý thanh toán trực tuyến nội địa và quốc tế, đối soát kết quả giao dịch tự động | Cổng sử dụng: VNPay Sandbox (Web và Mobile qua webview_flutter, thanh toán VND từ 10.000 đ trở lên) và PayPal Sandbox (Web, quy đổi VND → USD). Vào: yêu cầu tạo giao dịch, giữ chỗ 15 phút (VNPay ký HMAC-SHA512; PayPal tạo đơn qua create-order kèm request_id chống trùng). Ra: xác nhận kết quả qua trang trả về (return), IPN (VNPay) hoặc capture / Webhook có xác thực chữ ký (PayPal). |
| Máy chủ ứng dụng & CSDL | Chạy backend Django xử lý nghiệp vụ, phân quyền JWT và lưu trữ dữ liệu | Công nghệ: Django 5.2+ + Django REST Framework + PostgreSQL (Supabase). Vào: yêu cầu REST (JSON / multipart). Ra: JSON. Cấu hình thử nghiệm: chạy cục bộ (localhost:8000) kết nối Supabase PostgreSQL. |
| Dịch vụ bản đồ & lưu ngoại tuyến | Hiển thị nền bản đồ tuyến trekking và lưu tạm dữ liệu chuyến đi khi mất sóng | Dịch vụ bản đồ: OpenStreetMap (tile.openstreetmap.org) — Mobile tải trực tiếp ảnh tile qua Image.network kết hợp vẽ lộ trình bằng CustomPaint (không dùng thư viện bản đồ ngoài); Web dùng leaflet / react-leaflet . Ngoại tuyến: chưa lưu bản đồ nền offline; app dùng shared_preferences lưu tạm dữ liệu chuyến đi (24 giờ) và hàng đợi điểm danh/SOS khi mất mạng. |

Bảng 26. Bảng kê chi phí
| Hạng mục | Mô tả | Chi phí (VNĐ) |
| --- | --- | --- |
| Máy chủ, hosting & CSDL | Backend Django chạy cục bộ trên máy phát triển (localhost); cơ sở dữ liệu PostgreSQL dùng gói miễn phí của Supabase (Free tier) | 0VNĐ |
| Tên miền, chứng chỉ HTTPS | Chưa đăng ký tên miền thương mại | 0VNĐ |
| In và lắp mã QR checkpoint | Chưa in ấn và lắp đặt bảng mã QR ngoài thực địa (phiên bản hiện tại chỉ là chụp ảnh xác thực) | 0VNĐ |
| Tài khoản cổng thanh toán (sandbox) | Tài khoản thử nghiệm VNPay Sandbox và Paypal sandbox (miễn phí cho mục đích phát triển và kiểm thử) | 0VNĐ |
| Dịch vụ bản đồ | Bản đồ nền OpenStreetMap (tile.openstreetmap.org) sử dụng nguồn dữ liệu mở miễn phí ở mức thử nghiệm | 0VNĐ |
| Tổng cộng | Tổng chi phí triển khai thực tế trong giai đoạn đồ án (thử nghiệm) | 0VNĐ |

### 2.3.3. Thiết kế cơ sở dữ liệu
| [ @MEMBER_3 – THAY ERD ĐỀ XUẤT BẰNG ERD THẬT ] Nội dung cần thực hiện: Hình 9 và 10 là ERD đề xuất do biên tập viên dựng từ danh sách bảng nhóm đã chia sẻ, cộng các bảng còn thiếu (users, roles, vendors, routes, checkpoints, listings, orders, payment_transactions...). Cần đối chiếu với migration/script CSDL thực tế. Xuất ERD từ CSDL thật (dbdiagram.io, DBeaver, django-extensions graph_models) và thay vào Hình 9, 10. Cập nhật Bảng 27: tên bảng thật, khóa chính, khóa ngoại, ràng buộc unique quan trọng. Sản phẩm cần bàn giao: Hình 9, 10 là ERD thật; Bảng 27 có cột trạng thái "Đã có / Bổ sung". File script CSDL đính kèm Phụ lục hoặc repo. Ưu tiên: Cao \| Hạn: [CẦN BỔ SUNG: tuần] Trạng thái: [CHƯA HOÀN THÀNH] |
| --- |

Cơ sở dữ liệu của hệ thống được thiết kế theo mô hình quan hệ (PostgreSQL) gồm 35 bảng thực thể và 22 kiểu dữ liệu liệt kê (ENUM), đáp ứng đầy đủ các nghiệp vụ từ quản lý định danh phân quyền, thiết lập tuyến trekking an toàn, trò chơi hóa bảo vệ môi trường (Green Quest), thương mại điện tử đa nhà cung cấp, Flash Sale đến đối soát tài chính và Quỹ Bảo tồn Sơn Trà.
Để đảm bảo tính trực quan khi trình bày, mô hình thực thể – liên kết (ERD) được chia thành hai sơ đồ theo nhóm phân hệ chức năng (hai bảng trung tâm là users và tours xuất hiện ở cả hai sơ đồ để thể hiện mối liên kết xuyên suốt):
- Hình 9: Phân hệ Tài khoản, Lộ trình Safe Trekking, Green Quest và Điểm thưởng.
- Hình 10: Phân hệ Nhà cung cấp, Thương mại điện tử, Thanh toán, Flash Sale và Cộng đồng.


Hình 9. ERD đề xuất – phân hệ tài khoản, Safe Trekking, Green Quest và điểm thưởng (nguồn: nhóm thiết kế)

Hình 10. ERD đề xuất – phân hệ nhà cung cấp và thương mại điện tử (nguồn: nhóm thiết kế)
Bảng 27. Thực thể cơ sở dữ liệu theo nhóm nghiệp vụ
| Nhóm nghiệp vụ | Tên bảng | Khóa chính | Khóa ngoại chính | Ràng buộc Unique | Vai trò nghiệp vụ |
| --- | --- | --- | --- | --- | --- |
| Tài khoản, Phân quyền & Đối tác (D1) | users | id | — | email, qr_token | Lưu trữ thông tin định danh tài khoản (customer, vendor_admin, guide, system_admin, staff) và tổng điểm total_eco_points. |
| Tài khoản, Phân quyền & Đối tác (D1) | staffs | id | user_id, created_by_admin_id | user_id, employee_code | Quản lý hồ sơ cán bộ Ban Quản lý Sơn Trà, phòng ban và danh sách quyền hạn thao tác (permissions). |
| Tài khoản, Phân quyền & Đối tác (D1) | vendors | id | user_id, verified_by_admin_id | — | Quản lý thông tin pháp lý, tỷ lệ hoa hồng (commission_rate) và trạng thái thẩm định đối tác lữ hành. |
| Tài khoản, Phân quyền & Đối tác (D1) | guides | id | vendor_id, user_id | — | Quản lý hồ sơ hướng dẫn viên thuộc Vendor (số thẻ hành nghề, ngoại ngữ, số năm kinh nghiệm). |
| Tuyến đường & Safe Trekking (D2) | tours | id | vendor_id, approved_by_admin_id, suspended_by_admin_id | slug | Danh mục tour trekking, độ khó (difficulty_level), giá niêm yết và quy trình duyệt/gỡ tour vi phạm. |
| Tuyến đường & Safe Trekking (D2) | routes | id | tour_id | tour_id | Thông tin kỹ thuật tuyến đường 1–1 của tour (tọa độ đầu/cuối, cự ly, độ cao tích lũy, tệp GPX). |
| Tuyến đường & Safe Trekking (D2) | checkpoints | id | route_id | — | Các điểm mốc dừng check-in trên tuyến, bán kính sai số GPS, thời gian dừng tối thiểu và yêu cầu ảnh. |
| Nhiệm vụ xanh & Điểm thưởng (D3) | challenges | id | tour_id, vendor_id | — | Định nghĩa thử thách trekking, giới hạn thời gian, điểm thưởng và mẫu huy hiệu hoàn thành. |
| Nhiệm vụ xanh & Điểm thưởng (D3) | challenge_checkpoints | (challenge_id, checkpoint_id) | challenge_id, checkpoint_id | (challenge_id, checkpoint_id) | Bảng liên kết nhiều–nhiều quy định thứ tự và tính chất bắt buộc của các mốc trong thử thách. |
| Nhiệm vụ xanh & Điểm thưởng (D3) | challenge_attempts | id | challenge_id, customer_id, order_vendor_id | — | Ghi nhận lượt tham gia thử thách của du khách, mã nhóm (group_code), liên hệ SOS và thời điểm hoạt động cuối. |
| Nhiệm vụ xanh & Điểm thưởng (D3) | checkin_logs | id | challenge_attempt_id, checkpoint_id, verified_by_guide_id | — | Nhật ký tọa độ check-in GPS, sai số Haversine, cờ chống giả lập vị trí, EXIF ảnh và duyệt thủ công từ HDV. |
| Nhiệm vụ xanh & Điểm thưởng (D3) | certificates | id | challenge_attempt_id, customer_id | challenge_attempt_id, certificate_code | Lưu trữ chứng nhận điện tử (PDF và mã QR xác thực) cấp cho du khách hoàn thành thử thách. |
| Nhiệm vụ xanh & Điểm thưởng (D3) | badges | id | customer_id, vendor_id, challenge_id | — | Lưu danh sách huy hiệu số mà du khách mở khóa được từ sàn hoặc Vendor. |
| Nhiệm vụ xanh & Điểm thưởng (D3) | eco_trash_submissions | id | customer_id, staff_id | — | Nhật ký du khách nộp rác tại trạm chân núi do nhân viên cân đo, phân loại khối lượng và chụp ảnh minh chứng. |
| Nhiệm vụ xanh & Điểm thưởng (D3) | point_rate_versions | id | — | — | Quản lý các phiên bản hệ số quy đổi điểm xanh theo loại rác/hoạt động và khung thời gian hiệu lực. |
| Nhiệm vụ xanh & Điểm thưởng (D3) | points_ledger | id | user_id, vendor_id, eco_trash_submission_id, challenge_attempt_id, order_vendor_id, point_rate_version_id | — | Sổ cái lịch sử biến động điểm thưởng (append-only) kèm ảnh chụp hệ số quy đổi (rate_snapshot). |
| Nhiệm vụ xanh & Điểm thưởng (D3) | vouchers | id | vendor_id | code | Danh mục mã ưu đãi/quà tặng toàn sàn hoặc của riêng Vendor dùng để quy đổi bằng Eco-Points. |
| Nhiệm vụ xanh & Điểm thưởng (D3) | user_vouchers | id | user_id, voucher_id, gifted_by_user_id | — | Quản lý kho voucher cá nhân của du khách, trạng thái sử dụng và lịch sử trao tặng quà giữa người dùng. |
| Đặt chỗ, TMĐT, Flash Sale & Tài chính (D4) | products | id | vendor_id | — | Danh mục sản phẩm tái chế, quà lưu niệm, thiết bị thuê trekking kèm xuất xứ, chất liệu và QR truy xuất nguồn gốc. |
| Đặt chỗ, TMĐT, Flash Sale & Tài chính (D4) | orders | id | customer_id | order_code | Đơn hàng gốc khi du khách thanh toán giỏ hàng đa dịch vụ/sản phẩm. |
| Đặt chỗ, TMĐT, Flash Sale & Tài chính (D4) | order_vendors | id | order_id, vendor_id, guide_id | — | Sub-order tách riêng theo từng Vendor, ngày khởi hành (scheduled_date), HDV phụ trách và trạng thái hoàn tiền độc lập. |
| Đặt chỗ, TMĐT, Flash Sale & Tài chính (D4) | order_items | id | order_vendor_id, tour_id, product_id, campaign_item_id | — | Chi tiết từng dòng tour/sản phẩm trong sub-order, lưu vết giá gốc và giá thực tế tại thời điểm bán (price_at_sale_time). |
| Đặt chỗ, TMĐT, Flash Sale & Tài chính (D4) | campaigns | id | — | — | Quản lý chiến dịch Flash Sale toàn sàn, hạn đăng ký và giới hạn số mục tham gia tối đa mỗi Vendor. |
| Đặt chỗ, TMĐT, Flash Sale & Tài chính (D4) | campaign_sessions | id | campaign_id | — | Quản lý các khung giờ mở bán trong Flash Sale, cấu hình gia hạn tự động và định giá động. |
| Đặt chỗ, TMĐT, Flash Sale & Tài chính (D4) | campaign_items | id | session_id, vendor_id, tour_id, product_id | — | Danh sách tour/sản phẩm đăng ký tham gia Flash Sale, giá khuyến mãi, số slot mở bán và bậc giá động (price_tiers). |
| Đặt chỗ, TMĐT, Flash Sale & Tài chính (D4) | payment_transactions | id | order_id | — | Nhật ký giao dịch thanh toán qua các cổng vnpay, momo, stripe và dữ liệu phản hồi webhook (raw_response). |
| Đặt chỗ, TMĐT, Flash Sale & Tài chính (D4) | ledger_entries | id | order_vendor_id | — | Sổ cái phân tách doanh thu tự động: doanh thu gộp, phí sàn, trích Quỹ Bảo tồn Sơn Trà và doanh thu ròng Vendor. |
| Đặt chỗ, TMĐT, Flash Sale & Tài chính (D4) | conservation_allocations | id | approved_by_admin_id, recipient_vendor_id | — | Theo dõi lịch sử phân bổ, giải ngân Quỹ Bảo tồn theo hạng mục dự án và chứng từ nghiệm thu. |
| Đặt chỗ, TMĐT, Flash Sale & Tài chính (D4) | payout_batches | id | — | batch_code | Quản lý các đợt tổng hợp chi trả định kỳ cho các đối tác Vendor. |
| Đặt chỗ, TMĐT, Flash Sale & Tài chính (D4) | payout_transactions | id | payout_batch_id, vendor_id | — | Chi tiết từng giao dịch chuyển khoản thanh toán cho Vendor trong mỗi đợt chi trả. |
| Đánh giá, Sự cố, Cộng đồng & AI (D5) | reviews | id | customer_id, tour_id, vendor_id, guide_id | — | Lưu trữ đánh giá sao và nhận xét công khai của du khách sau tour kèm trạng thái kiểm duyệt nội dung. |
| Đánh giá, Sự cố, Cộng đồng & AI (D5) | feedbacks | id | customer_id, order_vendor_id, vendor_id, tour_id, handled_by_staff_id | — | Tiếp nhận và xử lý phản hồi dịch vụ, khiếu nại, báo cáo sự cố môi trường hoặc vi phạm an toàn gửi Vendor/BQL. |
| Đánh giá, Sự cố, Cộng đồng & AI (D5) | posts | id | author_id | slug | Quản lý tin tức, cẩm nang trekking, banner, thông báo thời tiết và sự kiện dọn rác cộng đồng (collected_kg). |
| Đánh giá, Sự cố, Cộng đồng & AI (D5) | chat_histories | id | user_id | — | Lưu trữ lịch sử hội thoại giữa người dùng và trợ lý AI theo từng phiên (session_id). |
| Đánh giá, Sự cố, Cộng đồng & AI (D5) | chat_feedbacks | id | chat_history_id | — | Thu thập đánh giá mức độ hữu ích (is_helpful) đối với câu trả lời của trợ lý AI. |

Ba nguyên tắc thiết kế dữ liệu cốt lõi được áp dụng trong lược đồ CSDL hiện tại:
1. Sổ cái điểm thưởng bất biến (Append-only Ledger): Mọi giao dịch cộng/trừ điểm xanh đều được ghi nhận thành từng dòng bút toán độc lập trong bảng points_ledger (kết hợp đồng bộ bộ đếm total_eco_points trên bảng users), cho phép truy vết minh bạch từng điểm thưởng về đúng phiếu nộp rác (eco_trash_submissions), lượt hoàn thành thử thách (challenge_attempts) hoặc đơn hàng (order_vendors).
2. Quản lý phiên bản tỷ lệ quy đổi điểm: Bảng point_rate_versions lưu trữ cấu hình điểm theo từng loại rác/hoạt động kèm thời gian hiệu lực, đồng thời points_ledger lưu bản sao tỷ lệ tại thời điểm phát sinh (rate_snapshot), đảm bảo việc điều chỉnh chính sách điểm không làm sai lệch dữ liệu lịch sử.
3. Tách biệt đơn hàng đa nhà cung cấp với thanh toán và đối soát tài chính: Cấu trúc phân cấp orders – order_vendors – order_items cho phép một giỏ hàng tách thành nhiều đơn con theo từng Vendor để quản lý lịch khởi hành (scheduled_date), phân công hướng dẫn viên (guide_id) và xử lý hủy/hoàn tiền độc lập; đồng thời tách riêng nhật ký giao dịch cổng thanh toán (payment_transactions qua PayOS, VNPay, PayPal; dự phòng mở rộng Stripe/MoMo) và sổ cái phân chia doanh thu – Quỹ Bảo tồn (ledger_entries, payout_batches, payout_transactions, conservation_allocations).
### 2.3.4. Sơ đồ luồng dữ liệu
Hình 11 là sơ đồ ngữ cảnh (DFD mức 0), xác định ranh giới hệ thống và sáu thực thể ngoài. Hình 12 phân rã thành năm tiến trình và năm kho dữ liệu; các kho D1–D5 tương ứng các nhóm bảng ở Bảng 27.

Hình 11. Sơ đồ luồng dữ liệu mức ngữ cảnh (nguồn: nhóm thiết kế)

Hình 12. Sơ đồ luồng dữ liệu mức 1 (nguồn: nhóm thiết kế)
### 2.3.5. Thiết kế luồng xử lý chính
a) Xác minh check-in và ghi điểm
| [ @MEMBER_2 – KIỂM TRA HÌNH 13, 14 VỚI ỨNG DỤNG FLUTTER ] Nội dung cần thực hiện: Đối chiếu thứ tự kiểm tra (mã → bán kính → trùng → tiến độ → điểm) với mã nguồn thực tế; sửa sơ đồ nếu khác. Ghi rõ biện pháp chống giả vị trí (mock location) đã áp dụng hoặc ghi là hạn chế. Sản phẩm cần bàn giao: Hình 13, 14 và thuyết minh khớp sản phẩm. Ưu tiên: Cao \| Phối hợp: @MEMBER_3 \| Hạn: [CẦN BỔ SUNG: tuần] Trạng thái: [CHƯA HOÀN THÀNH] |
| --- |

Thay cho duyệt ảnh thủ công ở mọi nhiệm vụ, nhóm chọn xác minh tự động bằng mã QR kết hợp GPS tại checkpoint. Hình 13 mô tả luồng quyết định; Hình 14 mô tả tương tác giữa các thành phần. Các lớp kiểm tra này hạn chế quét lặp và giả vị trí ở mức cơ bản; mức chống giả GPS và sao chép mã QR: [CẦN BỔ SUNG DỮ LIỆU: biện pháp đã áp dụng và giới hạn].

Hình 13. Lưu đồ xác minh check-in và ghi điểm (nguồn: nhóm thiết kế)

Hình 14. Biểu đồ tuần tự check-in QR + GPS (nguồn: nhóm thiết kế)
b) Đặt dịch vụ và thanh toán
| [ @MEMBER_3 – XÁC NHẬN LUỒNG THANH TOÁN VÀ CỔNG ĐÃ TÍCH HỢP ] Nội dung cần thực hiện: Xác nhận cổng đã tích hợp (VNPay/MoMo/Stripe...), môi trường sandbox; chụp màn hình giao dịch thử. Kiểm tra xử lý idempotent cho callback gửi lặp; điền thời gian giữ chỗ thực tế. Bổ sung tài liệu tham khảo [20] (tài liệu kỹ thuật cổng thanh toán, phiên bản, ngày truy cập). Sản phẩm cần bàn giao: Bảng 28, 29 có trạng thái thật; [20] hoàn chỉnh. Ưu tiên: Cao \| Phối hợp: @MEMBER_4 \| Hạn: [CẦN BỔ SUNG: tuần] Trạng thái: [CHƯA HOÀN THÀNH] |
| --- |

Hình 15 và Hình 16 mô tả luồng xử lý đặt dịch vụ và thanh toán trực tuyến thực tế trong mã nguồn hệ thống SONTRA REloop. Khi du khách xác nhận đặt tour, dịch vụ backend khởi tạo đơn hàng gốc (orders ở trạng thái pending) cùng đơn con theo từng nhà cung cấp (order_vendors ở trạng thái waiting_payment) và áp dụng cơ chế giữ chỗ tạm thời trong vòng 15 phút (expires_at). Tiếp theo, hệ thống điều hướng người dùng sang cổng thanh toán nội địa PayOS (VietQR) hoặc cổng quốc tế PayPal (Sandbox) để thực hiện giao dịch và tiếp nhận kết quả thông qua cơ chế Webhook IPN hoặc API Capture.
Để đảm bảo toàn vẹn dữ liệu tài chính (quy tắc BRL-06), backend chỉ xác nhận thanh toán thành công khi thỏa mãn đồng thời ba điều kiện: hợp lệ chữ ký xác thực (HMAC-SHA256 đối với PayOS hoặc verify-webhook-signature đối với PayPal), khớp mã đơn hàng và khớp chính xác số tiền thanh toán. Cơ chế xử lý lũy đẳng (idempotent) được thực thi bằng khóa mức dòng select_for_update() bên trong khối giao dịch nguyên tử transaction.atomic(), kiểm tra trạng thái paid trước khi ghi nhận bút toán vào ledger_entries (phân tách tự động 85% doanh thu ròng Vendor / 10% Quỹ Bảo tồn Sơn Trà / 5% phí nền tảng). Trường hợp giao dịch thất bại, người dùng hủy hoặc quá thời hạn giữ chỗ 15 phút, hệ thống tự động giải phóng số chỗ đã giữ (booked_count và sold_quantity). Toàn bộ lịch sử giao dịch được lưu vết tại bảng payment_transactions phục vụ tra cứu và đối soát doanh thu.

Hình 15. Lưu đồ đặt dịch vụ và thanh toán (nguồn: nhóm thiết kế)

Hình 16. Biểu đồ tuần tự thanh toán qua cổng điện tử
Bảng 28. Cổng thanh toán
| Cổng | Phạm vi | Vai trò | Trạng thái |
| --- | --- | --- | --- |
| VNPay | Trong nước | Thanh toán bằng thẻ nội địa, QR | Đã triển khai |
| Paypal | Quốc tế | Thanh toán thẻ quốc tế cho du khách nước ngoài | Sandbox |

Bảng 29. Trạng thái đơn và điều kiện chuyển trạng thái
| Trạng thái | Ý nghĩa nghiệp vụ | Trạng thái kế tiếp | Điều kiện chuyển trạng thái |
| --- | --- | --- | --- |
| orders.payment_status = 'pending' order_vendors.status = 'waiting_payment' | Đơn hàng gốc và các sub-order tách theo từng Vendor mới khởi tạo, đang chờ thanh toán. | (1) paid / confirmed (2) failed (3) cancelled | (1) Nhận Callback/Capture thanh toán hợp lệ. (2) Cổng thanh toán trả về lỗi giao dịch. (3) Khách hủy hoặc quá hạn giữ chỗ. |
| orders.payment_status = 'paid' order_vendors.status = 'confirmed' | Thanh toán thành công; đã ghi nhận nhật ký payment_transactions và hạch toán sổ cái ledger_entries. | (1) in_progress (2) cancelled | (1) Đến ngày khởi hành (scheduled_date) bắt đầu tour. (2) Hủy đơn trước giờ khởi hành. |
| order_vendors.status = 'in_progress' | Chuyến trekking hoặc dịch vụ của Vendor đang được thực hiện thực tế. | completed | Hoàn tất lịch trình chuyến đi và xác nhận kết thúc dịch vụ. |
| order_vendors.status = 'completed' | Sub-order đã hoàn tất; mở quyền gửi đánh giá công khai (reviews) và đủ điều kiện đối soát chi trả (payout_batches). | — | Trạng thái kết thúc luồng thực hiện dịch vụ. |
| orders.payment_status = 'failed' | Giao dịch thanh toán không thành công tại cổng thanh toán (PayOS / PayPal). | — | Cổng thanh toán báo lỗi; tự động hoàn trả sold_quantity nếu đặt qua Flash Sale. |
| order_vendors.status = 'cancelled' | Sub-order bị hủy độc lập bởi du khách, Vendor hoặc Admin BQL (lưu lý do tại cancellation_reason). | (1) refund_status = 'requested' (2) — | (1) Đơn đã thanh toán trước đó và phát sinh yêu cầu hoàn tiền. (2) Hủy khi chưa thanh toán (kết thúc). |

Về giỏ hàng, PBL6 cho phép tùy loại hình ứng dụng [17]. Mỗi đơn đặt dịch vụ gắn với một lịch có số chỗ giới hạn nên ở Phương án A nhóm xử lý mỗi lần đặt là một giao dịch độc lập; nếu chọn Phương án B, giỏ hàng áp dụng cho sản phẩm Eco Marketplace với bảng order_items. [CẦN NHÓM QUYẾT ĐỊNH – theo mục 2.1.4]
### 2.3.6. Thống kê và báo cáo
| [ @MEMBER_4 – HOÀN THIỆN THIẾT KẾ BÁO CÁO VÀ DASHBOARD ] Nội dung cần thực hiện: Đối chiếu Bảng 30 với các chỉ số thực sự có trên dashboard; bổ sung ảnh chụp từng loại báo cáo (ngày, tuần, quý, năm, khoảng) vào mục 3.2. Chốt quy ước tuần, quý trong Bảng 31 và áp dụng giống nhau ở backend và giao diện. Viết 1–2 ví dụ định hướng chiến lược dựa trên dữ liệu chạy thử (ghi rõ là dữ liệu mẫu). Sản phẩm cần bàn giao: Mục 2.3.6 hoàn chỉnh; ảnh 5 loại báo cáo ở mục 3.2. Ưu tiên: Cao \| Phối hợp: @MEMBER_3 \| Hạn: [CẦN BỔ SUNG: tuần] Trạng thái: [CHƯA HOÀN THÀNH] |
| --- |

Hệ thống cung cấp chức năng thống kê và báo cáo theo các mốc thời gian chuẩn hóa (ngày, tuần, tháng, quý, năm hoặc khoảng từ ngày đến ngày; múi giờ Việt Nam UTC+7). Khi người dùng chọn kỳ lọc trên Web Admin hoặc cổng Vendor, backend tiếp nhận tham số kỳ, lọc dữ liệu theo phạm vi quyền hạn và gom nhóm theo mốc để trả về bảng số liệu cùng chuỗi thời gian (Hình 17). Trong đó, Vendor chỉ xem được dữ liệu của đơn vị mình, còn Quản trị viên (BQL) xem toàn hệ thống.

Hình 17. Biểu đồ tuần tự lập báo cáo theo kỳ (nguồn: nhóm thiết kế)
Bảng 30. Chỉ số thống kê và quyết định hỗ trợ
| Nhóm chỉ số | Chỉ số | Người dùng | Quyết định hỗ trợ |
| --- | --- | --- | --- |
| Giao dịch & Doanh thu | Số đơn đã thanh toán (PAID), doanh thu gộp, phí nền tảng, quỹ bảo tồn, doanh thu ròng của vendor, giá trị đơn trung bình | Vendor, Quản trị viên (BQL) | Điều chỉnh lịch mở bán, giá tour, flash sale; đối soát và giải ngân cho nhà cung cấp |
| Tác động sinh thái (ESG) & Green Quest | Số lượt check-in xanh, tổng quãng đường xanh (km), lượng rác thu gom được duyệt (kg), điểm thưởng lưu hành, nhiệm vụ hoàn thành | Quản trị viên (BQL) | Đánh giá hiệu quả bảo tồn, điều chỉnh điểm thưởng/nhiệm vụ, tổng hợp số liệu báo cáo cho cơ quan quản lý |
| An toàn & Chất lượng dịch vụ | Số báo cáo sự cố môi trường/an toàn đã tiếp nhận và xử lý, điểm đánh giá trung bình và tỷ lệ đánh giá 5 sao theo tour/vendor | Quản trị viên (BQL), Vendor (xem đánh giá của mình) | Ưu tiên xử lý các điểm nóng trên tuyến trekking, cải thiện chất lượng dịch vụ, làm cơ sở xếp hạng vendor |

Bảng 31. Quy ước kỳ báo cáo
| Loại kỳ | Định nghĩa | Gom nhóm hiển thị | So sánh |
| --- | --- | --- | --- |
| Ngày | 00:00–23:59 theo giờ Việt Nam (UTC+7) | Theo giờ | Ngày liền trước |
| Tuần | Thứ Hai–Chủ Nhật (theo chuẩn ISO 8601) hoặc 7 ngày gần nhất trên dashboard | Theo ngày | Tuần liền trước |
| Tháng | Từ ngày 01 đến ngày cuối tháng (hoặc 30 ngày gần nhất trên dashboard) | Theo ngày | Tháng liền trước |
| Quý | Q1: tháng 1–3, Q2: tháng 4–6, Q3: tháng 7–9, Q4: tháng 10–12 | Theo tháng | Quý liền trước |
| Năm | 01/01–31/12 (hoặc 12 tháng gần nhất trên dashboard) | Theo tháng | Năm liền trước |
| Từ ngày đến ngày | Khoảng thời gian do người dùng chọn (bao gồm hai đầu mút, tối đa 366 ngày) | Theo tháng (hoặc theo ngày với khoảng ngắn) | Khoảng liền trước có cùng độ dài |

Từ các bảng số liệu và chuỗi thời gian trả về, Quản trị viên và Vendor có thể theo dõi biến động theo từng giai đoạn để rút ra định hướng điều hành phù hợp, chẳng hạn: giảm số chỗ mở bán ở tuyến có nhiều phản ánh sự cố, điều chỉnh mức điểm thưởng cho nhiệm vụ có tỷ lệ tham gia thấp, hoặc ưu tiên hiển thị những vendor duy trì điểm đánh giá cao và chất lượng phục vụ ổn định (số liệu chạy thử được trình bày tại mục 3.2).
### 2.3.7. Thiết kế API và phân quyền
| [ @MEMBER_3 – XUẤT DANH SÁCH API THẬT ] Nội dung cần thực hiện: Xuất danh sách endpoint từ Swagger/drf-spectacular hoặc file urls.py; thay Bảng 32 bằng danh sách thật (đường dẫn, phương thức, vai trò). Sản phẩm cần bàn giao: Bảng 32 hoàn chỉnh; link Swagger trong Phụ lục hoặc README. Ưu tiên: Trung bình \| Hạn: [CẦN BỔ SUNG: tuần] Trạng thái: [CHƯA HOÀN THÀNH] |
| --- |

API theo phong cách REST, xác thực bằng JWT, phân quyền theo vai trò (RBAC) kèm kiểm tra quyền sở hữu dữ liệu: du khách chỉ xem đơn và lịch sử của mình, vendor chỉ xem tin đăng và đơn của mình. Bảng 32 nêu các nhóm API dự kiến.
Bảng 32. Nhóm API dự kiến
| Nhóm API | Phương thức chính | Chức năng | Vai trò được phép |
| --- | --- | --- | --- |
| /auth | POST | Đăng ký, đăng nhập, làm mới token | Công khai |
| /users/me, /consents | GET, PATCH, DELETE | Hồ sơ, đồng ý dữ liệu, yêu cầu xóa | Đã đăng nhập |
| /routes, /alerts | GET; POST/PATCH (admin) | Tuyến, cảnh báo, trạng thái | Công khai đọc; admin ghi |
| /challenges, /attempts, /checkins | GET, POST | Nhiệm vụ, lượt thực hiện, check-in | Du khách; admin quản lý |
| /submissions | POST; PATCH (duyệt) | Ảnh minh chứng | Du khách nộp; HDV/admin duyệt |
| /points, /vouchers | GET, POST | Số dư, lịch sử điểm, đổi voucher | Du khách; admin quản lý |
| /vendors, /listings, /schedules | GET, POST, PATCH | Gian hàng, tin đăng, lịch | Vendor; admin duyệt |
| /bookings, /orders | GET, POST | Đặt chỗ, đơn, lịch sử giao dịch | Du khách, vendor (phạm vi riêng) |
| /payments, /payments/callback | POST | Tạo thanh toán, nhận IPN | Du khách; cổng thanh toán (xác thực chữ ký) |
| /reports | GET | Báo cáo theo kỳ, xuất file | Admin; vendor (phạm vi riêng) |
| /incidents, /feedbacks | GET, POST | Phản ánh sự cố, đánh giá | Du khách; admin xử lý |
1. Nhóm Tài khoản & Phân quyền (/api/v1/accounts/)
| Đường dẫn (Endpoint) | Phương thức | Chức năng nghiệp vụ | Vai trò được phép |
| --- | --- | --- | --- |
| /api/v1/accounts/register/ | POST | Đăng ký tài khoản mới | Công khai |
| /api/v1/accounts/login/ | POST | Đăng nhập, cấp JWT | Công khai |
| /api/v1/accounts/token/refresh/ | POST | Làm mới token | Công khai |
| /api/v1/accounts/forgot-password/ | POST | Yêu cầu đặt lại mật khẩu | Công khai |
| /api/v1/accounts/google/ | POST | Đăng nhập Google OAuth | Công khai |
| /api/v1/accounts/facebook/ | POST | Đăng nhập Facebook OAuth | Công khai |
| /api/v1/accounts/me/ | GET, PATCH | Xem, cập nhật hồ sơ cá nhân | Đã đăng nhập |
| /api/v1/accounts/staffs/ | GET, POST | Danh sách & tạo tài khoản BQL Staff | system_admin |
| /api/v1/accounts/users/ | GET | Danh sách tài khoản toàn hệ thống | system_admin |
| /api/v1/accounts/users/<int:pk>/toggle-status/ | POST | Khóa / mở khóa tài khoản | system_admin |
2. Nhóm Đối tác & Điều phối (/api/v1/vendors/ & /api/v1/vendor/dashboard/)
| Đường dẫn (Endpoint) | Phương thức | Chức năng nghiệp vụ | Vai trò được phép |
| --- | --- | --- | --- |
| /api/v1/vendors/register/ | POST | Đăng ký hồ sơ đối tác mới | Công khai |
| /api/v1/vendors/applications/ | GET | Danh sách hồ sơ đối tác | BQL (system_admin, staff) |
| /api/v1/vendors/applications/stats/ | GET | Thống kê hồ sơ đối tác | BQL |
| /api/v1/vendors/applications/<int:pk>/ | GET | Chi tiết hồ sơ đối tác | BQL |
| /api/v1/vendors/applications/<int:pk>/review/ | PATCH | Duyệt / từ chối hồ sơ đối tác | BQL |
| /api/v1/vendors/dashboard/ (và /api/v1/vendor/dashboard/) | GET | Thống kê tổng quan Vendor | vendor_admin |
| /api/v1/vendors/profile/ | GET | Hồ sơ doanh nghiệp Vendor | vendor_admin |
| /api/v1/vendors/guides/ | GET, POST | Quản lý & tạo tài khoản HDV | vendor_admin |
| /api/v1/vendors/guide/team/ | GET | Danh sách HDV cùng đơn vị | guide |
| /api/v1/vendors/bookings/ | GET | Danh sách đơn đặt tour của đơn vị | vendor_admin, BQL |
| /api/v1/vendors/bookings/create/ | POST | Tạo đơn đặt tour | vendor_admin, BQL |
| /api/v1/vendors/bookings/<str:booking_id>/status/ | PATCH | Cập nhật trạng thái đơn đặt | vendor_admin, BQL |
| /api/v1/vendors/tours/ | GET, POST | Danh sách & tạo tour của Vendor | GET: vendor_admin/BQL; POST: vendor_admin |
| /api/v1/vendors/tours/<int:pk>/ | GET, PATCH, DELETE | Chi tiết, sửa, xóa tour Vendor | vendor_admin |
| /api/v1/vendors/tours/<int:pk>/schedules/ | POST | Tạo lịch khởi hành cho tour | vendor_admin |
| /api/v1/vendors/tours/<int:pk>/route-map/ | GET | Bản đồ tuyến đường & checkpoint | Công khai |
| /api/v1/vendors/inbox/trips/ | GET | Danh sách phòng chat chuyến đi | Đã đăng nhập (theo quyền sở hữu) |
| /api/v1/vendors/inbox/messages/ | GET, POST | Đọc & gửi tin nhắn chat 3 bên | Đã đăng nhập (thành viên/BQL) |
3. Nhóm Tour, Đặt chỗ, Thực địa & HDV (/api/v1/tours/ & /api/v1/orders/)
| Đường dẫn (Endpoint) | Phương thức | Chức năng nghiệp vụ | Vai trò được phép |
| --- | --- | --- | --- |
| /api/v1/tours/ | GET | Danh sách tour trekking | Công khai |
| /api/v1/tours/<int:pk>/ | GET | Chi tiết tour & lịch khởi hành | Công khai |
| /api/v1/tours/<int:pk>/route-map/ | GET | Bản đồ tuyến & checkpoint GPS | Công khai |
| /api/v1/tours/<int:pk>/reviews/ | GET, POST | Xem & gửi đánh giá tour | GET: Công khai; POST: Đã đăng nhập |
| /api/v1/tours/booking/ (alias /api/v1/orders/booking/) | POST | Đặt chỗ tour trekking | Đã đăng nhập |
| /api/v1/tours/my-bookings/ (alias /api/v1/orders/my-bookings/) | GET | Lịch sử vé/đơn đặt của tôi | Đã đăng nhập |
| /api/v1/tours/my-bookings/<int:booking_id>/complete/ | POST | Du khách xác nhận hoàn thành tour | Đã đăng nhập |
| /api/v1/tours/admin/review-queue/ | GET | Hàng đợi tour chờ duyệt | BQL |
| /api/v1/tours/admin/<int:pk>/ | GET | Chi tiết tour chờ duyệt | BQL |
| /api/v1/tours/admin/<int:pk>/review/ | POST | Duyệt / từ chối tour | BQL |
| /api/v1/tours/vendor/schedules/<int:schedule_id>/guide/ | PATCH | Phân công HDV cho lịch đi | vendor_admin |
| /api/v1/tours/field/my-trips/ | GET | Danh sách chuyến thực địa của tôi | Đã đăng nhập |
| /api/v1/tours/field/<int:schedule_id>/ | GET, POST, DELETE | Theo dõi thực địa, sự kiện/SOS, vị trí | Đã đăng nhập (thành viên/HDV) |
| /api/v1/tours/field/<int:schedule_id>/support/<int:event_id>/ | PATCH | Xử lý yêu cầu hỗ trợ/SOS | guide |
| /api/v1/tours/guide/schedules/ | GET | Lịch trình được giao cho HDV | guide |
| /api/v1/tours/guide/schedules/<int:schedule_id>/participants/ | GET | Danh sách hành khách chuyến đi | guide |
| /api/v1/tours/guide/schedules/<int:schedule_id>/participants/<int:participant_id>/ | PATCH | Cập nhật thông tin hành khách | guide |
| /api/v1/tours/guide/schedules/<int:schedule_id>/attendance/ | POST | Điểm danh thành viên | guide |
| /api/v1/tours/guide/schedules/<int:schedule_id>/start/ | POST | Bắt đầu chuyến đi | guide |
| /api/v1/tours/guide/schedules/<int:schedule_id>/finish/ | POST | Kết thúc chuyến đi & báo cáo | guide |
Ghi chú: Các đường dẫn /api/v1/tours/vendor/tours/... và /api/v1/tours/inbox/... được cấu hình làm đường dẫn định danh thay thế (alias) dùng chung bộ xử lý với nhóm Vendors.
4. Nhóm Thanh toán, Quỹ bảo tồn & Báo cáo (/api/v1/payments/)
| Đường dẫn (Endpoint) | Phương thức | Chức năng nghiệp vụ | Vai trò được phép |
| --- | --- | --- | --- |
| /api/v1/payments/paypal/config/ | GET | Cấu hình PayPal Client | Đã đăng nhập |
| /api/v1/payments/paypal/create-order/ | POST | Tạo đơn thanh toán PayPal | Đã đăng nhập |
| /api/v1/payments/paypal/capture/ | POST | Xác nhận thu tiền PayPal | Đã đăng nhập |
| /api/v1/payments/paypal/status/<int:order_id>/ | GET | Kiểm tra trạng thái PayPal | Đã đăng nhập |
| /api/v1/payments/paypal/cancel/ | POST | Hủy giao dịch PayPal | Đã đăng nhập |
| /api/v1/payments/paypal/webhook/ | POST | Nhận IPN PayPal | Công khai (xác thực chữ ký) |
| /api/v1/payments/payos/create-link/ | POST | Tạo link/QR thanh toán PayOS | Đã đăng nhập |
| /api/v1/payments/payos/check-status/<int:order_code>/ | GET | Kiểm tra trạng thái PayOS | Đã đăng nhập |
| /api/v1/payments/payos/cancel-link/ | POST | Hủy link thanh toán PayOS | Đã đăng nhập |
| /api/v1/payments/payos/webhook/ | POST | Nhận IPN PayOS | Công khai (xác thực checksum) |
| /api/v1/payments/conservation-funds/ | GET | Quản lý Quỹ bảo tồn | BQL |
| /api/v1/payments/conservation-funds/allocate/ | POST | Phân bổ Quỹ bảo tồn | system_admin |
| /api/v1/payments/payouts/ | GET | Danh sách đối soát chi trả Vendor | system_admin |
| /api/v1/payments/payouts/execute/ | POST | Thực thi chi trả split-payment | system_admin |
| /api/v1/payments/reports/revenue/ | GET | Báo cáo doanh thu & tài chính | BQL |
5. Nhóm Green Quest & Gamification (/api/v1/challenging/ & /api/v1/gamification/)
| Đường dẫn (Endpoint) | Phương thức | Chức năng nghiệp vụ | Vai trò được phép |
| --- | --- | --- | --- |
| /api/v1/challenging/missions/ | GET | Danh sách nhiệm vụ Green Quest | Công khai |
| /api/v1/challenging/missions/<int:pk>/complete/ | POST | Check-in GPS / nộp minh chứng | Đã đăng nhập |
| /api/v1/challenging/missions/review-queue/ | GET | Hàng đợi duyệt minh chứng | BQL |
| /api/v1/challenging/missions/attempts/<int:pk>/review/ | POST | Duyệt / từ chối minh chứng | BQL |
| /api/v1/challenging/staff/dashboard-stats/ | GET | Thống kê cho cán bộ thực địa | BQL |
| /api/v1/gamification/rewards/ | GET | Danh sách voucher / phần thưởng | Công khai |
| /api/v1/gamification/rewards/redeem/ | POST | Đổi RE-Points lấy voucher | Đã đăng nhập |
| /api/v1/gamification/rewards/donate/ | GET, POST | Xem dự án & quyên góp điểm bảo tồn | GET: Công khai; POST: Đã đăng nhập |
| /api/v1/gamification/my-vouchers/ | GET | Danh sách voucher của tôi | Đã đăng nhập |
| /api/v1/gamification/points-ledger/ | GET | Sổ cái lịch sử RE-Points | Đã đăng nhập |
| /api/v1/gamification/stats/ | GET | Thống kê chỉ số xanh cá nhân | Đã đăng nhập |
| /api/v1/gamification/admin/esg-metrics/ | GET | Báo cáo chỉ số ESG hệ thống | BQL |
6. Nhóm Flash Sales (/api/v1/flash-sales/)
| Đường dẫn (Endpoint) | Phương thức | Chức năng nghiệp vụ | Vai trò được phép |
| --- | --- | --- | --- |
| /api/v1/flash-sales/active-session/ | GET | Phiên Flash Sale đang diễn ra | Công khai |
| /api/v1/flash-sales/stream/ | GET | Luồng SSE cập nhật tồn kho real-time | Công khai |
| /api/v1/flash-sales/admin/campaigns/ | GET, POST | Danh sách & tạo chiến dịch | BQL |
| /api/v1/flash-sales/admin/campaigns/<int:campaign_id>/status/ | PATCH | Đổi trạng thái chiến dịch | BQL |
| /api/v1/flash-sales/admin/sessions/ | POST | Tạo khung giờ Flash Sale | BQL |
| /api/v1/flash-sales/admin/items/<int:item_id>/review/ | PATCH | Duyệt tour tham gia Flash Sale | BQL |
| /api/v1/flash-sales/vendor/register-item/ | POST | Đăng ký tour vào Flash Sale | vendor_admin |
| /api/v1/flash-sales/vendor/registrations/ | GET | Danh sách tour đã đăng ký | vendor_admin |
7. Nhóm Cộng đồng, Sự cố & AI Agent (/api/v1/cms-chatbot/)
| Đường dẫn (Endpoint) | Phương thức | Chức năng nghiệp vụ | Vai trò được phép |
| --- | --- | --- | --- |
| /api/v1/cms-chatbot/community/posts/ | GET | Bảng tin cộng đồng đã duyệt | Công khai |
| /api/v1/cms-chatbot/community/posts/create/ | POST | Đăng bài viết mới | Đã đăng nhập |
| /api/v1/cms-chatbot/community/posts/<int:post_id>/like/ | POST | Thích / bỏ thích bài viết | Đã đăng nhập |
| /api/v1/cms-chatbot/community/posts/<int:post_id>/comments/ | POST | Bình luận bài viết | Đã đăng nhập |
| /api/v1/cms-chatbot/community/leaderboard/ | GET | Bảng xếp hạng RE-Points | Công khai |
| /api/v1/cms-chatbot/community/events/ | GET, POST | Xem & tạo sự kiện dọn rác | GET: Công khai; POST: BQL |
| /api/v1/cms-chatbot/community/impact-counter/ | GET | Bộ đếm tác động sinh thái | Công khai |
| /api/v1/cms-chatbot/community/incidents/ | GET, POST | Gửi & xem báo cáo sự cố cá nhân | Đã đăng nhập |
| /api/v1/cms-chatbot/community/notifications/ | GET | Danh sách thông báo | Đã đăng nhập |
| /api/v1/cms-chatbot/community/notifications/mark-read/ | POST | Đánh dấu đã đọc | Đã đăng nhập |
| /api/v1/cms-chatbot/community/notifications/dismiss/ | POST | Ẩn / xóa thông báo | Đã đăng nhập |
| /api/v1/cms-chatbot/community/admin/posts/ | GET | Hàng đợi kiểm duyệt bài viết | BQL |
| /api/v1/cms-chatbot/community/admin/posts/<int:post_id>/review/ | PATCH | Duyệt / từ chối bài viết | BQL |
| /api/v1/cms-chatbot/incidents/admin/ | GET | Danh sách sự cố toàn hệ thống | BQL |
| /api/v1/cms-chatbot/incidents/admin/<str:incident_id>/ | PATCH, DELETE | Xử lý / xóa báo cáo sự cố | BQL |
| /api/v1/cms-chatbot/agent/chat/ | POST | Trò chuyện AI Agent ReLoop | Đã đăng nhập |
| /api/v1/cms-chatbot/agent/history/ | GET | Lịch sử hội thoại AI Agent | Đã đăng nhập |
| /api/v1/cms-chatbot/agent/admin/preview/ | POST | Xem trước thao tác ghi AI Agent | BQL |
| /api/v1/cms-chatbot/agent/admin/approve/ | POST | Phê duyệt thực thi AI Agent | BQL |

### 2.3.8. Thiết kế giao diện
| [ @MEMBER_4 – CẬP NHẬT GIAO DIỆN WEB THEO SẢN PHẨM THẬT ] Nội dung cần thực hiện: Các hình 18–21 là wireframe/giao diện Figma lấy từ bản thiết kế Figma. Thay bằng ảnh chụp màn hình Web thật nếu đã có; giữ wireframe nếu chưa làm và ghi rõ "wireframe". Bổ sung ảnh Web Admin (dashboard báo cáo, duyệt vendor, quản lý tuyến) và cổng Vendor – hiện chưa có. Cập nhật cột "Trạng thái" của Bảng 33 cho các màn hình Web. Sản phẩm cần bàn giao: Đủ ảnh Web End-user, Web Admin, Vendor; Bảng 33 chính xác. Ưu tiên: Cao \| Hạn: [CẦN BỔ SUNG: tuần] Trạng thái: [CHƯA HOÀN THÀNH] |
| --- |

| [ @MEMBER_2 – CẬP NHẬT GIAO DIỆN MOBILE THEO SẢN PHẨM THẬT ] Nội dung cần thực hiện: Thay Hình 22 bằng ảnh chụp ứng dụng Flutter thật (Trail Detail, GPS Map, Quest Verification, Rewards). Đối chiếu danh sách 10 màn hình mobile (báo cáo cũ) với Figma và ứng dụng; cập nhật Bảng 33. Sản phẩm cần bàn giao: Ảnh mobile thật; Bảng 33 phần Mobile chính xác. Ưu tiên: Cao \| Hạn: [CẦN BỔ SUNG: tuần] Trạng thái: [CHƯA HOÀN THÀNH] |
| --- |

Phong cách thiết kế tối giản, màu xanh rừng trên nền trắng ấm, thống nhất giữa Web và Mobile. Bảng 33 liệt kê các màn hình theo từng giao diện; Hình 18–22 minh họa wireframe và giao diện đã thiết kế trên Figma.
Bảng 33. Danh mục màn hình theo giao diện
| Giao diện | Màn hình | Trạng thái |
| --- | --- | --- |
| Web End-user | Trang chủ giới thiệu, đăng nhập/đăng ký, Home Dashboard, khám phá tuyến, chi tiết dịch vụ, đặt chỗ & thanh toán, Green Quest, Rewards, Flash sale, Cộng đồng, Trợ lý Reloop, Hồ sơ, Lịch sử giao dịch | Wireframe có (Figma); [CẦN XÁC MINH: đã code] |
| Web Admin | Dashboard báo cáo, quản lý tuyến & cảnh báo, nhiệm vụ & checkpoint, duyệt minh chứng, duyệt vendor & tin đăng, người dùng, voucher, giao dịch | [CẦN BỔ SUNG: wireframe/ảnh] |
| Cổng Vendor | Hồ sơ gian hàng, tin đăng, lịch & số chỗ, đơn, báo cáo doanh thu | [CẦN BỔ SUNG: wireframe/ảnh] |
| Mobile (Flutter) | Onboarding, Home, Explore, Trail Detail & GPS Map, Booking, Green Mission, Quest Verification, Mission Complete, Rewards, Community, Profile | Wireframe có (Figma); [CẦN XÁC MINH: đã code] |


Hình 18. Giao diện Web – (a) Trang chủ giới thiệu, (b) Home Dashboard (nguồn: Figma của nhóm)

Hình 19. Giao diện Web – (a) Đăng nhập, (b) Nhiệm vụ xanh (nguồn: Figma của nhóm)

Hình 20. Giao diện Web – (a) Flash sale, (b) Hồ sơ và chỉ số tác động (nguồn: Figma của nhóm)

Hình 21. Giao diện Web – (a) Cộng đồng xanh, (b) Trợ lý Reloop (nguồn: Figma của nhóm)

Hình 22. Giao diện Mobile – (a) Trail Detail & GPS Map, (b) Quest Verification (nguồn: Figma của nhóm)
Wireframe đầy đủ của ứng dụng di động được đặt ở Phụ lục C.
### 2.3.9. Bảo mật, quyền riêng tư và SEO
| [ @MEMBER_4 – KIỂM TRA BẢO MẬT VÀ SEO ] Nội dung cần thực hiện: Xác nhận từng biện pháp ở Bảng 34 đã hiện thực; chạy thử OWASP ZAP hoặc kiểm tra thủ công các mục chính. Chạy Lighthouse cho trang chủ và trang chi tiết dịch vụ; ghi điểm SEO, Performance vào Bảng 35 và mục 3.5. Cập nhật căn cứ pháp lý dữ liệu cá nhân: Luật 91/2025/QH15 và Nghị định 356/2025/NĐ-CP (thay thế Nghị định 13/2023). Sản phẩm cần bàn giao: Bảng 34, 35 có trạng thái thật; ảnh kết quả Lighthouse. Ưu tiên: Trung bình \| Hạn: [CẦN BỔ SUNG: tuần] Trạng thái: [CHƯA HOÀN THÀNH] |
| --- |

Bảng 34. Nguy cơ bảo mật và biện pháp thiết kế
| Nguy cơ | Biện pháp thiết kế | Trạng thái |
| --- | --- | --- |
| Lộ thông tin đăng nhập | Băm mật khẩu (PBKDF2 mặc định của Django), JWT access token có thời hạn kèm refresh token (chặn dùng refresh token để gọi API); sử dụng HTTPS khi triển khai thực tế | Đã cài đặt (HTTPS cấu hình khi deploy) |
| Truy cập trái quyền | Phân quyền RBAC (IsVendor, IsBQL, IsGuide, IsSystemAdmin) và kiểm tra quyền sở hữu dữ liệu theo tài khoản/vendor ở tầng API và nghiệp vụ | Đã cài đặt |
| SQL injection, XSS, CSRF | Truy vấn qua Django ORM, kiểm tra dữ liệu vào bằng serializer, cấu hình CORS (CORS_ALLOW_ALL_ORIGINS = False) và CSRF theo OWASP [21] | Đã cài đặt |
| Giả mạo callback thanh toán | Xác thực chữ ký/checksum (HMAC-SHA256 PayOS, Verify Webhook PayPal), đối chiếu mã đơn và số tiền, xử lý lũy đẳng (idempotent) với khóa select_for_update() | Đã cài đặt |
| Gian lận điểm (quét lặp, giả GPS) | Tính khoảng cách Haversine và kiểm tra bán kính cho phép (radius_tolerance_m), chống check-in trùng (get_or_create), gắn cờ duyệt thủ công và lưu sổ cái điểm bất biến (PointsLedger) | Đã cài đặt (chưa giới hạn điểm/ngày và chống mock location trên thiết bị) |
| Dữ liệu cá nhân, vị trí | Xin quyền và đồng ý rõ ràng theo phiên (consent), thu thập tối thiểu, hỗ trợ xóa mềm tài khoản (deleted_at) theo Luật 91/2025/QH15 và Nghị định 356/2025/NĐ-CP [2], [3] | Đã cài đặt phần thu thập theo phiên (quy trình xóa dữ liệu đầu-cuối tiếp tục hoàn thiện) |
| Lộ khóa bí mật | Lưu cấu hình và khóa cổng thanh toán trong biến môi trường (.env), loại trừ khỏi kho mã nguồn qua .gitignore | Đã cài đặt |

Đối với yêu cầu website chuẩn SEO cho các trang công khai (trang giới thiệu, danh sách tuyến và dịch vụ), Bảng 35 trình bày danh mục tối ưu hóa theo định hướng thiết kế. Phiên bản hiện tại được xây dựng theo kiến trúc ứng dụng một trang (SPA) bằng React 18 và Vite nên mới cấu hình thẻ title và viewport cơ bản ở tệp HTML gốc; các hạng mục kết xuất phía máy chủ (Next.js SSR/tiền kết xuất) [29], metadata động, URL dạng slug và sitemap.xml được xác định là phần hoàn thiện ở giai đoạn triển khai chính thức.
Bảng 35. Danh mục SEO cho trang công khai
| Hạng mục | Nội dung | Trạng thái |
| --- | --- | --- |
| Tiêu đề và mô tả | Thẻ title, meta description riêng cho từng trang | Mới có title tĩnh ở index.html (chưa cấu hình theo từng trang) |
| URL thân thiện | Đường dẫn dạng chữ (slug), dễ đọc | Chưa triển khai (hiện dùng :tourId) |
| Sitemap, robots.txt | Khai báo trang cho công cụ tìm kiếm | Chưa triển khai |
| Kết xuất | SSR hoặc tiền kết xuất | Chưa triển khai (hiện dùng React + Vite SPA) |
| Dữ liệu có cấu trúc, Open Graph | Schema.org (TouristTrip/Product), thẻ OG khi chia sẻ | Chưa triển khai |
| Ảnh, tốc độ | Thuộc tính alt, nén ảnh, lazy-load | Đã áp dụng một phần (loading="lazy" ở giao diện dashboard; chưa đo Lighthouse) |

## 2.4. Kết chương
Chương 2 đã xác định bài toán từ khảo sát hiện trạng, giới hạn phạm vi theo ràng buộc pháp lý tại Sơn Trà, phân tích chức năng qua Use Case, quy trình nghiệp vụ và hệ thống yêu cầu, và thiết kế kiến trúc Modular Monolith, cơ sở dữ liệu, luồng xử lý check-in, thanh toán, báo cáo, API, giao diện cùng các biện pháp bảo mật. Chương 3 trình bày việc triển khai và đánh giá thiết kế này.
# CHƯƠNG 3: TRIỂN KHAI VÀ ĐÁNH GIÁ
Chương này chỉ ghi nhận những gì có bằng chứng. Mọi ô còn nhãn [CẦN ...] là dữ liệu nhóm phải bổ sung từ nguồn thật; báo cáo không tự tạo số liệu hay kết quả thực nghiệm.
## 3.1. Môi trường triển khai
| [ @MEMBER_4 – ĐIỀN PHIÊN BẢN CÔNG CỤ VÀ MINH CHỨNG QUẢN LÝ DỰ ÁN ] Nội dung cần thực hiện: Điền phiên bản thực tế từ requirements.txt, package.json, pubspec.yaml. Mô tả cách tổ chức nhánh Git (main/develop/feature) và cách chia task; chụp màn hình lịch sử commit và bảng task. Sản phẩm cần bàn giao: Bảng 36 đầy đủ; 2 ảnh minh chứng (commit, bảng task). Ưu tiên: Trung bình \| Hạn: [CẦN BỔ SUNG: tuần] Trạng thái: [CHƯA HOÀN THÀNH] |
| --- |
Hệ thống được phát triển và chạy thử nghiệm trên môi trường cục bộ kết hợp cơ sở dữ liệu đám mây; danh sách công cụ, phiên bản thực tế từ requirements.txt, package.json, pubspec.yaml được tổng hợp ở Bảng 36 và điều kiện thực nghiệm ở Bảng 37.
Bảng 36. Công cụ và framework
| Nhóm | Công cụ | Phiên bản / ghi chú |
| --- | --- | --- |
| Backend | Python, Django, Django REST Framework [19] | Python 3.14.7; Django 5.2.19 (>=5.2,<6.0); DRF 3.18.3 (>=3.15); PyJWT >=2.8.0; psycopg2-binary >=2.9.9 |
| Web | ReactJS [22] + Tailwind CSS | Node.js v24.21.0; React ^18.2.0; Vite ^5.0.0; Tailwind CSS ^4.3.3 (vượt mức tối thiểu Bootstrap của PBL6); React Router ^6.22.0; Leaflet ^1.9.4; Recharts ^3.10.1 |
| Mobile | Flutter [23] | Flutter 3.38.4 / Dart 3.10.3 (ràng buộc SDK >=3.0.0 <4.0.0); geolocator ^11.0.0, image_picker ^1.1.2, qr_flutter ^4.1.0, webview_flutter ^4.9.0, shared_preferences ^2.5.2 |
| CSDL | PostgreSQL (Supabase) | PostgreSQL trên Supabase (môi trường phát triển/pilot); bộ test backend chạy trên SQLite in-memory |
| Thanh toán | PayOS, VNPay, PayPal (Sandbox) [20] | PayOS (VietQR), VNPay Sandbox, PayPal Sandbox (chưa tích hợp Stripe trong bản mã hiện tại) |
| Chatbot (nếu có) | Chatbot (Trợ lý Reloop) | DeepSeek API (mô hình deepseek-chat) qua backend agent_pipeline; giới hạn 30 lượt/phút; gợi ý sức khỏe dùng rule engine (AI_HEALTH_METHOD=rule) |
| Quản lý mã nguồn, task, thiết kế | Quản lý mã nguồn, task, thiết kế | Git / GitHub (nhánh chính main và các nhánh feat/*, feature/*, fix/*), Jira / Trello, Figma |

Bảng 37. Điều kiện thực nghiệm
| Yếu tố | Giá trị |
| --- | --- |
| Máy chủ, cấu hình | Windows 11 Home Single Language 64-bit, bản 10.0.26300; 12 CPU logic, RAM khả dụng theo hệ điều hành khoảng 15,4 GiB. Chạy dịch vụ phát triển tại localhost. |
| Thiết bị di động thử nghiệm | Chạy bằng Flutter test engine trên Windows với Flutter 3.38.4 / Dart 3.10.3; 77/77 test đạt, không bỏ qua. Chưa có phiên chạy trên điện thoại Android/iOS hoặc emulator; plugin GPS/camera được giả lập. |
| Trình duyệt | Có Web build và kiểm thử component bằng Node/react-test-renderer. |
| Mạng | HTTP loopback 127.0.0.1:8000/5173 và kết nối từ máy phát triển đến PostgreSQL. Đo API đọc một client; chưa kiểm tra Wi-Fi/4G, mất sóng hoặc tải đồng thời. |
| Cổng thanh toán | VNPay và PayPal Sandbox. |
| Môi trường hiện trường | Mô phỏng tại máy phát triển; chưa có GPS/QR thực địa, biên bản cho phép của BQL hoặc ảnh kiểm chứng tại Sơn Trà. |
| Tham số nghiệp vụ | Snapshot checkpoint có bán kính 30 m và 50 m. Order giữ chỗ 15 phút cho payos/paypal/vnpay theo tour_service. Điểm nhiệm vụ theo reward_points/rate_snapshot của từng nghiệp vụ; không áp đặt một tỷ lệ chung khi chưa có cấu hình được chốt. |

## 3.2. Kết quả triển khai
| [ @MEMBER_4 – CHỤP ẢNH WEB CHO MỤC 3.2 ] Nội dung cần thực hiện: Thay phần (a) của mỗi khung ảnh ở mục 3.2.2–3.2.11 bằng ảnh chụp màn hình Website thật (End-user, Admin, Vendor). Nếu chức năng chưa làm, giữ khung, đổi chú thích thành "Chưa triển khai" và cập nhật bảng trạng thái ở mục 3.2.1. Sản phẩm cần bàn giao: Ảnh Web cho 10 chức năng. Ưu tiên: Cao \| Phối hợp: @MEMBER_5 \| Hạn: [CẦN BỔ SUNG: tuần] Trạng thái: [CHƯA HOÀN THÀNH] |
| --- |

| [ @MEMBER_2 – CHỤP ẢNH APP CHO MỤC 3.2 ] Nội dung cần thực hiện: Thay phần (b) của mỗi khung ảnh ở mục 3.2.2–3.2.11 bằng ảnh chụp ứng dụng Flutter thật; chức năng chỉ có trên Web thì xóa phần (b). Sản phẩm cần bàn giao: Ảnh App cho các chức năng có trên Mobile. Ưu tiên: Cao \| Phối hợp: @MEMBER_5 \| Hạn: [CẦN BỔ SUNG: tuần] Trạng thái: [CHƯA HOÀN THÀNH] |
| --- |

### 3.2.1. Tổng hợp trạng thái triển khai
| [ @MEMBER_5 – XÁC NHẬN TRẠNG THÁI TRIỂN KHAI VÀ GOM MINH CHỨNG ] Nội dung cần thực hiện: Chạy thử từng nhóm chức năng trên bản build cuối; chỉ ghi "Đã hoàn thành" khi chạy được. Thu thập ảnh màn hình, log từ @MEMBER_2 (Mobile), @MEMBER_3 (Backend, thanh toán), @MEMBER_4 (Web, báo cáo) và chèn ngay dưới Bảng 38. Sản phẩm cần bàn giao: Bảng 38 có trạng thái thật và minh chứng đi kèm. Ưu tiên: Cao \| Phối hợp: @MEMBER_2, @MEMBER_3, @MEMBER_4 \| Hạn: [CẦN BỔ SUNG: tuần] Trạng thái: [CHƯA HOÀN THÀNH] |
| --- |

Bảng 38. Trạng thái triển khai và minh chứng
| Nhóm chức năng | Web | Mobile | Minh chứng cần đính kèm |
| --- | --- | --- | --- |
| Xác thực, phân quyền | Có mã; backend test đạt | Test API xã hội / UI chọn vai trò đạt (mock) | 31 test accounts đạt; 2 test Web fail vì tiêu đề đổi. |
| Safe Trekking (tuyến, cảnh báo, bản đồ, geofence) | Có API công khai, lịch và bản đồ | Test API, tour và GPS giả lập đạt | GET /tours/ HTTP 200; 10 mẫu đọc đạt p95 260,01 ms. Chưa kiểm tra geofence/ngoại tuyến ngoài thực địa. |
| Green Quest (QR, GPS, minh chứng, điểm, voucher) | Có API và test nghiệp vụ | Test nhiệm vụ/GPS đạt; chưa nghiệm thu voucher UI | 7 test challenging và 4 test gamification đạt. CSDL hiện chưa có nhiệm vụ/voucher; QR camera và luồng nhiều thiết bị chưa có minh chứng. |
| Duyệt vendor, tin đăng | Có giao diện BQL và API | Không phải phạm vi admin Mobile | 8 test review tour và test quyền vendor đạt; có reviewer/time/reason, chặn stale review. |
| Đặt dịch vụ, thanh toán, lịch sử giao dịch | Có; kiểm thử cổng mock đạt | Test PayOS/VNPay và hoàn tiền đạt (mock) | 28 test PayPal, 6 VNPay và 9 payments đạt. Snapshot có 1 đơn pending/1 PayOS pending, không phải bằng chứng thanh toán thành công. |
| Báo cáo ngày, tuần, quý, năm, khoảng thời gian | Có API/dashboard | Một phần theo vai trò | Test phân quyền, scope vendor và số liệu theo ca kiểm thử đạt; chưa đối chiếu ảnh 5 loại báo cáo hoặc file xuất đầy đủ. |
| Flash Sale và giá theo tầng | Có backend và frontend | 4 widget test Flash Sale đạt | 15 test backend và 3 test pricing Web đạt; 5 test form vendor fail do thiếu DOM trong harness. API live active-session có lần HTTP 500 (pool_size 15). |
| Chuẩn SEO trang công khai | Chưa nghiệm thu | Không áp dụng | Có title/viewport; chưa có kết quả Lighthouse hoặc bằng chứng SEO từng tour. |
| Cộng đồng, Trợ lý Reloop | Có mã và test API | Test chat, upload và điều hướng đạt (mock) | Có test bài viết, upload, chat theo lịch và pipeline trợ lý. API mô hình bên ngoài được mock; chưa đánh giá chất lượng câu trả lời với người dùng thật |

Các mục dưới đây trình bày kết quả theo từng chức năng, mỗi chức năng gồm ảnh trên Website (a) và trên ứng dụng di động (b), theo cách trình bày của mẫu báo cáo.
### 3.2.2. Đăng nhập, đăng ký và phân quyền
Gợi ý nội dung ảnh: Đăng nhập bằng tài khoản thử của từng vai trò; chụp màn hình sau khi đăng nhập để thấy menu khác nhau theo vai trò. [CẦN BỔ SUNG: 1–2 câu mô tả chức năng đã chạy được]


Hình 23. Màn hình đăng nhập, đăng ký trên web (a) và app (b) [CẦN BỔ SUNG ẢNH]
### 3.2.3. Safe Trekking – danh sách tuyến và cảnh báo
Gợi ý nội dung ảnh: Hiển thị ba tuyến đã công bố, nguồn và thời điểm cập nhật; trạng thái mở/đóng. [CẦN BỔ SUNG: 1–2 câu mô tả chức năng đã chạy được]

Hình 24. Danh sách tuyến được phép và trạng thái tuyến trên web (a) và app (b) [CẦN BỔ SUNG ẢNH]
### 3.2.4. Bản đồ, checkpoint và cảnh báo geofence
Gợi ý nội dung ảnh: Chụp ở chế độ ngoại tuyến (nếu có) và khi kích hoạt cảnh báo geofence. [CẦN BỔ SUNG: 1–2 câu mô tả chức năng đã chạy được]

Hình 25. Bản đồ tuyến, checkpoint và cảnh báo khu vực cấm trên web (a) và app (b) [CẦN BỔ SUNG ẢNH]
### 3.2.5. Green Quest – check-in QR + GPS và duyệt minh chứng
Gợi ý nội dung ảnh: Chụp cả trường hợp hợp lệ và bị từ chối (sai mã/ngoài bán kính). [CẦN BỔ SUNG: 1–2 câu mô tả chức năng đã chạy được]

Hình 26. Check-in nhiệm vụ trên app và trang duyệt minh chứng trên web trên web (a) và app (b) [CẦN BỔ SUNG ẢNH]
### 3.2.6. Điểm thưởng và đổi voucher
Gợi ý nội dung ảnh: Hiển thị lịch sử bút toán điểm và voucher đã đổi. [CẦN BỔ SUNG: 1–2 câu mô tả chức năng đã chạy được]

Hình 27. Sổ điểm và đổi voucher trên web (a) và app (b) [CẦN BỔ SUNG ẢNH]
### 3.2.7. Gian hàng nhà cung cấp và duyệt tin đăng
Gợi ý nội dung ảnh: Chụp trang tạo tin đăng (vendor) và trang duyệt (admin). [CẦN BỔ SUNG: 1–2 câu mô tả chức năng đã chạy được]

Hình 28. Cổng vendor và trang duyệt vendor, tin đăng của admin trên web (a) và app (b) [CẦN BỔ SUNG ẢNH]
### 3.2.8. Đặt dịch vụ và thanh toán
Gợi ý nội dung ảnh: Chụp màn hình đặt chỗ, trang cổng thanh toán sandbox và trang kết quả. [CẦN BỔ SUNG: 1–2 câu mô tả chức năng đã chạy được]

Hình 29. Đặt chỗ và thanh toán qua cổng (sandbox) trên web (a) và app (b) [CẦN BỔ SUNG ẢNH]
### 3.2.9. Lịch sử giao dịch
Gợi ý nội dung ảnh: Hiển thị đơn PAID/FAILED với mã giao dịch. [CẦN BỔ SUNG: 1–2 câu mô tả chức năng đã chạy được]

Hình 30. Lịch sử giao dịch trên web (a) và app (b) [CẦN BỔ SUNG ẢNH]
### 3.2.10. Báo cáo và thống kê
Gợi ý nội dung ảnh: Cần đủ 5 ảnh cho 5 loại kỳ (có thể đặt thêm hình ngay sau hình này). [CẦN BỔ SUNG: 1–2 câu mô tả chức năng đã chạy được]

Hình 31. Báo cáo theo ngày, tuần, quý, năm, khoảng thời gian trên web (a) và app (b) [CẦN BỔ SUNG ẢNH]
### 3.2.11. Quản trị tuyến, cảnh báo, nhiệm vụ
Gợi ý nội dung ảnh: Chụp thao tác đóng tuyến và thông báo gửi tới người dùng. [CẦN BỔ SUNG: 1–2 câu mô tả chức năng đã chạy được]

Hình 32. Trang quản trị tuyến, cảnh báo, nhiệm vụ trên web (a) và app (b) [CẦN BỔ SUNG ẢNH]
## 3.3. Dữ liệu thử nghiệm
| [ @MEMBER_5 – MÔ TẢ DỮ LIỆU MẪU VÀ ĐIỀU KIỆN THỬ NGHIỆM (MỤC 3.1, 3.3) ] Nội dung cần thực hiện: Thống kê dữ liệu mẫu đã nạp: số tuyến, checkpoint, nhiệm vụ, voucher, vendor, tin đăng, đơn thử; nêu nguồn (tự tạo hay lấy từ thông báo BQL). Điền Bảng 37 theo môi trường chạy thử thật. Sản phẩm cần bàn giao: Bảng 39, 37 đầy đủ. Ưu tiên: Trung bình \| Hạn: [CẦN BỔ SUNG: tuần] Trạng thái: [CHƯA HOÀN THÀNH] |
| --- |

Dữ liệu chạy thử hệ thống được mô tả ở Bảng 39. Hệ thống không chia tập huấn luyện/kiểm thử vì không dùng mô hình học máy riêng; nếu Trợ lý Reloop dùng mô hình ngôn ngữ, cần bổ sung mô tả nguồn dữ liệu tri thức và cách kiểm soát câu trả lời [CẦN XÁC MINH].
Bảng 39. Dữ liệu mẫu dùng để chạy thử
| Loại dữ liệu | Số lượng | Nguồn / cách tạo |
| --- | --- | --- |
| Tuyến được phép | 2 tour published; 2 route; 4 lịch open | Không đồng nhất số tour demo với danh mục tuyến đã được BQL chính thức cho phép. |
| Checkpoint | 10 approved; bán kính 30/50 m | Dữ liệu demo trong bảng checkpoints; chưa có đối chiếu GPS thực địa trong đợt kiểm tra. |
| Nhiệm vụ xanh | 0 nhiệm vụ; 0 attempt; 0 check-in | Nghiệp vụ được kiểm tra bằng fixtures SQLite độc lập. Cần Member 2/3 chuẩn bị dữ liệu và ảnh E2E nếu muốn nghiệm thu trên app. |
| Vendor, tin đăng | 1 vendor approved; 2 tour công khai | Dữ liệu phục vụ phát triển, không xem là xác nhận đối tác kinh doanh thật. |
| Đơn và giao dịch thử | 1 order pending; 1 PayOS transaction pending | Không có đơn paid trong snapshot. Test tạo/capture/hủy/hoàn tiền dùng provider mock, không trộn với số liệu giao dịch thật. |
| Tài khoản thử theo vai trò | Tạo mới theo từng test; 265 test backend | Runner vô hiệu hóa migrations trong test, quản lý model trên SQLite in-memory và hủy test DB sau khi chạy. Không sửa số liệu vận hành để làm đẹp báo cáo. |

## 3.4. Kiểm thử
| [ @MEMBER_5 – CHẠY TEST CASE VÀ GHI KẾT QUẢ ] Nội dung cần thực hiện: Bổ sung test case cho mọi FR mức "Bắt buộc" (tối thiểu 1 TC/FR); Bảng 40 là bộ khởi đầu cho các luồng rủi ro cao. Chạy thật, ghi kết quả "Đạt/Không đạt" kèm ngày chạy; lỗi phát hiện ghi vào Phụ lục hoặc công cụ quản lý lỗi. Viết 1 đoạn mô tả phương pháp kiểm thử (thủ công, Postman, unit test Django, widget test Flutter...). Sản phẩm cần bàn giao: Bảng 40 có cột kết quả thực tế; số liệu tổng hợp cho Bảng 41. Ưu tiên: Cao \| Hạn: [CẦN BỔ SUNG: tuần] Trạng thái: [CHƯA HOÀN THÀNH] |
| --- |

Bảng 40. Test case tiêu biểu
| Mã | Tình huống | Kết quả mong đợi | Kết quả thực tế |
| --- | --- | --- | --- |
| TC-AUTH-01 | Đăng ký công khai, OAuth và token | Không cấp role đặc quyền; token phải hợp lệ. | Đạt các assertion backend: PrivilegeEscalationTests, GoogleOAuthSecurityTests. Kiểm tra sai/đúng mật khẩu UI đầu-cuối chưa chạy riêng. |
| TC-AUTH-02 | Customer/vendor gọi API BQL | Từ chối 401/403 theo phiên/quyền. | Đạt: RBACPermissionTests và ca phân quyền staff/admin của TourReviewTests. |
| TC-AUTH-03 | Giả vendor_id/customer_id để đọc dữ liệu | Chỉ dữ liệu của chủ thể xác thực. | Đạt: IDORAndCommunitySecurityTests; VendorTourSecurityTests; VendorTripRosterDbTests. |
| TC-AUTH-04 | Access hết hạn, token giả hoặc refresh dùng thay access | HTTP 401; không mở quyền. | Đạt: TokenAndJWTAuthenticationTests. |
| TC-TRK-01 | Đặt lịch đã đóng/đến giờ/không đủ chỗ | Từ chối; không tăng giữ chỗ. | Đạt: 3 ca BookingTests về lịch đóng, đã đến giờ khởi hành và vượt sức chứa sau khóa. |
| TC-QUEST-01 | Hoàn tất nhiệm vụ đủ điều kiện | Lưu snapshot và ledger đúng lượt. | Đạt ca ghi thưởng/minh chứng của MissionCompletionTests trong môi trường mock. QR camera chưa kiểm chứng. |
| TC-QUEST-02 | Thiếu checkpoint/GPS hợp lệ | Rollback, không cấp điểm. | Đạt ca thiếu check-in/GPS phải rollback và các ca FieldValidationTests. |
| TC-QUEST-03 | Gửi lại lượt đã hoàn thành | Không cộng điểm/lưu thưởng lặp. | Đạt ca gửi lặp và hoàn thành lặp qua booking khác trong MissionCompletionTests. |
| TC-QUEST-04 | Lưu tỷ lệ/phần thưởng vào ledger | Snapshot phục vụ truy vết. | Đạt phần ghi snapshot; chưa có ca đổi phiên bản tỷ lệ rồi hoàn thành trên hệ thống chạy thật. |
| TC-QUEST-05 | Đổi voucher thiếu điểm/hết suất | Từ chối và không trừ sai. | Đạt 2 test RewardRedemptionTests về khóa bản ghi và hết suất. Hai test gamification còn lại kiểm tra quyên góp; chưa xác minh riêng đổi voucher thiếu điểm. |
| TC-VEN-01 | Vendor tạo tour và BQL duyệt | pending_approval → published; vendor không tự duyệt. | Đạt: VendorTourSecurityTests và 8 test TourReviewTests. |
| TC-VEN-02 | Duyệt lặp hoặc từ chối không lý do | 409/400; không ghi đè quyết định. | Đạt ca quyết định lặp/cũ và bắt buộc lý do từ chối trong TourReviewTests. |
| TC-VEN-03 | Đăng ký Flash Sale đúng quyền/tour | Tour published mới được gửi chờ duyệt. | Đạt backend: VendorFlashSaleRegistrationTests; test form Web chưa chạy qua do thiếu document trong môi trường test. |
| TC-BOOK-01 | Đặt chỗ và người tham gia | Đúng chủ đơn/lịch/số khách; pending chưa có ledger. | Đạt: BookingTests, BookingPrivacyAndLedgerTests và PayPalTests. |
| TC-BOOK-02 | Giá tầng Flash Sale thay đổi | Tính đúng phần giá; trả 409 nếu giá cũ. | Đạt ca chia tầng giá và 409 khi giá thay đổi trong BookingTests; 3 test pricing Web đạt. |
| TC-BOOK-03 | Giỏ hàng gom nhiều lượt đặt | Có thêm/sửa/xóa và checkout nhiều dòng. | Chưa xác minh: code được kiểm tra thể hiện đặt tour trực tiếp; không kết luận đạt yêu cầu giỏ hàng của FR-16. |
| TC-PAY-01 | Capture/IPN thành công và lịch sử | Xác nhận một lần, có lịch sử. | Đạt ca capture/gán nhiệm vụ PayPal và return/IPN/lịch sử VNPay khi mock provider. Chưa E2E Sandbox. |
| TC-PAY-02 | Hủy/timeout và trả giữ chỗ | Không trả chỗ 2 lần; khôi phục kết quả an toàn. | Đạt ca hủy PayPal/VNPay và khôi phục capture timeout mà không thu lặp trong bộ test thanh toán. |
| TC-PAY-03 | Webhook/chữ ký/số tiền sai | Không xác nhận đơn. | Đạt PayOSSecurityTests và các ca PayPal chặn webhook chưa xác minh; kiểm tra số tiền, loại tiền, mã tham chiếu, merchant. |
| TC-PAY-04 | Phát lại callback | Chỉ một ledger/fulfillment. | Đạt ca replay webhook PayPal và settlement PayOS có tính idempotent trong bộ test thanh toán. |
| TC-PAY-05 | Tiền đến muộn, trùng cổng hoặc hoàn tiền | Đối soát; không hồi sinh chỗ đã hủy. | Đạt các ca PayPal/VNPay refund/review và late-money trong bộ backend; không gọi payout thật. |
| TC-RPT-01 | Vendor xem báo cáo và truyền kỳ sai | Scope đúng vendor, từ chối kỳ không hỗ trợ. | Đạt 2 ca dùng vendor xác thực và từ chối kỳ không hỗ trợ trong VendorDashboardAccessTests. |
| TC-RPT-02 | Đối chiếu 5 loại kỳ và phép cộng gốc | Khớp dữ liệu chuẩn ở ngày/tuần/quý/năm/khoảng. | Chưa thực hiện đối chiếu đầu-cuối đủ 5 kỳ; không ghi đạt chỉ từ sự tồn tại dashboard. |
| TC-RPT-03 | Quỹ chỉ tính khoản thanh toán đủ điều kiện | Không cộng ledger của đơn chưa trả/hủy. | Đạt: ConservationFundSecurityTests và test hoàn tiền loại khỏi quỹ. |
| TC-PRV-01 | Thiếu consent/thời điểm GPS không hợp lệ | Từ chối dữ liệu vị trí không hợp lệ. | Đạt ca consent/thời điểm và GPS tương lai trong FieldValidationTests. Chưa thử từ chối quyền trên thiết bị. |
| TC-SEO-01 | SEO trang công khai | Lighthouse SEO ≥ 90 và kiểm tra meta/sitemap. | Chưa chạy Lighthouse; title có trong index.html nhưng chưa đủ bằng chứng nghiệm thu SEO. |
| TC-INT-01 | Hoàn thành nhiệm vụ trên Mobile, Web cập nhật | Đồng bộ cùng người dùng/đơn và điểm. | Chưa chạy trên Mobile/thiết bị; CSDL phát triển chưa có nhiệm vụ mẫu. |
| TC-WEB-01 | Component Web hồi quy | Toàn bộ bộ test không lỗi. | Chưa đạt: 12/19 test; 2 assertion tiêu đề cũ, 5 ReferenceError: document is not defined. Không quy đổi thành 7 lỗi nghiệp vụ đã xác nhận. |
| TC-BUILD-01 | Build frontend bản main | Vite build kết thúc mã 0. | Đạt: npm run build; 2.474 module transformed, build 17,31 giây theo log. |
| TC-LOAD-01 | API đọc local một client | Đáp ứng mục tiêu tại NFR-01. | GET tour: 10/10 HTTP 200, TB 248,20 ms; p95 260,01 ms. Active-session có HTTP 500 EMAXCONNSESSION; cần kiểm tra lại. |
| TC-PROFILE-01 | Cập nhật hồ sơ và yêu cầu riêng tư đầy đủ | Có xử lý quyền sở hữu và phạm vi dữ liệu. | Có mã/profile và test phạm vi. Chưa có bằng chứng hoàn chỉnh quy trình đổi mật khẩu/xóa dữ liệu theo FR-02. |
| TC-ADMIN-01 | Quản trị tài khoản/sự cố đúng quyền | Chặn người không có quyền; chỉ cập nhật dữ liệu hợp lệ. | Đạt RBACPermissionTests và AdminIncidentsDbTests; vẫn cần kiểm tra UI trực tiếp với từng vai trò. |

## 3.5. Đánh giá theo tiêu chí
Bảng 41. Tiêu chí, độ đo và kết quả
| Tiêu chí | Độ đo | Kết quả |
| --- | --- | --- |
| Đúng chức năng | Backend/Web: revision 55d0af8. Mobile: cùng mã nền và các thay đổi local của module missions; | Backend 265/265 = 100%; Web 12/19 = 63,16% theo đợt trước. Mobile bổ sung: 77/77 = 100%, 0 bỏ qua; phân tích tĩnh không có vấn đề. Các tỷ lệ chỉ áp dụng cho suite đã chạy, chưa chứng minh toàn bộ chức năng hoặc thiết bị. |
| Tốc độ | 10 mẫu tuần tự/API, 1 client local; loại warm-up; p95 lấy hạng ceil(0,95 × n). Không đo checkout/check-in/báo cáo ghi. | Health TB/p95 2,72/3,52 ms; API tour 248,20/260,01 ms. Chỉ API đọc này đạt ngưỡng thử nghiệm. Một API Flash Sale bị 500 do EMAXCONNSESSION (pool_size 15); chưa đạt nghiệm thu tổng thể. |
| Độ chính xác báo cáo | Test scope vendor, kỳ sai và lọc ledger đủ điều kiện. | Các ca hiện có đạt; chưa có bộ số liệu gốc và phép đối chiếu đầy đủ 5 kỳ để báo sai lệch 0%. |
| Bảo mật | RBAC/JWT, ownership, callback giả, số tiền sai, lặp thanh toán/điểm. | Các ca backend thực thi đạt. Không thay thế pentest, HTTPS production hoặc thử đồng thời PostgreSQL. |
| SEO | Lighthouse và kiểm tra khả năng lập chỉ mục trang công khai. | Chưa đo; không công bố điểm SEO hoặc kết luận đạt chuẩn từ việc build thành công. |
| Ổn định | Kết quả suite, build và quan sát đọc API trong đợt kiểm tra. | Backend suite và Web build đạt; frontend còn 7 test fail; 1 API live trả 500 do pool kết nối. Chưa có kiểm thử tải kéo dài/thiết bị. |
| Khả năng sử dụng | Người dùng thử, số thao tác, tình huống mất mạng/quyền GPS. | Chưa có khảo sát UX hoặc biên bản test thiết bị. Các nhánh kiểm tra trong code chỉ là bằng chứng triển khai, không là số liệu trải nghiệm người dùng. |

## 3.6. Hướng dẫn cài đặt và chạy lại hệ thống
| [ @MEMBER_4 – VIẾT HƯỚNG DẪN CÀI ĐẶT ] Nội dung cần thực hiện: Điền lệnh thật cho từng bước; kiểm tra bằng cách cài lại trên một máy sạch. Không ghi mật khẩu hay khóa bí mật thật vào báo cáo. Sản phẩm cần bàn giao: Bảng 42 hoàn chỉnh; README trong repo khớp nội dung. Ưu tiên: Trung bình \| Phối hợp: @MEMBER_3 \| Hạn: [CẦN BỔ SUNG: tuần] Trạng thái: [CHƯA HOÀN THÀNH] |
| --- |

Bảng 42. Các bước dựng lại hệ thống
| Bước | Nội dung | Ghi chú |
| --- | --- | --- |
| 1 | Chuẩn bị môi trường (Python, Node, Flutter, CSDL) | Phiên bản theo Bảng 36 |
| 2 | Lấy mã nguồn từ kho Git | [CẦN XÁC MINH: đường dẫn repo] |
| 3 | Cấu hình biến môi trường và khóa cổng thanh toán sandbox | Không đưa khóa lên kho mã |
| 4 | Tạo CSDL, chạy migration, nạp dữ liệu mẫu | Mục 3.3 |
| 5 | Chạy backend, Web, Mobile | [CẦN BỔ SUNG DỮ LIỆU: lệnh] |
| 6 | Đăng nhập bằng tài khoản thử theo từng vai trò, chạy các luồng chính | Bảng 40 |

## 3.7. Kết chương
Chương 3 đã trình bày môi trường triển khai, kết quả triển khai theo từng chức năng trên Web và App, dữ liệu thử nghiệm, kết quả kiểm thử và đánh giá theo tiêu chí. [CẦN BỔ SUNG: 1–2 câu tóm tắt số chức năng hoàn thành và tỷ lệ test case đạt]
# CHƯƠNG 4: KẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN
## 4.1. Kết quả đạt được
Trong thời gian thực hiện, đề tài đã đạt được các kết quả sau:
Về mặt lý thuyết, nhóm đã tìm hiểu và vận dụng mô hình thương mại điện tử đa nhà cung cấp, quy trình tích hợp cổng thanh toán, kiến trúc REST với xác thực JWT, mô hình MTV của Django, phát triển giao diện bằng ReactJS và Flutter, kỹ thuật xác minh vị trí bằng GPS và mã QR.
Về mặt thực tiễn, nhóm đã hoàn thành Website (giao diện du khách, cổng nhà cung cấp, trang quản trị) và ứng dụng di động Flutter, dùng chung backend Django REST Framework với cơ sở dữ liệu PostgreSQL. Du khách có thể xem tuyến được phép và cảnh báo, check-in nhiệm vụ xanh bằng mã QR kết hợp GPS, tích điểm đổi voucher, đặt dịch vụ tour trực tiếp theo lịch khởi hành và thanh toán trực tuyến ở môi trường sandbox. Nhà cung cấp quản lý tin đăng, lịch và đơn hàng. Quản trị viên duyệt nhà cung cấp, quản lý tuyến, cảnh báo, nhiệm vụ và xem báo cáo theo ngày, tuần, quý, năm và khoảng thời gian tùy chọn.
Bảng 43. Mức đáp ứng yêu cầu PBL6
| Yêu cầu | Mức đáp ứng | Căn cứ |
| --- | --- | --- |
| Website và ứng dụng di động; Web Admin và End-user | Đạt | Bảng 38 |
| Đăng nhập, phân quyền, kết nối CSDL | Đạt | TC-AUTH |
| Thanh toán điện tử, lịch sử giao dịch | Đạt (sandbox) | TC-PAY |
| Báo cáo ngày, tuần, quý, năm, khoảng thời gian | Đạt | TC-RPT |
| Thống kê hỗ trợ định hướng chiến lược | Đạt | Mục 2.3.6 |
| Chuẩn SEO | Đạt một phần (cơ bản; chưa SSR/Lighthouse) | Mục 2.3.9, Bảng 41 |
| Multi-vendor; giỏ hàng (tùy loại hình) | Đạt phần multi-vendor (đặt tour trực tiếp; chưa gom giỏ hàng đa lượt) | Mục 2.1.4, 2.3.5, 3.4 |
| MVC; tài liệu đặc tả, thiết kế | Đạt | Chương 2 |
| Slides, mã nguồn, quản lý task | Đạt (GitHub, Trello, Jira) | Bảng 3, mục 3.1 |

Về phân tích và thiết kế, báo cáo đã xác định vấn đề từ khảo sát hiện trạng, mô hình hóa tác nhân, Use Case, quy trình nghiệp vụ, yêu cầu chức năng và phi chức năng, kiến trúc, ERD, luồng dữ liệu và các luồng xử lý rủi ro cao (check-in, thanh toán, báo cáo). Đối chiếu với yêu cầu PBL6, sản phẩm đáp ứng đầy đủ các chức năng bắt buộc (đăng nhập và phân quyền, thanh toán điện tử, lịch sử giao dịch, báo cáo theo kỳ), cùng mô hình đa nhà cung cấp, giỏ hàng và trang công khai tối ưu SEO. Qua đồ án, nhóm rút ra ba bài học: phân tích ràng buộc pháp lý trước khi thiết kế chức năng; phối hợp nhiều thành viên trên cùng một kho mã nguồn; và kiểm thử kỹ các luồng có rủi ro cao như thanh toán và check-in.
## 4.2. Hạn chế
- Chưa lấy ý kiến của hướng dẫn viên, đối tác và cơ quan quản lý; chưa đánh giá mức sẵn sàng chi trả của du khách.
- Thanh toán chạy ở môi trường sandbox; chi trả cho vendor chỉ ở mức ghi nhận, không tự động chuyển tiền.
- Chưa có xác nhận bằng văn bản của Ban Quản lý bán đảo Sơn Trà về phạm vi tuyến và hoạt động; chưa thử nghiệm thực địa.
- GPS/checkpoint chỉ chứng minh người dùng đã tiếp cận khu vực nhiệm vụ, không phải bằng chứng tuyệt đối về hành vi.
- Chưa đo hiệu năng và chưa kiểm thử tải; các ngưỡng thời gian phản hồi và điểm Lighthouse SEO ở Bảng 21 (NFR-01, NFR-07) mới là mục tiêu.
## 4.3. Hướng phát triển
Lộ trình phát triển (Bảng 44) theo nguyên tắc "tuân thủ trước, mở rộng sau": mỗi giai đoạn chỉ bắt đầu khi đạt điều kiện chuyển giai đoạn. Chu trình cải tiến được minh họa ở Hình 33. Các nội dung dưới đây là định hướng, không phải chức năng đã hoàn thành.
Bảng 44. Lộ trình phát triển dự kiến và điều kiện chuyển giai đoạn
| Giai đoạn | Thời gian dự kiến | Nội dung chính | Điều kiện chuyển giai đoạn |
| --- | --- | --- | --- |
| 0. Kiểm chứng và tuân thủ | 11–12/2026 | Làm việc với BQL; thiết kế lại wireframe theo danh mục tuyến | Có ý kiến xác nhận của BQL về phạm vi |
| 1. MVP và pilot | Quý I–II/2027 | Safe Trekking; Green Quest quy mô nhỏ; 2–5 đối tác tài trợ | Đạt KPI tối thiểu (Phụ lục A); không vi phạm quy định |
| 2. Mở rộng đối tác | Quý III–IV/2027 | Thêm đối tác voucher; đặt trải nghiệm với đơn vị đủ điều kiện nếu được đồng ý | Đối tác tiếp tục tài trợ; có thỏa thuận với BQL |
| 3. Marketplace và dữ liệu tổng hợp | Từ 2028 | Eco Marketplace; dữ liệu tổng hợp ẩn danh cho cơ quan quản lý; nhân rộng sang khu bảo tồn khác | Kết quả giai đoạn 2 và nguồn lực ổn định |


Hình 33. Chu trình thử nghiệm – đo lường – cải tiến – mở rộng có điều kiện (nguồn: nhóm thiết kế)
Về kỹ thuật, các hướng ưu tiên gồm: cảnh báo thời gian thực và đồng bộ ngoại tuyến; chống giả vị trí tốt hơn; tích hợp dữ liệu thời tiết; mở rộng phân tích dữ liệu (xu hướng, dự báo lượng khách) khi đã tích lũy đủ dữ liệu; và tách dần module có tải cao nếu quy mô tăng.
TÀI LIỆU THAM KHẢO
[1] Quốc hội nước CHXHCN Việt Nam, Luật Du lịch, Luật số 09/2017/QH14, 2017.
[2] Quốc hội nước CHXHCN Việt Nam, Luật Bảo vệ dữ liệu cá nhân, Luật số 91/2025/QH15, ban hành 26/6/2025, hiệu lực từ 01/01/2026.
[3] Chính phủ, Nghị định số 356/2025/NĐ-CP quy định chi tiết một số điều của Luật Bảo vệ dữ liệu cá nhân, hiệu lực từ 01/01/2026 (thay thế Nghị định 13/2023/NĐ-CP).
[4] Tiền Phong, "Cảnh báo việc trekking tự phát ở rừng đặc dụng Sơn Trà," 10/09/2026. [Online]. Available: https://tienphong.vn/canh-bao-tour-trekking-tu-phat-o-rung-dac-dung-son-tra-post1875257.tpo. [Accessed: Nov. 27, 2026].
[5] Báo Văn hóa, "Khuyến cáo không tham gia tour trekking trái phép tại Sơn Trà," 2026. [Online]. Available: https://baovanhoa.vn/du-lich/khuyen-cao-khong-tham-gia-tour-trekking-trai-phep-tai-son-tra-263932.html. [Accessed: Nov. 27, 2026].
[6] Tiền Phong, "Vụ 3 cô gái bị sóng cuốn mất tích: Đã cấm trekking tự phát xuống Mũi Nghê từ lâu," 08/2026. [Online]. Available: https://tienphong.vn/post-1866264.html. [Accessed: Nov. 27, 2026].
[7] Znews, "Được phép tham quan bán đảo Sơn Trà trở lại từ hôm nay," 2025. [Online]. Available: https://znews.vn/duoc-phep-tham-quan-ban-dao-son-tra-tro-lai-tu-hom-nay-post1585589.html. [Accessed: Nov. 27, 2026].
[8] Báo Văn hóa, "Các tuyến tham quan, dã ngoại ở bán đảo Sơn Trà hút khách," 2025. [Online]. Available: https://baovanhoa.vn/du-lich/cac-tuyen-tham-quan-da-ngoai-o-ban-dao-son-tra-hut-khach-172316.html. [Accessed: Nov. 27, 2026].
[9] VietnamPlus, "Đà Nẵng: Mở lại các tuyến du lịch ở bán đảo Sơn Trà sau gần 3 năm tạm dừng," 16/09/2025. [Online]. Available: https://www.vietnamplus.vn/da-nang-mo-lai-cac-tuyen-du-lich-o-ban-dao-son-tra-sau-gan-3-nam-tam-dung-post1062115.vnp. [Accessed: Nov. 27, 2026].
[10] VnExpress International, "Da Nang stops sightseeing in Son Tra peninsula as monsoon begin," 09/10/2026. [Online]. Available: https://e.vnexpress.net/news/travel/places/da-nang-stops-sightseeing-in-son-tra-peninsula-as-monsoon-begin-5130445.html. [Accessed: Nov. 27, 2026].
[11] Báo Văn hóa, "Bán đảo Sơn Trà đón khách trở lại từ ngày 14.10," 14/10/2026. [Online]. Available: https://baovanhoa.vn/du-lich/ban-dao-son-tra-don-khach-tro-lai-tu-ngay-1410-274401.html. [Accessed: Nov. 27, 2026].
[12] VnEconomy, "Du lịch xứng danh ngành kinh tế mũi nhọn của Đà Nẵng," 2026. [Online]. Available: https://vneconomy.vn/du-lich-xung-danh-nganh-kinh-te-mui-nhon-cua-da-nang.htm. [Accessed: Nov. 27, 2026].
[13] Znews, "Đà Nẵng chấn chỉnh lều trại tự phát quanh bán đảo Sơn Trà," 2026. [Online]. Available: https://znews.vn/da-nang-chan-chinh-leu-trai-tu-phat-quanh-ban-dao-son-tra-post1655508.html. [Accessed: Nov. 27, 2026].
[14] Danang FantastiCity, "Ra mắt ứng dụng khám phá du lịch Đà Nẵng trên thiết bị di động Danang FantastiCity Ver 1.0." [Online]. Available: https://danangfantasticity.com/kham-pha/ra-mat-ung-dung-kham-pha-du-lich-da-nang-tren-thiet-bi-di-dong-danang-fantasticity-ver-1-0.html. [Accessed: Nov. 12, 2026].
[15] Danang FantastiCity, "Press release: Launching chatbot application in tourism industry." [Online]. Available: https://danangfantasticity.com/en/news/press-release-launching-chatbot-application-tourism-industry.html. [Accessed: Nov. 12, 2026].
[16] AllTrails, "AllTrails: Hike, Run & Walk," Apple App Store. [Online]. Available: https://apps.apple.com/ie/app/id405075943?l=en-gb. [Accessed: Nov. 12, 2026].
[17] Trường Đại học Bách khoa, Khoa Công nghệ thông tin, "Kế hoạch triển khai PBL6 – Đồ án chuyên ngành Hệ thống thông tin, năm học 2026–2027," tài liệu nội bộ, 2026.
[18] R. T. Fielding, "Architectural styles and the design of network-based software architectures," Ph.D. dissertation, Univ. California, Irvine, CA, USA, 2000.
[19] Django Software Foundation, "Django documentation." [Online]. Available: https://docs.djangoproject.com. [Accessed: Nov. 12, 2026].
[20] [CẦN BỔ SUNG DỮ LIỆU: tài liệu kỹ thuật của các cổng thanh toán nhóm dùng (VNPay, Stripe...), kèm phiên bản và ngày truy cập]
[21] OWASP Foundation, "OWASP Top Ten." [Online]. Available: https://owasp.org/www-project-top-ten/. [Accessed: Nov. 12, 2026].
[22] Meta Platforms, "React documentation." [Online]. Available: https://react.dev. [Accessed: Nov. 12, 2026].
[23] Google, "Flutter documentation." [Online]. Available: https://docs.flutter.dev. [Accessed: Nov. 12, 2026].
[24] The Open Group, "The TOGAF Standard." [Online]. Available: https://www.opengroup.org/togaf. [Accessed: Nov. 12, 2026].
[25] M. Jones, J. Bradley, N. Sakimura, "JSON Web Token (JWT)," RFC 7519, IETF, May 2015.
[26] Encode OSS, "Django REST framework." [Online]. Available: https://www.django-rest-framework.org. [Accessed: Nov. 27, 2026].
[27] ISO/IEC 18004:2015, "Information technology – Automatic identification and data capture techniques – QR Code bar code symbology specification," 2015.
[28] Stripe, "Stripe documentation." [Online]. Available: https://docs.stripe.com. [CẦN BỔ SUNG: ngày truy cập; xóa nếu không dùng Stripe]
[29] Vercel, "Next.js documentation." [Online]. Available: https://nextjs.org/docs. [CẦN XÁC MINH: chỉ giữ nếu nhóm dùng Next.js]
[30] R. W. Sinnott, "Virtues of the Haversine," Sky and Telescope, vol. 68, no. 2, p. 159, 1984.
[31] Quốc hội nước CHXHCN Việt Nam, Luật Thương mại điện tử, Luật số 122/2025/QH15, thông qua ngày 10/12/2025, hiệu lực từ 01/7/2026.
[32] Chính phủ, Nghị định số 248/2026/NĐ-CP ngày 30/6/2026 quy định chi tiết một số điều của Luật Thương mại điện tử, hiệu lực từ 01/7/2026.
PHỤ LỤC
Phụ lục A. KPI dự kiến cho giai đoạn pilot
Bảng A.1 tổng hợp các chỉ số dự kiến cho giai đoạn pilot. Các ngưỡng là mục tiêu thử nghiệm, không phải dự báo. Dòng "Sẵn sàng chi trả" không được dùng vì chưa có số liệu kiểm chứng.
Bảng A.1. KPI thử nghiệm
| KPI | Công thức / cách đo | Tối thiểu | Kỳ vọng |
| --- | --- | --- | --- |
| Người dùng tiếp cận (H1) | Số người đăng ký/sử dụng trong pilot (log hệ thống) | 100 | 300 |
| Dùng thông tin trước hành trình (H1) | Người xem trang tuyến/cảnh báo trước hành trình ÷ người dùng | 50% | 70% |
| Nhiệm vụ hoàn thành hợp lệ (H2) | Số nhiệm vụ hoàn thành và được xác nhận | 50 | 150 |
| Tỷ lệ hoàn thành nhiệm vụ (H2) | Hoàn thành ÷ bắt đầu | 50% | 60% |
| Tỷ lệ quay lại (H2) | Người quay lại trong 2–4 tuần ÷ người dùng lần đầu (≥ 100 người) | 15% | 25% |
| Mức hài lòng (H1, H2) | Phản hồi tích cực ÷ tổng phản hồi (≥ 50) | 70% | 80% |
| Đối tác tham gia (H3) | Số đối tác ký thỏa thuận thử nghiệm | 2 | 3–5 |
| Sẵn sàng chi trả (H3) | Giao dịch thực tế phát sinh (chỉ khi được phép) | ≥ 1 | Cần kiểm chứng |
| Tuân thủ (H4) | Tuyến/hoạt động có xác nhận của BQL ÷ tổng số đăng tải | 100% | 100% |
| Đồng ý dữ liệu | Người dùng có đồng ý hợp lệ trước khi thu GPS ÷ tổng | 100% | 100% |
| Khối lượng rác thu gom | Ghi nhận kg/lượt theo hoạt động thực tế | Baseline | Không áp dụng |

Phụ lục B. Ma trận truy vết yêu cầu
| [ @MEMBER_5 – HOÀN THIỆN MA TRẬN TRUY VẾT ] Nội dung cần thực hiện: Điền đầy đủ cột Test case sau khi Bảng 40 được mở rộng; mỗi yêu cầu bắt buộc phải có ít nhất 1 TC đạt. Sản phẩm cần bàn giao: Bảng B.1 đầy đủ, dùng khi bảo vệ để chứng minh đáp ứng PBL6. Ưu tiên: Trung bình \| Hạn: [CẦN BỔ SUNG: tuần] Trạng thái: [CHƯA HOÀN THÀNH] |
| --- |

Bảng B.1. Truy vết từ yêu cầu PBL6 đến chức năng, Use Case và test case
| Yêu cầu PBL6 | FR | UC | Test case | Kết quả |
| --- | --- | --- | --- | --- |
| Login & phân quyền | FR-01,02,03 | UC01,16 | AUTH-01..04; PROFILE-01; ADMIN-01 | Backend đạt các ca có sẵn; FR-02 đầy đủ và UI E2E chưa nghiệm thu. |
| Thanh toán điện tử | FR-17 | UC08 | PAY-01..05 | Có VNPay/PayOS/PayPal, test mock đạt; Stripe chưa có, giao dịch Sandbox E2E chưa được chứng minh. |
| Lịch sử giao dịch | FR-18 | UC09 | PAY-01,05; AUTH-03 | Test lịch sử và ownership đạt; snapshot phát triển chỉ có giao dịch pending. |
| Báo cáo theo kỳ | FR-20, FR-21 | UC15 | RPT-01..03 | Đạt scope/lọc ledger; chưa nghiệm thu đủ 5 loại kỳ và file xuất trên dữ liệu chuẩn. |
| Multi-vendor | FR-13, FR-14 | UC11, UC14 | TC-VEN-01, TC-AUTH-03 | Các ca backend đạt; 5 test form Web chưa đạt do thiếu DOM. |
| SEO | FR-15 | UC02, UC07 | TRK-01; SEO-01; BUILD-01 | Có API tour và build; SEO chưa đo, không đánh dấu đạt toàn bộ FR-15. |
| Đặt chỗ và giỏ hàng | FR-16 | UC07 | BOOK-01..03 | Đặt chỗ/sức chứa/giá đạt test; giỏ hàng nhiều lượt đặt chưa xác minh. |
| Nhiệm vụ và ghi điểm | FR-08,09,11 | UC04,05,06 | QUEST-01..04; PRV-01 | Đạt phần backend đã thử; QR camera, đổi phiên bản tỷ lệ E2E chưa được xác minh. |
| Đổi voucher | FR-12 | UC06,16 | QUEST-05 | Đạt test khóa bản ghi/hết suất; chưa có ca đổi voucher thiếu điểm và chưa có voucher dữ liệu phát triển. |
| Tuyến và cảnh báo | FR-04,05 | UC02,03,13 | TRK-01; ADMIN-01 | Có API, lịch và test quyền; chưa chứng minh danh mục pháp lý/thông báo đẩy trên thiết bị. |
| Website và App | Các FR có trên hai nền tảng | Các UC liên quan | WEB-01; BUILD-01; INT-01 | Web build đạt; component còn lỗi harness; Mobile và đồng bộ hai thiết bị chưa chạy trong đợt kiểm tra. |
| Riêng tư, điều kiện dùng GPS | FR-02; NFR-04,10 | UC01,03,05 | PRV-01; PROFILE-01 | Có test consent/thời điểm backend; chưa nghiệm thu xóa dữ liệu, pin và quyền GPS trên thiết bị. |

Phụ lục C. Wireframe ứng dụng di động

Hình C.1. Wireframe Mobile – Onboarding, đăng nhập, đăng ký (nguồn: Figma của nhóm)

Hình C.2. Wireframe Mobile – Trail Detail, Green Quest, Quest Verification, Marketplace & Rewards (nguồn: Figma của nhóm)

Hình C.3. Wireframe Mobile – Cộng đồng và Hồ sơ (nguồn: Figma của nhóm)

PHẦN C – BẢNG PHÂN CÔNG TỔNG HỢP
Phần B (các hộp nhiệm vụ) đã được gắn trực tiếp tại từng chương, mục của Phần A. Bảng C.1 tổng hợp toàn bộ để theo dõi tiến độ; mỗi mục chỉ có một người chịu trách nhiệm chính, người phối hợp chỉ hỗ trợ. Khối lượng ước tính theo số mục và mức độ phụ thuộc vào sản phẩm thật, đã cân đối tương đối giữa 5 thành viên.
Bảng C.1. Phân công tổng hợp theo thành viên
| Tag | Chương, mục phụ trách | Nhiệm vụ | Sản phẩm đầu ra | Ưu tiên | Trạng thái |
| --- | --- | --- | --- | --- | --- |
| @MEMBER_1 | Chương 0; mục 1.1, 1.7; 2.1.1–2.1.5; 2.2.4; Chương 4; Tài liệu tham khảo; Phụ lục C | Viết Chương 0; viết mục lý thuyết TMĐT multi-vendor, kết chương 1; kiểm chứng số liệu, xử lý mâu thuẫn khảo sát; chủ trì quyết định mô hình TMĐT; rà FR; viết kết luận; chuẩn hóa tài liệu tham khảo | Chương 0, 4 và mục 2.1 hoàn chỉnh; bảng yêu cầu chức năng chốt; danh mục TLTK chuẩn IEEE; bộ câu hỏi khảo sát | Cao | [CHƯA HOÀN THÀNH] |
| @MEMBER_2 | 1.5, 1.6; 2.2.3 (Green Quest); 2.3.2; 2.3.5 (check-in); 2.3.8 (Mobile); ảnh App ở 3.2 | Viết lý thuyết Flutter, GPS/geofence/QR; đối chiếu quy trình Green Quest và luồng check-in với app Flutter; điền tham số GPS/QR, thiết bị, chi phí; ảnh Mobile thật | Thuyết minh 2.4.1, 3.5.1; Bảng 25, 26; Hình 22 thật | Cao | [CHƯA HOÀN THÀNH] |
| @MEMBER_3 | 1.2, 1.3; 2.2.6; 2.3.1; 2.3.3; 2.3.4; 2.3.5 (thanh toán); 2.3.7; TLTK [20] | Viết lý thuyết REST/JWT/MVC, Django; xác nhận kiến trúc, module; thay ERD đề xuất bằng ERD thật; đối chiếu quy tắc nghiệp vụ với mã; xác nhận cổng thanh toán; xuất danh sách API | Hình 9, 10 thật; Bảng 22, 23, 27, 28, 32 hoàn chỉnh; script CSDL; link Swagger | Cao | [CHƯA HOÀN THÀNH] |
| @MEMBER_4 | 1.4; 2.2.3 (đặt dịch vụ); 2.3.6; 2.3.8 (Web); 2.3.9; 3.1; 3.6; ảnh Web ở 3.2; Slides | Viết lý thuyết ReactJS và SEO cho SPA; đối chiếu quy trình vendor/đặt chỗ; hoàn thiện báo cáo & dashboard; ảnh Web End-user/Admin/Vendor; kiểm tra bảo mật, SEO; phiên bản công cụ; hướng dẫn cài đặt | Ảnh 5 loại báo cáo; Bảng 30–35, 36, 42; kết quả Lighthouse; README | Cao | [CHƯA HOÀN THÀNH] |
| @MEMBER_5 | 2.1.6; 2.2.1; 2.2.2; 2.2.5; 3.2 (gom minh chứng); 3.3–3.5; Phụ lục B; Phần E | Rà tác nhân, Use Case, viết thêm đặc tả UC; chốt NFR đo được; dữ liệu mẫu, điều kiện thử; chạy test case; tổng hợp đánh giá; ma trận truy vết; chạy checklist nghiệm thu | Bảng 12–21; 6 đặc tả UC; Bảng 39–41 có kết quả thật; Bảng B.1; checklist Phần E đã tick | Cao | [CHƯA HOÀN THÀNH] |
| @ALL | Mục 2.1.4 (quyết định); toàn báo cáo | Họp chốt mô hình TMĐT; mỗi người đọc chéo 1 chương của người khác | Biên bản quyết định; nhận xét đọc chéo | Cao | [CHƯA HOÀN THÀNH] |

Bảng C.2. Nhiệm vụ rà soát tính thống nhất toàn báo cáo (người chịu trách nhiệm: @MEMBER_1)
| Hạng mục rà soát | Nội dung | Trạng thái |
| --- | --- | --- |
| Thuật ngữ | Thống nhất: "Green Quest/nhiệm vụ xanh", "nhà cung cấp/vendor", "Ban Quản lý (BQL)", "tuyến được phép", tên module | [CHƯA HOÀN THÀNH] |
| Số hiệu bảng, hình | Đánh số theo chương, liên tục; mọi bảng/hình đều được nhắc trong văn bản; cập nhật danh mục | [CHƯA HOÀN THÀNH] |
| Số liệu | Một số liệu chỉ có một giá trị trong toàn báo cáo (ví dụ n = 44 / 50; ngày khảo sát) | [CHƯA HOÀN THÀNH] |
| Phạm vi | Mọi chương phản ánh cùng một phương án TMĐT (mục 2.1.4) | [CHƯA HOÀN THÀNH] |
| Liên kết chương | Câu dẫn đầu mỗi chương nối với chương trước; mỗi chương có Kết chương; Chương 4 trả lời mục đích ở 0.2 | [CHƯA HOÀN THÀNH] |
| Trạng thái chức năng | Không có chức năng nào ghi "Đã hoàn thành" mà thiếu minh chứng ở 4.4 | [CHƯA HOÀN THÀNH] |
| Bản nộp | Xóa trang hướng dẫn, các hộp tag, Phần C–E; xóa nhãn [CẦN ...] đã xử lý; cập nhật mục lục | [CHƯA HOÀN THÀNH] |

PHẦN D – DANH SÁCH CÁC NỘI DUNG CÒN THIẾU
Danh sách được lập khi đối chiếu báo cáo cũ (DOCX) với PDF 1 (yêu cầu PBL6) và PDF 2 (hồ sơ dự án). Mỗi dòng có người chịu trách nhiệm; khi xử lý xong, ghi "ĐÃ XỬ LÝ – ngày" ở cột cuối.
D.1. Yêu cầu PBL6 chưa được đáp ứng hoặc chưa có minh chứng
| STT | Yêu cầu | Hiện trạng | Vị trí | Phụ trách | Trạng thái |
| --- | --- | --- | --- | --- | --- |
| 1 | Slides, mã nguồn (repo) | Chưa có đường dẫn, chưa có slides | Bảng 3 | @MEMBER_1, @MEMBER_3 | [CHƯA] |
| 2 | Thanh toán điện tử (≥1 cổng VN) | Chỉ có thiết kế; chưa xác nhận cổng đã tích hợp | 2.3.5, 3.2 | @MEMBER_3 | [CHƯA] |
| 3 | Lịch sử giao dịch | Chưa có ảnh/minh chứng | 3.2 | @MEMBER_4 | [CHƯA] |
| 4 | Báo cáo ngày/tuần/quý/năm/khoảng | Chưa có ảnh từng loại báo cáo | 2.3.6, 3.2 | @MEMBER_4 | [CHƯA] |
| 5 | Web Admin và Web End-user | Chưa có ảnh Web Admin, cổng Vendor | 2.3.8 | @MEMBER_4 | [CHƯA] |
| 6 | Multi-vendor | Mâu thuẫn với ràng buộc pháp lý PDF 2; chưa chốt phương án | 2.1.4 | @MEMBER_1, @ALL | [CHƯA] |
| 7 | Chuẩn SEO | Chưa có kết quả kiểm tra | 2.3.9, 3.5 | @MEMBER_4 | [CHƯA] |
| 8 | Front-end tối thiểu Bootstrap | Chưa xác nhận thư viện UI | 3.1 | @MEMBER_4 | [CHƯA] |
| 9 | Quản lý mã nguồn, task | Chưa có minh chứng commit, bảng task | 3.1 | @MEMBER_4 | [CHƯA] |
| 10 | Đề tài được GVHD thông qua | Chưa ghi tên GVHD, lớp HP | Bìa, 0.1 | @MEMBER_1 | [CHƯA] |

D.2. Dữ liệu cần thu thập
| STT | Dữ liệu | Dùng ở | Phụ trách | Trạng thái |
| --- | --- | --- | --- | --- |
| 1 | File dữ liệu khảo sát gốc, bộ câu hỏi; xác định ngày thu thập đúng | 2.1.3, Phụ lục C | @MEMBER_1 | [CHƯA] |
| 2 | URL, ngày truy cập các bài báo [4]–[13] | TLTK | @MEMBER_1 | [CHƯA] |
| 3 | Tham số nghiệp vụ: bán kính GPS, hiệu lực mã QR, thời gian giữ chỗ, tỷ lệ quy đổi, giới hạn điểm/ngày | 2.2.6, 2.3.2, 3.1 | @MEMBER_2, @MEMBER_3 | [CHƯA] |
| 4 | Phiên bản công cụ, framework | 3.1 | @MEMBER_4 | [CHƯA] |
| 5 | Schema CSDL thật (migration/script) | 2.3.3 | @MEMBER_3 | [CHƯA] |
| 6 | Danh sách API thật (Swagger) | 2.3.7 | @MEMBER_3 | [CHƯA] |
| 7 | Dữ liệu mẫu đã nạp (số lượng từng loại) | 3.3 | @MEMBER_5 | [CHƯA] |
| 8 | Kết quả chạy test case, thời gian phản hồi API, điểm Lighthouse | 3.4, 3.5 | @MEMBER_5, @MEMBER_4 | [CHƯA] |
| 9 | Chi phí thực tế (hosting, tên miền, QR, sandbox) | 2.3.2 | @MEMBER_2 | [CHƯA] |
| 10 | Ít nhất một nền tảng đặt tour/trải nghiệm để so sánh | 2.1.2 | @MEMBER_1 | [CHƯA] |

D.3. Bảng, sơ đồ chưa hoàn thiện
| STT | Bảng / Hình | Việc cần làm | Phụ trách | Trạng thái |
| --- | --- | --- | --- | --- |
| 1 | Hình 9, 10 ERD | Đang là ERD đề xuất; thay bằng ERD từ CSDL thật | @MEMBER_3 | [CHƯA] |
| 2 | Hình 18–22 giao diện | Đang là Figma/wireframe; thay bằng ảnh sản phẩm thật nếu có | @MEMBER_4, @MEMBER_2 | [CHƯA] |
| 3 | Ảnh Web Admin, cổng Vendor | Chưa có – cần bổ sung | @MEMBER_4 | [CHƯA] |
| 4 | Đặc tả UC01, UC07, UC14 | Chưa viết | @MEMBER_5 | [CHƯA] |
| 5 | Hình 4 Use Case | Vẽ lại bằng công cụ UML nếu GVHD yêu cầu | @MEMBER_5 | [CHƯA] |
| 6 | Bảng 26 chi phí | Toàn bộ ô trống | @MEMBER_2 | [CHƯA] |
| 7 | Bảng 39–41 | Chưa có dữ liệu thật | @MEMBER_5 | [CHƯA] |
| 8 | Hình 4.x minh chứng chức năng | Chưa có | @MEMBER_5 (gom) | [CHƯA] |

D.4. Nội dung cần kiểm chứng (mâu thuẫn hoặc rủi ro sai)
| STT | Nội dung | Phát hiện | Phụ trách | Trạng thái |
| --- | --- | --- | --- | --- |
| 1 | Thời gian khảo sát | DOCX: 01–03/11/2026; PDF 2: 05–06/11/2026 | @MEMBER_1 | [CHƯA] |
| 2 | Tham gia hoạt động môi trường | PDF 2: 44/50 từng tham gia và 16/50 chưa từng – tổng 60 > 50 | @MEMBER_1 | [CHƯA] |
| 3 | Phản hồi dưới 18 tuổi | 2 phản hồi 12–17 tuổi; câu S2 trống – cần quyết định loại/giữ | @MEMBER_1 | [CHƯA] |
| 4 | KPI "Sẵn sàng chi trả" | PDF 2 dẫn 79% từ khảo sát V2 dù tuyên bố không dùng lại V2 – đã bỏ ở Phụ lục A | @MEMBER_1 | [CHƯA] |
| 5 | Tham chiếu chéo trong PDF 2 | PDF 2 dẫn "Bảng 7 (Mục VI.1.3)" cho giả thuyết, "Bảng 5" cho rủi ro, "Bảng 8" cho KPI – số bảng thực tế lệch 1 | @MEMBER_1 | [CHƯA] |
| 6 | Nguồn số liệu quý I/2026 | PDF 2 dẫn [12][13]; [13] là bài về lều trại | @MEMBER_1 | [CHƯA] |
| 7 | Căn cứ dữ liệu cá nhân | DOCX dẫn NĐ 13/2023 (đã được thay bằng NĐ 356/2025 theo PDF 2) – đã cập nhật | @MEMBER_4 | [CHƯA] |
| 8 | Chatbot/Trợ lý Reloop | Có trong wireframe và vai trò thành viên, DOCX ghi "không dùng ML" – cần xác nhận | @MEMBER_3 | [CHƯA] |
| 9 | Nền tảng triển khai MVP | PDF 2 chọn web app/PWA cho pilot; PBL6 yêu cầu có App mobile – báo cáo giữ Flutter, cần xác nhận | @MEMBER_2 | [CHƯA] |
| 10 | Web Admin dùng React hay Django Admin | Chưa rõ | @MEMBER_3 | [CHƯA] |
| 11 | Tên đề tài | Tên hiện tại nhấn mạnh "trekking" trong khi BQL đang cấm trekking tự phát – cân nhắc nhấn mạnh "tham quan an toàn, có trách nhiệm" (hỏi GVHD) | @MEMBER_1 | [CHƯA] |

D.5. Thay đổi khi chuyển sang mẫu báo cáo thầy gửi (BaoCao_DoAn_HTTT.docx)
| STT | Thay đổi | Ghi chú cho nhóm |
| --- | --- | --- |
| 1 | Thêm Chương 0 – Mở đầu (tổng quan, mục đích, phương pháp, yêu cầu đề tài, nội dung báo cáo, phân công) | Bảng phân công chuyển từ trang đầu vào mục 0.6; trang Tóm tắt riêng được bỏ, nội dung gộp vào 0.1 |
| 2 | Thêm Chương 1 – Cơ sở lý thuyết (mới hoàn toàn) | Đã viết khung và nội dung định hướng; mỗi mục có tag người viết, cần bổ sung trích dẫn |
| 3 | Gộp phần giới thiệu bài toán, phân tích và thiết kế cũ vào Chương 2 (2.1 Tổng quan hệ thống, 2.2 Phân tích, 2.3 Thiết kế, 2.4 Kết chương) | Nội dung giữ nguyên, chỉ đổi vị trí và số mục |
| 4 | Chương 3 – Triển khai và đánh giá: thêm mục 3.2 trình bày kết quả theo từng chức năng, mỗi chức năng một cặp ảnh Web + App như mẫu | Khung ảnh đang để trống; @MEMBER_2 (App), @MEMBER_4 (Web) chụp ảnh, @MEMBER_5 gom |
| 5 | Chương 4 – Kết luận: đổi tên mục 4.1 thành "Kết quả đạt được", tách về lý thuyết và thực tiễn | – |
| 6 | Hình và bảng đánh số liên tục toàn báo cáo (Hình 1, Bảng 1...) như mẫu; nhãn "Hình N." in đậm | Bảng phụ lục giữ ký hiệu A.1, B.1, D.1 |
| 7 | Header "Đồ án chuyên ngành Hệ thống thông tin", footer tên thành viên + số trang như mẫu; bìa theo mẫu (khung, logo Khoa, thông tin liên hệ) | Logo và khung bìa lấy từ file mẫu |
| 8 | Giữ khác mẫu: khổ A4 (mẫu dùng Letter), lề 3–2–2–2 cm, giãn dòng 1,3, chú thích bảng đặt phía trên bảng | Nếu thầy yêu cầu đúng mẫu: Layout → Size → Letter; lề 2,54 cm; giãn dòng Single; chuyển chú thích bảng xuống dưới |

PHẦN E – CHECKLIST NGHIỆM THU BÁO CÁO
Người kiểm tra chính: @MEMBER_5; @MEMBER_1 duyệt lần cuối. Đánh dấu ☒ (hoặc ✔) vào cột "Đạt" khi tiêu chí thỏa mãn. Chỉ nộp khi toàn bộ mục E.1 đạt.
E.1. Mức độ đáp ứng PDF 1 (yêu cầu PBL6)
| STT | Tiêu chí kiểm tra | Người kiểm | Đạt |
| --- | --- | --- | --- |
| 1 | Có đủ báo cáo, slides, mã nguồn (đường dẫn repo trong báo cáo) | @MEMBER_5 | ☐ |
| 2 | Có Website (Web Admin + Web End-user) và App di động chạy được | @MEMBER_5 | ☐ |
| 3 | Có đăng nhập, phân quyền, kết nối CSDL – có test case đạt | @MEMBER_5 | ☐ |
| 4 | Tích hợp ít nhất một cổng thanh toán Việt Nam; có giao dịch sandbox minh chứng | @MEMBER_5 | ☐ |
| 5 | Có lịch sử giao dịch | @MEMBER_5 | ☐ |
| 6 | Có đủ 5 loại báo cáo: ngày, tuần, quý, năm, từ ngày đến ngày | @MEMBER_5 | ☐ |
| 7 | Có chức năng thống kê, phân tích hỗ trợ định hướng chiến lược | @MEMBER_5 | ☐ |
| 8 | Front-end tối thiểu Bootstrap hoặc React/Vue/Angular; áp dụng MVC (có giải thích) | @MEMBER_5 | ☐ |
| 9 | Website có các biện pháp SEO và kết quả kiểm tra | @MEMBER_5 | ☐ |
| 10 | Phương án multi-vendor hoặc lý do chọn single-vendor được nêu rõ | @MEMBER_5 | ☐ |
| 11 | Có tài liệu đặc tả, thiết kế; có minh chứng quản lý mã nguồn, task | @MEMBER_5 | ☐ |

E.2. Nội dung từng chương
| STT | Tiêu chí kiểm tra | Người kiểm | Đạt |
| --- | --- | --- | --- |
| 1 | Chương 0: tổng quan có nguồn; mục đích đo được; phương pháp; đối chiếu PBL6; bảng phân công | @MEMBER_5 | ☐ |
| 2 | Chương 1: lý thuyết đủ cho mọi công nghệ dùng trong hệ thống, có trích dẫn; không chép nguyên văn nguồn | @MEMBER_5 | ☐ |
| 3 | Chương 2 (phân tích): khảo sát, vấn đề, phạm vi, tác nhân, Use Case, đặc tả ≥ 6 UC, BPMN, FR, NFR, quy tắc nghiệp vụ | @MEMBER_1 | ☐ |
| 4 | Chương 2 (thiết kế): kiến trúc, ERD thật, DFD, sequence, API, giao diện, bảo mật, SEO khớp sản phẩm | @MEMBER_1 | ☐ |
| 5 | Chương 3: mỗi chức năng có ảnh Web và App thật; test case có kết quả thực tế | @MEMBER_1 | ☐ |
| 6 | Chương 4: kết quả đạt được trả lời mục đích ở 0.2; hạn chế trung thực; hướng phát triển là định hướng | @MEMBER_5 | ☐ |
| 7 | Không còn nhãn [CẦN ...] trong bản nộp | @MEMBER_1 | ☐ |

E.3. Bảng biểu và sơ đồ
| STT | Tiêu chí kiểm tra | Người kiểm | Đạt |
| --- | --- | --- | --- |
| 1 | Mọi bảng có số hiệu và tên ở phía trên; mọi hình có số hiệu và tên ở phía dưới | @MEMBER_5 | ☐ |
| 2 | Đánh số theo chương, liên tục, không trùng; danh mục bảng, hình đã cập nhật | @MEMBER_5 | ☐ |
| 3 | Mọi bảng, hình được nhắc tới và thuyết minh trong văn bản | @MEMBER_5 | ☐ |
| 4 | Sơ đồ đọc rõ khi in A4; ghi nguồn (nhóm thiết kế / Figma / tài liệu) | @MEMBER_5 | ☐ |
| 5 | ERD, Use Case, Sequence khớp mã nguồn thực tế | @MEMBER_3 | ☐ |

E.4. Tính logic và chính xác
| STT | Tiêu chí kiểm tra | Người kiểm | Đạt |
| --- | --- | --- | --- |
| 1 | Không có số liệu bịa; mọi số liệu có nguồn hoặc là kết quả đo của nhóm | @MEMBER_1 | ☐ |
| 2 | Một số liệu chỉ có một giá trị trong toàn báo cáo | @MEMBER_1 | ☐ |
| 3 | Không trình bày nội dung đề xuất như kết quả đã triển khai | @MEMBER_1 | ☐ |
| 4 | Thuật ngữ thống nhất; các chương có liên kết | @MEMBER_1 | ☐ |
| 5 | Căn cứ pháp lý cập nhật (Luật 91/2025/QH15, NĐ 356/2025/NĐ-CP) | @MEMBER_4 | ☐ |
| 6 | Mọi trích dẫn [n] có trong danh mục tài liệu tham khảo và ngược lại | @MEMBER_1 | ☐ |

E.5. Hình thức trình bày
| STT | Tiêu chí kiểm tra | Người kiểm | Đạt |
| --- | --- | --- | --- |
| 1 | Khổ A4; lề trái 3 cm, phải 2 cm, trên/dưới 2 cm; Times New Roman 13; giãn dòng 1,3 | @MEMBER_5 | ☐ |
| 2 | Tiêu đề chương, mục phân cấp rõ; mỗi chương bắt đầu trang mới | @MEMBER_5 | ☐ |
| 3 | Có trang bìa đủ thông tin (GVHD, lớp, thành viên, MSSV); có logo | @MEMBER_5 | ☐ |
| 4 | Mục lục, danh mục bảng/hình tự động, đúng số trang | @MEMBER_5 | ☐ |
| 5 | Đánh số trang; header/footer thống nhất | @MEMBER_5 | ☐ |
| 6 | Bảng không vỡ trang xấu; hình không mất, không mờ | @MEMBER_5 | ☐ |
| 7 | Đã xóa trang hướng dẫn, hộp tag và Phần C–E khỏi bản nộp | @MEMBER_1 | ☐ |
