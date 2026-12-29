# Bình dân học vụ số — EDOS BD R1 (bản thử tích hợp)
## Phạm vi
Trang chủ: thay đúng một cụm tiêu đề banner, không đổi bốn đường dẫn trụ cột, ảnh nền hoặc các tuyến cũ. Nút truy cập do Backend xác nhận cờ QUICK_LINK; trước khi có tuyến, BGH được thấy nút thử. Trang BD hiển thị danh mục 37 chuyên đề chính thức và liên kết nền tảng ngay cả khi chưa có kết nối; chưa ghi dữ liệu khi không nhận được phản hồi xác thực.
- BD01: 8 chuyên đề CBQL/GV/NV/NLĐ; hoàn thành trước 30/12/2026; báo cáo trước 10/01/2027.
- BD02: 3 chuyên đề HS; hoàn thành trước 05/02/2027; báo cáo trước 10/02/2027.
- BD03: 26 chuyên đề CBQL/GV/NV/NLĐ; báo cáo trước 25/03/2027; thời hạn học nội bộ do BGH thiết lập.
Ngày lưu trong cấu hình là ngày cuối, tức ngày liền trước mốc “trước ngày” theo công văn.
## Backend
1. Thêm `BD_HOC_VU_SO.gs` vào dự án Apps Script EDOS hiện hành. Không định nghĩa doPost thứ hai.
2. Bổ sung đúng đoạn trong `BD_ROUTER_INSERT.txt` sau cả QT41 và QT42, trước tuyến PPCM; giữ nguyên các đoạn còn lại.
3. Thiết lập Script Properties riêng: EDOS_BD_DB_ID (spreadsheet riêng, không chia sẻ rộng), EDOS_BD_STAFF_ID (NHAN_SU), EDOS_BD_GVCN_ID (Du_lieu_NhanSu_HVA — nguồn 30 lớp đã dùng cho PCCM), EDOS_BD_STUDENT_ID (DS_HOC_SINH). Không ghi mã nguồn định danh, mật khẩu, token vào GitHub.
4. Chạy hàm bdInitR1_ với tài khoản quản trị dự án một lần (có thể chạy lại, không ghi đè khóa đã thiết lập); kiểm tra bốn sheet BD_CONFIG, BD_COURSES, BD_RESULTS, BD_AUDIT.
5. Deploy phiên bản mới của đúng Web App hiện hành, không tạo endpoint thứ hai. Tắt QUICK_LINK qua BGH nếu chưa nghiệm thu.
6. Kiểm thử tài khoản thực BGH, TTCM, TTVP, GV, GVCN; kiểm thử cùng một khai báo 2 lần, sửa, xác nhận, trả lại, chặn tài khoản khác tổ/lớp; kiểm tra ngay dữ liệu sổ BD_RESULTS và nhật ký. Đối chiếu danh sách người đủ khóa theo người học duy nhất. Kiểm tra bảo trì/QT42, màn hình di động, các module cũ.
## Dữ liệu
Mỗi khóa × người học có một bản ghi hiện hành, khóa người học được HMAC bằng bí mật riêng Apps Script; lưu trạng thái từng chuyên đề và revision. Chống lặp request cuối, không cho ghi đè revision cũ; Script Lock chống ghi đồng thời. GVCN cập nhật riêng lớp; dữ liệu lớp lấy từ nguồn đối chiếu PCCM. TTCM/TTVP chỉ xem và xác nhận người khác cùng tổ; BGH xác nhận toàn trường; tự khai khác xác nhận. Không đồng bộ trực tiếp nền tảng VNeID; nhà trường xác nhận trên cơ sở minh chứng thực.
Theo dõi công vụ: danh sách chưa khai đủ, tách người đã khai đủ chờ xác nhận. Chuyển bản dự thảo đến Trung tâm Phát hành; chưa gửi tự động. BD02 theo dõi theo lớp từ module, không gửi nhắc trực tiếp cho HS.
## Kiểm thử
`node tests/bd_r1.test.cjs`: 13 bài đạt với lớp giả lập Apps Script/Sheets (không phải E2E thật).
`node tests/bd_frontend.test.cjs`: 6 kiểm tra tĩnh/hợp đồng.
Cần kiểm thử thật sau khi quản trị viên cài và triển khai Web App. Không tuyên bố nghiệm thu cho đến khi kiểm thử này đạt.
