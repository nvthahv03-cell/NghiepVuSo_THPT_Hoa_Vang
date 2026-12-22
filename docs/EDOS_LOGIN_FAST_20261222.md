# EDOS – Đăng nhập nhanh (22/12/2026)

## Phạm vi bản cập nhật

- Trang chủ `index.html`: hai ô nhập sẵn sàng ngay khi mở cửa sổ đăng nhập. Tên đăng nhập gần nhất vẫn được điền như trước.
- Không gọi `getLoginPasswordMode` khi nhập tên tài khoản hay khi bấm Đăng nhập. Mỗi lần gửi hợp lệ gọi đúng một POST `action: login` đến Backend V5 hiện có.
- Nhập đúng 4 chữ số được cấp lần đầu sẽ gửi `HVA@` kèm 4 chữ số. Mật khẩu đầy đủ được giữ nguyên, kể cả trường hợp bắt đầu bằng `HVA@`. Backend tiếp tục xác thực thông tin đã lưu.
- Luồng đổi mật khẩu sử dụng cùng quy ước nhập. Trạng thái phải đổi mật khẩu do Backend trả về sẽ mở cửa sổ đổi mật khẩu; liên kết QT42 khôi phục mật khẩu được giữ nguyên.
- Không thay đổi hàm đối chiếu mật khẩu, thuật toán băm, cấp phiên hoặc phân quyền ở Backend. Mã EDOS không lưu mật khẩu trong bộ nhớ của ứng dụng.
- Bản này chưa thay Router Apps Script. Có thể xem xét ngừng tuyến tra cứu loại mật khẩu cũ sau khi kiểm tra toàn bộ các bên sử dụng và bản triển khai đang chạy.

## Kiểm thử và nghiệm thu

Chạy `node tests/edos_login_fast.test.cjs` tại thư mục gốc. Bộ kiểm thử dùng phản hồi máy chủ mô phỏng, không gửi thông tin đăng nhập thật. Kiểm tra bổ sung trên bản triển khai EDOS bằng tài khoản được phép: mật khẩu đã đổi, mã cấp lần đầu, mã tạm QT42, đổi mật khẩu, đăng nhập sai, đăng xuất, đăng nhập lại, tài khoản đổi mật khẩu trên thiết bị khác.

Ở bảng Network, lọc các yêu cầu Backend: không có action `getLoginPasswordMode` trong luồng đăng nhập. Đo thời gian từ bấm Đăng nhập đến trang chủ và thời gian phản hồi action login trên điện thoại và máy tính. Console ghi thời gian xử lý thành công, hoặc timeout/lỗi, không ghi mật khẩu, tài khoản hay token. Mục tiêu 1–3 giây phụ thuộc kết nối và Backend; nếu vẫn chậm, đo thời gian truy xuất dữ liệu, kiểm tra mật khẩu và cấp phiên phía máy chủ trước khi tối ưu tiếp. Không giảm độ an toàn của cơ chế băm hoặc nới lỏng kiểm tra mật khẩu để lấy tốc độ.

## Giai đoạn đăng nhập nhanh bằng thiết bị

Giao diện hiển thị sẵn hai lựa chọn sinh trắc học và mẫu hình/PIN với trạng thái “Sắp có”. Cả hai nút đều bị vô hiệu hóa trên trang sản xuất. Cần tích hợp và nghiệm thu WebAuthn/Passkey phía máy chủ trước. PWA có thể yêu cầu xác minh người dùng, còn hệ điều hành/trình duyệt quyết định phương thức mở khóa sẵn có (vân tay, khuôn mặt, PIN, mẫu hình). Không giả định trình duyệt cho phép ép riêng một phương thức.

Thiết kế cần có:

- Đăng ký Passkey trong Cá nhân sau khi xác thực lại tài khoản đang hoạt động.
- Máy chủ sinh challenge ngẫu nhiên, hết hạn nhanh, dùng một lần và ràng buộc với thao tác, tài khoản và origin/RP ID đã cấu hình. Máy chủ phải kiểm tra đầy đủ dữ liệu WebAuthn, chữ ký và cờ xác minh người dùng trước khi cấp phiên V5.
- Lưu credential ID, khóa công khai và dữ liệu quản lý thông tin xác thực cần thiết. Không lưu ảnh khuôn mặt, vân tay, PIN, mẫu hình hoặc khóa riêng.
- Đăng nhập Passkey chỉ thành công khi xác thực máy chủ hợp lệ và tài khoản còn được phép truy cập. Giữ cơ chế đăng nhập mật khẩu, đổi mật khẩu, khôi phục tài khoản; cho phép người dùng thu hồi Passkey, quản trị viên vô hiệu hóa quyền truy cập của tài khoản.
- Chỉ hiển thị lựa chọn thiết bị khi môi trường hỗ trợ và Backend thực tế đã triển khai. Cần kiểm thử Android, iOS, máy tính dùng Windows Hello, trình duyệt không hỗ trợ, máy dùng chung, mất thiết bị, hủy/challenge hết hạn, chữ ký sai, credential đã thu hồi.

Tham khảo: [MDN Web Authentication API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Authentication_API), [MDN Passkeys](https://developer.mozilla.org/en-US/docs/Web/Security/Authentication/Passkeys), [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html).
