# HVA–EDOS | Gói Backend 14/12/2026 – tiếp nhận trực tiếp và mở lại nghiệp vụ

Trạng thái: mã nguồn đã chuẩn bị; chưa triển khai GAS production. Không khẳng định PASS toàn tuyến.

## 1. Một lượt cập nhật Backend
- Sao lưu đúng dự án Apps Script V5 đang phục vụ EDOS (không thay URL Web App).
- Thay module EDOS_DIRECT_RECEIPT_R1.gs bằng bản trong thư mục này (revision 20261214-R3, imageRetention:false).
- Trong doPost hiện hành, dùng hướng dẫn EDOS_DIRECT_RECEIPT_ROUTER_20261211.txt, giữ nhóm action hiện có; directReceiptImage chỉ phục vụ ảnh cũ nếu có. Không tạo doPost thứ hai.
- Kiểm tra nvsActor_, nvsGetPeople_, CommonDb, PublicationLogService, NotificationService. Sổ được tạo trong workbook thực của CommonDb.getNotificationSheet().getParent() khi commit hợp lệ.
- Kiểm tra Script Properties theo tài liệu Router; không ghi khóa, ID thư mục hoặc token vào log/GitHub. Giữ pilot và không bật production trước khi kiểm thử.
- EDOS_REOPEN_POLICY_R1.gs là helper chuẩn bị cho quy tắc 72 giờ; hiện chưa được gọi bởi module nvReopenCreate đang chạy vì chưa có mã module GAS hiện hành để đối chiếu. Không đưa helper vào production với kỳ vọng tự áp dụng chính sách.
- Để tích hợp chính sách: trong nhánh create đã xác thực và phân quyền, lấy deadline và cấu hình từ hồ sơ nguồn tại server; gọi hvaReopenPolicyEvaluate_(target, Date.now()); nếu không allowed, trả lý do tiếng Việt trước khi ghi yêu cầu; nếu requiresReason, kiểm tra lý do. Không dùng deadline hoặc quyền từ client. Không tự thay đổi trạng thái đề nghị cũ. Với hồ sơ đã khóa, ngoại lệ do BGH thực hiện qua quy trình có thẩm quyền; không cho GV tự bypass.
- Cấu hình riêng từng nghiệp vụ cần được lưu vào nguồn chính thức và kiểm tra server; chưa có cấu hình lưu thật thì không giả định giao diện đã thực thi.
- Chạy TEST_HVA_REOPEN_POLICY_R1; kiểm tra biên 24h/72h, hồ sơ đã khóa, tùy chỉnh, thời hạn không xác thực; kiểm thử bằng tài khoản GV/BGH.
- Sau khi đã đối chiếu đầy đủ, triển khai một phiên bản mới của deployment hiện hữu. Không đổi URL.

## 2. Nghiệm thu tiếp nhận trực tiếp
1. Status trả version DIRECT_RECEIPT_R1, revision 20261214-R3, imageRetention:false; kiểm tra cấu hình, quyền pilot.
2. Chụp ảnh nhãn giả (không chụp đề hoặc đáp án bên trong), xác nhận người nhận và ngày giờ. Lưu đúng một dòng và một thông báo.
3. Kiểm tra sheet EDOS_TIEP_NHAN_TRUC_TIEP, DB_02_PhatHanh, DB_04_ThongBao theo ReceiptId/PublishId. Gửi lại cùng ảnh không tạo dòng/thông báo trùng.
4. Quản trị: Chỉ đạo – Điều phối → Sổ tiếp nhận hồ sơ trực tiếp: STT theo thứ tự dòng nguồn, tên, tổ, môn, khối, nội dung, tìm kiếm và xuất XLSX/PDF. Không dùng STT làm định danh; không sắp xếp/xóa dòng nguồn.
5. GV thử nghiệm nhận popup đúng tài khoản, Để sau không ghi đã đọc, Đã xem cập nhật trạng thái; BGH thấy trạng thái thực.
6. Sau nghiệm thu, chỉ bật production khi chủ hệ thống cho phép. Nhập hai hồ sơ thật qua chính pipeline; không nhập tay vào bảng hoặc gửi lại khi chưa đối soát.
7. Đề nghị mở lại: dùng mẫu phản hồi quá hạn và nút Không đồng ý; chỉ xác nhận gửi khi Backend trả kết quả. Popup dừng khi trạng thái không còn PENDING.

## 3. Điều kiện PASS
Có dòng thật trong Sheet, mã hồ sơ truy xuất tại Quản trị, thông báo đúng người và chứng cứ GV nhìn thấy popup; không đánh đồng kiểm tra tĩnh với kiểm thử vận hành.

## 4. Bổ sung R3 – Chụp ảnh, Tải ảnh, Nhập liệu + Mic
- Không thêm action Router: directReceiptRead/directReceiptCommit dùng inputMode=TEXT; manual=true chỉ cấp biểu mẫu và danh mục, không ghi sổ.
- Nhập liệu không cần thư mục ảnh/AI nếu dùng biểu mẫu trực tiếp; vẫn cần quyền BGH, ENABLED, pilot và xác nhận người nhận. AI chỉ xử lý văn bản khi được phép, Mic sử dụng nhận dạng tiếng Việt của trình duyệt.
- Không tự lưu từ văn bản/Mic; BGH bắt buộc xác nhận. Giữ nguyên 18 cột; ImageHash chứa mã TEXT:<ticket> cho hồ sơ không ảnh, DriveFileId rỗng. Sổ phân biệt nguồn nhập liệu và ảnh; dùng chung chống trùng theo GV/loại/môn/khối/năm học/học kỳ/ngày và mã ticket.
- Kiểm thử bổ sung: gõ, Mic, trình duyệt không hỗ trợ Mic, biểu mẫu khi AI lỗi, sai quyền, thiếu ngày giờ, lặp commit cùng ticket, trùng qua ảnh và nhập liệu, xem sổ và popup GV. Chưa có bằng chứng vận hành GAS.

## 5. Chốt không lưu ảnh (14/12)
- Chụp/tải ảnh chỉ để trích xuất thông tin. Không tạo file Drive, không cần cấu hình thư mục ảnh cho hồ sơ mới. Giữ mã băm chống trùng, DriveFileId rỗng; giữ nguyên 18 cột. Không xóa ảnh cũ nếu đã tồn tại.
- Ảnh vẫn được gửi tới dịch vụ AI đã cấu hình để đọc; không cam kết về thời gian lưu phía nhà cung cấp. Chỉ dùng ảnh nhãn ngoài không chứa nội dung đề/đáp án mật.
- Giao diện chỉ bật chụp/tải khi status xác nhận imageRetention:false, để tránh dùng nhầm Backend cũ còn lưu ảnh.
