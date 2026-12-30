# Trợ lý AI HVA-EDOS — Quy tắc điền biểu mẫu triển khai V1
Mục đích: mỗi văn bản mới dùng chung quy trình, không viết lại mẫu riêng. Quy tắc nằm trong HVA_EDOS_Notice_AI_Rules.js, được nạp từ trang Thông báo. Gọi dịch vụ askVirtualAssistant hiện hành; đây là chỉ dẫn nghiệp vụ được phiên bản hóa và bộ kiểm tra dữ kiện, không phải huấn luyện lại trọng số AI.

## Sử dụng
1. Chọn văn bản từ Kho như thường lệ. Bấm **AI điền nhanh từ văn bản** hoặc mở Trợ lý AI và tạo dự thảo chi tiết.
2. Trợ lý dùng PDF đã đọc, hoặc đọc văn bản Kho phát triển bằng API quyền truy cập hiện có. Nếu tệp chưa đọc được (PDF scan, kho đồng bộ chưa cung cấp nội dung PDF), chọn tệp có chữ để đọc trực tiếp hoặc dán nội dung. Việc này không thay đổi tệp đính kèm để phát hành.
3. AI trả dự thảo và cấu trúc nghiệp vụ: thời hạn, khóa BD, đối tượng, link học, chuyên đề/đợt, deadline của người học, thông tin báo cáo riêng của BGH, đề xuất bình chọn khi có căn cứ.
4. Kiểm tra phiếu đề xuất cạnh nội dung. Chọn **Điền form**, rồi chọn người nhận và gửi theo quy trình cũ. Không tự gửi, không tự bổ sung người nhận hoặc cấp quyền tài liệu. Khóa cùng tên và đối tượng có thể được gợi ý liên kết; BGH kiểm tra trước khi dùng.
5. Hạn “trước ngày” được tính tới hết ngày liền trước; nếu chỉ ghi ngày, giờ kết thúc mặc định 23:59 để BGH xác nhận. Không tự lấy ngày ký văn bản hay hạn báo cáo Sở làm hạn người học. Báo cáo cấp trường được hiển thị riêng trong đề xuất, không tự ghi vào trường reportDeadline/reportUrl của khóa sau khi phát hành; BGH có thể thiết lập riêng trong quản trị khóa khi cần.
6. Link và trích dẫn ngày/đợt phải khớp chữ nguồn. Nếu thiếu/có mâu thuẫn, bỏ trống hoặc không tự bật liên thông; BGH rà soát. Dự thảo câu hỏi, phương án và nội dung vẫn cần người có thẩm quyền kiểm tra. Không xem bình chọn là xác nhận học tập.
7. Mẫu riêng CV 7462 chỉ giữ tạm trong đợt hiện tại, ẩn khi hết hạn. Những văn bản mới dùng quy tắc chung.

## Kiểm thử
- node tests/notice_ai_rules.test.cjs — fixture dựa trên 7462, văn bản thông thường, khóa học sinh mới, tình huống nhầm hạn, URL, chủ thể, thiếu căn cứ, poll. Phản hồi AI được giả lập; không phải bằng chứng dịch vụ AI thực trả đúng hoặc đã gửi dữ liệu.
- node tests/bd_r2_quick.test.cjs; node tests/bd_r2.test.cjs; node tests/bd_r2_cards.test.cjs — kiểm thử hồi quy.
- Sau cập nhật: tải lại EDOS. Thử một văn bản thật, kiểm tra dự thảo, tuyệt đối chưa bấm phát hành nếu chưa xác minh. Chưa thử trên trình duyệt điện thoại, dịch vụ AI/Sheets thực tế.
