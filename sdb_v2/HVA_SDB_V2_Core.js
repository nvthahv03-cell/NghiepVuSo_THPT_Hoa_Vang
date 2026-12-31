/* Shared business rules, for both browser and Apps Script V8. No I/O or identity supplied by client is trusted. */
var SDBV2Core = (function () {
  'use strict';
  const copy = x => JSON.parse(JSON.stringify(x));
  const string = x => typeof x === 'string' ? x.trim() : '';
  const fail = (msg,code='VALIDATION') => { const e=new Error(msg);e.code=code;throw e; };
  const assert = (c,m,code) => { if(!c)fail(m,code); };
  const statuses = {NEW:'Chưa ghi',DRAFT:'Bản nháp',PENDING:'Chờ ký',DONE:'Hoàn thành',CHANGE:'Chờ duyệt điều chỉnh',LOCKED:'Đã khóa',CANCELLED:'Nghỉ/hủy'};
  const norm = v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/[^a-z0-9]/g,'');
  function canRead(a,l){return !!a?.id&&(a.bgh||a.id===l.actualTeacherId||a.homeClass===l.classId||(a.leader&&a.team&&a.team===l.team));}
  function canWrite(a,l){return !!a?.id&&a.id===l.actualTeacherId&&!l.cancelled;}
  function effective(l,weekLocked){return l.cancelled?'CANCELLED':weekLocked?'LOCKED':l.pendingChange?'CHANGE':l.status||'NEW';}
  function text(v,label,max,required=false){const s=string(v);assert(!required||s,label+' không được để trống.');assert(s.length<=max,label+' quá dài.');return s;}
  function evidenceOK(v){
    if(typeof v!=='string'||!/^https:\/\/[a-z0-9.-]+(?::443)?(?:[/?#][^\s]*)?$/i.test(v)||v.length>2000)return false;
    const host=v.match(/^https:\/\/([^/?#:]+)/i)[1].toLowerCase();
    return !/(^|\.)(meet\.google\.com|zoom\.us|teams\.microsoft\.com|teams\.live\.com|webex\.com)$/.test(host);
  }
  function prohibitedOnline(subject){return /^(gdtc|theduc|giaoducthechat|gdqp|gdqpan|qp|qpan|giaoducquocphong.*)/.test(norm(subject));}
  function validate(a,l,input,students,policy,opts={}){
    assert(canWrite(a,l),'Không có quyền ghi tiết này.','FORBIDDEN');
    assert(l.sourceVerified&&l.tkbRef&&l.actualTeacherId,'Chưa xác minh nguồn phân công.','SOURCE');
    assert(l.kind==='Chính khóa'||(['Dạy thay','Dạy bù','Đổi tiết','Mượn tiết'].includes(l.kind)&&l.adjustmentApproved&&l.adjustmentRef),'Điều phối chưa được phê duyệt.','SOURCE');
    assert(!opts.locked||opts.approvalRequest,'Sổ đã khóa; cần đề nghị điều chỉnh.','LOCKED');
    assert(!l.pendingChange||opts.approvalRequest,'Đang chờ BGH xử lý.','LOCKED');
    assert(input&&typeof input==='object','Thiếu dữ liệu.');
    assert(Number.isInteger(input.revision)&&input.revision===Number(l.revision||0),'Phiên bản đã thay đổi; tải lại trước khi sửa.','CONFLICT');
    const p=l.plan||{};
    const v={ppct:text(input.ppct,'Tiết PPCT',80,true),title:text(input.title,'Tên bài',1000,true),
      contentReason:text(input.contentReason,'Lý do nội dung',500),comment:text(input.comment,'Nhận xét',2000),
      correctionReason:text(input.correctionReason,'Lý do sửa sau xác nhận',500),
      mode:input.mode,attended:input.attended===true,attendance:{},attendanceReasons:{},score:null,rank:'',evidence:null};
    assert(p.approved===true&&p.ref&&p.ppct&&p.title,'Chưa có PPCT được phê duyệt.','SOURCE');
    if(v.ppct!==String(p.ppct)||v.title!==p.title)assert(v.contentReason,'Bắt buộc ghi lý do điều chỉnh PPCT/tên bài.');
    else v.contentReason='';
    assert(['Trực tiếp','Trực tuyến'].includes(v.mode),'Hình thức dạy không hợp lệ.');
    if(v.mode==='Trực tuyến'){
      assert(!prohibitedOnline(l.subject),'Môn này không được dạy trực tuyến.');
      const e=input.evidence||{};
      assert(evidenceOK(e.url),'Cần link HTTPS minh chứng thực dạy, không chỉ link phòng học.');
      assert(['Tham gia','LMS','Bài tập/kết quả','Hồ sơ thực dạy'].includes(e.type),'Chọn loại minh chứng thực dạy.');
      v.evidence={url:e.url,type:e.type,platform:text(e.platform,'Nền tảng',100,true),description:text(e.description,'Mô tả minh chứng',1000,true)};
    }
    const roster=new Set(students.filter(s=>s.classId===l.classId).map(s=>s.id));
    assert(v.attended,'Chưa xác nhận đã điểm danh.');
    const arr=input.attendance||{};
    assert(arr&&typeof arr==='object'&&!Array.isArray(arr),'Dữ liệu điểm danh không hợp lệ.');
    Object.keys(arr).forEach(id=>{
      assert(roster.has(id),'Học sinh không thuộc lớp.','FORBIDDEN');
      const t=arr[id];assert(['P','K','CX','MUON'].includes(t),'Trạng thái điểm danh không hợp lệ.');
      // P only from a permit approved for this precise slot; otherwise choose CX.
      if(t==='P')assert((l.permittedStudents||[]).includes(id),'Học sinh chưa có phép được duyệt đúng tiết.');
      v.attendance[id]=t;
    });
    const old=l.data||null;
    if(old?.attended){
      const prev=old.attendance||{},reasons=input.attendanceReasons||{};
      new Set([...Object.keys(prev),...Object.keys(v.attendance)]).forEach(id=>{
        if((prev[id]||'')!==(v.attendance[id]||''))v.attendanceReasons[id]=text(reasons[id],'Lý do điều chỉnh HS '+id,500,true);
      });
    }
    const cfg=policy?.score;
    if(cfg?.approved===true){
      assert(cfg.version&&cfg.maxima&&['HT','KL','VS','CC'].every(k=>Number.isFinite(cfg.maxima[k])&&cfg.maxima[k]>=0)&&Object.values(cfg.maxima).reduce((s,x)=>s+x,0)===10,'Cấu hình điểm không hợp lệ.','CONFIG');
      const score={};let total=0;
      for(const k of ['HT','KL','VS','CC']){const n=input.score?.[k];assert(typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=cfg.maxima[k],'Điểm '+k+' không hợp lệ.');score[k]=n;total+=n;}
      v.score={...score,total:Math.round(total*100)/100,version:cfg.version};
      assert(['T','K','Đ','CĐ'].includes(input.rank),'Chọn xếp loại.');v.rank=input.rank;
      if(cfg.thresholds){
        const thresholds=cfg.thresholds;assert(['T','K','Đ'].every(k=>Number.isFinite(thresholds[k]))&&thresholds.T>=thresholds.K&&thresholds.K>=thresholds['Đ']&&thresholds['Đ']>=0&&thresholds.T<=10,'Ngưỡng điểm không hợp lệ.','CONFIG');
        const expected=total>=thresholds.T?'T':total>=thresholds.K?'K':total>=thresholds['Đ']?'Đ':'CĐ';assert(v.rank===expected,'Xếp loại chưa khớp cấu hình.');
      }
    }else assert(!input.score&&!input.rank,'Thang điểm chưa được phê duyệt.','CONFIG');
    const signed=['DONE','LOCKED'].includes(l.status)||l.signedAt;
    if(signed&&old&&JSON.stringify({...old,attendanceReasons:{},correctionReason:''})!==JSON.stringify({...v,attendanceReasons:{},correctionReason:''}))
      assert(v.correctionReason,'Bắt buộc có lý do điều chỉnh sau xác nhận.');
    return v;
  }
  function prepare(a,l,input,students,policy,opts={}){
    const data=validate(a,l,input,students,policy,opts);
    const type=opts.type||'DRAFT';assert(['DRAFT','PENDING','CONFIRM','REQUEST'].includes(type),'Thao tác không hợp lệ.');
    if(type==='CONFIRM'){
      assert(!opts.locked&&!l.checked&&!l.pendingChange,'Cần BGH phê duyệt trước khi ký.','LOCKED');
      assert(policy?.electronicConfirmation===true&&policy?.score?.approved===true,'Chưa phê duyệt quy chế xác nhận hoặc thang điểm.','CONFIG');
      assert(opts.method==='EDOS','Chữ ký số chưa tích hợp.','CONFIG');
      assert(!l.endAt||Date.parse(l.endAt)<=Date.parse(opts.now),'Tiết học chưa kết thúc.');
    }
    if((l.checked||opts.locked||l.signedAt)&&type!=='REQUEST')fail('Bản đã xác nhận/kiểm tra/khóa cần đề nghị điều chỉnh.','LOCKED');
    if(type==='REQUEST')assert((l.signedAt||l.checked||opts.locked)&&data.correctionReason,'Chỉ đề nghị điều chỉnh bản đã xác nhận/kiểm tra/khóa và có lý do.');
    if(type==='REQUEST')return{...copy(l),pendingChange:{data,actor:a.id,at:opts.now,baseRevision:l.revision},revision:l.revision+1};
    return{...copy(l),data,revision:l.revision+1,status:type==='CONFIRM'?'DONE':type, signedAt:type==='CONFIRM'?opts.now:null,signedBy:type==='CONFIRM'?a.id:null,signMethod:type==='CONFIRM'?'EDOS':null};
  }
  function queue(lessons,actor,now,policy,locks={}){
    if(!policy?.deadlineApproved)return[];
    return lessons.filter(l=>canWrite(actor,l)&&l.sourceVerified&&l.dueAt&&Date.parse(l.dueAt)<=Date.parse(now)&&!['DONE','LOCKED','CANCELLED','CHANGE'].includes(effective(l,locks[l.weekId+'|'+l.classId])));
  }
  function approve(a,l,opts={}){
    assert(a?.bgh,'Chỉ BGH được xử lý.','FORBIDDEN');
    assert(l.pendingChange&&l.pendingChange.baseRevision===l.revision-1,'Không có yêu cầu phù hợp.','CONFLICT');
    assert(string(opts.reason),'Cần ghi lý do xử lý.');
    return opts.accept?{...copy(l),data:copy(l.pendingChange.data),pendingChange:null,revision:l.revision+1,status:'PENDING',signedAt:null,signedBy:null,signMethod:null,checked:false}:{...copy(l),pendingChange:null,revision:l.revision+1};
  }
  function slotKey(l){return [l.weekId,l.classId,l.date,l.session,l.period].join('|');}
  function initialize(existing,source){
    const ids=new Set(),slots=new Set(),old=new Map(existing.map(l=>[slotKey(l),l]));
    const result=[];
    for(const row of source){
      assert(row.id&&row.weekId&&row.classId&&row.date&&['Sáng','Chiều'].includes(row.session)&&Number.isInteger(row.period)&&row.period>=1&&row.period<=5&&row.sourceVerified&&row.tkbRef,'Nguồn TKB không hợp lệ.','SOURCE');
      const k=slotKey(row);assert(!ids.has(row.id)&&!slots.has(k),'Trùng tiết nguồn.','SOURCE');ids.add(row.id);slots.add(k);
      const prev=old.get(k);if(prev){assert(prev.id===row.id,'Đổi mã tiết nguồn; cần rà soát.','SOURCE');if(prev.revision>0){assert(['actualTeacherId','classId','subject','tkbRef','adjustmentRef','kind'].every(f=>String(prev[f]||'')===String(row[f]||'')),'Nguồn phân công đã thay đổi; cần đối chiếu bản ghi.','SOURCE');result.push({...prev,permittedStudents:row.permittedStudents||[],sourceVerified:row.sourceVerified,team:row.team,dueAt:row.dueAt,endAt:row.endAt});continue;}}
      result.push({...copy(row),status:row.cancelled?'CANCELLED':'NEW',revision:0});
    }
    existing.filter(l=>!slots.has(slotKey(l))).forEach(l=>{assert(l.revision===0||l.cancelled,'Nguồn mất tiết đã ghi; cần xử lý điều phối.','SOURCE');});
    return result;
  }
  return Object.freeze({statuses,canRead,canWrite,effective,validate,prepare,approve,queue,initialize,evidenceOK,prohibitedOnline,slotKey,copy});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=SDBV2Core;
