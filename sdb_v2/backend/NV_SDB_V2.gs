/**
 * HVA-EDOS SDB V2 pilot. Install HVA_SDB_V2_Core.js as an Apps Script file.
 * No doGet/doPost. Only call after existing central POST guards.
 * Do not enable until a private pilot DB + server-side source adapter are verified.
 */
const SDB2_SCHEMA_ = Object.freeze({
 SDB_CONFIG:['key','value','version','effective_from'],
 SDB_HUONGDAN:['version','content','effective_from'],
 SDB_TUAN:['week_id','school_year','semester','week','start','end','status'],
 SDB_LOP:['class_id','school_year','source_ref'],
 SDB_PHANCONG:['assignment_id','class_id','subject_id','teacher_id','role','from','to','PCCM_ref'],
 SDB_PPCT:['plan_id','scope','period','title','version','approval_ref'],
 SDB_TIET:['event_id','lesson_id','revision','actor','at','type','snapshot_json','request_hash'],
 SDB_DIEMDANH:['attendance_id','lesson_id','student_id','presence','permit_status','permit_id','reason','revision','actor','at'],
 SDB_XINPHEP:['permit_id','student_id','scope','reason','source','status'],
 SDB_DUYETPHEP:['approval_id','permit_id','action','actor','at','note'],
 SDB_MINHCHUNG:['evidence_id','entity_type','entity_id','type','ref','platform','description','access'],
 SDB_TIEUCHI:['criterion','max','threshold','version','effective_from'],
 SDB_NHANXET_GVCN:['event_id','week_id','class_id','actor','at','content'],
 SDB_NHANXET_BGH:['event_id','week_id','class_id','actor','at','content'],
 SDB_KHOASO:['event_id','week_id','class_id','state','actor','at','reason'],
 SDB_DIEUCHINH:['request_id','entity_id','before','after','reason','state','reviewer','at'],
 SDB_LOG:['event_id','actor','action','entity_ref','at','before','after','reason','request_id'],
 SDB_MAUSO:['version','template_ref','effective_from'],
 SDB_CHUKY:['sign_id','lesson_id','revision','method','signer','at','document_hash','verification_ref','status']
});
function sdb2Assert_(x,m,c){if(!x){const e=new Error(m);e.code=c||'VALIDATION';throw e}}
function sdb2Props_(){return PropertiesService.getScriptProperties()}
function sdb2Db_(){
 const id=sdb2Props_().getProperty('EDOS_SDB_V2_PILOT_DB');
 sdb2Assert_(id,'Chưa cấu hình sổ thử nghiệm riêng.','NOT_READY');return SpreadsheetApp.openById(id)
}
// Run explicitly in editor against a dedicated, empty PRIVATE sheet; never from the web router.
function SDB2_INIT_PILOT(){
 const db=sdb2Db_(); const marker=sdb2Props_().getProperty('EDOS_SDB_V2_PILOT_INITIALIZED');
 sdb2Assert_(!marker||marker===db.getId(),'Đã gắn một sổ thử nghiệm khác.','CONFIG');
 if(!marker)sdb2Assert_(db.getSheets().every(sh=>sh.getLastRow()===0||Object.prototype.hasOwnProperty.call(SDB2_SCHEMA_,sh.getName())),'Chỉ được dùng sổ riêng rỗng.','CONFIG');
 for(const [name,headers] of Object.entries(SDB2_SCHEMA_)){
  const sh=db.getSheetByName(name)||db.insertSheet(name);
  if(!sh.getLastRow()){sh.getRange(1,1,1,headers.length).setValues([headers]);sh.setFrozenRows(1);}
  else sdb2Assert_(sh.getRange(1,1,1,headers.length).getDisplayValues()[0].join('|')===headers.join('|'),'Sai cấu trúc '+name,'CONFIG')
 }
 sdb2Props_().setProperty('EDOS_SDB_V2_PILOT_INITIALIZED',db.getId());
 return {ok:true,sheets:Object.keys(SDB2_SCHEMA_).length,mode:'pilot'}
}
function sdb2Hash_(v){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify(v),Utilities.Charset.UTF_8).map(b=>(b&255).toString(16).padStart(2,'0')).join('')}
function sdb2Actor_(p){
 sdb2Assert_(typeof p.sessionToken==='string'&&p.sessionToken.trim(),'Yêu cầu đăng nhập EDOS.','AUTH');
 sdb2Assert_(typeof nvsActor_==='function'&&typeof sdbV2VerifiedSource_==='function','Chưa kết nối nguồn phân công SDB V2.','NOT_READY');
 const verified=nvsActor_({sessionToken:p.sessionToken});
 sdb2Assert_(verified&&verified.username,'Phiên không hợp lệ.','AUTH');
 // Source adapter receives only server-verified user, scope and no client claims.
 const snapshot=sdbV2VerifiedSource_(verified,{weekId:String(p.weekId||''),classId:String(p.classId||'')});
 sdb2Assert_(snapshot?.verified===true&&snapshot.actor?.id&&Array.isArray(snapshot.lessons)&&Array.isArray(snapshot.students),'Không xác minh được nguồn EDOS.','SOURCE');
 sdb2Assert_(/^[A-Za-z0-9_:@.-]{1,180}$/.test(snapshot.actor.id),'Định danh nguồn không hợp lệ.','SOURCE');
 return snapshot
}
function sdb2Rows_(db,name){
 const sh=db.getSheetByName(name);sdb2Assert_(sh,'Chưa khởi tạo '+name,'NOT_READY');const n=sh.getLastRow()-1;
 return n>0?sh.getRange(2,1,n,SDB2_SCHEMA_[name].length).getValues():[]
}
function sdb2Event_(db,row){
 sdb2Assert_(/^[A-Za-z0-9_:@.-]{1,180}$/.test(row.lessonId),'Mã tiết nguồn không hợp lệ.','SOURCE');
 const json=JSON.stringify(row.snapshot);
 sdb2Assert_(json.length<45000,'Bản ghi vượt giới hạn; cần xử lý theo hồ sơ riêng.');
 // One append-only commit, all state + change evidence in a single row.
 const sh=db.getSheetByName('SDB_TIET');
 sh.appendRow([row.id,row.lessonId,row.snapshot.revision,row.actor,row.at,row.type,json,row.hash]);
 SpreadsheetApp.flush();
}
function sdb2State_(source,events){
 const map=new Map(source.map(l=>[l.id,l]));
 const prev=new Map();
 events.forEach(r=>{
  const obj=JSON.parse(r[6]);sdb2Assert_(obj.id===String(r[1])&&obj.revision===Number(r[2]),'Nhật ký không nhất quán.','SOURCE');
  const last=prev.get(obj.id);sdb2Assert_((last?last.revision:0)+1===obj.revision,'Chuỗi phiên bản không nhất quán.','SOURCE');prev.set(obj.id,obj);
 });
 return SDBV2Core.initialize([...prev.values()].filter(l=>map.has(l.id)),source);
}
function sdb2SafeJson_(x){return ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON)}
function sdbV2Route_(p){
 try{
  sdb2Assert_(sdb2Props_().getProperty('EDOS_SDB_V2_PILOT_ENABLED')==='1','SDB V2 chưa kích hoạt.','NOT_READY');
  sdb2Assert_(typeof SDBV2Core!=='undefined','Thiếu bộ quy tắc chung.','NOT_READY');
  const ctx=sdb2Actor_(p),a=ctx.actor,db=sdb2Db_();
  sdb2Assert_(sdb2Props_().getProperty('EDOS_SDB_V2_PILOT_INITIALIZED')===db.getId(),'Chưa khởi tạo sổ thử.','NOT_READY');
  const op=String(p.op||'');
  sdb2Assert_(['list','detail','save','review','reminders'].includes(op),'Thao tác chưa hỗ trợ.','NOT_READY');
  const lock=LockService.getScriptLock();sdb2Assert_(lock.tryLock(8000),'Sổ đang xử lý, thử lại.','BUSY');
  try{
   const events=sdb2Rows_(db,'SDB_TIET'),all=sdb2State_(ctx.lessons,events),visible=all.filter(l=>SDBV2Core.canRead(a,l));
   const policy=ctx.policy||{};const now=new Date().toISOString();const locked=l=>!!ctx.locks?.[l.weekId+'|'+l.classId];
   // Actual lock and policy from verified source only. Do not trust frontend toggles.
   if(op==='list')return sdb2SafeJson_({ok:true,actor:{id:a.id,name:a.name,bgh:!!a.bgh,leader:!!a.leader,homeClass:a.homeClass||''},policy,lessons:visible.map(l=>({id:l.id,classId:l.classId,date:l.date,session:l.session,period:l.period,subject:l.subject,teacherName:l.teacherName,kind:l.kind,status:SDBV2Core.effective(l,locked(l)),revision:l.revision,editable:SDBV2Core.canWrite(a,l)})),pilot:true});
   if(op==='reminders')return sdb2SafeJson_({ok:true,count:SDBV2Core.queue(visible,a,now,policy,ctx.locks).length,pilot:true});
   const l=visible.find(x=>x.id===p.lessonId);sdb2Assert_(l,'Không tìm thấy tiết trong phạm vi.','FORBIDDEN');
   if(op==='detail'){
    const can=SDBV2Core.canWrite(a,l);let lesson={...l,locked:locked(l),editable:can};delete lesson.permittedStudents;
    // Read-only supervisors see actual named attendance in authorized class only; sensitive permits are never returned.
    const students=ctx.students.filter(s=>s.classId===l.classId&&(can||a.bgh||a.homeClass===l.classId||a.leader&&a.team===l.team)).map(s=>({id:s.id,name:s.name,classId:s.classId,permitted:(l.permittedStudents||[]).includes(s.id)}));
    return sdb2SafeJson_({ok:true,lesson,students,policy,pilot:true})
   }
   const rid=String(p.requestId||'');
   sdb2Assert_(/^[A-Za-z0-9_-]{12,100}$/.test(rid),'Thiếu mã yêu cầu.');
   const hash=sdb2Hash_({op,lessonId:l.id,input:p.input,type:p.type,method:p.method,reason:p.reason,accept:p.accept});
   const prior=events.find(r=>String(r[0])===rid);
   if(prior){sdb2Assert_(prior[1]===l.id&&prior[3]===a.id&&prior[7]===hash,'Mã yêu cầu đã dùng.','CONFLICT');return sdb2SafeJson_({ok:true,replayed:true,revision:Number(prior[2]),status:JSON.parse(prior[6]).status,pilot:true})}
   let next;
   if(op==='review'){
    sdb2Assert_(policy.adjustmentAuthorityApproved===true,'Chưa chốt thẩm quyền duyệt điều chỉnh.','CONFIG');
    sdb2Assert_(Number.isInteger(p.input?.revision)&&p.input.revision===l.revision,'Phiên bản yêu cầu đã thay đổi.','CONFLICT');
    next=SDBV2Core.approve(a,l,{accept:p.accept===true,reason:p.reason});next.review={actor:a.id,at:now,reason:String(p.reason).slice(0,500),accepted:p.accept===true}
   }else{
    // Until school procedure is approved, allow only drafts/PENDING in the isolated pilot.
    sdb2Assert_(['DRAFT','PENDING','CONFIRM','REQUEST'].includes(p.type),'Thao tác ghi không hợp lệ.');
    next=SDBV2Core.prepare(a,l,p.input,ctx.students,policy,{type:p.type,method:p.method,locked:locked(l),approvalRequest:p.type==='REQUEST',now});
   }
   if(next.signedAt)next.documentHash=sdb2Hash_(next.data);
   sdb2Event_(db,{id:rid,lessonId:l.id,snapshot:next,actor:a.id,at:now,type:op==='review'?'REVIEW':p.type,hash});
   return sdb2SafeJson_({ok:true,revision:next.revision,status:next.status,pending:!!next.pendingChange,pilot:true});
  }finally{lock.releaseLock()}
 }catch(e){return sdb2SafeJson_({ok:false,code:e.code||'SERVER',message:e.code?String(e.message).slice(0,220):'Không lưu được sổ. Hãy tải lại hoặc thử lại cùng mã yêu cầu.'})}
}
