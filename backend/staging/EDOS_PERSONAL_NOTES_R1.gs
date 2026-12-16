/**
 * EDOS PERSONAL NOTES R1 — private-account backend, staged; deploy only after tests.
 * In authenticated doPost routing, before generic AI:
 * if (/^edosNotes(?:List|Save|Delete|Image|Ocr|Calendar)$/.test(action)) return edosNotesRouteR1_(payload);
 * Requires existing session-validating nvsActor_ and hvaJSON_.
 * Run edosNotesInitR1_ manually as the deployment owner; enable Advanced Drive v3
 * for OCR only. Never expose the initializer, raw file IDs or spreadsheet via routes.
 */
const EDOS_NOTES_R1 = 'EDOS_NOTES_R1';
const EDOS_NOTES_HEAD_R1 = ['OWNER','ID','REV','RECORD'];
const EDOS_NOTES_KINDS_R1 = ['Nhật ký công tác','Việc cần làm','Nhắc việc','Ý tưởng'];
const EDOS_NOTES_GROUPS_R1 = ['Công tác chuyên môn','Kiểm tra, đánh giá','Nhân sự','Hội họp, tập huấn','Văn bản, hồ sơ công việc','Chuyển đổi số','Nghiên cứu khoa học','Lịch hẹn, nhắc việc','Ý tưởng cá nhân','Khác'];
function edosNotesPrivateR1_(f) {
  const owner=f.getOwner();
  if(!owner||f.getSharingAccess()!==DriveApp.Access.PRIVATE||f.getViewers().length||
     f.getEditors().some(e=>e.getEmail()!==owner.getEmail())) throw Error('Kho ghi chú chưa được đặt quyền riêng tư.');
}
function edosNotesInitR1_(){
 const lock=LockService.getScriptLock();lock.waitLock(15000);
 try{
  const p=PropertiesService.getScriptProperties();
  if(p.getProperty('EDOS_NOTES_R1_SHEET')||p.getProperty('EDOS_NOTES_R1_FOLDER'))throw Error('Kho đã được cấu hình hoặc cần kiểm tra cấu hình cũ.');
  const ss=SpreadsheetApp.create('EDOS — Ghi chú cá nhân (kho riêng)');
  const sh=ss.getSheets()[0];sh.setName('NOTES_R1');sh.getRange(1,1,1,4).setValues([EDOS_NOTES_HEAD_R1]);sh.setFrozenRows(1);
  const folder=DriveApp.createFolder('EDOS — Ảnh ghi chú cá nhân (kho riêng)');
  edosNotesPrivateR1_(DriveApp.getFileById(ss.getId()));edosNotesPrivateR1_(folder);
  p.setProperties({EDOS_NOTES_R1_SHEET:ss.getId(),EDOS_NOTES_R1_FOLDER:folder.getId()});
  return 'EDOS_NOTES_R1: kho riêng đã khởi tạo; chưa triển khai Web App.';
 } finally{lock.releaseLock();}
}
function edosNotesStoreR1_(owner){
 const p=PropertiesService.getScriptProperties(),id=p.getProperty('EDOS_NOTES_R1_SHEET'),fid=p.getProperty('EDOS_NOTES_R1_FOLDER');
 if(!id||!fid)throw Error('Kho ghi chú chưa khởi tạo.');
 const folder=DriveApp.getFolderById(fid);edosNotesPrivateR1_(folder);edosNotesPrivateR1_(DriveApp.getFileById(id));
 const ss=SpreadsheetApp.openById(id),name='N_'+Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,owner).map(x=>(x&255).toString(16).padStart(2,'0')).join('').slice(0,40);
 const sh=ss.getSheetByName(name);
 if(sh&&(sh.getLastRow()<1||sh.getLastRow()>5000||JSON.stringify(sh.getRange(1,1,1,4).getValues()[0])!==JSON.stringify(EDOS_NOTES_HEAD_R1)))throw Error('Cấu trúc kho ghi chú không hợp lệ.');
 return {sh,folder,ss,name};
}
function edosNotesActorR1_(p){
 const token=String(p.sessionToken||'').trim();
 if(!token)throw Error('Cần đăng nhập EDOS.');
 // Never pass a client-supplied username, role, or owner to the identity helper.
 const a=nvsActor_({sessionToken:token}),u=String(a&&a.username||'').trim().toLowerCase();
 if(!/^[a-z0-9_.@-]{1,160}$/.test(u)||a.success===false||a.ok===false)throw Error('Phiên đăng nhập không hợp lệ.');
 const person=hvaTraCuuNhanSuTheoUser_(u);
 if(!person||String(person.username||person.tenDangNhap||'').trim().toLowerCase()!==u)throw Error('Tài khoản chưa được xác minh.');
 return 'U:'+u;
}
function edosNotesRowsR1_(s,owner){
 if(!s.sh||s.sh.getLastRow()<2)return [];
 return s.sh.getRange(2,1,s.sh.getLastRow()-1,4).getValues().map((r,i)=>{
  const record=JSON.parse(String(r[3]));
  if(r[0]!==owner||r[1]!==record.id||Number(r[2])!==record.rev)throw Error('Bản ghi không hợp lệ.');
  return {row:i+2,note:record};
 });
}
function edosNotesDateR1_(s){
 s=String(s||'');if(!s)return '';
 if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||new Date(s+'T00:00:00Z').toISOString().slice(0,10)!==s)throw Error('Ngày không hợp lệ.');
 return s;
}
function edosNotesTextR1_(v,n){return String(v==null?'':v).trim().slice(0,n);}
function edosNotesPublicR1_(n){return {...n,images:(n.images||[]).map(({key,name,mime,size})=>({key,name,mime,size}))};}
function edosNotesBlobR1_(a){
 const mime=String(a.mime||''),b64=String(a.base64||'');
 if(!['image/jpeg','image/png','image/webp'].includes(mime)||b64.length>7100000||!(/^[A-Za-z0-9+/]+={0,2}$/.test(b64)))throw Error('Ảnh không hợp lệ hoặc vượt 5 MB.');
 const b=Utilities.base64Decode(b64),h=b.slice(0,12).map(x=>x&255);
 const jpeg=h[0]===255&&h[1]===216&&h[2]===255,png=h.slice(0,8).join(',')==='137,80,78,71,13,10,26,10',webp=h.slice(0,4).join(',')==='82,73,70,70'&&h.slice(8,12).join(',')==='87,69,66,80';
 if(b.length<20||b.length>5*1024*1024||!(mime==='image/jpeg'&&jpeg||mime==='image/png'&&png||mime==='image/webp'&&webp))throw Error('Định dạng ảnh thực tế không hợp lệ.');
 const name=edosNotesTextR1_(a.name,180)||'anh';
 return {blob:Utilities.newBlob(b,mime,name),name,mime,size:b.length};
}
function edosNotesOcrR1_(p,s){
 if(typeof Drive==='undefined'||!Drive.Files||!Drive.Files.create)throw Error('OCR chưa được bật trong Apps Script (Advanced Drive v3).');
 const a=edosNotesBlobR1_(p.image||{});let id='';
 try{
  const d=Drive.Files.create({name:'EDOS OCR '+Utilities.getUuid(),mimeType:'application/vnd.google-apps.document',parents:[s.folder.getId()]},a.blob,{ocrLanguage:'vi',fields:'id'});
  id=d.id;const file=DriveApp.getFileById(id);edosNotesPrivateR1_(file);
  const text=DocumentApp.openById(id).getBody().getText().trim().slice(0,15000);
  if(!text)throw Error('Chưa nhận dạng được chữ; vui lòng nhập nội dung thủ công.');
  return {text};
 }finally{if(id)try{DriveApp.getFileById(id).setTrashed(true);}catch(_){}}
}
function edosNotesRouteR1_(p){
 let lock=null,created=[];
 try{
  p=p||{};const owner=edosNotesActorR1_(p),s=edosNotesStoreR1_(owner),action=String(p.action||'');
  const ok=x=>hvaJSON_({success:true,version:EDOS_NOTES_R1,...x});
  if(action==='edosNotesOcr')return ok(edosNotesOcrR1_(p,s));
  if(action==='edosNotesList'){
   const all=edosNotesRowsR1_(s,owner).map(x=>x.note).filter(x=>!x.deleted);
   return ok({notes:all.map(edosNotesPublicR1_),ocr:typeof Drive!=='undefined'&&!!Drive.Files&&!!Drive.Files.create});
  }
  if(action==='edosNotesCalendar'){
   const entries=edosNotesRowsR1_(s,owner).map(x=>x.note).filter(n=>!n.deleted&&n.calendar===true&&(n.due||n.date)).map(n=>({id:n.id,title:n.title,date:n.due||n.date,time:n.calendarTime||'',reminder:n.calendarReminder,done:n.done===true}));
   return ok({entries});
  }
  if(!['edosNotesSave','edosNotesDelete','edosNotesImage'].includes(action))throw Error('Thao tác ghi chú không hợp lệ.');
  const id=String(p.id||'');if(!/^[a-f0-9-]{36}$/i.test(id))throw Error('Mã ghi chú không hợp lệ.');
  if(action!=='edosNotesImage'){lock=LockService.getScriptLock();lock.waitLock(15000);}
  if(action!=='edosNotesImage')s.sh=s.ss.getSheetByName(s.name);
  const rows=edosNotesRowsR1_(s,owner),match=rows.filter(x=>x.note.id===id);
  if(match.length>1)throw Error('Mã ghi chú trùng.');
  const old=match[0],n=old&&old.note;
  if(action==='edosNotesImage'){
   const img=n&&!n.deleted&&(n.images||[]).find(x=>x.key===String(p.key||''));
   if(!img)throw Error('Không tìm thấy ảnh trong ghi chú của tài khoản này.');
   const f=DriveApp.getFileById(img.fileId);edosNotesPrivateR1_(f);
   return ok({image:{name:img.name,mime:img.mime,base64:Utilities.base64Encode(f.getBlob().getBytes())}});
  }
  if(n&&n.deleted)throw Error('Ghi chú đã xóa.');
  if(Number(p.rev)!==(n?n.rev:0))throw Error('Ghi chú đã thay đổi trên thiết bị khác. Hãy tải lại trước khi lưu.');
  const keep=new Set(Array.isArray(p.keep)?p.keep.map(String):[]);
  if(action==='edosNotesDelete'){
   if(!old)throw Error('Không tìm thấy ghi chú.');
   s.sh.getRange(old.row,3,1,2).setValues([[n.rev+1,JSON.stringify({id,rev:n.rev+1,deleted:true})]]);
   SpreadsheetApp.flush();
   (n.images||[]).forEach(x=>{try{DriveApp.getFileById(x.fileId).setTrashed(true);}catch(_){}});
   return ok({id,deleted:true});
  }
  const v=p.note||{},title=edosNotesTextR1_(v.title,160),content=edosNotesTextR1_(v.content,12000);
  if(!title||!content||!EDOS_NOTES_KINDS_R1.includes(v.kind)||!EDOS_NOTES_GROUPS_R1.includes(v.group))throw Error('Thiếu tiêu đề, nội dung hoặc phân loại hợp lệ.');
  if(!old&&rows.filter(x=>!x.note.deleted).length>=500)throw Error('Đã đạt giới hạn 500 ghi chú; vui lòng dọn các ghi chú cũ.');
  const imageList=(n?.images||[]).filter(x=>keep.has(x.key)),incoming=Array.isArray(p.images)?p.images:[];
  if(imageList.length+incoming.length>3)throw Error('Tối đa 3 ảnh mỗi ghi chú.');
  const images=incoming.map(edosNotesBlobR1_);
  if(imageList.concat(images).reduce((s,x)=>s+x.size,0)>8*1024*1024)throw Error('Tổng ảnh vượt 8 MB.');
  const people=(Array.isArray(v.people)?v.people:[]).slice(0,30).map(x=>{
   const u=edosNotesTextR1_(x.username,160).toLowerCase(),person=hvaTraCuuNhanSuTheoUser_(u);
   if(!person||String(person.username||person.tenDangNhap||'').trim().toLowerCase()!==u)throw Error('Nhân sự không còn khớp danh mục EDOS.');
   return {username:u,name:edosNotesTextR1_(person.hoTen||person.hoVaTen||person.fullName||person.name,180),role:edosNotesTextR1_(person.chucVu||person.viTriViecLam,150),team:edosNotesTextR1_(person.toBoPhan||person.tenTo||person.to,150)};
  });
  const calendar=v.calendar===true,calendarTime=String(v.calendarTime||''),calendarReminder=v.calendarReminder==null||v.calendarReminder===''?null:Number(v.calendarReminder);
  if(calendar&&!v.due&&!v.date)throw Error('Chọn ngày công tác hoặc ngày theo dõi để đồng bộ lịch.');
  if(calendarTime&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(calendarTime))throw Error('Giờ lịch không hợp lệ.');
  if(calendarReminder!==null&&![0,15,30,60,1440].includes(calendarReminder))throw Error('Thời điểm nhắc không hợp lệ.');
  const note={id,rev:n?n.rev+1:1,title,content,calendar,calendarTime,calendarReminder,source:edosNotesTextR1_(v.source,12000),kind:v.kind,group:v.group,tags:[...new Set((Array.isArray(v.tags)?v.tags:[]).map(x=>edosNotesTextR1_(x,60)).filter(Boolean))].slice(0,12),date:edosNotesDateR1_(v.date),due:edosNotesDateR1_(v.due),done:v.done===true,pinned:v.pinned===true,people,created:n?n.created:new Date().toISOString(),updated:new Date().toISOString(),images:imageList.slice()};
  for(const img of images){
   const f=s.folder.createFile(img.blob);created.push(f.getId());edosNotesPrivateR1_(f);
   note.images.push({key:Utilities.getUuid(),fileId:f.getId(),name:img.name,mime:img.mime,size:img.size});
  }
  const json=JSON.stringify(note);if(json.length>46000)throw Error('Ghi chú quá dài.');
  if(!s.sh){s.sh=s.ss.insertSheet(s.name);s.sh.getRange(1,1,1,4).setValues([EDOS_NOTES_HEAD_R1]);s.sh.setFrozenRows(1);}
  if(old)s.sh.getRange(old.row,1,1,4).setValues([[owner,id,note.rev,json]]);else s.sh.appendRow([owner,id,note.rev,json]);
  created=[];SpreadsheetApp.flush();
  (n?.images||[]).filter(x=>!keep.has(x.key)).forEach(x=>{try{DriveApp.getFileById(x.fileId).setTrashed(true);}catch(_){}});
  return ok({note:edosNotesPublicR1_(note)});
 }catch(e){
  created.forEach(id=>{try{DriveApp.getFileById(id).setTrashed(true);}catch(_){}});
  return hvaJSON_({success:false,version:EDOS_NOTES_R1,message:edosNotesTextR1_(e.message||e,300)});
 }finally{if(lock)try{lock.releaseLock();}catch(_){}}
}
