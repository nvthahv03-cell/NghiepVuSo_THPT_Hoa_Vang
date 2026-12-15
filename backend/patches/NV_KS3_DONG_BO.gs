/**
 * HVA-EDOS KS3 – đồng bộ nhiệm vụ khảo sát bên ngoài sang kho chuyên biệt.
 * Nguồn duy nhất: nvsTaskSheet_() hiện hành. Không tạo hoặc gửi lại nhiệm vụ.
 * Không lưu câu trả lời khảo sát; thời điểm sự kiện chỉ ghi nếu có nguồn xác thực.
 * Tích hợp sau khi đối chiếu Apps Script đang chạy: dùng hvaKS3TaskRoute_ thay
 * cho nvsTaskRoute_ tại nhánh ba action nvsTaskCreate/List/Update, thêm ksAdminOverview vào cùng nhánh.
 * Router doPost: if (['nvsTaskCreate','nvsTaskList','nvsTaskUpdate','ksAdminOverview'].includes(action)) return hvaKS3TaskRoute_(action,payload);
 * KHÔNG giữ nhánh nvsTaskRoute_ cũ đứng trước nhánh này; KHÔNG đổi các action khác.
 */
const HVA_KS_DB_ID_='118cTIOk2L8kJDWdQ71JsieTIqHlJsaI6qpDLSlp1IMA';
const HVA_KS_HEAD_=['Mã đợt khảo sát','Loại KS','Tiêu đề','Nội dung hướng dẫn','Liên kết khảo sát','Hạn thực hiện','Người phát hành','Thời điểm phát hành','Mã nhiệm vụ EDOS','Mã phát hành','Số người nhận','Trạng thái','Mã giao dịch','Cập nhật lúc'];
const HVA_KS_PROGRESS_HEAD_=['Mã đợt khảo sát','Mã nhiệm vụ EDOS','Mã bản ghi nhiệm vụ','Tài khoản GV','Họ và tên','Tổ / bộ phận','Hạn thực hiện','Trạng thái','Thời điểm tiếp nhận','Thời điểm báo cáo','Thời điểm xác nhận','Ghi chú / minh chứng','Cập nhật lúc'];
const HVA_KS_TASK_HEAD_=['RecordId','TaskId','Title','Content','Deadline','Priority','Deliverable','SourceUrl','Assignee','AssigneeName','Assigner','AssignerName','Status','ResultUrl','Note','CreatedAt','UpdatedAt'];
function hvaKS3Id_(id){return /^NV-KS3_[a-f0-9]{64}$/.test(String(id||''));}
function hvaKS3Header_(sh,head){
 if(!sh||sh.getLastColumn()<head.length||sh.getRange(1,1,1,head.length).getDisplayValues()[0].join('|')!==head.join('|'))throw Error('Sai cấu trúc Sheet KS3: '+(sh?sh.getName():'không tồn tại'));
 return sh;
}
function hvaKS3Rows_(sh,head){hvaKS3Header_(sh,head);return sh.getLastRow()>1?sh.getRange(2,1,sh.getLastRow()-1,head.length).getDisplayValues():[];}
function hvaKS3Safe_(v){const s=String(v??'');return /^[=+\-@]/.test(s)?"'"+s:s;}
function hvaKS3Upsert_(sh,old,rows,keyIndex){
 const map=new Map();old.forEach((r,i)=>{const k=r[keyIndex];if(k){if(map.has(k))throw Error('Trùng khóa trong kho khảo sát.');map.set(k,{row:i+2,value:r});}});
 const added=[];let updated=0;
 for(const r of rows){
  const item=map.get(r[keyIndex]);if(item){
   if(JSON.stringify(item.value)!==JSON.stringify(r)){sh.getRange(item.row,1,1,r.length).setValues([r.map(hvaKS3Safe_)]);updated++;}
  }else{added.push(r.map(hvaKS3Safe_));}
 }
 if(added.length){const start=sh.getLastRow()+1,end=start+added.length-1;if(end>sh.getMaxRows())sh.insertRowsAfter(sh.getMaxRows(),end-sh.getMaxRows());sh.getRange(start,1,added.length,added[0].length).setValues(added);}
 return {added:added.length,updated};
}
function hvaKS3Build_(tasks,oldHead,oldProgress,people,publishId,now){
 const groups=new Map(),recordIds=new Set(),priorHead=new Map(oldHead.map(r=>[r[0],r])),priorProgress=new Map(oldProgress.map(r=>[r[2],r]));
 for(const r of tasks){if(!hvaKS3Id_(r[1]))continue;if(!r[0]||!r[8]||recordIds.has(r[0]))throw Error('Bản ghi nhiệm vụ khảo sát không hợp lệ hoặc trùng ID.');recordIds.add(r[0]);if(!groups.has(r[1]))groups.set(r[1],[]);groups.get(r[1]).push(r);}
 const head=[],progress=[];
 for(const [id,group] of groups){
  const first=group[0],code=id.slice(3),previous=priorHead.get(code)||[],members=new Set();
  if(group.some(r=>{const u=String(r[8]).toLowerCase();if(members.has(u))return true;members.add(u);return [2,3,4,7,10].some(i=>r[i]!==first[i]);}))throw Error('Nhiệm vụ KS3 có nội dung hoặc người nhận không nhất quán: '+id);
  const allDone=group.every(r=>r[12]==='Đã hoàn thành');
  const published=group.map(r=>r[15]).filter(Boolean).sort()[0]||'';
  const last=group.map(r=>r[16]).filter(Boolean).sort().pop()||published;
  head.push([code,'KS3',first[2],first[3],first[7],first[4],first[10],published,id,publishId&&publishId.taskId===id?publishId.publishId||previous[9]||'':previous[9]||'',String(group.length),allDone?'ĐÃ HOÀN THÀNH':'ĐANG TRIỂN KHAI',code,last]);
  for(const r of group){const prev=priorProgress.get(r[0])||[],person=people.get(String(r[8]).toLowerCase())||{};let accept=prev[8]||'',report=prev[9]||'',approve=prev[10]||'';
   // Historical source has only latest UpdatedAt; never infer exact earlier event times.
   // During a verified operation the caller can later attach a separate event log.
   progress.push([code,id,r[0],r[8],r[9],String(person.to||person.tenTo||person.toBoPhan||prev[5]||''),r[4],r[12],accept,report,approve,[r[14],r[13]].filter(Boolean).join('\n'),r[16]||r[15]||'']);
  }
 }
 return {head,progress};
}
function hvaKS3Sync_(receipt,taskId,recordId){
 const lock=LockService.getScriptLock();if(!lock.tryLock(12000))throw Error('Đang đồng bộ khảo sát.');
 try{
  if(typeof nvsTaskSheet_!=='function')throw Error('Thiếu nguồn Giao việc đang vận hành.');
  const source=nvsTaskSheet_(),db=SpreadsheetApp.openById(HVA_KS_DB_ID_);
  const head=db.getSheetByName('NVS_KHAO_SAT'),progress=db.getSheetByName('NVS_KHAO_SAT_TIEN_DO');
  const tasks=hvaKS3Rows_(source,HVA_KS_TASK_HEAD_),h=hvaKS3Rows_(head,HVA_KS_HEAD_),p=hvaKS3Rows_(progress,HVA_KS_PROGRESS_HEAD_);
  if(recordId){const found=tasks.find(r=>r[0]===recordId);if(!found||!hvaKS3Id_(found[1]))return {skipped:true};taskId=found[1];}
  const selected=taskId?tasks.filter(r=>r[1]===taskId):tasks;
  const people=new Map(nvsGetPeople_().map(x=>[String(x.username||'').toLowerCase(),x]));
  const result=hvaKS3Build_(selected,h,p,people,receipt,new Date().toISOString());
  return {campaigns:hvaKS3Upsert_(head,h,result.head,0),progress:hvaKS3Upsert_(progress,p,result.progress,2),source:source.getParent().getId(),taskCount:result.head.length,recipientCount:result.progress.length};
 }finally{lock.releaseLock();}
}
function hvaKS3AdminAllowed_(a){
 const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().trim().replace(/\s+/g,' ');
 return !!(a&&nvsTaskUser_(a)&&[a.chucVu,a.viTriViecLam,a.vaiTro].some(v=>['hieu truong','pho hieu truong','hieu pho','ban giam hieu','bgh'].includes(norm(v))));
}

/** KS3 R2: exact campaign binding; read ONLY declaration metadata A:E, never family/student details. */
const HVA_KS3_KBNT_CAMPAIGN_='KS3_5bd3080437e542a182bce15b926e4df8d5e2dd7f433501f230295b62d8180f35';
const HVA_KS3_KBNT_FORM_='https://docs.google.com/forms/d/e/1FAIpQLSdGWLUlGmYVk9Ll_NJZk9C8V09QyurH0CuubfFWRzqJnaBfLw/viewform';
const HVA_KS3_KBNT_YEAR_='2026-2027';
function hvaKS3DeclarationBuild_(campaign,progress,rows){
 const id=HVA_KS3_KBNT_CAMPAIGN_,u=v=>String(v||'').trim().toLowerCase();
 if(!campaign||campaign[0]!==id||campaign[8]!=='NV-'+id||campaign[4]!==HVA_KS3_KBNT_FORM_)throw Error('Chưa xác minh liên kết đợt kê khai.');
 const assigned=progress.filter(r=>r[0]===id),members=new Set();
 if(!assigned.length||Number(campaign[10])!==assigned.length)throw Error('Danh sách được giao chưa khớp.');
 for(const r of assigned){const k=u(r[3]);if(!k||members.has(k)||r[1]!=='NV-'+id)throw Error('Mã nhân sự được giao không hợp lệ.');members.add(k);}
 const map=new Map();let invalid=0;
 for(const r of rows){if(r[0]!==HVA_KS3_KBNT_YEAR_)continue;const k=u(r[1]);if(!k){invalid++;continue;}if(!map.has(k))map.set(k,new Set());map.get(k).add(String(r[4]||'').trim());}
 const valid=new Set(['CO_NGUOI_THAN','KHONG_CO_NGUOI_THAN']);
 const records=assigned.map(r=>{const k=u(r[3]),s=map.get(k);return [r[2],!s?'MISSING':s.size===1&&valid.has([...s][0])?'DECLARED':'REVIEW'];});
 return {campaignId:id,schoolYear:HVA_KS3_KBNT_YEAR_,status:'READY',records,source:'KBNT_REGISTER',invalidRows:invalid,unassigned:[...map.keys()].filter(k=>!members.has(k)).length};
}
function hvaKS3DeclarationRead_(h,t){
 const matches=h.filter(r=>r[0]===HVA_KS3_KBNT_CAMPAIGN_);if(!matches.length)return null;
 try{
  if(matches.length!==1)throw Error('Trùng mã đợt.');
  const sh=SpreadsheetApp.openById('1xYiekLvmuUvZqc0CtFlTlFAl82GeHgoGgnYYz8XXHpw').getSheetByName('NV_KHAIBAO_NGUOITHAN');
  if(!sh||sh.getSheetId()!==355352141)throw Error('Sai nguồn kê khai.');
  const head=['Năm học','Mã nhân sự (EDOS)','Họ tên nhân sự','Tổ/Bộ phận','Trạng thái kê khai'];
  const rows=hvaKS3Rows_(sh,head);
  return Object.assign(hvaKS3DeclarationBuild_(matches[0],t,rows),{readAt:new Date().toISOString()});
 }catch(_){return {campaignId:HVA_KS3_KBNT_CAMPAIGN_,schoolYear:HVA_KS3_KBNT_YEAR_,status:'UNAVAILABLE',records:[],message:'Chưa đối chiếu được CSDL kê khai; không kết luận chưa kê khai.'};}
}
function TEST_KS3_KBNT_R2(){
 const id=HVA_KS3_KBNT_CAMPAIGN_,y=HVA_KS3_KBNT_YEAR_,h=[id,'KS3','','',HVA_KS3_KBNT_FORM_,'','','','NV-'+id,'','5'],p=['a','b','c','d','e'].map(x=>[id,'NV-'+id,'rec-'+x,x]),row=(u,s,year=y)=>[year,u,'','',s],rs=[row('A','CO_NGUOI_THAN'),row('a','CO_NGUOI_THAN'),row('b','KHONG_CO_NGUOI_THAN'),row('c','CO_NGUOI_THAN','2025-2026'),row('d','CO_NGUOI_THAN'),row('d','KHONG_CO_NGUOI_THAN'),row('e','INVALID'),row('outside','CO_NGUOI_THAN')];
 let count=0;const ck=(n,x)=>{if(!x)throw Error('FAIL '+n);count++;Logger.log('PASS '+n);},throws=f=>{try{f();return false;}catch(_){return true;}},out=hvaKS3DeclarationBuild_(h,p,rs),m=new Map(out.records);
 ck('dedupe same person',m.get('rec-a')==='DECLARED');ck('no relative counts',m.get('rec-b')==='DECLARED');ck('other year ignored',m.get('rec-c')==='MISSING');ck('conflicting declaration review',m.get('rec-d')==='REVIEW');ck('invalid status review',m.get('rec-e')==='REVIEW');ck('exclude unassigned',out.unassigned===1&&m.size===5);ck('only record ID and state',out.records.every(r=>r.length===2));ck('wrong form denied',throws(()=>hvaKS3DeclarationBuild_(h.map((v,i)=>i===4?'wrong':v),p,rs)));ck('wrong count denied',throws(()=>hvaKS3DeclarationBuild_(h,p.slice(1),rs)));ck('duplicate assignee denied',throws(()=>hvaKS3DeclarationBuild_(h,p.map((r,i)=>i===4?p[0]:r),rs)));ck('empty source no fake completion',hvaKS3DeclarationBuild_(h,p,[]).records.every(r=>r[1]==='MISSING'));ck('other campaign denied',throws(()=>hvaKS3DeclarationBuild_(h.map((v,i)=>i===0?'other':v),p,rs)));Logger.log(count+' PASS; no writes; no external requests.');
}
function TEST_KS3_KBNT_READBACK_R2(){
 const db=SpreadsheetApp.openById(HVA_KS_DB_ID_),h=hvaKS3Rows_(db.getSheetByName('NVS_KHAO_SAT'),HVA_KS_HEAD_),p=hvaKS3Rows_(db.getSheetByName('NVS_KHAO_SAT_TIEN_DO'),HVA_KS_PROGRESS_HEAD_),v=hvaKS3DeclarationRead_(h,p);
 if(!v||v.status!=='READY')throw Error('Chưa đọc được nguồn kê khai thực tế.');
 const counts={DECLARED:0,MISSING:0,REVIEW:0};for(const r of v.records)counts[r[1]]++;
 Logger.log(JSON.stringify({status:'PASS_READBACK',assigned:v.records.length,declared:counts.DECLARED,missing:counts.MISSING,review:counts.REVIEW,schoolYear:v.schoolYear,readAt:v.readAt,writes:0}));return counts;
}

function hvaKS3AdminRead_(p){
 try{
  const actor=nvsActor_(p||{});if(!hvaKS3AdminAllowed_(actor))throw Error('Chỉ BGH được truy xuất toàn bộ kho khảo sát.');
  // Refresh from the authoritative task source before returning the archive.
  // Authorization above must succeed; failure to refresh is reported, never hidden as zero.
  hvaKS3Sync_(null,'','');
  const db=SpreadsheetApp.openById(HVA_KS_DB_ID_),lock=LockService.getScriptLock();
  if(!lock.tryLock(10000))throw Error('Kho khảo sát đang đồng bộ. Vui lòng tải lại.');
  try{
   const h=hvaKS3Rows_(db.getSheetByName('NVS_KHAO_SAT'),HVA_KS_HEAD_).filter(r=>r[0]),t=hvaKS3Rows_(db.getSheetByName('NVS_KHAO_SAT_TIEN_DO'),HVA_KS_PROGRESS_HEAD_).filter(r=>r[0]);
   const ids=new Set(h.map(r=>r[0])),records=new Set(),members=new Set(),warnings=[];
   const statusSet=new Set(['Chưa tiếp nhận','Đang thực hiện','Yêu cầu bổ sung','Chờ xác nhận','Đã hoàn thành']);
   if(ids.size!==h.length)warnings.push('Trùng mã đợt khảo sát.');
   for(const r of t){if(!ids.has(r[0]))warnings.push('Có bản ghi tiến độ chưa liên kết đợt khảo sát.');if(!r[2]||records.has(r[2]))warnings.push('Có bản ghi tiến độ thiếu hoặc trùng mã.');records.add(r[2]);const key=r[0]+'|'+String(r[3]).trim().toLowerCase();if(!r[3]||members.has(key))warnings.push('Có người nhận thiếu tài khoản hoặc trùng trong cùng đợt.');members.add(key);if(!statusSet.has(r[7]))warnings.push('Có trạng thái tiến độ chưa được nhận diện.');if(r[1]!=='NV-'+r[0])warnings.push('Có mã nhiệm vụ không khớp mã đợt.');}
   const counts=new Map();for(const r of t)counts.set(r[0],(counts.get(r[0])||0)+1);
   for(const r of h)if(Number(r[10])!==(counts.get(r[0])||0))warnings.push('Số người nhận chưa khớp tiến độ: '+r[0]);
   // Archive was refreshed from task source above; event timestamps still require actual evidence.
   return nvsResp_({success:true,version:'KS_ADMIN_R1',actor:{username:nvsTaskUser_(actor),name:String(actor.hoTen||actor.name||nvsTaskUser_(actor)),bgh:true},campaigns:h,progress:t,journal:hvaKS3Journal_(db),declaration:hvaKS3DeclarationRead_(h,t),warnings:[...new Set(warnings)],readAt:new Date().toISOString(),scope:'SYNCED_ARCHIVE'});
  }finally{lock.releaseLock();}
 }catch(e){return nvsResp_({success:false,message:String(e.message||e).slice(0,250)});}
}

const HVA_KS_LOG_HEAD_=['Mã sự kiện','Mã đợt khảo sát','Mã nhiệm vụ EDOS','Mã bản ghi nhiệm vụ','Tài khoản GV','Họ và tên','Thao tác','Thời điểm máy chủ','Mã yêu cầu','Nguồn ghi nhận','Ghi chú'];
function hvaKS3Journal_(db){
 return hvaKS3Rows_(db.getSheetByName('NVS_KHAO_SAT_NHAT_KY'),HVA_KS_LOG_HEAD_).filter(r=>r[0]);
}
function hvaKS3EventSummary_(rows){
 const out={viewAt:'',openAt:'',openCount:0,confirmAt:'',confirmedOutside:false};
 for(const r of rows){
  if(r[6]==='VIEW'&&(!out.viewAt||r[7]<out.viewAt))out.viewAt=r[7];
  if(r[6]==='OPEN_LINK'){out.openCount++;if(!out.openAt||r[7]<out.openAt)out.openAt=r[7];}
  if(r[6]==='CONFIRM'&&(!out.confirmAt||r[7]<out.confirmAt)){out.confirmAt=r[7];out.confirmedOutside=r[10]==='EXTERNAL_PRIOR';}
 }
 return out;
}
function hvaKS3Event_(p){
 try{
  const a=nvsActor_(p||{}),u=String(a&&nvsTaskUser_(a)||'').trim().toLowerCase();
  if(!u)throw Error('Phiên EDOS không hợp lệ.');
  const op=String(p.operation||''),event={ks3View:'VIEW',ks3Open:'OPEN_LINK',ks3Confirm:'CONFIRM'}[op];
  const id=String(p.recordId||''),req=String(p.clientRequestId||'');
  if(!event||!id||!/^[-a-zA-Z0-9_]{12,100}$/.test(req))throw Error('Yêu cầu nhật ký không hợp lệ.');
  if(event==='CONFIRM'&&p.attested!==true)throw Error('Cần xác nhận tự chịu trách nhiệm.');
  const lock=LockService.getScriptLock();if(!lock.tryLock(12000))throw Error('Đang cập nhật nhật ký. Vui lòng thử lại.');
  try{
   const tasks=hvaKS3Rows_(nvsTaskSheet_(),HVA_KS_TASK_HEAD_);
   const matches=tasks.filter(r=>r[0]===id&&hvaKS3Id_(r[1])&&String(r[8]).trim().toLowerCase()===u);
   if(matches.length!==1)throw Error('Không có quyền ghi nhật ký nhiệm vụ này.');
   const t=matches[0],db=SpreadsheetApp.openById(HVA_KS_DB_ID_),sh=hvaKS3Header_(db.getSheetByName('NVS_KHAO_SAT_NHAT_KY'),HVA_KS_LOG_HEAD_);
   const all=hvaKS3Journal_(db),mine=all.filter(r=>r[3]===id&&r[4].toLowerCase()===u);
   const prior=mine.find(r=>r[8]===req);
   if(prior&&prior[6]!==event)throw Error('Mã yêu cầu đã sử dụng.');
   if(prior||(event==='CONFIRM'&&mine.some(r=>r[6]==='CONFIRM')))return nvsResp_({success:true,ks3Event:true,summary:hvaKS3EventSummary_(mine),duplicate:true});
   if(event==='OPEN_LINK'&&!/^https:\/\/[^\s<>]+$/i.test(t[7]))throw Error('Liên kết khảo sát không hợp lệ.');
   const row=[Utilities.getUuid(),t[1].slice(3),t[1],id,t[8],t[9],event,new Date().toISOString(),req,'EDOS_VIEC_CUA_TOI',event==='CONFIRM'?(p.outsidePrior===true?'EXTERNAL_PRIOR':'SELF_ATTESTED'):''];
   sh.appendRow(row.map(hvaKS3Safe_));SpreadsheetApp.flush();
   return nvsResp_({success:true,ks3Event:true,summary:hvaKS3EventSummary_(mine.concat([row]))});
  }finally{lock.releaseLock();}
 }catch(e){return nvsResp_({success:false,message:String(e.message||e).slice(0,250)});}
}

function hvaKS3TaskRoute_(action,p){
 if(action==='ksAdminOverview')return hvaKS3AdminRead_(p);
 if(action==='nvsTaskUpdate'&&['ks3View','ks3Open','ks3Confirm'].includes(String(p&&p.operation||'')))return hvaKS3Event_(p);
 // Preserve existing authorization and official task result. Do not turn a successful send into a retryable failure.
 const response=nvsTaskRoute_(action,p);
 if(action==='nvsTaskList'){
  // Only append the signed-in recipient's event summary; never expose other users' journal.
  try{
   const d=JSON.parse(response.getContent()),a=nvsActor_(p||{}),u=String(a&&nvsTaskUser_(a)||'').trim().toLowerCase();
   if(!u||!Array.isArray(d.tasks))return response;
   const log=hvaKS3Journal_(SpreadsheetApp.openById(HVA_KS_DB_ID_)).filter(r=>r[4].toLowerCase()===u);
   d.ks3JournalAvailable=true;
   d.tasks=d.tasks.map(t=>t.view==='mine'&&hvaKS3Id_(t.taskId)?Object.assign({},t,{ks3Events:hvaKS3EventSummary_(log.filter(r=>r[3]===String(t.recordId)))}):t);
   return nvsResp_(d);
  }catch(_){return response;}
 }
 if(action!=='nvsTaskCreate'&&action!=='nvsTaskUpdate')return response;
 let d;try{d=JSON.parse(response.getContent());}catch(_){return response;}
 if(d.success!==true)return response;
 if(action==='nvsTaskCreate'&&!hvaKS3Id_(d.taskId))return response;
 // Some existing update handlers omit recordId in the successful response.
 const updatedRecordId=String(d.recordId||(p&&p.recordId)||'');
 if(action==='nvsTaskUpdate'&&!updatedRecordId)return response;
 try{d.ks3Sync=hvaKS3Sync_(action==='nvsTaskCreate'?d:null,action==='nvsTaskCreate'?d.taskId:'',action==='nvsTaskUpdate'?updatedRecordId:'');}
 catch(e){d.ks3Sync={success:false,message:'Nhiệm vụ đã được xử lý; kho khảo sát chưa đồng bộ: '+String(e.message||e).slice(0,180)};}
 return nvsResp_(d);
}
function DONG_BO_KS3_TU_GIAO_VIEC(){const d=hvaKS3Sync_(null,'','');Logger.log(JSON.stringify(d));return d;}
function TEST_KS3_KHO_DU_LIEU(){
 const source=nvsTaskSheet_(),db=SpreadsheetApp.openById(HVA_KS_DB_ID_);
 const tasks=hvaKS3Rows_(source,HVA_KS_TASK_HEAD_),head=hvaKS3Rows_(db.getSheetByName('NVS_KHAO_SAT'),HVA_KS_HEAD_),progress=hvaKS3Rows_(db.getSheetByName('NVS_KHAO_SAT_TIEN_DO'),HVA_KS_PROGRESS_HEAD_);
 const out={sourceFile:source.getParent().getName(),sourceId:source.getParent().getId(),sourceSheet:source.getName(),taskRows:tasks.length,ks3Rows:tasks.filter(r=>hvaKS3Id_(r[1])).length,headRows:head.length,progressRows:progress.length};Logger.log(JSON.stringify(out,null,2));return out;
}
