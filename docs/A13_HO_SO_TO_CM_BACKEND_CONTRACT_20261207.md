# A.1.3 – Hồ sơ tổ chuyên môn: thiết kế tích hợp Backend
Ngày 07/12/2026 · DỰ THẢO KỸ THUẬT, chưa triển khai Apps Script, chưa nghiệm thu.

## 1. Phạm vi và kiến trúc
Kế thừa `docs/EDOS_SINGLE_GATEWAY_FOUR_WORKBOOKS_ARCH_20261109.md` và `contracts/EDOS_DATA_REGISTRY_V1.json`.
Dùng Script Property `EDOS_NV_DB_ID` để chọn kho nghiệp vụ hiện hành sau khi đối chiếu cấu hình thật. Không tạo một Google Sheet riêng cho mỗi tổ, không hardcode ID/token, không sửa các action A22, KT01/KT02, A.5.2 hoặc hồ sơ đã PASS. Các tên bảng và action dưới đây là **đề xuất mới**, chưa tồn tại được xác minh trong Web App.
A chỉ lập/nộp/cập nhật. B tra cứu và trích xuất; Điều hành giao việc/kiểm tra. Không ghi kép dữ liệu nhiệm vụ sang hai kho.

## 2. Schema đề xuất
| Tab | Trường chính | Ràng buộc |
|---|---|---|
| NV_A13_PLAN | recordId, schoolYear, teamId, kind, subjectId, grade, revision, title, driveUrl, note, actorId, createdAt, requestId | kind TEAM hoặc SUBJECT; phiên bản bất biến, không ghi đè. TEAM không có subjectId/grade; SUBJECT có môn và khối theo danh mục chính thức. |
| NV_A13_BOOK | recordId, schoolYear, teamId, kind, activityTitle, activityDate, startTime, endTime, place, chairId, secretaryId, attendanceJson, contentJson, evidenceUrl, revision, workflowState, actorId, createdAt, requestId | kind SHCM/HOP/KHAC; KHAC không bắt buộc thư ký, điểm danh; biên bản có chủ trì, thư ký, thành phần. Sổ là nhóm bản ghi theo teamId + schoolYear, không cần 7 file. |
| NV_A13_RESULT | recordId, schoolYear, teamId, planId, taskId, revision, reportDate, state, completedDate, result, reason, nextAction, evidenceRef, actorId, createdAt, requestId | taskId tham chiếu nguồn nhiệm vụ chính thức; hạn và phạm vi đọc từ nguồn, không tin dữ liệu client; lịch sử cập nhật bất biến. |
| NV_A13_AUDIT | eventId, recordId, actorId, action, eventAt, requestId, outcome | Lưu metadata cần thiết; không lưu token, mật khẩu hoặc toàn bộ nội dung biên bản vào nhật ký. |

Không khởi tạo các tab nếu chưa xác nhận đúng kho nghiệp vụ và quyền ghi. Các schema này cần được đối chiếu với kho nhiệm vụ và danh mục nhân sự hiện hành; không tự tạo teamId hay subjectId bằng tên hiển thị.

## 3. Action đề xuất (POST qua Gateway hiện hữu)
- nvsA13Capabilities: xác minh phiên, vai trò, teamId, phạm vi thực hiện; không đồng nghĩa với khả năng ghi dữ liệu nếu chưa triển khai.
- nvsA13SubmitPlan: nhận liên kết kế hoạch tổ/môn, lưu phiên bản mới.
- nvsA13SaveBookDraft: lưu dự thảo biên bản/hoạt động.
- nvsA13ConfirmBook: xác nhận theo vai trò được giao, kiểm tra revision hiện hành; không đồng nhất thao tác xác nhận với chữ ký điện tử hợp pháp.
- nvsA13UpdateResult: cập nhật kết quả nhiệm vụ có tham chiếu nguồn.
- nvsA13List / nvsA13Get: chỉ đọc theo quyền, dùng tại B; không trả hồ sơ của tổ khác cho người không có quyền.

Mọi action phải dùng Auth/Personnel chính thức trên server. Không nhận username, vai trò, teamId hoặc trạng thái xác nhận từ client làm căn cứ cấp quyền. Nếu chưa xác minh actor thì từ chối. Chỉ phản hồi thành công khi bản ghi đã được ghi nhận; trả recordId, revision, trạng thái và requestId. Chống gửi trùng theo actor + action + requestId, khóa ghi đồng thời và kiểm tra revision; nếu requestId cũ đi kèm payload khác thì báo xung đột. Không giả lập thành công.

## 4. Phân quyền đề xuất, cần BGH chốt
- TTCM: nộp kế hoạch tổ; lập và cập nhật hồ sơ thuộc tổ mình, xác nhận theo thẩm quyền.
- TPCM/NTCM/thư ký: chỉ thao tác theo phân công và phạm vi được server xác thực; không mặc định có quyền xác nhận.
- GV: cung cấp kết quả khi được giao, không có quyền ghi sổ thay TTCM mặc định.
- BGH: xem/kiểm tra theo phân quyền; không tự động sửa nội dung của tổ.
- Không công khai liên kết Drive. Chỉ kiểm tra hoặc cấp quyền chia sẻ theo quy định nhà trường; không tự động cấp quyền toàn miền.
- Dữ liệu do AI/micro tạo chỉ là dự thảo; người lập thẩm định trước khi ghi. Không tự giao nhiệm vụ, không tự xác nhận.

## 5. Tiêu chí nghiệm thu
1. TTCM tổ A nộp kế hoạch, server trả mã thật, kiểm tra đúng kho NV; nộp lại cùng requestId không nhân đôi.
2. TPCM/GV không được phân công, phiên hết hạn và TTCM tổ B bị từ chối khi ghi/xem hồ sơ tổ A.
3. Kế hoạch môn kiểm tra môn/khối theo phân công thật; phiên bản mới không làm mất phiên bản trước.
4. SHCM/HOP có thông tin biên bản; KHAC không buộc thư ký hay điểm danh. Xác nhận theo thẩm quyền, sửa sau xác nhận phải có phiên bản/lưu vết.
5. Cập nhật kết quả tham chiếu nhiệm vụ tồn tại; ngày hoàn thành không sau ngày cập nhật; server tính đúng trạng thái hạn từ nguồn và yêu cầu nguyên nhân/biện pháp khi phù hợp.
6. Giao việc liên thông chỉ sau khi tuyến nhiệm vụ chính thức và phân quyền được xác nhận; không dual write.
7. B tra cứu đúng tổ/năm học, xuất đúng dữ liệu đã lưu; không trộn bản nháp vào hồ sơ xác nhận.
8. Kiểm thử hồi quy các nghiệp vụ đã PASS, không đổi route, schema hoặc dữ liệu của chúng.
9. Kiểm tra thực tế trên điện thoại, máy tính, tài khoản TTCM/TPCM/GV/BGH. Chỉ mở nút gửi/lưu sau khi action và kho thật được xác minh.

## 6. Trạng thái hiện tại
Bốn cửa A.1.3 đã có giao diện thử trên GitHub. Chưa có bằng chứng backend A.1.3, quyền server, ghi dữ liệu thật hay tra cứu B đã hoạt động. Các nút lưu/nộp chính thức tiếp tục khóa. Cần mã Apps Script/Router hiện hành và xác nhận kho nghiệp vụ để tích hợp; không dùng thử các action đang phục vụ chức năng PASS để ghi hồ sơ A.1.3.
