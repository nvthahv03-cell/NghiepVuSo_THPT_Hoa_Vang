# HVA-EDOS | SDB V2 — giai đoạn 1, bản thử độc lập
Ngày 31/12/2026 · Đối chiếu hồ sơ bàn giao SDB V2 và ghi chú bổ sung của PHT.
**Chưa tích hợp, chưa phát hành, chưa nghiệm thu.** Không thay SoDauBai.html cũ, index, Router, Quản trị, Việc của tôi, EPS hoặc nguồn Google Sheets đang chạy. Mã này chỉ có trong nhánh thử.

## Mở bản thử
Mở `SoDauBai_V2_Thu.html` cùng hai tập JS ngay trong thư mục này (qua web server tĩnh hoặc tải về máy). Không cần tài khoản thật, không nhập dữ liệu thật. Toàn bộ danh mục/giáo viên/học sinh/PPCT là giả định; bản nháp ở trong bộ nhớ của phiên, biến mất khi tải lại. Vai trò chọn trên giao diện là **mô phỏng**, không được dùng làm phân quyền thật.

- GV thấy tiết được phân công; thông tin nguồn không sửa được. Bút Sửa cho PPCT/tên bài, lý do đỏ khi đổi.
- Chọn HS: tìm kiếm nhiều, P/K/CX, đi muộn; P chỉ khi có phép nguồn mẫu đúng tiết. Tích đã điểm danh kể cả không vắng. Điều chỉnh lần sau bắt lý do từng HS.
- Chọn trực tuyến mới thấy phần minh chứng, thiếu link HTTPS thực dạy hoặc chỉ link phòng học bị chặn. Chặn GDTC/QPAN online.
- Lưu nháp / xem trước / lưu chờ ký thử; cả xác nhận EDOS và ký số chưa kích hoạt, không báo hoàn thành.
- Quản lý theo vai trò mẫu, nhận xét GVCN/BGH, nhật ký phiên thử. In thử theo lớp: bìa, phân công, tuần, hướng dẫn. Chưa khớp khổ giấy cuối cùng.
- Ảnh/PDF minh chứng, cổng phụ huynh, duyệt phép và tự cập nhật CX → P, tuần/khóa chính thức, tiến độ/xếp hạng toàn trường, tải dữ liệu thực, lối tắt, nhắc việc/EPS thật chưa tích hợp.

## Đối chiếu 5 ảnh gốc
Bìa (041152); phân công chủ nhiệm/giảng dạy (041206); trang đôi tuần (041213: theo 9 nhóm cột, HT/KL/VS/CC và tổng 10 điểm); hướng dẫn cuối (041220, T/K/Đ/CĐ); CSDL ngành 7.9 (040851). Mẫu cũ SoDauBai.html dùng thang 25/50 và thiếu CC là bản thử trước, không dùng làm chuẩn V2. Chưa phân bổ điểm bốn tiêu chí khi chưa duyệt. Bản in thử dựa trên nhóm cột và thứ tự, không sao chép giao diện CSDL ngành. Không đưa ảnh hoặc tên người/HS từ ảnh vào GitHub.

## Đối chiếu code hiện có
- `SoDauBai.html`, `HVA_SoDauBai_Pilot.js`, `HVA_SDB_EDOS_Bridge.js`: giao diện nhập sổ cũ, nhận dạng OCR dự kiến, chưa có ghi xác nhận thực.
- `TKB_TraCuu.html`: bản TKB nhúng gzip cho tra cứu; không coi TKB nền HKI là lịch thực dạy HKII hoặc hồ sơ điều phối đã duyệt.
- `HVA_Personnel.js`: cơ chế phiên EDOS; `HVA_MyWork_R1.js`: adapter nhắc việc hiện có. Không can thiệp.
- Backend nguồn tham khảo: PCCM_HKII_R13.gs có pccmRoster11_ định danh nhân sự; NV_BDHVS_R5.gs có bdRosterR1_/bdStudentsR5_ và nvsActor_ xác thực. Đây là bản đã lưu, **không xác minh phiên Apps Script đang deploy**. Không dùng hàm BDHVS để nhân bản DS HS hoặc truy cập học sinh toàn trường từ frontend. Không ghi vào các nguồn PCCM, TKB, nhân sự, DS HS.
- Máy chủ mới bên dưới không có cổng điều phối/nguồn đã duyệt thực tế. Chỉ khi đúng nguồn có định danh ổn định, trường dữ liệu và quyền được đối chiếu mới nối.

## Backend Apps Script (chưa cài)
`backend/NV_SDB_V2.gs` + `HVA_SDB_V2_Core.js` (đặt nội dung JS vào file .gs) có các kiểm tra dùng chung, xác thực nvsActor_, nguồn server-side, khóa script, optimistic revision, idempotency, append-only dưới khóa. Snapshot gồm trạng thái, nội dung, lý do, actor và phiên bản; log lấy chuỗi sự kiện SDB_TIET. Không ghi log nhạy cảm ra màn hình. 19 bảng tên đúng hồ sơ bàn giao; các bảng khác hiện là schema dự kiến, chưa có dữ liệu hoặc luồng ghi riêng. Việc phân tách bảng chi tiết từ journal cần migration/vận hành được kiểm thử.

Cài **trên project/sổ thử riêng có quyền giới hạn**, không thay Router đang chạy. Đặt Script Property EDOS_SDB_V2_PILOT_DB trỏ sổ riêng rỗng (không có dữ liệu sản xuất). Chạy SDB2_INIT_PILOT từ editor. Kiểm tra header và quyền chia sẻ. Mặc định EDOS_SDB_V2_PILOT_ENABLED không có hoặc 0. Chưa kết nối nguồn thật thì action trả NOT_READY.
Tuyến thêm vào bản sao Router thử, sau QT41/QT42 guards, chỉ POST (không deploy bằng cách thay toàn Router):
```js
if (action === 'sdbV2') {
  if (typeof sdbV2Route_ !== 'function') return hvaJSON_({ok:false,success:false,message:'SDB V2 chưa cài đặt.'});
  return sdbV2Route_(payload);
}
```
Cần adapter **server-only** `sdbV2VerifiedSource_(verifiedActor, {weekId,classId})` đọc nguồn hiện hành, không từ JSON client. Trả `{verified:true, actor:{id,name,team,bgh,leader,homeClass}, lessons, students, policy,locks}` sau khi xác minh role ở nguồn nhân sự. Lesson tối thiểu gồm id, weekId, classId, date, session, period, subject, team, actualTeacherId, teacherName, sourceVerified, tkbRef, kind, adjustmentApproved/ref nếu cần, approved plan {ppct,title,ref}, permittedStudents đúng phạm vi, dueAt/endAt nếu cấu hình. Student chỉ id/name/classId; không trả giấy phép nhạy cảm. Đảm bảo toàn bộ dữ liệu chỉ dành cho phạm vi của phiên đã xác thực. V2 không nhận một snapshot tự khai từ browser. 
Các operation thử: list/detail/save/review/reminders. save dùng requestId ổn định khi retry, revision đúng, loại DRAFT/PENDING/CONFIRM/REQUEST. CONFIRM phụ thuộc chính sách duyệt, không hỗ trợ ký số, không tự coi là hợp lệ về pháp lý. Thẩm quyền xét điều chỉnh phải được cấu hình trước. Khoá tuần hiện là nguồn adapter, chức năng thao tác khóa và duyệt phép chưa có. Không cho UI thử gọi backend thực.
Rollback: nhánh thử giữ tách biệt; nếu về sau cài sandbox, tắt property, gỡ route sandbox. Không xóa nhật ký, không xóa sheet gốc.

## Kết quả kiểm thử và cổng nghiệm thu
- `node tests/sdb_v2.test.cjs`: 25/25.
- `node tests/sdb_v2_backend.test.cjs`: 10/10 (mock Apps Script, không gọi Sheets thật).
- Các bộ kiểm thử mã lưu cục bộ trước đó: BD cache/home/cards/backend/split, MyWork, PCCM đều chạy đạt. Không coi đây là chạy production/đo thời gian thực.
- Cần test giao diện thật trên mobile/PC, in A3/A4, xác thực nguồn TKB/PCCM/điều phối/PPCT và DS HS, backend Google Sheets thật, concurrent/mất mạng, phân quyền, phép nghỉ/khóa, nhắc việc không báo ảo, hồi quy đầy đủ sau tích hợp, đo thời gian thực.
- Chưa thể nghiệm thu cho tới khi PHT chốt: mức điểm HT/KL/VS/CC (tổng 10), ngưỡng xếp loại, thời hạn ghi/xác nhận/khóa, thẩm quyền duyệt phép/điều chỉnh, quy chế xác nhận/chữ ký số, quyền cán sự, xác thực phụ huynh và bảo mật tệp. Chỉ khởi động sandbox khi có nguồn xác thực và thông số chốt. 
