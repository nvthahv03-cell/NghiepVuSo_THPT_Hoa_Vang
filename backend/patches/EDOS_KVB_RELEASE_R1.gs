/**
 * HVA–EDOS | Phát hành PDF từ kho đồng bộ, không đổi quyền Drive.
 * Add routes only after existing session guards:
 * if (['kvbReleasePublish','kvbReleaseList','kvbReleasePdf'].includes(action))
 *   return kvbReleaseRoute_(action,payload);
 * Existing nvsPublishGeneralV19_ / nvsActor_ / CommonDb retained.
 */
const KVB_REL_SOURCE_='1EfgyLEwFFthxT2VdgolnGOu7-xtTrsw9dA-B4f4vWvk';
const KVB_REL_HEAD_=['DocId','FileId','Sender','RecipientsJson','CreatedAt','PublishId','State'];
const KVB_REL_PAGE_='https://nvthahv03-cell.github.io/NghiepVuSo_THPT_Hoa_Vang/VanBan_QuyDinh.html?documentId=';
function kvbRelUser_(a){return String(a&&a.username||'').trim().toLowerCase();}
function kvbRelBGH_(a){
 const norm=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').trim().toLowerCase();
 return !!kvbRelUser_(a)&&[a.chucVu,a.viTriViecLam,a.vaiTro,a.role].some(x=>['hieu truong','pho hieu truong','hieu pho','ban giam hieu','bgh'].includes(norm(x)));
}
function kvbRelFileId_(url){return String(url||'').match(/^https:\/\/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{10,150})\/view$/)?.[1]||'';}
function kvbRelLink_(id){return KVB_REL_PAGE_+'VT-AUTO-'+id;}
function kvbRelRead_(sh,n){return sh&&sh.getLastRow()>1?sh.getRange(2,1,sh.getLastRow()-1,n).getDisplayValues():[];}
function kvbRelSource_(){
 const sh=SpreadsheetApp.openById(KVB_REL_SOURCE_).getSheetByName('NVS_KHO_VAN_BAN');
 if(!sh||sh.getRange(1,1,1,13).getDisplayValues()[0].join('|')!=='ID tệp Drive|Nhóm|Số hiệu VB|Loại VB|Trích yếu|Tên tệp|Ngày cập nhật Drive|Trạng thái thông tin|Lần đồng bộ|Người hiệu chỉnh|Ngày hiệu chỉnh|Trạng thái tệp|Ngày ban hành')throw Error('Chưa xác minh cấu trúc kho đồng bộ.');
 return new Map(kvbRelRead_(sh,13).filter(r=>['NOIBO','DEN','DI'].includes(r[1])&&r[11]==='ĐANG CÓ'&&/^[A-Za-z0-9_-]{10,150}$/.test(r[0])).map(r=>[r[0],r]));
}
function kvbRelLedger_(create){
 const ss=CommonDb.getNotificationSheet().getParent();let sh=ss.getSheetByName('EDOS_VB_DA_PHAT_HANH');
 if(!sh&&create){sh=ss.insertSheet('EDOS_VB_DA_PHAT_HANH');sh.getRange(1,1,1,KVB_REL_HEAD_.length).setValues([KVB_REL_HEAD_]);sh.setFrozenRows(1);}
 if(sh&&sh.getRange(1,1,1,KVB_REL_HEAD_.length).getDisplayValues()[0].join('|')!==KVB_REL_HEAD_.join('|'))throw Error('Cấu trúc sổ phát hành PDF không hợp lệ.');
 return sh;
}
function kvbRelLogs_(){
 return {pubs:kvbRelRead_(CommonDb.getPublishSheet(),13),notices:kvbRelRead_(CommonDb.getNotificationSheet(),13)};
}
function kvbRelRecipients_(xs){return [...new Set(xs.map(x=>String(x||'').trim().toLowerCase()).filter(Boolean))].sort();}
function kvbRelProof_(row,logs){
 let users;try{users=JSON.parse(row[3]);}catch(_){return null;}
 if(!Array.isArray(users)||!users.length)return null;
 const p=logs.pubs.filter(x=>x[4]===row[0]&&x[2]==='ThongBao'&&String(x[6]).trim().toLowerCase()===row[2]&&x[12]==='ĐÃ PHÁT HÀNH'&&Number(x[11])===users.length);
 if(p.length!==1||!p[0][0]||(row[5]&&row[5]!==p[0][0]))return null;
 const ns=logs.notices.filter(n=>n[1]===p[0][0]&&n[2]===row[0]);
 const actual=kvbRelRecipients_(ns.map(n=>n[3]));
 if(ns.length!==users.length||JSON.stringify(actual)!==JSON.stringify(users)||!ns.every(n=>n[0]&&String(n[6]).includes(kvbRelLink_(row[1]))))return null;
 return {publishId:p[0][0],users};
}
function kvbRelVisible_(rows,logs,actor){
 const u=kvbRelUser_(actor),admin=kvbRelBGH_(actor),ids=new Set();
 for(const row of rows){if(row[6]==='REVOKED')continue;const proof=kvbRelProof_(row,logs);if(proof&&(admin||proof.users.includes(u)))ids.add(row[1]);}
 return ids;
}
function kvbRelDoc_(id,r){
 return {id:'VT-AUTO-'+id,group:r[1]==='DI'?'DI':'DEN',soHieu:r[2]||r[5],loai:r[3]||'',trichYeu:r[4]||r[5],ngayBanHanh:/^\d{4}-\d{2}-\d{2}$/.test(r[12])?r[12]:'',coQuan:'',url:'https://drive.google.com/file/d/'+id+'/view',autoReleased:true,attachments:[]};
}
function kvbRelPdf_(id){
 const f=DriveApp.getFileById(id);if(f.isTrashed()||f.getMimeType()!=='application/pdf'||f.getSize()>8*1024*1024)throw Error('Chỉ hỗ trợ PDF còn tồn tại, tối đa 8 MB.');
 const bytes=f.getBlob().getBytes();if(bytes.length<5||String.fromCharCode(...bytes.slice(0,5))!=='%PDF-')throw Error('Tệp PDF không hợp lệ.');
 return {name:f.getName(),base64:Utilities.base64Encode(bytes)};
}
function kvbRelPublish_(p,a){
 if(!kvbRelBGH_(a)||p.confirmed!==true)throw Error('Chỉ BGH được xác nhận phát hành.');
 const document=p.document||{},data=document.data||{},docId=String(document.docId||''),id=kvbRelFileId_(data.link),source=kvbRelSource_();
 if(!/^TB-[A-Za-z0-9-]{12,100}$/.test(docId)||!id||!source.has(id)||p.moduleSource!=='ThongBao')throw Error('Văn bản chưa có trong kho đồng bộ hoặc mã phát hành không hợp lệ.');
 const f=DriveApp.getFileById(id);if(f.isTrashed()||f.getMimeType()!=='application/pdf'||f.getSize()>8*1024*1024)throw Error('Tệp PDF không còn khả dụng hoặc vượt 8 MB.');
 const users=kvbRelRecipients_((Array.isArray(p.recipients)?p.recipients:[]).map(x=>x.username));
 if(!users.length)throw Error('Chưa chọn người nhận.');
 const roster=new Set(nvsGetPeople_().map(x=>kvbRelUser_(x)));if(users.some(u=>!roster.has(u)))throw Error('Người nhận không có trong nguồn nhân sự.');
 const link=kvbRelLink_(id),body=String(data.noiDung||'').split(String(data.link)).join(link);
 if(!body.includes(link))throw Error('Nội dung gửi chưa gắn đúng văn bản.');
 const actor=kvbRelUser_(a),lock=LockService.getScriptLock();if(!lock.tryLock(10000))throw Error('Đang xử lý phát hành.');
 let sh,row,at,prior=false;
 try{
  sh=kvbRelLedger_(true);const rows=kvbRelRead_(sh,7),matches=rows.map((r,i)=>({r,i})).filter(x=>x.r[0]===docId);
  if(matches.length>1)throw Error('Trùng mã phát hành trong sổ.');
  if(matches.length){prior=true;row=matches[0].r;at=matches[0].i+2;if(row[1]!==id||row[2]!==actor||row[3]!==JSON.stringify(users)||row[6]==='REVOKED')throw Error('Mã phát hành đã dùng cho dữ liệu khác.');}
  else{row=[docId,id,actor,JSON.stringify(users),new Date().toISOString(),'','PENDING'];sh.appendRow(row);at=sh.getLastRow();SpreadsheetApp.flush();}
 }finally{lock.releaseLock();}
 // No second send if this request already started. Reconcile using actual publish + recipient rows.
 if(prior){const proof=kvbRelProof_(row,kvbRelLogs_());if(!proof)throw Error('Yêu cầu đã được ghi nhận, chưa đối chiếu đủ phát hành. Không gửi lại; kiểm tra nhật ký.');return {success:true,publishId:proof.publishId,recipientCount:users.length,duplicated:true,documentId:'VT-AUTO-'+id,archiveReady:true};}
 const payload=Object.assign({},p,{action:'publishDocument',document:Object.assign({},document,{data:Object.assign({},data,{link,noiDung:body})})});
 const result=nvsPublishGeneralV19_(payload,a,'publishDocument');
 if(!result||result.success!==true||!result.publishId)throw Error('Chưa xác nhận gửi; kiểm tra nhật ký trước khi thử lại.');
 const proof=kvbRelProof_(row,kvbRelLogs_());
 if(!proof||proof.publishId!==result.publishId)throw Error('Đã có phản hồi phát hành nhưng chưa đối chiếu đủ người nhận. Không gửi lại.');
 sh.getRange(at,6,1,2).setValues([[proof.publishId,'PUBLISHED']]);SpreadsheetApp.flush();
 return Object.assign({},result,{documentId:'VT-AUTO-'+id,archiveReady:true});
}
function kvbReleaseRoute_(action,p){
 try{
  const a=nvsActor_(p||{});if(!kvbRelUser_(a))throw Error('Phiên đăng nhập không hợp lệ.');
  if(action==='kvbReleasePublish')return hvaJSON_(kvbRelPublish_(p,a));
  const ids=kvbRelVisible_(kvbRelRead_(kvbRelLedger_(false),7),kvbRelLogs_(),a),source=kvbRelSource_();
  if(action==='kvbReleaseList')return hvaJSON_({success:true,version:'KVB_RELEASE_R1',documents:[...ids].filter(id=>source.has(id)).map(id=>kvbRelDoc_(id,source.get(id)))});
  if(action==='kvbReleasePdf'){const id=String(p.fileId||'');if(p.documentId!=='VT-AUTO-'+id||!ids.has(id)||!source.has(id))throw Error('Không có quyền xem văn bản.');return hvaJSON_({success:true,documentId:p.documentId,fileId:id,pdf:kvbRelPdf_(id)});}
  throw Error('Action không hợp lệ.');
 }catch(e){return hvaJSON_({success:false,message:String(e.message||e).slice(0,300)});}
}
function KVB_RELEASE_TEST_R1(){
 const id='FileTest12345',doc='TB-Test123456789',r=[doc,id,'pht','["gv"]','','','PENDING'];
 const pub=['PH1','','ThongBao','',doc,'','pht','','','','','1','ĐÃ PHÁT HÀNH'];
 const n=['N1','PH1',doc,'gv','','',kvbRelLink_(id)];
 const logs={pubs:[pub],notices:[n]},ck=(name,ok)=>{if(!ok)throw Error('FAIL '+name);Logger.log('PASS '+name);};
 ck('recipient allowed',kvbRelVisible_([r],logs,{username:'gv'}).has(id));
 ck('other denied',!kvbRelVisible_([r],logs,{username:'other'}).has(id));
 ck('no publish denied',!kvbRelProof_(r,{pubs:[],notices:[n]}));
 ck('no notice denied',!kvbRelProof_(r,{pubs:[pub],notices:[]}));
 ck('wrong URL denied',!kvbRelProof_(r,{pubs:[pub],notices:[[...n.slice(0,6),'wrong']]}));
 ck('revoked denied',!kvbRelVisible_([[...r.slice(0,6),'REVOKED']],logs,{username:'gv'}).has(id));
 ck('BGH can audit',kvbRelVisible_([r],logs,{username:'pht',chucVu:'Phó Hiệu trưởng'}).has(id));
 ck('no public links',!kvbRelFileId_('https://example.org/file.pdf'));
 Logger.log('8 PASS; no writes; no external requests.');
}
