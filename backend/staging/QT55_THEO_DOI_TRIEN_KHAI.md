# QT5.5 – Theo dõi triển khai văn bản
Vị trí: Quản trị → QT5. Giám sát và kiểm toán → QT5.5.
Frontend: QuanTri.html + HVA_QT55_NoticeMonitor.js. Kế thừa trang Quản trị, không tạo HEAD/phiên riêng.
Backend: QT55_THEO_DOI_TRIEN_KHAI.gs. Chỉ đọc CSDL Điều hành hiện có; không thêm sheet, không sửa dữ liệu, không gửi thông báo.
Nguồn đã xác minh: DB_02_PhatHanh (gid 1103240272) và DB_04_ThongBao (gid 1180970305). Ghép theo Mã phát hành, chỉ module ThongBao đã phát hành. Đối chiếu cột J/K/M; dòng thiếu hoặc trùng đưa vào đối soát, không tính tỷ lệ khi không đầy đủ. Tổ/bộ phận lấy theo nhân sự hiện hành, không gán lịch sử. Danh sách thống kê không trả nội dung thông báo, username người nhận hoặc payload. Riêng qt55ReminderDraft trả username của đúng người chưa xác nhận cho BGH đã xác thực, nhằm chọn người nhận tại NhacNho.html; không dùng họ tên làm khóa.
## Tích hợp
Thêm file .gs vào dự án Apps Script hiện hành, đối chiếu Router POST và nvsActor_, nvsGetPeople_, nvsResp_. Thêm nhánh sau ở Router đã phân tích action/payload:
```js
if (['qt55NoticeList','qt55NoticeDetail','qt55ReminderDraft'].includes(action)) {
  return qt55NoticeRoute_(action,payload);
}
```
Không thay thế toàn bộ Router. Đối chiếu phiên bản Web App trùng với endpoint hiện có của QuanTri.html. Triển khai New version sau thử nghiệm. Chỉ BGH theo nguồn nhân sự được xác thực ở server; ADMIN kỹ thuật không tự có quyền đọc dữ liệu người nhận. Kiểm tra tên trường vai trò/chức vụ thực tế trước triển khai.
## Nghiệm thu
Kiểm tra BGH đọc được danh sách và chi tiết; GV, TTCM, ADMIN kỹ thuật không đọc được; phiên hết hạn bị chặn; chọn văn bản, tìm họ tên, lọc tổ và trạng thái, tải lại; không sửa hai Sheet nguồn; đối chiếu một đợt có 78 người nhận với số thực tế tại lúc thử. Thử trên máy tính và điện thoại. Mã nguồn chưa đồng nghĩa đã triển khai Apps Script.

## Nhắc nhở liên thông
- Nút Nhắc nhở cạnh số Chưa xem chuyển sang NhacNho.html?qt55PublishId=<mã phát hành>, chỉ truyền mã phát hành, không truyền tên người nhận hay nội dung trong URL.
- NhacNho.html đọc lại nguồn từ Backend, tự điền mẫu NN-VB01, tiêu đề, nội dung và chọn các tài khoản chưa xác nhận. Không kết luận người nhận chưa thực sự đọc văn bản; chỉ nhắc chưa xác nhận đã xem.
- Rà soát lại danh sách trước khi chuyển dự thảo sang Trung tâm Phát hành. Nếu thay đổi, yêu cầu BGH xác nhận lại. Chưa có bước kiểm tra lại nguồn tại thời điểm bấm phát hành cuối cùng ở TTPH; phải đối chiếu nếu trì hoãn gửi. Không tự gửi, không tạo kết luận vi phạm.
- Nút mở hai Sheet gốc nằm trong Quản trị, theo quyền Drive hiện có; không cấp thêm quyền.
- Kiểm thử hai người trùng tên, khác username và tổ; không gộp. Đã có 9 kiểm tra logic Backend mới và 6 kiểm tra điều kiện mở nút; chưa nghiệm thu trình duyệt/Apps Script thực tế.
