/**
 * HVA EDOS — Release automatic catalog PDFs R1.
 * Router after authenticated session guard:
 * if (['kvbReleasePrepare','kvbReleaseList','kvbReleasePdf'].includes(action)) return hvaKvbReleaseRoute_(payload);
 * No Drive sharing changes. Published access is derived from successful publication AND actual notice.
 */
const KVR_SOURCE_='1EfgyLEwFFthxT2VdgolnGOu7-xtTrsw9dA-B4f4vWvk';
const KVR_URL_='https://nvthahv03-cell.github.io/NghiepVuSo_THPT_Hoa_Vang/VanBan_QuyDinh.html?documentId=AUTO-';
const KVR_CAT_=['ID tệp Drive','Nhóm','Số hiệu VB','Loại VB','Trích yếu','Tên tệp','Ngày cập nhật Drive','Trạng thái thông tin','Lần đồng bộ','Người hiệu chỉnh','Ngày hiệu chỉnh','Trạng thái tệp','Ngày ban hành','Mở văn bản'];
const KVR_PUB_=['Mã phát hành','Thời gian phát hành','Module nguồn','Loại giao dịch','Mã đối tượng','Tiêu đề','Username người gửi','Người gửi','Chức vụ','Điểm đến','Workflow','Số người nhận','Trạng thái','Mã cha','Payload JSON'];
const KVR_NOTICE_=['Mã thông báo','Mã phát hành','Mã đối tượng','Username người nhận','Họ tên người nhận','Tiêu đề','Nội dung','Loại','Thời gian tạo','Đã đọc','Thời gian đọc','Điểm đến','Trạng thái','Username người gửi','Người gửi'];
function kvrText_(v){return String(v==null?'':v).trim();}
function kvrUser_(v){return kvrText_(v).toLowerCase();}
function kvrManager_(v){return /^(hiệu trưởng|phó hiệu trưởng|hiệu phó|ban giám hiệu|bgh)$/i.test(kvrText_(v));}
function kvrId_(v){return /^[A-Za-z0-9_-]{10,150}$/.test(kvrText_(v));}
function kvrRead_(sh,head,max){
 if(!sh||sh.getLastRow()<1||sh.getLastRow()>max||sh.getRange(1,1,1,head.length).getDisplayValues()[0].join('|')!==head.join('|'))throw Error('Chưa xác minh cấu trúc CSDL phát hành.');
 return sh.getLastRow()>1?sh.getRange(2,1,sh.getLastRow()-1,head.length).getDisplayValues():[];
}
function kvrCatalog_(rows){
 const map=new Map(),dups=new Set();
 for(const r of rows){const id=kvrText_(r[0]);if(!kvrId_(id))continue;if(map.has(id))dups.add(id);
 if(!['NOIBO','DEN','DI'].includes(r[1])||r[11]!=='ĐANG CÓ'||!/\.pdf$/i.test(r[5]))continue;
 const date=/^\d{4}-\d{2}-\d{2}$/.test(r[12])?r[12]:'';
 map.set(id,{id:'AUTO-'+id,fileId:id,group:r[1],soHieu:r[2]||r[5],loai:r[3]||'',trichYeu:r[4]||'',coQuan:'',ngayBanHanh:date,name:r[5],url:'https://drive.google.com/file/d/'+id+'/view',autoReleased:true});
 }
 for(const id of dups)map.delete(id);return map;
}
function kvrExactIds_(body){return new Set(String(body||'').split(/\r?\n/).map(s=>s.trim()).filter(s=>s.startsWith(KVR_URL_)).map(s=>s.slice(KVR_URL_.length)).filter(kvrId_));}
function kvrVisible_(catalog,pubs,notices,username){
 const u=kvrUser_(username),out=new Map(),pubMap=new Map(),dup=new Set();
 if(!u)return out;
 for(const p of pubs){if(pubMap.has(p[0]))dup.add(p[0]);pubMap.set(p[0],p);}
 for(const n of notices){
  if(!n[0]||kvrUser_(n[3])!==u||!['MỚI','ĐÃ ĐỌC'].includes(n[12])||dup.has(n[1]))continue;
  const p=pubMap.get(n[1]);if(!p||p[12]!=='ĐÃ PHÁT HÀNH'||!['ThongBao','GiaoViec'].includes(p[2])||!kvrManager_(p[8])||p[4]!==n[2]||kvrUser_(p[6])!==kvrUser_(n[13]))continue;
  if((p[2]==='ThongBao'&&n[7]!=='THÔNG BÁO')||(p[2]==='GiaoViec'&&n[7]!=='GIAO VIỆC'))continue;
  let payload;try{payload=JSON.parse(p[14]);}catch(_){continue;}
  if(payload.publishId!==p[0]||payload.moduleSource!==p[2]||payload.document?.docId!==p[4]||kvrUser_(payload.sender?.username)!==kvrUser_(p[6])||!Array.isArray(payload.recipients)||!payload.recipients.some(x=>kvrUser_(x.username)===u))continue;
  const bodyIds=kvrExactIds_(payload.document?.data?.noiDung),noticeIds=kvrExactIds_(n[6]);
  for(const id of bodyIds){if(!noticeIds.has(id)||!catalog.has(id))continue;out.set(id,catalog.get(id));}
 }
 return out;
}
function hvaKvbReleaseRoute_(p){
 try{
  const a=nvsActor_(p),username=kvrUser_(a&&a.username);if(!username)throw Error('Phiên đăng nhập không hợp lệ.');
  const cat=kvrCatalog_(kvrRead_(SpreadsheetApp.openById(KVR_SOURCE_).getSheetByName('NVS_KHO_VAN_BAN'),KVR_CAT_,20000));
  if(p.action==='kvbReleasePrepare'){
   if(![a.chucVu,a.viTriViecLam,a.vaiTro].some(kvrManager_))throw Error('Chỉ BGH được chọn văn bản phát hành.');
   const ids=Array.isArray(p.fileIds)?p.fileIds.map(kvrText_):[];
   if(!ids.length||ids.length>10||new Set(ids).size!==ids.length||ids.some(x=>!cat.has(x)))throw Error('Văn bản không còn trong kho đồng bộ hoặc chưa hợp lệ.');
   for(const id of ids){const f=DriveApp.getFileById(id);if(f.isTrashed()||f.getMimeType()!=='application/pdf'||f.getSize()>8*1024*1024)throw Error('PDF không hợp lệ hoặc vượt 8 MB.');}
   return hvaJSON_({success:true,ok:true,policy:'KVR1',fileIds:ids});
  }
  const visible=kvrVisible_(cat,kvrRead_(CommonDb.getPublishSheet(),KVR_PUB_,30000),kvrRead_(CommonDb.getNotificationSheet(),KVR_NOTICE_,50000),username);
  if(p.action==='kvbReleaseList')return hvaJSON_({success:true,ok:true,policy:'KVR1',documents:[...visible.values()]});
  if(p.action==='kvbReleasePdf'){
   const id=kvrText_(p.fileId),d=visible.get(id);if(!d)throw Error('Văn bản chưa phát hành cho tài khoản này hoặc không còn quyền xem.');
   const f=DriveApp.getFileById(id);if(f.isTrashed()||f.getMimeType()!=='application/pdf'||f.getSize()>8*1024*1024)throw Error('PDF không hợp lệ hoặc vượt 8 MB.');
   const bytes=f.getBlob().getBytes();if(bytes.length>8*1024*1024||bytes.slice(0,5).map(x=>String.fromCharCode(x&255)).join('')!=='%PDF-')throw Error('Không đọc được PDF.');
   return hvaJSON_({success:true,ok:true,policy:'KVR1',documentId:d.id,fileId:id,pdf:{name:d.name,base64:Utilities.base64Encode(bytes)}});
  }
  throw Error('Tác vụ không hợp lệ.');
 }catch(e){return hvaJSON_({success:false,ok:false,message:String(e.message||e)});}
}
