# EDOS_CHAT – Tệp đính kèm R1 (STAGING)

## Phạm vi
Giao diện index.html hỗ trợ Ctrl+V ảnh, kéo thả, chọn ảnh, chụp ảnh, chọn nhiều tệp, xem trước và tải xuống. Các nút gửi tệp chỉ mở nếu máy chủ trả capabilities đúng phiên bản. Tin nhắn văn bản tiếp tục dùng chatSendMessage cũ. Ghi âm, phản hồi, thu hồi, chuyển tiếp, PUSH Chat và truy xuất kiểm toán toàn bộ chưa thuộc R1.

## Cài đặt thử nghiệm (quản trị viên Apps Script)
1. Sao lưu dự án Apps Script và CSDL; đối chiếu module hiện hành có nvsActor_, hvaChatRequire_, hvaChatActive_, hvaChatRows_, hvaChatSheet_, hvaChatSafe_, hvaChatOut_, HVA_CHAT_CFG_, hvaChatKey_. Không thay các hàm này.
2. Thêm file EDOS_CHAT_FILES_R1.gs từ backend/staging. Không thêm doGet/doPost mới.
3. Dùng CSDL thử nghiệm riêng. Kiểm tra 9 cột A:I của HVA_CHAT_TINNHAN đúng như module. Nếu J1 trống và toàn cột J không có dữ liệu, đặt J1 = Tệp đính kèm JSON; không chèn cột hay ghi đè dữ liệu. Giữ nguyên các tab nhóm/thành viên/nhật ký/thông báo.
4. Tạo thư mục Drive riêng thuộc tài khoản thực thi Web App, không chia sẻ trực tiếp, không đặt trong thư mục chia sẻ hoặc Shared Drive. Kiểm tra cả quyền thừa kế và quyền tổ chức. Đặt Script Properties EDOS_CHAT_PRIVATE_FOLDER_ID = ID thư mục thử nghiệm. EDOS_CHAT_FILES_ENABLED mặc định không có hoặc NO.
5. Trong doPost, sau các guard xác thực/khôi phục/bảo trì hiện hành và ngay sau nhánh hvaChatRoutePost_(action, payload), bổ sung đoạn dưới. Không thay tuyến Chat cũ, không bổ sung GET cho tệp.
```javascript
if (["chatAttachmentCapabilities", "chatSendAttachments", "chatListAttachments", "chatGetAttachment"].includes(action)) {
  if (typeof edosChatFileRoute_ !== "function") {
    return hvaJSON_({ok:false,success:false,message:"Chưa cài module EDOS_CHAT_FILES_R1."});
  }
  return edosChatFileRoute_(action, payload);
}
```
6. Cấp quyền Drive cần thiết cho tài khoản thực thi; triển khai Web App thử nghiệm. Chỉ bật EDOS_CHAT_FILES_ENABLED=YES khi CSDL và thư mục riêng đã xác minh. Kiểm tra quyền truy cập thành viên trên máy chủ. Không công khai link Drive hoặc cấp quyền anyone-with-link.
7. Frontend index.html trên main dùng endpoint hiện hành. Chỉ kiểm thử có ghi trên môi trường thử nghiệm hoặc nhóm test được quản trị phê duyệt sau khi xác minh cấu hình. Không tự chuyển toàn hệ thống sang kho test.

## Kiểm thử nghiệm thu
- Phiên hết hạn, người không thuộc nhóm, người đã rời nhóm: từ chối tải/gửi; không trả dữ liệu.
- Nhóm hết hạn hoặc lưu trữ: cấm gửi; thành viên được phép vẫn có thể đọc theo chính sách hiện hành.
- Dán ảnh, chụp ảnh, kéo thả, chọn 3 tệp, gửi kèm nội dung, tải trên Android/iOS/máy tính.
- PNG/JPEG/GIF/WebP/PDF/DOCX/XLSX/PPTX; giới hạn 5 MiB/tệp, 10 MiB/lần; từ chối tên đường dẫn, định dạng sai, tệp vượt giới hạn. Kiểm tra chữ ký tệp chỉ là kiểm tra cơ bản, không thay thế quét mã độc hoặc xác minh đầy đủ cấu trúc OOXML.
- Gửi lại cùng requestId và dữ liệu không sinh thêm tin; requestId trùng nhưng dữ liệu khác bị từ chối.
- Đổi nhóm hoặc tài khoản trong khi đang tải/gửi không hiển thị dữ liệu nhóm cũ. Kiểm tra lỗi mạng, dung lượng lớn, file mồ côi và quyền Drive thay đổi.
- QT5.6 hiện chỉ tra cứu văn bản theo quyền nhóm (tối đa 60 tin); chưa bổ sung hiển thị metadata hoặc tải tệp ở QT5.6.
- Không đánh dấu PASS thực tế chỉ vì kiểm tra cú pháp hoặc có commit. Chưa có nghiệm thu tích hợp Apps Script/Drive.

## Quay lui
Đặt EDOS_CHAT_FILES_ENABLED=NO. Không xóa cột J, tệp hoặc tin đã ghi; giữ dữ liệu để đối soát. Tuyến chatSendMessage cũ vẫn hoạt động. Nếu phải quay lui frontend, chỉ hoàn nguyên phần EDOS_CHAT, không hoàn nguyên các thay đổi nghiệp vụ khác.
