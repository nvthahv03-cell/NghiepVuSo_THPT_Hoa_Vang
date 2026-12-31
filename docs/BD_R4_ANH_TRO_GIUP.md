# BD R4 – Thêm ảnh vào yêu cầu trợ giúp/phản hồi

- Một nút “+ Thêm ảnh” dưới nội dung, chọn ảnh có sẵn (không dùng camera). Dán ảnh từ clipboard khi trình duyệt hỗ trợ. Xem trước, xóa từng ảnh; gửi ảnh kèm nội dung hoặc chỉ ảnh.
- Tối đa 3 ảnh/lượt. Nhận JPG, PNG, WebP đến 15 MB/ảnh; trình duyệt chuẩn hóa thành PNG/JPEG, thu nhỏ cạnh dài xuống tối đa 2.200 px, tối đa 1 MB/ảnh sau xử lý.
- Trong hộp thư, chọn “Ảnh n” để xem và tải. Chỉ chủ yêu cầu hoặc BGH được đọc dữ liệu ảnh; không cấp liên kết công khai.
- Cùng route bdHocVuSoR1; không đổi Router, không chạy khởi tạo lại, không thay BD_SUPPORT. Kho ảnh Drive riêng được tạo khi gửi ảnh lần đầu; thuộc tài khoản thực thi deployment và kiểm tra chia sẻ riêng tư. Chỉ lưu metadata và định danh file nội bộ trong BD_SUPPORT. Nếu lần ghi yêu cầu chưa xác nhận, cùng mã yêu cầu được thử lại và dùng lại ảnh đã tải; ảnh chưa gắn được yêu cầu do người gửi bỏ dở có thể còn trong kho riêng.
- Backend R4 triển khai trước khi thử gửi ảnh; giao diện tự khóa nút nếu Backend R3 chưa hỗ trợ, vẫn gửi nội dung chữ. Thay nội dung file NV_BDHVS đang hoạt động bằng bản riêng R4, không tạo hai file trùng hàm; lưu rồi Deploy version mới trên deployment hiện hành. Nếu Apps Script yêu cầu quyền Drive, chủ deployment cần cấp quyền. Không dùng staging công khai để thay bản có cấu hình nguồn.
- Kiểm thử thật: tài khoản GV gửi một ảnh, Admin nhận và tải ảnh, tài khoản khác không xem được; thử gửi chỉ chữ, nhiều ảnh, xóa ảnh, thử lại sau lỗi mạng. Kiểm tra các chức năng cũ.
