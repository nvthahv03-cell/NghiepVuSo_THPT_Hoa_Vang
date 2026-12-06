# EDOS PUSH V1 — pilot, chưa triển khai production
## Các thành phần
- sw.js: nhận push JSON {kind:"EDOS_PUSH_V1",id:"..."}, hiển thị thông báo chung, không đưa nội dung nội bộ lên màn hình khóa; không cache.
- EDOS_Push_Test.html: thử notification cục bộ; luồng Web Push thực chỉ mở sau status backend xác thực.
- backend/staging/EDOS_PUSH_PILOT.gs: giới hạn tài khoản pilot, đăng ký/hủy thiết bị, gửi thử đúng thiết bị của người đăng nhập.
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
