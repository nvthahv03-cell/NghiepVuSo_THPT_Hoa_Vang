/** EDOS AUTO R05 – đọc thử PDF kho đồng bộ, KHÔNG phát hành.
 * Tích hợp doPost sau xác thực: if (action === 'edosAutoReadSyncedPdf') return hvaAutoReadSyncedPdfR05_(payload);
 * Không thay đổi ACL Drive, không ghi bảng, không cấp quyền xem cho người nhận.
 * Cần triển khai thử trên Web App thực tế trước khi công nhận PASS.
 */
function hvaAutoReadSyncedPdfR05_(p){
 try{
  const a=nvsActor_(p||{}),person=a&&a.username?hvaTraCuuNhanSuTheoUser_(a.username):null;
  const norm=v=>String(v||'').normalize('NFC').trim().replace(/\s+/g,' ').toLowerCase();
  const user=norm(a&&a.username),personUser=norm(person&&(person.username||person.tenDangNhap));
  const name=norm(person&&(person.hoTen||person.hoten||person.hoVaTen||person.fullName||person.name));
  if(!user||user!==personUser||name!=='nguyễn văn thà'||! /^(hiệu trưởng|phó hiệu trưởng|hiệu phó)(?:\s|$)/i.test(String(person.chucVu||'').trim()))throw Error('Chỉ tài khoản BGH được chỉ định thử nghiệm.');
  if(p.confirmed!==true)throw Error('Cần xác nhận đọc thử PDF.');
  const id=String(p.fileId||'').trim(),group=String(p.group||'');
  if(!/^[A-Za-z0-9_-]{10,150}$/.test(id)||!['DEN','DI'].includes(group))throw Error('Hồ sơ không hợp lệ.');
  const sh=SpreadsheetApp.openById('1EfgyLEwFFthxT2VdgolnGOu7-xtTrsw9dA-B4f4vWvk').getSheetByName('NVS_KHO_VAN_BAN');
  const head=['ID tệp Drive','Nhóm','Số hiệu VB','Loại VB','Trích yếu','Tên tệp','Ngày cập nhật Drive','Trạng thái thông tin','Lần đồng bộ','Người hiệu chỉnh','Ngày hiệu chỉnh','Trạng thái tệp','Ngày ban hành','Mở văn bản'];
  if(!sh||sh.getLastRow()<1||sh.getLastRow()>20000||sh.getRange(1,1,1,head.length).getDisplayValues()[0].join('|')!==head.join('|'))throw Error('Chưa xác minh cấu trúc Kho.');
  const rows=sh.getLastRow()>1?sh.getRange(2,1,sh.getLastRow()-1,head.length).getDisplayValues().filter(r=>r[0]===id):[];
  if(rows.length!==1||rows[0][1]!==group||rows[0][11]!=='ĐANG CÓ'||!/\.pdf$/i.test(rows[0][5]))throw Error('Hồ sơ không khớp danh mục hiện hành.');
  const row=rows[0],f=DriveApp.getFileById(id);
  if(f.isTrashed()||f.getMimeType()!=='application/pdf'||f.getSize()<=0||f.getSize()>8*1024*1024)throw Error('PDF không khả dụng hoặc vượt 8 MB.');
  const bytes=f.getBlob().getBytes();
  if(bytes.length<5||bytes.length>8*1024*1024||bytes.slice(0,5).map(x=>String.fromCharCode(x&255)).join('')!=='%PDF-')throw Error('PDF không hợp lệ.');
  return hvaJSON_({success:true,policy:'EDOS_AUTO_SYNC_PDF_R05',fileId:id,group,document:{id,fileId:id,group,soHieu:row[2],trichYeu:row[4],ngayBanHanh:row[12],name:row[5],url:'https://drive.google.com/file/d/'+id+'/view'},pdf:{name:f.getName(),base64:Utilities.base64Encode(bytes)}});
 }catch(e){return hvaJSON_({success:false,message:String(e.message||e).slice(0,250)});}
}
