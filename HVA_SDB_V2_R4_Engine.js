/* Offline pilot engine. No authentication, external storage or production writes. */
var PilotEngine=(()=>{
const clone=x=>JSON.parse(JSON.stringify(x)), fail=m=>{throw Error(m)}, check=(v,m)=>{if(!v)fail(m)}, keys=['HT','KL','VS','CC'];
const clean=x=>String(x??'').trim(), val=x=>{check(typeof x==='number'||(typeof x==='string'&&x.trim()!==''),'Thiếu điểm.');const n=Number(x);check(Number.isFinite(n)&&n>=0&&Math.abs(n*100-Math.round(n*100))<1e-6,'Điểm không hợp lệ (tối đa hai chữ số thập phân).');return Math.round(n*100)};
function config(c){check(c&&c.version,'Thiếu phiên bản cấu hình');let total=0;
for(const k of keys){check(typeof c.enabled[k]==='boolean','Thiếu cấu hình '+k);if(c.enabled[k]){let n=val(c.max[k]);check(n>0,'Mức tối đa phải lớn hơn 0: '+k);total+=n;}}
check(total>0,'Phải có tiêu chí được chấm.');const [t,k,d]=['T','K','Đ'].map(x=>val(c.threshold[x]));check(total>=t&&t>k&&k>d&&d>0,'Ngưỡng xếp loại phải giảm dần, nằm trong tổng điểm.');return total/100;}
function grade(c,s){const max=config(c);let total=0;const out={};for(const k of keys){if(!c.enabled[k]){check(s[k]===null||s[k]===undefined||s[k]==='','Tiêu chí không chấm: '+k);out[k]=null;continue}const n=val(s[k]);check(n<=val(c.max[k]),'Điểm '+k+' vượt mức tối đa.');out[k]=n/100;total+=n;}
const rank=total>=val(c.threshold.T)?'T':total>=val(c.threshold.K)?'K':total>=val(c.threshold['Đ'])?'Đ':'CĐ';
return {score:out,total:total/100,rank,max,version:c.version};}
function validRemark(s){s=clean(s);return s.length>=8&&!/^(tốt|khá|đạt|chưa đạt|cđ|t|k|đ)[.! ]*$/i.test(s)}
const canWrite=(a,l)=>a.role==='gv'&&a.id===l.actualTeacherId;
const canRead=(a,l)=>a.role==='bgh'||a.role==='cn'&&a.homeClass===l.classId||a.role==='tt'&&a.team===l.team||canWrite(a,l);
function validate(a,l,d,c,students,baseline,full=true){check(canWrite(a,l),'Không có quyền ghi tiết này.');check(l.pccmMatch||clean(d.sourceNote),'Cần ghi nhận chênh lệch phân công nguồn thử.');
check(d.revision===l.revision,'Phiên bản đã thay đổi.');const allowed=new Set(students.map(s=>s.id));for(const [id,status] of Object.entries(d.attendance||{})){check(allowed.has(id),'HS không thuộc lớp.');check(['P','K','CX','MUON'].includes(status),'Trạng thái không hợp lệ');check(status!=='P'||baseline[id]==='P','Chưa có phép do Giáo vụ cập nhật thử.');}
const prev=l.data?.attended?l.data.attendance:baseline;
for(const id of new Set([...Object.keys(prev||{}),...Object.keys(d.attendance||{})]))if((prev?.[id]||'')!==(d.attendance?.[id]||'') && (prev?.[id]||l.data?.attended||baseline?.__recorded||Object.keys(baseline||{}).length))check(clean(d.attendanceReasons?.[id]),'Thiếu lý do điều chỉnh '+id);
check(['Trực tiếp','Trực tuyến'].includes(d.mode),'Hình thức dạy không hợp lệ.');if(d.mode==='Trực tuyến'&&full){check(/^https:\/\/[^\s]+$/i.test(clean(d.evidence))&&!/meet\.google\.com|zoom\.us|teams\.microsoft\.com/i.test(d.evidence),'Cần link minh chứng thực dạy HTTPS.');check(!/GDTC|GDQP|Giáo dục thể chất/i.test(l.subject),'Môn không được dạy trực tuyến.');}
if(full){check(clean(d.ppct)&&clean(d.title),'Thiếu số tiết PPCT hoặc tên bài (dữ liệu thử).');check(d.attended===true,'Chưa xác nhận điểm danh.');check(validRemark(d.comment),'Cần nhận xét cụ thể.');const g=grade(c,d.score);for(const k of keys)if(c.enabled[k]&&g.score[k]<Number(c.max[k]))check(validRemark(d.criteriaNotes?.[k]),'Thiếu nhận xét giải thích điểm giảm '+k);return {...clone(d),...g,config:clone(c)};}
return {...clone(d),config:clone(c),rank:'',total:null};}
const requiresRequest=(l,locked)=>l.status==='DONE'||locked&&!l.reconfirmAllowed;
function save(a,l,d,c,students,baseline,type,locked=false){
 check(['DRAFT','PENDING','CONFIRM','REQUEST'].includes(type),'Thao tác không hợp lệ');check(!l.pending,'Đang chờ BGH xử lý.');
 const requesting=requiresRequest(l,locked);
 check(type!=='REQUEST'||requesting,'Chỉ đề nghị sửa tiết đã xác nhận hoặc đã khóa.');
 if(requesting)check(type==='REQUEST'&&clean(d.correctionReason),'Phải đề nghị điều chỉnh và ghi lý do.');
 if(l.reconfirmAllowed)check(type==='CONFIRM','Chỉ được xác nhận lại tiết đã duyệt điều chỉnh.');
 if(!requesting&&l.revision>0&&l.status!=='DRAFT'&&['ppct','title','comment','score','mode','evidence','criteriaNotes'].some(k=>JSON.stringify(d[k]??null)!==JSON.stringify(l.data?.[k]??null)))check(clean(d.correctionReason),'Phải nêu lý do thay đổi bản đã lưu.');
 const result=validate(a,l,d,c,students,baseline,type!=='DRAFT');
 const next={...clone(l),revision:l.revision+1};const event={at:new Date().toISOString(),actor:a.id||a.role,action:type,revision:next.revision,reason:clean(d.correctionReason),before:clone(l.data||null),after:clone(result)};
 next.history=[...(l.history||[]),event];if(type==='REQUEST')return {...next,pending:result};
 return {...next,data:result,status:type==='CONFIRM'?'DONE':type,reconfirmAllowed:false};
}
function review(a,l,accepted,reason){
 check(a.role==='bgh'&&l.pending&&clean(reason),'BGH phải có yêu cầu và lý do xử lý.');
 const next={...clone(l),pending:null,revision:l.revision+1};
 next.history=[...(l.history||[]),{at:new Date().toISOString(),actor:a.id||a.role,action:accepted?'APPROVE':'REJECT',revision:next.revision,reason:clean(reason),before:clone(l.data||null),after:clone(l.pending)}];
 return accepted?{...next,data:clone(l.pending),status:'PENDING',reconfirmAllowed:true}:next;
}
return{keys,clone,config,grade,validRemark,canWrite,canRead,validate,save,review,requiresRequest};
})();
if(typeof module!=='undefined')module.exports=PilotEngine;
