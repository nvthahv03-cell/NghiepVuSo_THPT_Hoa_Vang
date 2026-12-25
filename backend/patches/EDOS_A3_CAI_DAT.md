# HVA–EDOS · A.3 Kiểm tra – Đánh giá

Bản bổ sung cho Apps Script EDOS V5. Giữ nguyên dự án, URL Web App, quyền, dữ liệu và các tuyến KT01, KT02. Không dùng cho EPS.

1. Sao lưu phiên bản hiện hành. Thử trên bản kiểm thử của EDOS có kho dữ liệu riêng trước khi cập nhật hệ thống của trường.
2. Tạo tệp mã NV_A3_KIEM_TRA trong Apps Script và chép nội dung NV_A3_KIEM_TRA.gs. Dự án cần có các hàm hiện hành nvsActor_, nvsA22User_, nvsA22Recipients_, nvsA22Sheet_, nvsA22List_ và nvsResp_. Kiểm tra cấu trúc 13 cột của kho A22. Nếu khác, dừng và đối chiếu trước khi triển khai.
3. Trong doPost của 01_ROUTER, sau kiểm tra phiên, giới hạn tài khoản, bảo trì và trước khối xử lý nvsA22Capabilities, thêm đoạn sau. Giữ nguyên các điều kiện bảo vệ hiện có. Không tạo thêm doPost hoặc thêm vào doGet.

```javascript
if (['nvsExamContext', 'nvsExamSubmit'].includes(action)) {
  if (!e || !e.postData || typeof e.postData.contents !== 'string') {
    return nvsResp_({success:false, message:'Cần yêu cầu POST JSON.'});
  }
  let examBody;
  try { examBody = JSON.parse(e.postData.contents); } catch (_) {
    return nvsResp_({success:false, message:'Dữ liệu không hợp lệ.'});
  }
  if (!examBody || examBody.action !== action || !examBody.sessionToken || examBody.sessionToken !== payload.sessionToken) {
    return nvsResp_({success:false, message:'Kiểm tra phiên EDOS.'});
  }
  return hvaExamRoute_(action, examBody);
}
```

4. Lưu và cập nhật bản triển khai Web App hiện tại sang phiên bản mới. Trên trang A.3 chọn Kiểm tra kết nối. Đối chiếu họ tên, tổ và số người nhận với danh mục thật.
5. Thử bằng tài khoản và hồ sơ giả ở môi trường kiểm thử. Với mỗi mục A.3.1 đến A.3.4, đối chiếu mã trả về với đúng một dòng lưu, người nộp, người nhận, nội dung và quyền đọc. Kiểm tra tài khoản ngoài tổ không thuộc danh sách nhận không mở được hồ sơ. Thử gửi lại cùng mã và thử phiên hết hạn. Kiểm tra cả màn hình tra cứu, hộp tiếp nhận BGH và TTCM trước khi dùng chính thức.
6. Khi cần hoàn tác, khôi phục phiên bản triển khai trước và liên kết menu cũ. Không xóa dòng dữ liệu đã nhận.

## Phạm vi

- Menu A.3.1 đến A.3.4 ánh xạ đến mã lưu cũ A.2.1 đến A.2.4. Trường examCode trong JSON lưu mã giao diện. Không đổi mã các hồ sơ lịch sử.
- Liên kết KT01 mở đăng ký lịch. KT02 mở trang phân công theo quyền hiện có. Không tự lấy dữ liệu phân công và không tự phê duyệt.
- A.3.1 và A.3.2 nhận liên kết tài liệu đã ký bên ngoài. Chữ ký do người nhận kiểm tra. EDOS không xác minh chữ ký, không tự cấp quyền Drive, không thu ảnh chữ ký hoặc CCCD tại đây.
- Danh sách cá nhân lọc từ các hồ sơ gần nhất mà A22 trả về. Trạng thái chỉ phản ánh việc tiếp nhận. Không tự gửi thông báo ngoài EDOS.
- Khi máy chủ chưa hỗ trợ, dùng nút Mở biểu mẫu trước đây để trở lại biểu mẫu cũ. Bản nháp mới dùng định dạng riêng, không tự chuyển sang biểu mẫu cũ.
