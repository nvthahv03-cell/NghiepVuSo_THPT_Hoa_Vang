// EDOS V5, after authentication and maintenance guards in doPost only.
// if (['nvsA33Read','nvsA33Write'].includes(action)) return hvaA33Route_(action,payload);
function hvaA33Route_(action,p){
 try{
  if(!p||!p.sessionToken||!['nvsA33Read','nvsA33Write'].includes(action))throw Error();
  const actor=hvaKTLActor_({sessionToken:p.sessionToken});
  if(!actor||!actor.username)throw Error();
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(15000))return nvsResp_({success:false,message:'Hệ thống đang ghi dữ liệu. Thử lại sau.'});
  try{return nvsResp_(hvaA33Run_(actor,p,action==='nvsA33Write'))}
  finally{lock.releaseLock()}
 }catch(e){
  return nvsResp_({success:false,message:e.a33||'Chưa xác nhận thao tác. Kiểm tra phiên EDOS, quyền truy cập và kết nối KT01.'});
 }
}
function hvaA33Run_(actor,p,write){
 const fail=msg=>{const e=Error(msg);e.a33=msg;throw e};
 const need=(test,msg)=>{if(!test)fail(msg||'Dữ liệu chưa hợp lệ hoặc thao tác chưa được phép.')};
 const str=(v,n,optional)=>{need(typeof v==='string'&&v.length<=n&&(optional||v.trim()),'Kiểm tra nội dung và độ dài các trường bắt buộc.');return v.trim()};
 const count=v=>{need(Number.isInteger(v)&&v>=0&&v<=10000,'Số lượng phải là số nguyên không âm.');return v};
 const day=v=>{need(typeof v==='string'&&/^20\d\d-\d\d-\d\d$/.test(v)&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v,'Ngày không hợp lệ.');return v};
 const clock=v=>{need(typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v),'Kiểm tra giờ, phút.');return v};
 const link=(v,optional)=>{const a=str(v,1500,optional);need(!a||/^https:\/\/(drive|docs)\.google\.com\/[^\s\\]+$/i.test(a),'Dùng liên kết Drive hoặc Docs có giới hạn người xem.');return a};
 const simple=v=>String(v||'').trim().toLowerCase(),me=simple(actor.username),boss=actor.bgh===true;
 const now=new Date(),at=now.toISOString(),local=Utilities.formatDate(now,'Asia/Ho_Chi_Minh',"yyyy-MM-dd'T'HH:mm"),today=local.slice(0,10);
 const header=['Revision','CreatedAt','Event','Request','Snapshot'];
 const sheet=CommonDb.ensureSheet('NV_A33_NHAT_KY',header);
 need(sheet.getRange(1,1,1,5).getDisplayValues()[0].join('|')===header.join('|'),'Sai cấu trúc nhật ký A.3.3.');
 const n=sheet.getLastRow()-1;
 const rows=n?sheet.getRange(2,1,n,5).getValues():[];
 const states=new Map(),configs=new Map();
 for(const row of rows){
  const x=JSON.parse(row[4]);need(x.rev===row[0]);
  states.set(x.key,x);
  if(x.kind==='CONFIG')configs.set(x.event,x);
 }
 const head={success:true,version:'A33-1',name:actor.name,username:me,boss,now:local};
 const act=write?p.op:'READ',data=p.data||{};
 const event=act==='CREATE'?Utilities.getUuid():(p.event||Array.from(configs.keys()).pop()||'');
 const cfg=configs.get(event),secretary=!!cfg&&cfg.secretary===me;
 const people=boss?nvsGetPeople_().map(x=>({username:simple(x.username),name:String(x.hoTen||x.username||'')})).filter(x=>x.username):[];
 const events=Array.from(configs.values()).map(x=>({id:x.event,name:x.name}));
 const read=Object.assign(head,{event,events,secretary,people,slots:[],sessions:[],classes:[],cfg:null});
 const request=write?str(p.request,90):'';
 if(write){
  need(/^A33-[a-zA-Z0-9-]{12,80}$/.test(request));
  const prev=rows.find(r=>r[3]===request);
  if(prev){
   const x=JSON.parse(prev[4]);need(x.by===me&&x.op===act&&x.parent===(p.rev||'')&&(act==='CREATE'||x.event===event));
   return {success:true,version:'A33-1',duplicate:true,rev:x.rev,event:x.event};
  }
 }
 function append(obj,old){
  need(write&&String(p.rev||'')===(old?old.rev:''),'Hồ sơ đã có thay đổi. Tải lại trước khi thực hiện.');
  if(obj.kind!=='CONFIG')need(p.configRev===cfg.rev,'BGH đã cập nhật đợt kiểm tra. Hãy tải lại.');
  const rev=Utilities.getUuid(),snapshot=Object.assign({},obj,{rev,event,by:me,at,op:act,parent:old?old.rev:'',late:!!cfg&&local>cfg.due});
  const raw=JSON.stringify(snapshot);
  need(raw.length<44000,'Hồ sơ quá dài. Chỉ ghi tóm tắt và liên kết biên bản.');
  sheet.appendRow([rev,at,event,request,raw]);SpreadsheetApp.flush();
  need(sheet.getRange(n+2,1,1,5).getValues()[0][4]===raw,'Chưa xác nhận bản ghi. Tải lại để đối chiếu.');
  return {success:true,version:'A33-1',rev,event};
 }
 if(act==='CREATE'||act==='CONFIG'){
  need(boss&&(act==='CREATE'||cfg));
  const from=day(data.from),to=day(data.to),due=String(data.due||'');
  need(due===day(due.slice(0,10))+'T'+clock(due.slice(11))&&from<=to&&due.slice(0,10)>=from,'Kiểm tra khoảng ngày và hạn báo cáo.');
  need(!cfg||cfg.from===from&&cfg.to===to,'Khoảng ngày đã gắn với lịch KT01. Tạo đợt khác nếu cần.');
  need(!Array.from(configs.values()).some(c=>c.event!==event&&c.from<=to&&from<=c.to),'Khoảng ngày trùng đợt khác, có thể lấy trùng ca KT01.');
  const sec=simple(data.secretary);
  need(!sec||people.some(x=>x.username===sec),'Thư ký phải thuộc danh mục nhân sự.');
  return append({kind:'CONFIG',key:'CFG:'+event,name:str(data.name,120),from,to,due,secretary:sec},cfg);
 }
 if(!cfg){need(!write&&!event);return read}
 read.cfg={name:cfg.name,from:cfg.from,to:cfg.to,due:cfg.due,rev:cfg.rev,secretary:boss?cfg.secretary:''};
 const ksh=hvaKTLSh_(),items=hvaKTLRead_(ksh,15);
 need(items.length===Math.max(0,ksh.getLastRow()-1),'Có dòng KT01 chưa đọc được. Cần kiểm tra trước khi chốt.');
 const approved=items.map(x=>x.data).filter(x=>x.status==='APPROVED');
 const schedule=approved.filter(x=>x.date>=cfg.from&&x.date<=cfg.to);
 need(new Set(schedule.map(x=>x.id)).size===schedule.length,'Trùng mã lịch KT01.');
 const prefix=event+':',slotKey=id=>prefix+'GV:'+id,caKey=id=>prefix+'CA:'+id;
 const base=x=>({id:x.id,username:simple(x.username),teacher:x.teacher,className:x.className,subject:x.subject,date:x.date,session:x.session,start:x.start,end:x.end,room:x.room||'',assessment:x.assessment||''});
 const same=(x,y)=>!!x&&!!y&&Object.keys(y).every(k=>x[k]===y[k]);
 const visible=schedule.filter(x=>boss||simple(x.username)===me);
 const personal=visible.filter(x=>simple(x.username)===me);
 const finalKey=prefix+'END:'+me;
 const final=states.get(finalKey);
 const complete=x=>{const s=states.get(slotKey(x.id));return !!s&&s.status==='DONE'&&same(s.origin,base(x))};
 const isFinal=x=>{const done=states.get(prefix+'END:'+simple(x.username));return !!done&&complete(x)&&done.ids.includes(states.get(slotKey(x.id)).rev)};
 if(!write){
  read.slots=visible.map(x=>{
   const s=states.get(slotKey(x.id)),closed=isFinal(x),end=states.get(prefix+'END:'+simple(x.username));
   return {origin:base(x),record:s||null,changed:!!s&&!same(s.origin,base(x)),closed,closedAt:closed?end.at:'',late:closed&&end.late};
  });
  if(secretary||boss)read.sessions=Array.from({length:6},(_,i)=>{
   const item=states.get(caKey(i+1));
   return item&&(!boss||secretary||item.status!=='DRAFT')?item:null;
  });
  read.closed=!!personal.length&&personal.every(isFinal);read.finalRev=final?.rev||'';
  read.canFinish=personal.length>0&&!read.closed&&personal.every(complete);
  return read;
 }
 if(act==='FINISH'){
  need(personal.length&&personal.every(complete)&&!personal.every(isFinal),'Cần hoàn thành tất cả ca đã duyệt và xử lý hết học sinh vắng.');
  const ids=personal.map(x=>states.get(slotKey(x.id)).rev).sort();
  need(Array.isArray(data.ids)&&JSON.stringify(data.ids.slice().sort())===JSON.stringify(ids),'Danh sách ca đã thay đổi, hãy kiểm tra lại.');
  return append({key:finalKey,kind:'END',ids,due:cfg.due},final);
 }
 if(act==='SESSION'||act==='REOPEN_CA'){
  need((boss||secretary)&&Number.isInteger(p.ca)&&p.ca>=1&&p.ca<=6);
  const key=caKey(p.ca),old=states.get(key);
  if(act==='REOPEN_CA'){
   need(boss&&old?.status==='SENT');
   return append({...old,status:'RETURNED',comment:str(data.comment,800)},old);
  }
  need(secretary&&old?.status!=='SENT');
  const date=day(data.date),total=count(data.total),absent=count(data.absent),student=count(data.student),staff=count(data.staff);
  need(date>=cfg.from&&date<=cfg.to&&date+'T'+clock(data.time)<=local&&total>0&&absent<=total&&student<=total-absent,'Kiểm tra ngày, số dự kiểm tra, vắng và vi phạm.');
  return append({key,kind:'CA',ca:p.ca,date,time:clock(data.time),subject:str(data.subject,300),total,absent,student,staff,
   missing:str(data.missing,5000,!absent),studentNote:str(data.studentNote,4000,!student),staffNote:str(data.staffNote,4000,!staff),
   handling:str(data.handling,4000,!student&&!staff),minutes:link(data.minutes,true),status:data.draft===true?'DRAFT':'SENT'},old);
 }
 const x=visible.find(t=>t.id===p.id);need(x,'Không có ca KT01 đã duyệt thuộc phạm vi được xem.');
 const origin=base(x),key=slotKey(x.id),old=states.get(key);
 need(same(origin,p.origin)&&(!old||same(old.origin,origin)),'Lịch gốc đã thay đổi. Đề nghị BGH đối chiếu KT01.');
 const s=old?{...old}:{kind:'CLASS',key,origin,status:'OPEN',rounds:[],moves:[]};
 const owner=origin.username===me;
 const slot=()=>{const date=day(data.date),session=str(data.session,10),start=count(data.start),end=count(data.end);
  need(['Sáng','Chiều'].includes(session)&&start>=1&&end>=start&&end<=5&&date>=cfg.from,'Kiểm tra lại ngày, buổi và tiết.');
  const fromTime=data.fromTime?clock(data.fromTime):'',toTime=data.toTime?clock(data.toTime):'';
  need(!fromTime&&!toTime||fromTime&&toTime&&fromTime<toTime,'Nhập đủ giờ bắt đầu và kết thúc theo thứ tự.');
  return {date,session,start,end,fromTime,toTime,room:str(data.room,120,true)};
 };
 const collision=t=>{
  for(const other of approved){
   if(other.id===x.id)continue;
   const rec=states.get(slotKey(other.id)),times=[rec?.moved||other];
   if(rec?.status==='MAKEUP_OK')times.push(rec.plan);
   if(rec?.report)times.push(rec.report.actual);
   if(rec?.rounds)rec.rounds.forEach(r=>times.push(r.plan));
   if(times.some(u=>t.date===u.date&&t.session===u.session&&t.start<=+u.end&&+u.start<=t.end&&(other.className===x.className||simple(other.username)===meOwner||t.room&&simple(t.room)===simple(u.room))))
    fail('Trùng lớp, giáo viên hoặc phòng với ca đã duyệt. Hãy chọn lại.');
  }
 };
 const meOwner=origin.username;
 const current=s.moved||origin;
 if(['APPROVE','RETURN'].includes(act)){
  need(boss&&!owner&&['MOVE_WAIT','MAKEUP_WAIT','DIFF_WAIT'].includes(s.status));
  s.comment=str(data.comment,800,act==='APPROVE');
  s.decision={by:me,at,approved:act==='APPROVE',comment:s.comment};
  if(act==='RETURN'){
   s.status=s.status==='MAKEUP_WAIT'?'ABSENT':'OPEN';
  }else if(s.status==='MOVE_WAIT'){
   need(s.plan.date>=today&&(!s.plan.fromTime||s.plan.date+'T'+s.plan.fromTime>=local),'Ngày đề nghị đã qua. Trả lại để báo cáo thực tế.');
   collision(s.plan);s.moved=s.plan;s.moves=s.moves.concat([{...s.plan,decision:s.decision}]);s.status='OPEN';
  }else if(s.status==='MAKEUP_WAIT'){
   need(s.plan.date>=today&&(!s.plan.fromTime||s.plan.date+'T'+s.plan.fromTime>=local),'Lịch bù đã qua. Trả lại để đề nghị thời gian mới.');
   collision(s.plan);s.status='MAKEUP_OK';
  }else{s.status=s.remaining.length?'ABSENT':'DONE'}
 }else{
  need(owner&&!isFinal(x),'Ca thuộc người khác hoặc đã chốt.');
  s.comment='';
  if(act==='MOVE'){
   need(s.status==='OPEN'&&current.date>=today&&(!current.fromTime||current.date+'T'+current.fromTime>=local),'Ca đã qua ngày. Báo cáo thời gian thực tế thay cho xin đổi.');
   const t=slot();need(t.date>=today&&t.date<=cfg.to&&(!t.fromTime||t.date+'T'+t.fromTime>=local)&&(t.date!==current.date||t.session!==current.session||t.start!==+current.start||t.end!==+current.end),'Chọn ca mới trong đợt.');
   collision(t);s.plan={...t,reason:str(data.reason,800)};s.status='MOVE_WAIT';
  }else if(act==='REPORT'||act==='DIFF'){
   need(s.status==='OPEN');
   const t=act==='REPORT'?current:slot();
   need(t.date<=today&&(!t.toTime||t.date+'T'+t.toTime<=local),'Chưa đến thời điểm báo cáo thực hiện.');
   if(act==='DIFF')need(t.date!==current.date||t.session!==current.session||+t.start!==+current.start||+t.end!==+current.end||t.room!==current.room||t.fromTime!==(current.fromTime||''),'Ca trùng lịch. Chọn báo cáo đúng lịch.');
   const total=count(data.total),absent=count(data.absent);
   const ids=str(data.missing,4000,true).split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
   need(total>0&&total<=200&&absent<=total&&ids.length===absent&&ids.every(k=>k.length<=80)&&new Set(ids.map(simple)).size===absent,'Mỗi học sinh vắng cần một mã hoặc số báo danh riêng, mỗi dòng một mã.');
   s.report={actual:t,total,absent,ids,note:str(data.note,2000,true),reason:act==='DIFF'?str(data.reason,800):''};
   s.remaining=ids;s.status=act==='DIFF'?'DIFF_WAIT':absent?'ABSENT':'DONE';
  }else if(act==='MAKEUP'){
   need(s.status==='ABSENT'&&s.remaining.length);
   const t=slot();need(t.date>=today&&t.date>=s.report.actual.date&&(!t.fromTime||t.date+'T'+t.fromTime>=local),'Chọn ngày kiểm tra bù chưa qua.');
   collision(t);
   s.plan={...t,format:str(data.format,200),paper:str(data.paper,500),reason:str(data.reason,800),ids:s.remaining.slice()};
   s.status='MAKEUP_WAIT';
  }else if(act==='RESULT'){
   need(s.status==='MAKEUP_OK'&&today>=s.plan.date&&(!s.plan.toTime||local>=s.plan.date+'T'+s.plan.toTime),'Chưa được duyệt hoặc chưa đến ngày kiểm tra bù.');
   const done=data.done;need(Array.isArray(done)&&new Set(done).size===done.length&&done.every(k=>s.remaining.includes(k)));
   s.rounds=s.rounds.concat([{plan:s.plan,decision:s.decision,done,evidence:link(data.evidence,!done.length),note:str(data.note,1000,done.length===s.remaining.length)}]);
   s.remaining=s.remaining.filter(k=>!done.includes(k));s.status=s.remaining.length?'ABSENT':'DONE';
  }else fail('Thao tác không hợp lệ.');
 }
 return append(s,old);
}
