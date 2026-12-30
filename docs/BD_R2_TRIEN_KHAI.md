# Bình dân học vụ số R2 — triển khai từ Điều hành
- Thông báo / Triển khai bình thường: không chọn hai tùy chọn, dùng nguyên API phát hành hiện có.
- Chọn Bình dân học vụ số: tạo khóa mới hoặc liên kết khóa đã có. Mỗi khóa có mã BD, tên, đối tượng, hạn, danh sách chuyên đề và đường dẫn học tập.
- Chọn Bình chọn: dùng nghiệp vụ bình chọn hiện có, có thể chọn đồng thời với Bình dân học vụ số hoặc chọn riêng.
- Quản trị → Thông tin – Lấy ý kiến → Bình dân học vụ số: theo dõi cùng dữ liệu của khóa; thống kê bình chọn riêng trong Quản trị → Bình chọn. Bình chọn không tự động xác nhận hoàn thành học tập.
- Người học xem các khóa thuộc phạm vi được cấp, sử dụng Vào học tập / Sao chép link / Cập nhật kết quả. Các khóa cũ chưa có URL riêng dùng cổng học tập chung và có chú thích.
- Nguồn chung theo DocID, lưu nhật ký BD_DEPLOYMENTS; yêu cầu phát lại cùng mã không tạo trùng. Nếu trạng thái IN_FLIGHT không rõ, đối chiếu nhật ký và dữ liệu thông báo/bình chọn trước khi thao tác tiếp, không tự động gửi lại.

## Backend
Nếu Router R1 đã có nhánh bdHocVuSoR1, giữ nguyên Router. Thay **nội dung** NV_BDHVS.gs bằng bản R2 tương ứng cấu hình thực tế, không tạo file thứ hai chứa hàm trùng. Giữ nguyên Script Properties EDOS_BD_DB_ID, EDOS_BD_STAFF_ID, EDOS_BD_GVCN_ID, EDOS_BD_STUDENT_ID. Không chạy khởi tạo lại dữ liệu. Lưu và triển khai phiên bản Web App mới trên URL đang dùng. Tab BD_DEPLOYMENTS được tạo khi phát hành lần đầu. Bản staging trên repo không chứa ID nguồn nhân sự của trường; dùng file triển khai riêng nếu cần giữ cấu hình cũ.

## Kiểm thử
- node tests/bd_r2.test.cjs — mô phỏng Apps Script và Sheets; kiểm tra hồi quy, phân quyền, chống trùng, trạng thái không rõ.
- node tests/bd_r2_cards.test.cjs — kiểm tra HTML sinh từ dữ liệu, URL khóa, fallback cổng học tập, sao chép.
- tests/bd_r2_browser.cjs — kiểm thử bố cục/checkbox với Playwright; cần trình duyệt Chromium cài đặt.
- Khi triển khai thật: thử trên một người nhận được phép, xác nhận số ID ở nhật ký thông báo/bình chọn, BD_DEPLOYMENTS và BD_COURSES; mở trang BD với người nhận và tài khoản không được cấp quyền; xem Quản trị; thử điện thoại. Chưa nghiệm thu dữ liệu production khi chưa có bằng chứng này.
