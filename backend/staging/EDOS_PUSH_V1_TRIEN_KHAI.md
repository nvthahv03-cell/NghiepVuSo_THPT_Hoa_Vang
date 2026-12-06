# EDOS PUSH V1 — pilot, chưa triển khai production
## Các thành phần
- sw.js: nhận push JSON {kind:"EDOS_PUSH_V1",id:"..."}, hiển thị thông báo chung, không đưa nội dung nội bộ lên màn hình khóa; không cache.
- EDOS_Push_Test.html: thử notification cục bộ; luồng Web Push thực chỉ mở sau status backend xác thực.
- backend/staging/EDOS_PUSH_PILOT.gs: module duy nhất cho pilot, đăng ký/hủy thiết bị, gửi thử và điều phối tự động. File AUTO_PILOT riêng chỉ là bản tham chiếu cũ.
- backend/staging/edos-push-relay: Node web-push, chỉ nhận request có secret, kiểm tra endpoint nhà cung cấp, không nhận nội dung thông báo tùy ý.
## Triển khai sau khi có quyền hạ tầng
1. Xác nhận nvsActor_(payload) trên Apps Script hiện hành thực sự kiểm tra sessionToken, không tin username phía client. Sao lưu dự án. Tạo bản staging riêng.
2. Triển khai relay trên dịch vụ HTTPS được nhà trường phê duyệt (ví dụ Cloud Run). Cài dependency, kiểm thử. Tạo VAPID bằng web-push generate-vapid-keys; quản lý khóa riêng, secret bằng secret manager/env. Không commit khóa. Cấu hình VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, EDOS_RELAY_SECRET (ngẫu nhiên >=32 ký tự).
3. Thêm module GS và route doPost, chỉ với 4 action:
   if (['edosPushPilotStatus','edosPushPilotRegister','edosPushPilotUnregister','edosPushPilotTest'].includes(action)) return edosPushPilotRoute_(payload);
   Đối chiếu tên biến Router thực tế trước khi chèn. Không thay router hoặc auth hiện hành.
4. Script Properties: EDOS_PUSH_RELAY_URL (HTTPS host), EDOS_PUSH_RELAY_SECRET, EDOS_PUSH_VAPID_PUBLIC; EDOS_PUSH_PILOT_USERS (username thực đã xác minh); EDOS_PUSH_PILOT_ENABLED=YES chỉ sau thử nghiệm an toàn. Mặc định tắt.
5. Test local trước, sau đó status, subscribe, remote push, unsubscribe. Phải xác nhận trên Android/iOS, bao gồm nhận lúc đóng ứng dụng. Browser có thể hiển thị dấu chấm thay vì số.
6. Production chưa được nối: cần đọc chính xác luồng publishDocument đã commit người nhận; bổ sung outbox bền vững + idempotency, retry giới hạn, xóa endpoint 404/410, hủy subscription khi logout/đổi tài khoản, kiểm tra phiên/lease thiết bị và kiểm thử nhiều người nhận. Chỉ phát push từ danh sách người nhận đã được Backend lưu thành công, không lấy danh sách từ request phía client. Không đưa session token, tiêu đề nội bộ hoặc nội dung hồ sơ vào push. Không bật tự động gửi đại trà trước khi đạt nghiệm thu.
## Giới hạn pilot
Tối đa 20 endpoint; lease 24h, mỗi thiết bị thử một lần/30s; registry pilot không phải CSDL production. Hủy đăng ký ở trang thử nghiệm sau khi hoàn thành. Không có cloud relay đã triển khai hoặc VAPID đã cấu hình trong repo; không xác nhận delivery chỉ dựa trên phản hồi relay.

## Pilot thông báo tự động từ dữ liệu thật (bổ sung)
- Đã đối chiếu metadata bảng Điều hành DB_04_ThongBao, sheetId 1180970305: A mã thông báo, D username người nhận, I thời gian tạo, J đã đọc, M trạng thái. Module chỉ đọc các cột này và dòng tiêu đề, không sửa dữ liệu nguồn.
- Từ commit 515dc98, bộ điều phối tự động đã được hợp nhất vào EDOS_PUSH_PILOT.gs. Chỉ cập nhật toàn bộ file EDOS_PUSH_PILOT.gs hiện có; KHÔNG cài EDOS_PUSH_AUTO_PILOT.gs riêng (bản tham chiếu cũ). Nếu đã cài bản riêng, loại bỏ các định nghĩa trùng trước khi cập nhật. Sau khi Web Push thủ công PASS, bật EDOS_PUSH_PILOT_AUTO=YES. Chỉ tài khoản pilot được phép tích chọn nhận tự động trong 60 phút trên trang test. Tạo trigger thời gian 1 phút cho edosPushPilotDispatch_ bằng Apps Script. Kiểm thử một thông báo gửi riêng tài khoản pilot khi ứng dụng đóng; kiểm tra một tài khoản khác không nhận nhầm. Không gửi lại lịch sử trước lúc đăng ký.
- Giới hạn pilot: 20 thông báo đã tiếp nhận mỗi lease 60 phút, tối đa 3 thử cho mỗi thông báo; quét 2.000 dòng cuối; từ chối ngày giờ không phải Date hoặc trạng thái không đúng MỚI. Không dùng pilot cho tải toàn trường. Dịch vụ push chấp nhận không đồng nghĩa thiết bị nhận.
- Trước khi đổi tài khoản hoặc đăng xuất trong pilot, hủy đăng ký trên trang test. Chưa có cơ chế thu hồi liên kết tự động xuyên tất cả luồng logout; do đó tuyệt đối chưa bật production. Tắt EDOS_PUSH_PILOT_AUTO để dừng gửi tự động.
- Chưa có quyền triển khai trực tiếp Apps Script hoặc cloud relay từ phiên này. Không xác nhận đã cài trigger/khóa VAPID. Không commit bí mật.
