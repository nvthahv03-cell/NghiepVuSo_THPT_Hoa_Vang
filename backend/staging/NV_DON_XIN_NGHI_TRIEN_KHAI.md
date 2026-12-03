# HVA-EDOS — Đơn xin nghỉ (STAGING 04/12/2026)

## Phạm vi đã lập trình
Một hồ sơ nguồn cho GV/NV, không sinh phiếu dạy thay/làm thay từ phía người xin nghỉ.
- nvLeaveCapabilities: xác định danh tính và quyền gửi từ phiên dùng chung và cấu hình nhân sự phía máy chủ.
- nvLeaveSubmit: kiểm tra ngày, phạm vi nghỉ, loại hồ sơ, chống gửi trùng và lưu lịch sử.
- nvLeaveList: chủ hồ sơ và người tiếp nhận được chỉ định; dữ liệu chuyển tiếp không có lý do cá nhân.
- nvLeaveImpact: người tiếp nhận truy xuất đầu mối điều phối 1.2.2 (GV) hoặc 1.2.3 (NV). Chỉ là dữ liệu đầu vào, chưa tạo hồ sơ DAYTHAY hay nhiệm vụ làm thay.
- Đơn xin nghỉ chờ tiếp nhận; thông báo nghỉ theo chế độ/đột xuất ghi nhận đã báo cáo, không đồng nghĩa quyết định cho nghỉ.

## Tích hợp thử nghiệm
Không thay thế CORE, Router hoặc CSDL chính thức.
1. Đối chiếu phiên bản Apps Script đang chạy. Thêm NV_DON_XIN_NGHI.gs từ thư mục staging.
2. Trong Router POST bổ sung danh sách trắng và định tuyến bốn action trên đến nvLeaveRoute_(action,payload). Giữ xác thực nvsActor_.
3. Chuẩn bị CSDL thử nghiệm riêng với sheet NV_DON_XIN_NGHI có dòng đầu chính xác: ID | Owner | Team | Kind | Status | Payload JSON | History JSON.
4. Xác nhận EDOS_NV_DB_ID trỏ CSDL thử nghiệm, không sử dụng dữ liệu thật để thử ghi.
5. Cấu hình EDOS_LEAVE_ROSTER_JSON bằng ánh xạ username thực tế được quản trị xác minh với nhân sự chính thức. Mẫu cấu trúc (chỉ là dữ liệu giả): {"test_gv":{"kind":"GV","reviewer":"test_tt"},"test_nv":{"kind":"NV","reviewer":"test_vp"}}. Không đưa tài khoản thật lên GitHub.
6. EDOS_LEAVE_STAGING_ENABLED mặc định không có/FALSE. Chỉ đặt TRUE khi đã chuẩn bị CSDL thử nghiệm, đối chiếu vai trò TTCM/TTVP/PHT/HT và tuyến tiếp nhận.
7. Chạy kiểm thử với các tài khoản GV, NV, TTCM, TTVP, PHT; kiểm tra chéo phạm vi tổ, yêu cầu trùng, mất phiên, thiếu cấu hình, không gửi thông báo giả.

## Điều kiện phát triển tiếp
- Thay ánh xạ thử nghiệm bằng phân loại nhân sự và tuyến thẩm quyền đã xác minh theo nguồn chính thức/QT02. Bổ sung cơ chế thay người tiếp nhận khi vắng mặt.
- Tạo giao diện dùng chung HEAD/identity theo Quy chuẩn 01/2026 ngày 04/12/2026: #1C6BFF, #FFFFFF, #FF9B25. Không tự tạo HEAD riêng; chờ xác minh thành phần dùng chung đã cập nhật. Trạng thái kết nối dựa trên phản hồi máy chủ, không chỉ navigator.onLine.
- Bổ sung xử lý đơn theo đúng thẩm quyền; phân quyền xem lý do trong hồ sơ nghỉ riêng biệt với dữ liệu chuyển sang điều phối. Hiện người tiếp nhận chỉ thấy dữ liệu điều phối đã rút gọn.
- Đối chiếu TKB theo ngày và phạm vi thời gian nghỉ; không mặc định buổi sáng/chiều theo số tiết khi chưa xác minh cấu hình ca học.
- Bổ sung liên kết mã hồ sơ nguồn khi người quản lý tạo phương án dạy thay/làm thay; chống sinh trùng, xử lý rút/sửa đơn. Chưa có chức năng này.
- Chưa có giao diện gửi đơn, chưa tích hợp Router, chưa triển khai Apps Script, chưa kiểm thử thật. Không đưa vào sử dụng chính thức.
