# HVA–EDOS V5 | A.2.1 ↔ KT01 – Đăng ký lịch kiểm tra không tập trung

**Triển khai theo Kế hoạch 400/KH-THPTHV ngày 18/11/2026.** Sử dụng cùng Backend EDOS V5 đang cấp `hvaSessionToken` và cùng CSDL `EDOS_DH_DB_ID`. Không tạo backend riêng hoặc `doGet/doPost` thứ hai.

## Mã frontend đã cập nhật trên GitHub

- `NVS_BieuMau_NghiepVu.html`: mở A.2.1, nút đầu tiên **Đăng ký lịch KT**, giữ nguyên hai nút **Mở mẫu trên Drive** và **Nộp hồ sơ**.
- `NVS_A21_DangKyLichKT.js`: giáo viên nhập trực tiếp, xem lịch của mình, sửa lịch chưa gửi TTCM. Chỉ báo thành công khi Backend xác nhận.
- `KT01_QuanLyDotKiemTraVaThi.html` và `KT01_LichKiemTra_KhongTapTrung.js`: TTCM xem lịch theo tổ, xác nhận đầy đủ và gửi BGH; BGH xem lịch toàn trường, phê duyệt hoặc trả lại. Chưa phát hành lịch thành kế hoạch riêng.
- `backend/patches/35_DH_KT01_LICH_KT_KHONG_TAP_TRUNG.gs`: module server duy nhất cho lịch, kiểm tra trùng tiết và giới hạn 02 môn/lớp/buổi.

## Việc phải làm tại dự án Apps Script V5 đang vận hành

1. Thêm file `35_DH_KT01_LICH_KT_KHONG_TAP_TRUNG.gs` vào đúng Apps Script V5. Không sửa hàm đã PASS, không tạo Router mới.
2. Trong **doGet** hiện hành, ngay trước nhánh mặc định `Action GET không hợp lệ`, thêm:
```javascript
if (['ktScheduleList','ktScheduleBatches'].includes(action)) {
  return hvaKTLGet_(action,params);
}
```
3. Trong **doPost** hiện hành, ngay trước nhánh mặc định `Action POST không hợp lệ`, thêm:
```javascript
if (['ktScheduleSave','ktScheduleTeamSubmit','ktScheduleDecide'].includes(action)) {
  return hvaKTLPostDispatch_(action,payload);
}
```
4. Kiểm tra hàm nhân sự `nvsPCDKReadPeople_` đang trả **đúng nguồn nhân sự Cuộc họp đã PASS**, có `username`, `hoTen`, `toBoPhan`, `viTriViecLam`; không thay bằng Sheet khác. Nếu schema khác, cần map về các trường này trong module 35; không nới lỏng xác thực.
5. Kiểm tra `CommonDb.ensureSheet` thực sự ghi vào **CSDL điều hành V5 chính thức**; không mở dữ liệu ở spreadsheet kiểm thử hoặc nguồn cũ.
6. Triển khai lại Web App đúng deployment URL mà frontend đang dùng (giữ nguyên URL `/exec`). Nếu triển khai mới đổi URL, cần cập nhật **đồng bộ** ở A.2.1 và KT01.

## Cấu trúc dữ liệu

**Một spreadsheet CSDL điều hành chung**, chứa 3 tab: `DH_KT01_LICH_KTTT` (bản đăng ký), `DH_KT01_LICH_DUYET_TO` (gói xác nhận tổ và BGH), `DH_KT01_LICH_LOG` (nhật ký). Không tạo một file Google Sheet cho mỗi giáo viên.

## Quy tắc nghiệp vụ đã mã hóa

- Ngày 14/12/2026–05/01/2027 (bao gồm hai đầu mốc); theo chỉ đạo 07/12 chỉ loại trừ 24–25/12/2026 theo ngày. Ca không có TKB hoặc trùng lịch tập trung vẫn không được đăng ký.
- Loại trừ ca tập trung theo khối tại Phụ lục III (21/12 sáng khối 12, chiều khối 11; 22/12 sáng khối 10, chiều khối 12; 23/12 sáng khối 11, chiều khối 10).
- Không trùng tiết và không quá 02 **môn khác nhau trên cùng lớp, ngày và buổi**, đối chiếu toàn bộ đăng ký của trường.
- GV chỉ sửa lịch của chính mình khi còn trạng thái `WAIT_TTCM`.
- TTCM chỉ xác nhận tổ của mình; bắt buộc xác nhận đã đối chiếu PCCM và ghi căn cứ rà soát trước khi gửi BGH.
- BGH duyệt hoặc trả lại theo **gói toàn tổ**; trả lại phải ghi lý do; lưu người xử lý và thời điểm.
- **Không có quyết định tự động từ AI**. Trước mắt dùng quy tắc xác định chắc chắn để chặn lỗi; chỉ bổ sung AI gợi ý khi có dữ liệu chính xác về PCCM/TKB và có nguồn AI đang PASS.

## Hạn chế cần hoàn thiện trước khi nghiệm thu toàn tuyến

- Chưa được phép coi việc TTCM tích ô “đã đầy đủ” là **tự động đối chiếu đủ giáo viên/lớp**; để tự động xác minh cần đối chiếu PCCM/B1 chính thức, loại trừ các lớp/hoạt động không có bài kiểm tra định kỳ.
- Chưa có cơ chế thay đổi lịch **sau khi BGH đã duyệt**; phải xây dựng trình điều chỉnh có lịch sử trước khi cho phép sửa.
- Chưa tạo thông báo nhiệm vụ C4 hay công bố lịch tới giáo viên qua một lịch chính thức.
- Chưa kiểm thử Backend V5/Sheet thực tế; không ghi trạng thái PASS vận hành.

## Đã thử nghiệm độc lập trên module (mô phỏng CSDL)

Kết quả chạy test giả lập trong môi trường JavaScript: GV lưu lịch; ngăn trùng tiết; ngăn môn thứ ba cùng buổi; ngăn ca tập trung; GV thường không thể trình tổ; TTCM trình tổ; BGH duyệt; GV tra cứu trạng thái đã duyệt. Đây là **kiểm thử logic**, không phải kiểm thử Apps Script deployment.

## Nghiệm thu thực tế cần đủ các bước

1. Đăng nhập GV ở NVS, lưu lịch, nhận xác nhận từ Backend và thấy bản ghi mới đúng Sheet.
2. Đăng nhập GV thứ hai, đăng ký trùng tiết/đăng ký môn thứ ba, phải thấy lỗi.
3. Đăng nhập TTCM tổ Toán–Tin, đối chiếu phân công 11 GV và các lớp cần lịch; xác nhận đầy đủ, gửi BGH.
4. Đăng nhập BGH, thấy bản tổng hợp tổ và các lịch toàn trường; phê duyệt hoặc trả lại có ý kiến.
5. GV/TTCM xem trạng thái cập nhật; kiểm tra log, quyền truy cập tổ khác và token hết hạn.


## A.3.1 — bản thử nghiệm 07/12/2026 (chưa merge main, chưa Deploy)

- Tên nghiệp vụ hiển thị A.3.1; giữ ID/kết nối A.2.1 nội bộ hiện hành để không đổi luồng Nộp hồ sơ.
- Thay module 35 hiện có bằng bản cùng nhánh, không cài đồng thời hai bản. Router GET giữ nguyên. Bổ sung **ktScheduleSuggest** vào danh sách action POST trỏ về **hvaKTLPostDispatch_**, không tạo doPost thứ hai. Action riêng chỉ trả tối đa 5 ca, không ghi đăng ký.
- CSDL Điều hành giữ nguyên 3 tab. Không thay đổi 9 đăng ký hiện có (3 WAIT_TTCM, 6 DRAFT). Kiểm tra toàn trường tại save/send/team submit/approve trong lock hiện có.
- Nguồn TKB đọc trực tiếp workbook TKB lần 2 áp dụng 02/11/2026, tab TKB GIÁO VIÊN, đúng họ tên từ nhân sự chuẩn, không đoán khớp tên. Tiết 1–5 trong mỗi buổi; TKB nguồn ghi chiều 6–10. Khi đổi phiên bản TKB phải cập nhật adapter; không tự suy diễn lịch mới. Cần đối chiếu PCCM/username và xác nhận đủ các môn (nhất là GDTC, QPAN, các tiết chưa có dữ liệu) trước triển khai chính thức. Thiếu nguồn thì chặn, không tự chọn lớp hoặc tiết.
- Đã điều chỉnh chính sách ngày theo chỉ đạo 07/12: chỉ loại 24–25/12; không tự loại 01/01 hoặc Chủ nhật. Giữ kiểm tra môn/ca tập trung và TKB; BGH xác nhận lịch học thực tế trước triển khai, nhất là 01/01. Kiểm thử 9/9 mốc ngày và chặn ca không có TKB.
- Trợ lý đề xuất ca bằng quy tắc xác định, không gửi dữ liệu giáo viên sang AI ngoài. Ca chọn chỉ điền form, không tự lưu; lưu lại kiểm tra toàn bộ. Chỉ giữ nguyên lớp/môn/số tiết/phòng trong đề xuất.
- Kết quả kiểm thử JavaScript: 9 ca kiểm tra xung đột và 9 ca TKB/gợi ý; đọc thử 61 khối TKB thật, 51 có slot qua bộ lọc, 10 không có. Đối chiếu 9 hồ sơ cũ: 9 không trùng theo bộ lọc, 6 khớp TKB và đủ điều kiện cấu trúc, 2 chưa có lớp/môn khớp và 1 thiếu phòng; không sửa các hồ sơ đó. Đây là kiểm tra offline trên dữ liệu đọc, không phải nghiệm thu Apps Script hay trình duyệt.
- Nghiệm thu: xác thực nguồn TKB mới nhất và tên tài khoản, kiểm tra đăng ký hai GV đồng thời, lớp/môn ngoài phân công, 2 môn/buổi, trùng phòng, gợi ý không ghi, lưu ca gợi ý, luồng TTCM và BGH; kiểm tra lại 3 hồ sơ cũ. Sau khi module 35 và Router đã được cài đúng và deploy bản thử, kiểm thử bằng tài khoản GV; chỉ merge frontend lên main sau khi xác nhận.


## A.3.1 R3 — Ma trận đăng ký trực tiếp

- NVS_BieuMau_NghiepVu.html: nút ĐĂNG KÝ, ma trận hai buổi, 7 cột theo tuần, chọn độ dài 1–5 tiết; màu xanh đủ điều kiện, đỏ không đủ điều kiện (bấm xem nguyên nhân), xanh dương lớp/môn khác, xám thiếu TKB/ngoài khung. Viền cam cho ô đã chọn. Giữ phần nhập và bảng xem trước hiện có.
- NVS_A21_DangKyLichKT.js: chọn lớp/môn theo nguồn TKB, hình thức/phòng trước khi mở ma trận; chọn ca chỉ điền biểu mẫu. Bảng cũ bị vô hiệu hóa khi đổi lớp, môn, phòng, số tiết, tuần, tài khoản hoặc mở hồ sơ khác. Không tự giữ chỗ hoặc ghi lịch.
- Module 35: dùng chính action POST ktScheduleSuggest với view='matrix', week='yyyy-MM-dd', length=1..5 và record như cũ. Trả matrix.version=A31_MATRIX_R3, 7 ngày, 70 ô (2 buổi × 5 tiết × 7 ngày); server xác định trạng thái. Không thêm action Router mới ngoài ktScheduleSuggest đã nêu. Cả ma trận, gợi ý, lưu đều chặn dữ liệu TKB mâu thuẫn trong nguồn đã đọc.
- Ngày 14/12/2026–05/01/2027; chỉ loại 24–25/12 theo ngày. Ô ngoài khung, không có TKB hoặc trùng ca tập trung không được chọn. Không khẳng định TKB tuần lặp lại là lịch học thực tế ngày nghỉ; phải xác minh các ngày đặc biệt với BGH.
- Kiểm thử bổ sung: 13/13 ca ma trận backend, 3/3 tình huống TKB mâu thuẫn, 4/4 kiểm thử thao tác với DOM giả lập. Đã kiểm tra cú pháp frontend và backend, 7 script inline của HTML. Chưa kiểm thử trình duyệt thật, đồng thời nhiều người hoặc Apps Script đang vận hành. Nhánh phát triển chưa merge main.


## A.3.1 — KIỂM THỬ NGHIỆP VỤ (TEST R1)

- Dùng module 35 mới nhất trên main. Router giữ nguyên nếu đã có ktScheduleSuggest trong nhóm POST; không bổ sung action khác.
- Cửa sổ riêng dành cho BGH/Admin có quyền được xác thực tại server từ nhân sự chuẩn. Không đổi session/actor, không đăng nhập thay GV. Danh mục chỉ gồm nhân sự khớp duy nhất họ tên với TKB và có lớp/môn đủ điều kiện theo nguồn hiện có.
- Các view testCapability, testCatalog, testMatrix, testSuggest, testCheck dùng action ktScheduleSuggest và thoát trước các helper có khả năng tạo sheet/ghi dữ liệu. Chỉ đọc bảng lịch hiện có; nếu bảng hoặc JSON nguồn hỏng thì báo lỗi. Chặn mọi action lưu/gửi có view test.
- Kịch bản REAL đọc lịch hiện có; TEACHER/CLASS/LIMIT/ROOM chèn xung đột giả lập trong bộ nhớ từng ca, không lưu. Gợi ý trong REAL dùng thuật toán chung; trong kịch bản giả lập toàn bộ ca bị chặn thì không đề xuất.
- Kiểm thử mock 17/17 tình huống (quyền, phiên, danh mục, ca, 4 xung đột trên check và matrix, 70 ô, gợi ý, chặn ghi). Mock cố ý ném lỗi nếu gọi lock hoặc CommonDb.ensureSheet. Chưa thử trên Web App đang hoạt động.
- Nghiệm thu: cập nhật module 35, Deploy New version giữ nguyên URL /exec, đăng nhập BGH, mở A.3.1 và kiểm tra nút KIỂM THỬ NGHIỆP VỤ; chọn GV có TKB, phòng giả định, mở ma trận và thử 4 kịch bản. Đối chiếu số dòng CSDL trước/sau; kiểm tra tài khoản GV không thấy nút và server từ chối. Chưa mở rộng ra các nghiệp vụ khác.
