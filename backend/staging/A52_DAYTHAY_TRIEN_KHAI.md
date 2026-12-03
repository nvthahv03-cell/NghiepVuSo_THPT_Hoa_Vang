# HVA–EDOS | A.5.2 – Tích hợp rà soát và trình phương án dạy thay
**STAGING – chưa triển khai Web App, chưa nghiệm thu.**

## 1. Tệp bổ sung
- NV_A52_DAYTHAY_PREVIEW.gs: rà soát hồ sơ, nhân sự, TKB, xung đột đã biết.
- NV_A52_DAYTHAY_WORKFLOW.gs: trình PHT CM, xem phương án, yêu cầu TTCM rà soát lại.

## 2. Tích hợp có kiểm soát
Đối chiếu với bản Apps Script đang triển khai trước khi sửa. Bản Router tham chiếu 28/11/2026 có danh sách trắng POST cho A52; bổ sung năm action vào đúng danh sách này, không thay toàn bộ Router:
```js
"nvA52SubstitutePreview",
"nvA52SubstitutePropose",
"nvA52SubstituteReturn",
"nvA52SubstituteReview",
"nvA52SubstituteCapabilities"
```
Trong nvA52Route_, sau xác thực nvsActor_, lấy actor từ nvA52People_, giữ script lock và đọc rows từ nvA52Sheet_, trước nhánh điều phối bốn tác vụ hiện có, bổ sung:
```js
if (action === 'nvA52SubstitutePreview') {
  return nvsResp_(nvA52SubstitutePreview_(p,a,people,rows));
}
if (NV_A52_SUB_WORKFLOW_ACTIONS_.includes(action)) {
  return nvsResp_(nvA52SubWorkflow_(action,p,a,people,sh,rows));
}
```
Kiểm tra phân quyền thực tế của QT02 và phạm vi actor. Cấu hình Script Property EDOS_PHT_CM_USERNAME bằng username PHT phụ trách chuyên môn đã được quản trị viên xác nhận, không dùng họ tên, không mặc định tất cả PHT. Không lưu giá trị trong GitHub. Script Property EDOS_A52_WORKFLOW_STAGING_ENABLED mặc định không có hoặc FALSE; chỉ đặt TRUE trên môi trường thử nghiệm sau khi xác nhận cấu hình PHT CM và phạm vi nhân sự. Thiếu cấu hình hoặc cờ bật thì cả tuyến xử lý bị khóa. Không đổi mã DAYTHAY, không thay tiêu đề cột, không ghi đè lịch sử cũ.

## 3. Phạm vi
- CHO_TTCM → CHO_PHT_CM khi trình phương án có nhân sự sơ bộ hoặc báo cáo khó khăn.
- CHO_PHT_CM → CHO_TTCM khi PHT CM yêu cầu rà soát lại.
- Ghi trạng thái, payload, lịch sử cùng một range; chống lặp requestId.
- Mọi phản hồi đều chưa phân công chính thức. Không thông báo đã gửi.
- Giao diện NVS_DayThay.html đã nối nút trình phương án và trả rà soát với action mới. Chỉ mở khi action Capabilities xác nhận đúng quyền, trạng thái hồ sơ và cờ staging; danh sách nhân sự để trình phải lấy từ Preview phía máy chủ. Chưa triển khai/kiểm thử tương tác thực tế. Khi mạng lỗi, cần tải lại hồ sơ để đối chiếu trạng thái trước khi gửi lại.
- Phải tích hợp PCCM, tình trạng nhân sự, đơn nghỉ, lịch công tác, lịch dạy bù, mượn/đổi tiết, và kiểm tra thẩm quyền trước khi bổ sung phê duyệt phân công. Không kích hoạt khi thiếu nguồn dữ liệu.
- Cần kiểm tra lại trường role thực tế và cách phân quyền theo QT02 trước triển khai; mã thử nghiệm dùng role TTCM/PHT chính xác, khóa khi không khớp.

## 4. Kiểm thử trước nghiệm thu
Dùng bản sao CSDL thử nghiệm và các tài khoản kiểm thử GV/TTCM/PHT CM/PHT khác/TPCM. Kiểm tra phạm vi tổ, gửi lặp, mã nhân sự trùng, phiên bản TKB đổi, ghi lại lịch sử, PHT trả rà soát, thiếu cấu hình, quyền bị thu hồi. Xác nhận hồ sơ cũ giữ nguyên. Chỉ sau khi kiểm thử tích hợp thành công mới triển khai bản Web App chính thức.
