# EDOS · A.3.3 · Báo cáo tổ chức kiểm tra

## Cài trong Apps Script V5 của EDOS

1. Sao lưu bản đang chạy. Thử với cơ sở dữ liệu kiểm thử riêng. Tạo tệp NV_A33_TO_CHUC_KIEM_TRA.gs và chép nội dung tệp cùng tên. Không thay thế tệp KT01, EPS hoặc bộ A.3 cũ.
2. Trong 01_ROUTER, tìm hàm doPost. Sau bước đọc JSON và tất cả lớp kiểm tra phiên, bảo trì, quyền truy cập, trước nhánh nvsA22Capabilities, chèn đoạn sau. Dùng tên biến action và payload như bản 01_ROUTER_KS3. Nếu bản đang chạy có tên biến khác, điều chỉnh theo bản đó. Không thêm vào doGet.

```javascript
if (['nvsA33Read','nvsA33Write'].includes(action)) {
  if (!e || !e.postData || typeof e.postData.contents !== 'string') {
    return nvsResp_({success:false,message:'Yêu cầu POST JSON.'});
  }
  let a33;
  try { a33=JSON.parse(e.postData.contents); } catch (_) {
    return nvsResp_({success:false,message:'Dữ liệu không hợp lệ.'});
  }
  if (!a33 || !a33.sessionToken || a33.sessionToken!==payload.sessionToken || a33.action!==action) {
    return nvsResp_({success:false,message:'Kiểm tra phiên EDOS.'});
  }
  return hvaA33Route_(action,a33);
}
```

3. Kiểm tra các hàm dùng chung có sẵn trong dự án gồm hvaKTLActor_, hvaKTLSh_, hvaKTLRead_, nvsResp_, nvsGetPeople_ và CommonDb.ensureSheet. Mô-đun dùng hợp đồng KT01 có 15 cột, cột cuối là JSON. Dùng kho riêng NV_A33_NHAT_KY trong cơ sở dữ liệu EDOS, ghi thêm phiên bản với giờ, người thực hiện và mã yêu cầu. Không mở quyền xem trực tiếp bảng tính cho giáo viên hoặc thư ký. Giới hạn quyền xem đề và biên bản trên Drive.
4. Cập nhật phiên bản mới của Web App hiện có, giữ URL và quyền. Không thay toàn bộ router. Trang A.3.3 mới chạy độc lập với hai lệnh của NV_A3_KIEM_TRA.gs. Các biểu mẫu chung trước đây vẫn cần mô-đun A.3 tương ứng.

## Cấu hình và nghiệm thu

- BGH mở A.3.3, chọn Thiết lập đợt, thời hạn và thư ký. Chọn khoảng ngày bao phủ lịch KT01 gốc, hạn chốt theo giờ Việt Nam và một tài khoản thư ký. Không mở hai đợt có khoảng ngày chồng nhau. Hạn dùng để đánh dấu trễ. Chưa khóa nộp muộn.
- GV kiểm tra danh sách ca đã duyệt. Lịch nháp hoặc chờ duyệt không tính vào chốt. Nếu lịch thay đổi trực tiếp ở KT01 sau khi lập báo cáo, cần đối chiếu trước khi xử lý tiếp.
- Thử xin đổi trước khi kiểm tra và báo khác lịch sau khi thực hiện. Người gửi không tự duyệt. BGH chọn Chờ duyệt để duyệt hoặc trả lại. Điều chỉnh chỉ áp dụng trong A.3.3, không đặt lại phòng hoặc ghi đè KT01. Hệ thống đối chiếu xung đột cơ bản với ca đã duyệt, không thay thế bước kiểm tra TKB và điều kiện tổ chức của BGH.
- Thử báo hai mã HS vắng, xin bù, duyệt, ghi một em đã dự và nộp liên kết đề đã dùng. Em còn lại tiếp tục chờ bù. Kiểm tra không chốt được khi còn vắng. Liên kết Drive cần được người nhận kiểm tra thủ công. Chốt cá nhân áp dụng cho toàn bộ ca KT01 đã duyệt của tài khoản trong đợt. Bản này chưa có mở lại sau chốt cá nhân.
- Thư ký báo từng ca 01 đến 06. Bản nháp lưu khi đủ trường bắt buộc. Chỉ ca đã gửi được cộng vào tổng lượt. BGH có thể trả lại ca để bổ sung. Đối chiếu quyền bằng tài khoản GV ngoài phạm vi và kiểm tra nhật ký không trùng khi bấm lại.
- Không dùng tên, hồ sơ y tế, ảnh CCCD hoặc dữ liệu cá nhân không cần thiết. Chỉ dùng mã và nội dung tối thiểu. Khi cần hoàn tác, khôi phục phiên bản triển khai trước, giữ lại nhật ký và dùng đường dẫn biểu mẫu chung.
