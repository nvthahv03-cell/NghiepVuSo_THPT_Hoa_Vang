# QT5.5 – Theo dõi triển khai văn bản
Vị trí: Quản trị → QT5. Giám sát và kiểm toán → QT5.5.
Frontend: QuanTri.html + HVA_QT55_NoticeMonitor.js. Kế thừa trang Quản trị, không tạo HEAD/phiên riêng.
Backend: QT55_THEO_DOI_TRIEN_KHAI.gs. Chỉ đọc CSDL Điều hành hiện có; không thêm sheet, không sửa dữ liệu, không gửi thông báo.
Nguồn đã xác minh: DB_02_PhatHanh (gid 1103240272) và DB_04_ThongBao (gid 1180970305). Ghép theo Mã phát hành, chỉ module ThongBao đã phát hành. Đối chiếu cột J/K/M; dòng thiếu hoặc trùng đưa vào đối soát, không tính tỷ lệ khi không đầy đủ. Tổ/bộ phận lấy theo nhân sự hiện hành, không gán lịch sử. Không trả nội dung thông báo, username người nhận hoặc payload.
## Tích hợp
Thêm file .gs vào dự án Apps Script hiện hành, đối chiếu Router POST và nvsActor_, nvsGetPeople_, nvsResp_. Thêm nhánh sau ở Router đã phân tích action/payload:
```js
if (['qt55NoticeList','qt55NoticeDetail'].includes(action)) {
  return qt55NoticeRoute_(action,payload);
}
```
Không thay thế toàn bộ Router. Đối chiếu phiên bản Web App trùng với endpoint hiện có của QuanTri.html. Triển khai New version sau thử nghiệm. Chỉ BGH theo nguồn nhân sự được xác thực ở server; ADMIN kỹ thuật không tự có quyền đọc dữ liệu người nhận. Kiểm tra tên trường vai trò/chức vụ thực tế trước triển khai.
## Nghiệm thu
Kiểm tra BGH đọc được danh sách và chi tiết; GV, TTCM, ADMIN kỹ thuật không đọc được; phiên hết hạn bị chặn; chọn văn bản, tìm họ tên, lọc tổ và trạng thái, tải lại; không sửa hai Sheet nguồn; đối chiếu một đợt có 78 người nhận với số thực tế tại lúc thử. Thử trên máy tính và điện thoại. Mã nguồn chưa đồng nghĩa đã triển khai Apps Script.
