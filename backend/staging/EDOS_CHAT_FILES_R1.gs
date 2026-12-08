/** EDOS_CHAT attachment extension R1 STAGING. Requires existing HVA_CHAT module.
 * Do not replace existing router or chat methods. No automatic schema changes.
 */
const EDOS_CHAT_FILE_R1_HEADER_='Tệp đính kèm JSON';
const EDOS_CHAT_FILE_R1_TYPES_=Object.freeze({
 'image/png':['png'],'image/jpeg':['jpg','jpeg'],'image/webp':['webp'],'image/gif':['gif'],
 'application/pdf':['pdf'],
 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':['docx'],
 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':['xlsx'],
 'application/vnd.openxmlformats-officedocument.presentationml.presentation':['pptx']
});
function edosChatFileNeed_(x,msg){if(!x)throw Error(msg)}
function edosChatFileSchema_(){
 const sh=hvaChatSheet_('messages'),head=sh.getRange(1,1,1,10).getDisplayValues()[0];
 edosChatFileNeed_(head.join('|')===['Mã tin','Mã nhóm','Tài khoản gửi','Họ tên gửi','Nội dung','Thời điểm gửi','Được ghim','Người ghim','Thời điểm ghim',EDOS_CHAT_FILE_R1_HEADER_].join('|'),'Chưa xác nhận cấu trúc cột J của kho Chat.');
 return sh;
}
function edosChatFileFolder_(){
 const prop=PropertiesService.getScriptProperties();
 edosChatFileNeed_(prop.getProperty('EDOS_CHAT_FILES_ENABLED')==='YES','Chưa mở thử nghiệm tệp Chat.');
 const id=prop.getProperty('EDOS_CHAT_PRIVATE_FOLDER_ID');
 edosChatFileNeed_(id,'Chưa cấu hình thư mục tệp Chat.');
 const f=DriveApp.getFolderById(id);
 edosChatFileNeed_(f.getSharingAccess()===DriveApp.Access.PRIVATE&&f.getViewers().length===0&&f.getEditors().length===0,'Kho tệp phải là thư mục riêng, không chia sẻ trực tiếp.');
 return f;
}
function edosChatFileMeta_(r){
 if(!r[9])return null;
 const v=JSON.parse(String(r[9]));
 edosChatFileNeed_(v.version==='EDOS_CHAT_FILES_R1'&&Array.isArray(v.files),'Metadata tệp không hợp lệ.');
 return v;
}
function edosChatFilePublic_(v){return v.files.map(x=>({id:x.id,name:x.name,mime:x.mime,size:x.size}))}
function edosChatFileValidate_(f){
 const name=String(f.name||'').trim(),mime=String(f.mime||''),data=String(f.data||'');
 edosChatFileNeed_(name.length>0&&name.length<=180&&!/[\x00-\x1f\\/]/.test(name),'Tên tệp không hợp lệ.');
 edosChatFileNeed_(Object.prototype.hasOwnProperty.call(EDOS_CHAT_FILE_R1_TYPES_,mime)&&EDOS_CHAT_FILE_R1_TYPES_[mime].includes(name.split('.').pop().toLowerCase()),'Loại tệp không được hỗ trợ.');
 edosChatFileNeed_(data.length<=6990510&&/^[A-Za-z0-9+/]+={0,2}$/.test(data)&&data.length%4===0,'Dữ liệu tệp không hợp lệ hoặc vượt 5 MB.');
 const bytes=Utilities.base64Decode(data);edosChatFileNeed_(bytes.length>0&&bytes.length<=5242880,'Mỗi tệp tối đa 5 MB.');
 const u=bytes.map(x=>x&255),prefix=(...a)=>a.every((x,i)=>u[i]===x);
 const valid=mime==='image/png'?prefix(137,80,78,71,13,10,26,10):mime==='image/jpeg'?prefix(255,216,255):mime==='image/gif'?prefix(71,73,70,56):mime==='image/webp'?prefix(82,73,70,70)&&u.slice(8,12).join(',')==='87,69,66,80':mime==='application/pdf'?prefix(37,80,68,70,45):prefix(80,75,3,4);
 edosChatFileNeed_(valid,'Nội dung tệp không khớp định dạng.');
 return {name,mime,bytes,size:bytes.length};
}
function edosChatFileRoute_(action,p){
 const actor=nvsActor_(p||{});
 if(!actor)return hvaChatOut_({success:false,message:'Phiên đăng nhập không hợp lệ.'});
 let lock=null;
 try{
  const groupId=String(p.groupId||'').trim(),state=hvaChatRequire_(groupId,actor,false);
  const folder=edosChatFileFolder_(),sh=edosChatFileSchema_();
  if(action==='chatAttachmentCapabilities')return hvaChatOut_({success:true,version:'EDOS_CHAT_FILES_R1',enabled:true,canSend:hvaChatActive_(state.group),maxBytes:5242880,maxFiles:3,maxTotalBytes:10485760});
  if(action==='chatSendAttachments'){
   lock=LockService.getScriptLock();edosChatFileNeed_(lock.tryLock(20000),'Chat đang bận.');
   edosChatFileNeed_(hvaChatActive_(hvaChatRequire_(groupId,actor,false).group),'Nhóm đã kết thúc.');
   const req=String(p.requestId||'');edosChatFileNeed_(/^[a-zA-Z0-9-]{16,80}$/.test(req),'Thiếu mã yêu cầu.');
   const rows=hvaChatRows_('messages').rows;
   const old=rows.find(r=>String(r[1])===groupId&&hvaChatKey_(r[2])===hvaChatKey_(actor.username)&&edosChatFileMeta_(r)?.requestId===req);
   const raw=p.files;edosChatFileNeed_(Array.isArray(raw)&&raw.length>=1&&raw.length<=3,'Chọn từ 1 đến 3 tệp.');
   const files=raw.map(edosChatFileValidate_);edosChatFileNeed_(files.reduce((a,x)=>a+x.size,0)<=10485760,'Tổng dung lượng tối đa 10 MB.');
   const caption=hvaChatSafe_(p.text,HVA_CHAT_CFG_.MAX_MESSAGE),hash=Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify({caption,files:files.map(x=>[x.name,x.mime,Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,x.bytes))])})));
   if(old){edosChatFileNeed_(edosChatFileMeta_(old).hash===hash,'Mã yêu cầu đã dùng cho nội dung khác.');return hvaChatOut_({success:true,duplicate:true,messageId:old[0]})}
   const made=[],msgId='CHAT-M-'+Utilities.getUuid(),now=new Date(),meta={version:'EDOS_CHAT_FILES_R1',requestId:req,hash,files:[]};
   try{
    for(const x of files){const file=folder.createFile(Utilities.newBlob(x.bytes,x.mime,Utilities.getUuid()+'-'+x.name));made.push(file);edosChatFileNeed_(file.getSharingAccess()===DriveApp.Access.PRIVATE&&file.getViewers().length===0&&file.getEditors().length===0,'Tệp không có quyền riêng tư phù hợp.');meta.files.push({id:'ATT-'+Utilities.getUuid(),driveId:file.getId(),name:x.name,mime:x.mime,size:x.size})}
    sh.appendRow([msgId,groupId,actor.username,hvaChatSafe_(state.member.name||actor.hoTen,200),caption||'[Tệp đính kèm]',now,false,'','',JSON.stringify(meta)]);
    SpreadsheetApp.flush();
   }catch(e){let confirmed=false,known=false;try{confirmed=hvaChatRows_('messages').rows.some(r=>String(r[0])===msgId);known=true}catch(_){}if(known&&!confirmed)made.forEach(x=>{try{x.setTrashed(true)}catch(_){}});if(!confirmed)throw e}
   return hvaChatOut_({success:true,messageId:msgId,sentAt:now});
  }
  const rows=hvaChatRows_('messages').rows.filter(r=>String(r[1])===groupId);
  if(action==='chatListAttachments'){
   const ids=p.messageIds;edosChatFileNeed_(Array.isArray(ids)&&ids.length<=100,'Danh sách tin không hợp lệ.');
   const wanted=new Set(ids.map(String)),items=rows.filter(r=>wanted.has(String(r[0]))&&r[9]).map(r=>({messageId:String(r[0]),files:edosChatFilePublic_(edosChatFileMeta_(r))}));
   return hvaChatOut_({success:true,items});
  }
  if(action==='chatGetAttachment'){
   const r=rows.find(r=>String(r[0])===String(p.messageId||'')),v=r&&edosChatFileMeta_(r),a=v&&v.files.find(f=>f.id===String(p.attachmentId||''));
   edosChatFileNeed_(a,'Không tìm thấy tệp thuộc tin nhắn trong nhóm.');
   const file=DriveApp.getFileById(a.driveId),parents=file.getParents();let inFolder=false;while(parents.hasNext())if(parents.next().getId()===folder.getId())inFolder=true;
   edosChatFileNeed_(inFolder&&!file.isTrashed()&&file.getSize()===a.size&&file.getSharingAccess()===DriveApp.Access.PRIVATE&&file.getViewers().length===0&&file.getEditors().length===0,'Tệp không còn đáp ứng điều kiện truy xuất.');
   hvaChatRequire_(groupId,actor,false);
   return hvaChatOut_({success:true,name:a.name,mime:a.mime,data:Utilities.base64Encode(file.getBlob().getBytes())});
  }
  throw Error('Action tệp Chat không hợp lệ.');
 }catch(e){return hvaChatOut_({success:false,message:String(e.message||e)})}
 finally{if(lock&&lock.hasLock())lock.releaseLock()}
}
