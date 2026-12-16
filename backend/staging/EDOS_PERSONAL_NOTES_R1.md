# EDOS – Ghi chú cá nhân R1 (16/12/2026)

## Phạm vi
- Giao diện: Cá nhân → Ghi chú cá nhân; Trợ lý AI → Ghi chú, lệnh "Ghi chú ...", "Thống kê các GV xin sắp xếp lịch coi kiểm tra ...".
- Văn bản, micro (trình duyệt hỗ trợ SpeechRecognition), chụp ảnh, tải ảnh (JPEG/PNG/WebP; tối đa 3 ảnh, 5 MB/ảnh, tổng 8 MB).
- AI chuẩn hóa dự thảo và đề xuất loại, chủ đề, nhãn, ngày; đối chiếu danh mục nhân sự và yêu cầu chọn nếu nhiều người. Không lưu cho tới khi bấm Lưu. Soạn tin nhắn riêng, sao chép; không tự gửi.
- Ghi chú riêng theo tài khoản, ảnh gốc, danh sách tìm kiếm, ghim, hoàn thành, ngày theo dõi, tổng hợp AI kết quả lọc và thống kê đề nghị lịch coi kiểm tra theo từ khóa. Chọn “Thêm vào Lịch của tôi” để hiển thị cùng bản ghi trên lịch cá nhân theo ngày theo dõi hoặc ngày công tác; hai chiều qua mở và sửa chính ghi chú. Mốc nhắc được lưu, KHÔNG tự gửi thông báo. Không đưa ghi chú vào localStorage, không đẩy sang Google Calendar, không thay đổi lịch công tác nhà trường.
- Không thay đổi chức năng công vụ hoặc 4 cổng trang chủ. Không lưu note vào localStorage, không gửi nội dung ghi chú nếu server chưa xác nhận API lưu đúng phiên bản. AI dùng askVirtualAssistant đã có khi người dùng yêu cầu.

## Điều kiện triển khai Backend
Bản `EDOS_PERSONAL_NOTES_R1.gs` đang ở staging. Cần mở đúng dự án Apps Script Web App EDOS hiện hành (không tạo Web App mới, không đổi URL). 
1. Sao lưu mã và deployment hiện tại. Rà bản gốc `nvsActor_`: phải xác thực token đang hiệu lực, không có nhánh fallback suy diễn danh tính. Rà `hvaTraCuuNhanSuTheoUser_` và `hvaJSON_` theo hợp đồng đã dùng trong EDOS AUTO. Nếu khác, điều chỉnh adapter và kiểm thử trước khi phát hành.
2. Thêm tệp .gs, bật Advanced Drive service v3 để OCR (Google Docs conversion); Apps Script phải có quyền Drive/Sheets/Docs. Bật OCR chỉ sau khi kiểm tra tài liệu tạm thời thực sự riêng tư và được chuyển vào thùng rác sau xử lý.
3. Chạy `edosNotesInitR1_` một lần từ editor bằng tài khoản sở hữu deployment; xác nhận kho Sheet/Folder không chia sẻ. Không đưa hàm init vào router. Không cấp quyền trực tiếp cho GV/NV. Mỗi người một sheet định danh từ username đã xác thực.
4. Trong `doPost`, sau khi phân tích JSON và tại luồng xác thực đúng của EDOS, bổ sung nhánh:
```js
if (/^edosNotes(?:List|Save|Delete|Image|Ocr|Calendar)$/.test(action))
  return edosNotesRouteR1_(payload);
```
Dùng đúng tên biến payload/action hiện hành. Không ghi session token/nội dung/ảnh vào log.
5. Deploy phiên bản mới lên đúng deployment. Chỉ công nhận PASS thực tế sau khi kiểm thử hai tài khoản độc lập; token giả/hết hạn; đọc ảnh chéo; ngày không hợp lệ; lưu, sửa, xóa; giao diện điện thoại; ảnh OCR tiếng Việt; khôi phục khi lỗi mạng; ảnh lớn; kết quả load lại trên thiết bị khác; lịch chỉ hiện ghi chú đã tích chọn, sửa ngày có duy nhất một mục, bỏ tích không xóa ghi chú, thử chuyển tài khoản trên cùng điện thoại.
6. Kho riêng do tài khoản sở hữu Web App quản lý ở tầng kỹ thuật; đây không phải mã hóa đầu cuối. Phân quyền không cho tài khoản EDOS khác xem, kể cả admin qua UI. Cần chính sách quản lý dữ liệu và sao lưu. Ảnh bị xóa được chuyển thùng rác theo Drive, không tuyên bố xóa vật lý tức thời.

## Kiểm thử
- Kiểm tra cú pháp JS và .gs; kiểm thử mô phỏng Apps Script đã đạt các trường hợp token giả, giả mạo owner, phân lập hai tài khoản, người được tra cứu đúng, ảnh không lộ ID Drive, quyền kho riêng, revision, ngày lỗi, OCR chưa bật, ngày lịch thay đổi từ ghi chú gốc, bỏ đồng bộ lịch không xóa ghi chú, hai tài khoản không đọc được lịch ghi chú của nhau, xóa.
- Chưa chạy được trình duyệt Chromium tại môi trường kiểm thử (binary không có); chưa kiểm thử live Web App, OCR tiếng Việt, mic/camera thiết bị thật, độ trễ thực tế. 
- Không có xác nhận ghi chú đã lưu nếu backend chưa phản hồi thành công đúng phiên bản. Nếu frontend hiện thông báo kho chưa kết nối, không nhập dữ liệu nhạy cảm vào bản thử nghiệm.
