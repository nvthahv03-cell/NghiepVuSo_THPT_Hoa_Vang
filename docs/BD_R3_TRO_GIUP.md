# BD R3 – trạng thái khóa và hộp thư trợ giúp

- Trang học: khóa đang diễn ra mới nhất lên đầu theo thứ tự thêm khóa trong BD_COURSES; các khóa khác có trạng thái theo hạn hoàn thành (giờ Việt Nam). Hạn gửi báo cáo giữ riêng; không thay đổi quyền báo cáo hiện có. Khóa tạm dừng giữ trạng thái riêng.
- Người học mở Trợ giúp: gửi yêu cầu hoặc góp ý, xem yêu cầu của chính mình và phản hồi của Admin.
- BGH mở Quản trị → Quản lý Bình dân học vụ số → Hộp thư trợ giúp để xem toàn trường và trả lời. TTCM không có quyền xem hộp thư toàn trường.
- Backend R3 sử dụng cùng route bdHocVuSoR1 và cùng file dữ liệu hiện có, tự tạo sheet BD_SUPPORT ở lần gửi đầu tiên. Không sửa Router, không khởi tạo lại dữ liệu cũ.
- Bản riêng NV_BDHVS_R3.gs thay đúng mã trong file NV_BDHVS đang chạy (không tạo thêm file trùng hàm). Dùng bản staging R3 để đối chiếu thay đổi, không thay trực tiếp file riêng có cấu hình nguồn. Sao lưu trước khi thay. Lưu và Deploy phiên bản mới trên deployment hiện hành, không đổi URL.
- Kiểm thử thật sau Deploy: tài khoản GV gửi một yêu cầu thử; BGH vào hộp thư, trả lời; GV xem phản hồi; tài khoản khác không xem được. Kiểm tra thêm PCCM, thông báo và bình chọn không bị ảnh hưởng.
