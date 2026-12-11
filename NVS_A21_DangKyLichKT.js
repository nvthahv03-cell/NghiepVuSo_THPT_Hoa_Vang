/* NVS A.2.1 | GV direct registration, ONE EDOS V5 data store. Backend is authoritative.
   Never claim submission before server ACK; no stale browser-only registrations. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const btn=$('a21ScheduleOpen'),panel=$('a21SchedulePanel'),form=$('a21ScheduleForm');
if(!btn||!panel||!form)return;
const info=$('a21ScheduleMessage'),table=$('a21ScheduleDrafts');
const API='https://script.google.com/macros/s/AKfycbzZBemNxnkqhIT2iz0CdtdFJqhlOu8LgZMzmnNjMxSGZRrz-ULuvEZb7MbKoufelWNY/exec';
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
let remote=[],actor=null,ready=false,busy=false,editingId='',registration=null,registrationWindow=null,windowReceivedAt=0,editingVersion='';
const txIds=new Map();
function txId(kind,payload){const key=String(actor?.username||'')+'|'+kind+'|'+JSON.stringify(payload);if(!txIds.has(key))txIds.set(key,globalThis.crypto?.randomUUID?.()||('KT01_'+Date.now()+'_'+Math.random().toString(36).slice(2)));return txIds.get(key);}
function canRegister(edit=false){if(registrationWindow?.version!=='KT01_WINDOW_R1'||registrationWindow.closed||!registrationWindow.opensAt||!registrationWindow.closesAt)return false;const now=Date.parse(registrationWindow.serverNow)+Math.max(0,Date.now()-windowReceivedAt);return now>=Date.parse(registrationWindow.opensAt)&&now<Date.parse(registrationWindow.closesAt)&&(!edit||registrationWindow.allowEdit===true);}
function windowDate(v){return v?new Date(v).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',year:'numeric'}):'—';}
const labels={DRAFT:'Bản nháp – chưa gửi TTCM',WAIT_TTCM:'Đã gửi TTCM – chờ xác nhận',WAIT_BGH:'Đã gửi BGH',APPROVED:'Đã được BGH duyệt'};
const byCode=()=>$('code')?.value==='A.2.1';
const needsActor=()=>['A.2.1','A.2.2'].includes($('code')?.value);
const roomTypes={CLASSROOM:'Phòng học của lớp',COMPUTER:'Phòng máy',LAB:'Phòng thí nghiệm / thực hành',FUNCTION:'Phòng chức năng',OUTDOOR:'Sân tập / ngoài trời'};
function chosenRoom(){
 const selected=$('a21Room').value;
 return selected==='OTHER'?$('a21RoomOther').value.trim():selected;
}
function setRoomMode(){
 const room=$('a21Room'),other=$('a21RoomOther');
 room.required=true;
 const isOther=room.value==='OTHER';
 other.hidden=!isOther;other.required=isOther;
 if(!isOther)other.value='';
 updatePreview();
}
$('a21Room')?.addEventListener('change',setRoomMode);
$('a21RoomOther')?.addEventListener('input',updatePreview);

const gradeSelect=$('a21Grade'),classSelect=$('a21Class'),dateInput=$('a21Date'),subjectSelect=$('a21Subject');
const slots=()=>Array.isArray(registration?.slots)?registration.slots:[];
const sortedUnique=a=>[...new Set(a)].sort((x,y)=>x.localeCompare(y,'vi',{numeric:true}));
function buildGrades(selected=''){
 const grades=sortedUnique(slots().map(s=>s.className.split('/')[0]));
 gradeSelect.replaceChildren(new Option('Chọn khối được phân công',''));
 grades.forEach(g=>gradeSelect.add(new Option('Khối '+g,g)));
 gradeSelect.disabled=!grades.length;
 if(grades.includes(selected))gradeSelect.value=selected;
}
function isExtraSubject(subject){const k=String(subject||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/[^a-z0-9]/g,'');return ['gdtc','giaoducthechat','gdqpan','giaoducquocphongvaanninh'].includes(k);}
function examEnd(subject){const k=String(subject||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/[^a-z0-9]/g,'');return ['gdtc','giaoducthechat','gdqpan','giaoducquocphongvaanninh'].includes(k)?'2027-01-09':'2027-01-05';}
function classSession(cls,subject){
 const m=String(cls||'').match(/^(10|11|12)\/([1-9]\d*)$/);if(!m)return '';
 const g=Number(m[1]),n=Number(m[2]);if(n>(g===12?12:9))return '';
 const main=g===10||g===11&&n<=6?'Sáng':'Chiều';return isExtraSubject(subject)?(main==='Sáng'?'Chiều':'Sáng'):main;
}
function isSaturdayHDTN(cls,subject){const k=String(subject||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/[^a-z0-9]/g,'');return /^12\/(?:[1-9]|1[0-2])$/.test(String(cls||''))&&['hdtn','hoatdongtrainghiemhuongnghiep'].includes(k);}
function classSessions(cls,subject){const main=classSession(cls,subject);return main?(isSaturdayHDTN(cls,subject)?['Sáng','Chiều']:[main]):[];}
function allowedClassSession(cls,subject,session,date){const main=classSession(cls,subject);return !main||session===main||(isSaturdayHDTN(cls,subject)&&session==='Sáng'&&(!date||new Date(date+'T00:00:00Z').getUTCDay()===6));}
function syncClassSession(){
 const s=$('a21Session'),cls=classSelect.value,sub=subjectSelect.value,date=viToIso(dateInput.value),main=classSession(cls,sub);
 for(const o of s.options)o.disabled=!!o.value&&!allowedClassSession(cls,sub,o.value,date);
 if(main&&(!s.value||!allowedClassSession(cls,sub,s.value,date)))s.value=main;
}
function buildSubjects(selected=''){
 const subjects=sortedUnique(slots().filter(s=>s.className===classSelect.value).map(s=>s.subject));
 subjectSelect.replaceChildren(new Option('Chọn môn theo TKB',''));
 subjects.forEach(s=>subjectSelect.add(new Option(s,s)));
 subjectSelect.disabled=!subjects.length;
 if(subjects.includes(selected))subjectSelect.value=selected;
 syncClassSession();
}
function buildClassSelect(grade,selected='',subject=''){
 classSelect.replaceChildren(new Option(grade?'Chọn lớp giảng dạy':'Chọn khối trước',''));
 const classes=sortedUnique(slots().filter(s=>s.className.split('/')[0]===grade).map(s=>s.className));
 classes.forEach(x=>classSelect.add(new Option(x,x)));
 classSelect.disabled=!classes.length;
 if(classes.includes(selected))classSelect.value=selected;
 buildSubjects(subject);
}
let singleMode=false,loading=false,loadedAt=0,loadedSession='',inflight=null,inflightSession='',autoOpenQuick=false;
const identity=$('a21ActorName')?.parentElement;if(identity)$('a31QuickEntry').before(identity);
const singleToggle=document.createElement('button');singleToggle.type='button';singleToggle.className='secondary';singleToggle.textContent='Đăng ký từng lớp / sửa bản nháp';singleToggle.hidden=true;form.before(singleToggle);
singleToggle.onclick=()=>{singleMode=!singleMode;paintEligibility();if(singleMode)form.scrollIntoView({behavior:'smooth',block:'nearest'});};
const windowNotice=document.createElement('div');windowNotice.setAttribute('role','status');windowNotice.style.cssText='margin:10px 0;padding:12px;border:1px solid #bdd5f4;border-radius:9px;font-weight:700';windowNotice.hidden=true;form.before(windowNotice);
function paintWindow(){windowNotice.hidden=!ready;if(!ready)return;const open=canRegister();windowNotice.style.color=open?'#1556cb':'#b42332';windowNotice.style.background=open?'#eff6ff':'#fff1f0';windowNotice.textContent=registrationWindow?.version!=='KT01_WINDOW_R1'?'Chưa kết nối cấu hình thời hạn. Cần cập nhật module 35.':registrationWindow.status==='UNCONFIGURED'?'BGH chưa thiết lập thời hạn đăng ký.':(open?'ĐANG MỞ ĐĂNG KÝ':'ĐĂNG KÝ ĐANG KHÓA')+' · '+windowDate(registrationWindow.opensAt)+' – '+windowDate(registrationWindow.closesAt)+' · Giờ Việt Nam'+(open?'':' · Chỉ tra cứu lịch đã lưu.');}
const eligibilityNotice=document.createElement('div');eligibilityNotice.hidden=true;eligibilityNotice.setAttribute('role','status');eligibilityNotice.style.cssText='margin:12px 0;padding:16px;border:1px solid #b9d7fa;border-radius:12px;background:#eff6ff;color:#1556cb;line-height:1.6';form.before(eligibilityNotice);
function paintEligibility(){
 const verified=registration?.version==='A31_TKB_R2'&&!registration.error;
 const notRequired=verified&&registration.eligibility==='NOT_REQUIRED'&&!slots().length;
 const review=verified&&!slots().length&&!notRequired;
 const hide=notRequired||review;
 const eligible=verified&&slots().length>0&&canRegister(!!editingId);singleToggle.hidden=true;singleToggle.style.display='none';
 form.hidden=true;form.style.display='none';
 eligibilityNotice.hidden=!hide;eligibilityNotice.replaceChildren();
 if(hide){const h=document.createElement('strong');h.textContent=notRequired?'✓ THẦY/CÔ KHÔNG PHẢI ĐĂNG KÝ':'CHƯA XÁC ĐỊNH ĐỦ DỮ LIỆU PHÂN CÔNG';const p=document.createElement('p');p.textContent=notRequired?'Theo TKB hiện hành và kế hoạch kiểm tra cuối học kỳ I, thầy/cô không có lớp – môn thuộc diện đăng ký lịch kiểm tra không tập trung.':'Chưa đủ căn cứ xác nhận thầy/cô thuộc hoặc không thuộc diện đăng ký. Vui lòng liên hệ TTCM để rà soát TKB.';eligibilityNotice.append(h,p);}
}
function applyRegistration(){
 const grade=gradeSelect.value,cls=classSelect.value,sub=subjectSelect.value;
 buildGrades(grade);if(!gradeSelect.value&&gradeSelect.options.length===2)gradeSelect.selectedIndex=1;
 buildClassSelect(gradeSelect.value,cls,sub);if(!classSelect.value&&classSelect.options.length===2){classSelect.selectedIndex=1;buildSubjects(sub);}if(!subjectSelect.value&&subjectSelect.options.length===2)subjectSelect.selectedIndex=1;
 syncClassSession();
 const note=$('a31TkbSource');if(note)note.textContent=registration?.error?'Chưa xác minh được TKB: '+gvNotice(registration.error):registration?.version==='A31_TKB_R2'?('Thời khóa biểu · '+(slots().length?sortedUnique(slots().map(s=>s.className)).length+' lớp có tiết kiểm tra không tập trung':'Không có tiết thuộc đợt kiểm tra trong nguồn TKB. Liên hệ TTCM nếu thiếu dữ liệu.')):'Chưa kết nối nguồn TKB; chưa thể đăng ký.';
 paintEligibility();updatePreview();
}
function isoToVi(s){
 const m=String(s||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);
 return m?m[3]+'/'+m[2]+'/'+m[1]:'';
}
function viToIso(s){
 const m=String(s||'').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
 if(!m)return '';
 const d=Number(m[1]),month=Number(m[2]),year=Number(m[3]);
 const date=new Date(Date.UTC(year,month-1,d));
 if(date.getUTCFullYear()!==year||date.getUTCMonth()+1!==month||date.getUTCDate()!==d)return '';
 return String(year).padStart(4,'0')+'-'+String(month).padStart(2,'0')+'-'+String(d).padStart(2,'0');
}
function updateActorCard(d){
 const name=$('a21ActorName'),details=$('a21ActorDetails'),flag=$('a21ActorFlag');
 if(!name||!details||!flag)return;
 const x=d&&d.username?d:null;
 window.dispatchEvent(new CustomEvent('hva:a21-verified-actor',{detail:x?{username:String(x.username),name:String(x.name||x.hoTen||''),team:String(x.team||x.toBoPhan||''),role:String(x.role||x.chucVu||'')}:null}));
 if(x){
  name.textContent=String(x.name||x.username);
  details.textContent=[x.team,x.role||x.chucVu].filter(Boolean).join(' | ');if(details.textContent)details.textContent=' | '+details.textContent;
  flag.textContent='Đã xác thực';flag.classList.add('verified');flag.hidden=true;
 }else{
  name.textContent='Chưa xác minh tài khoản';
  details.textContent='';
  flag.textContent='Chưa xác minh';flag.classList.remove('verified');flag.hidden=true;
 }
}
gradeSelect?.addEventListener('change',()=>{buildClassSelect(gradeSelect.value);updatePreview();});
classSelect?.addEventListener('change',()=>{buildSubjects();updatePreview();});
// In-page calendar guarantees an open picker on click, including browsers that
// restrict showPicker() on invisible/overlaid native date inputs.
const calPopup=$('a21CalendarPopup'),calToggle=$('a21CalendarToggle'),
 calDays=$('a21CalDays'),calLabel=$('a21CalMonth'),
 calPrev=$('a21CalPrev'),calNext=$('a21CalNext');
let calendarMonth=11,calendarYear=2026;
function calendarIso(y,m,d){return String(y)+'-'+String(m+1).padStart(2,'0')+'-'+String(d).padStart(2,'0');}
function calendarDraw(){
 if(!calDays)return;
 calLabel.textContent='Tháng '+String(calendarMonth+1).padStart(2,'0')+'/'+calendarYear;
 calDays.replaceChildren();
 for(const d of ['T2','T3','T4','T5','T6','T7','CN']){
  const cell=document.createElement('span');cell.textContent=d;calDays.appendChild(cell);
 }
 const offset=(new Date(Date.UTC(calendarYear,calendarMonth,1)).getUTCDay()+6)%7;
 for(let i=0;i<offset;i++){const spacer=document.createElement('span');calDays.appendChild(spacer);}
 const days=new Date(Date.UTC(calendarYear,calendarMonth+1,0)).getUTCDate();
 for(let d=1;d<=days;d++){
  const iso=calendarIso(calendarYear,calendarMonth,d);
  const button=document.createElement('button');
  button.type='button';button.textContent=String(d);button.dataset.date=iso;
  button.disabled=iso<'2026-12-14'||iso>examEnd(subjectSelect.value)||['2026-12-24','2026-12-25'].includes(iso);
  button.setAttribute('aria-label',isoToVi(iso));
  button.setAttribute('aria-pressed',String(viToIso(dateInput.value)===iso));
  calDays.appendChild(button);
 }
 calPrev.disabled=calendarYear===2026&&calendarMonth===11;
 calNext.disabled=calendarYear===2027&&calendarMonth===0;
}
function calendarOpen(){
 const iso=viToIso(dateInput.value);
 if(iso){calendarYear=+iso.slice(0,4);calendarMonth=+iso.slice(5,7)-1;}
 else{calendarYear=2026;calendarMonth=11;}
 calPopup.hidden=false;calToggle.setAttribute('aria-expanded','true');
 calendarDraw();
}
function calendarClose(){
 calPopup.hidden=true;calToggle.setAttribute('aria-expanded','false');
}
calToggle?.addEventListener('click',e=>{
 e.stopPropagation();if(calPopup.hidden)calendarOpen();else calendarClose();
});
dateInput?.addEventListener('click',()=>{if(calPopup.hidden)calendarOpen();});
dateInput?.addEventListener('input',()=>{syncClassSession();updatePreview();if(!calPopup.hidden)calendarDraw();});
dateInput?.addEventListener('blur',()=>{
 const iso=viToIso(dateInput.value);if(iso)dateInput.value=isoToVi(iso);
 updatePreview();
});
calPrev?.addEventListener('click',()=>{calendarYear=2026;calendarMonth=11;calendarDraw();});
calNext?.addEventListener('click',()=>{calendarYear=2027;calendarMonth=0;calendarDraw();});
calDays?.addEventListener('click',e=>{
 const button=e.target.closest('button[data-date]');
 if(!button||button.disabled)return;
 dateInput.value=isoToVi(button.dataset.date);
 calendarClose();syncClassSession();updatePreview();dateInput.focus();
});
document.addEventListener('click',e=>{
 if(!calPopup.hidden&&!e.target.closest('.a21-date-wrap'))calendarClose();
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!calPopup.hidden){calendarClose();calToggle.focus();}
});
buildGrades();buildClassSelect('');
const sourceNote=document.createElement('p');sourceNote.id='a31TkbSource';sourceNote.setAttribute('role','status');sourceNote.style.cssText='color:#1C6BFF;font-size:.85rem;font-weight:600;margin:8px 0';sourceNote.textContent='Đang xác minh nguồn TKB…';
$('a21ActorName')?.parentElement?.insertAdjacentElement('afterend',sourceNote);sourceNote.after(info);
const relogin=$('a21LoginAgain');
let requestId=0;
function status(s,err=false){info.textContent=gvNotice(s);info.style.color=err?'#a22732':'#086e57';}
function auth(){
 const a=window.HVAPersonnel?.ensureAuth?.();
 if(!a||!a.getSessionState().validLocal)throw Error('Phiên EDOS hết hạn, đăng nhập lại tại trang chủ.');
 return a.withAuthBody({}).sessionToken;
}
const submitAction=$('a22OpenSubmission'),submissionPanel=$('a22SubmissionEditor');
function markAction(which){
 if(!byCode())return;
 btn.classList.toggle('a21-action-active',which==='schedule');
 submitAction?.classList.toggle('a21-action-active',which==='submission');
 btn.setAttribute('aria-pressed',String(which==='schedule'));
 submitAction?.setAttribute('aria-pressed',String(which==='submission'));
}
function sync(){
 qClose(true);if(quickEntry)quickEntry.hidden=true;testSetAllowed(false);matrixInvalidate(true);
 const active=byCode();btn.hidden=!active;
 if(!active){
  inflight=null;inflightSession='';loadedAt=0;loadedSession='';singleMode=false;autoOpenQuick=false;panel.hidden=true;
  btn.classList.remove('a21-action-active');
  submitAction?.classList.remove('a21-action-active');
 }else{
  // A.2.1: mở danh mục trước, kế thừa A.1.1.
  markAction('schedule');
  autoOpenQuick=true;panel.hidden=false;
  submissionPanel?.classList.add('hidden');
 }
}
function gvNotice(message){
 const s=String(message||'').trim();
 if(!s)return '';
 if(/\b(?:AUTH_REQUIRED|SESSION_INVALID)\b/i.test(s))return 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại EDOS.';
 if(/\b(?:backend|frontend|router|JSONP?|HTTP|API|payload|callback|endpoint|deploy|Web App|Apps Script|Script Properties|sessionToken|requestId|TypeError|ReferenceError|SyntaxError|Failed to fetch|NetworkError|Unexpected token|module\s+\d+|action\s+(?:GET|POST))\b|\bktSchedule\w+\b|\bA31_[A-Z0-9_]+\b/i.test(s)){
  console.warn('[A.3.1] Chi tiết kỹ thuật:',s);
  return 'Hệ thống chưa xác nhận thao tác. Vui lòng kiểm tra lại dữ liệu hoặc liên hệ quản trị.';
 }
 return s;
}
function getJsonp(action,params={}){
 const token=auth();
 return new Promise((resolve,reject)=>{
  const cb='hvaKTL_'+Date.now()+'_'+Math.floor(Math.random()*999999);
  const url=new URL(API);url.searchParams.set('action',action);url.searchParams.set('sessionToken',token);
  url.searchParams.set('callback',cb);
  for(const [k,v] of Object.entries(params))url.searchParams.set(k,String(v));
  const s=document.createElement('script');let timer,done=false;
  function clean(){clearTimeout(timer);s.remove();try{delete window[cb]}catch(_){}}
  window[cb]=data=>{if(done)return;done=true;clean();if(!data?.ok||!data?.success)reject(Error(gvNotice(data?.message)||'Hệ thống chưa hỗ trợ thao tác này.'));else resolve(data)};
  s.onerror=()=>{if(done)return;done=true;clean();reject(Object.assign(Error('Chưa kết nối được hệ thống.'),{transport:true}))};
  // Nếu Router trả JSON thông thường thay vì JSONP, script tải xong nhưng
  // không gọi callback. Báo chính xác thay vì treo thông báo "Đang tải".
  s.onload=()=>{if(done)return;setTimeout(()=>{
   if(done)return;done=true;clean();
   reject(Object.assign(Error('Chưa nhận được phản hồi từ hệ thống.'),{transport:true}));
  },300)};
  timer=setTimeout(()=>{if(done)return;done=true;clean();reject(Object.assign(Error('Hệ thống phản hồi chậm. Vui lòng thử lại.'),{transport:true}))},20000);
  s.src=url.toString();document.head.appendChild(s);
 });
}
async function get(action,params={}){
 try{return await getJsonp(action,params);}catch(first){
  if(!first.transport)throw first;
  // Read-only fallback; same authorized endpoint; no repeated writes.
  const url=new URL(API);url.searchParams.set('action',action);url.searchParams.set('sessionToken',auth());
  for(const [k,v] of Object.entries(params))url.searchParams.set(k,String(v));
  const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),15000);
  try{
   let response;
   try{response=await fetch(url.toString(),{method:'GET',cache:'no-store',signal:ac.signal});}
   catch(e){throw Error('Chưa kết nối được hệ thống. Vui lòng tải lại dữ liệu hoặc liên hệ quản trị.');}
   if(!response.ok)throw Error('Chưa tải được dữ liệu. Vui lòng thử lại hoặc liên hệ quản trị.');
   let d;try{d=await response.json();}catch(e){throw Error('Chưa nhận được dữ liệu hợp lệ. Vui lòng liên hệ quản trị.');}
   if(!d?.ok||!d?.success)throw Error(gvNotice(d?.message)||'Hệ thống chưa xác nhận thao tác.');
   return d;
  }finally{clearTimeout(timer);}
 }
}
async function post(action,data){
 const sessionToken=auth();
 const r=await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action,sessionToken,...data})});
 if(!r.ok)throw Error('Chưa nhận được phản hồi xác nhận. Kiểm tra lại danh sách trước khi thực hiện lại.');
 const d=await r.json();if(!d?.ok||!d?.success)throw Error(gvNotice(d?.message)||'Hệ thống chưa xác nhận lưu lịch.');return d;
}
function localCheck(r){
 const problems=[];
 const requiredSession=classSession(r.className,r.subject);
 if(requiredSession&&r.session&&!allowedClassSession(r.className,r.subject,r.session,r.date))problems.push('Lớp '+r.className+' – '+r.subject+' kiểm tra đúng buổi theo TKB. HĐTN–HN khối 12 được đăng ký thêm sáng thứ Bảy nếu có tiết.');
 if(r.className&&r.subject&&r.date&&r.session&&r.start&&r.end){
  if(registration?.version==='A31_TKB_R2'&&!registration.error){
   const day=new Date(r.date+'T00:00:00Z').getUTCDay();
   const available=slots().filter(s=>s.className===r.className&&s.subject===r.subject&&s.day===day&&s.session===r.session);
   for(let p=Number(r.start);p<=Number(r.end);p++)if(!available.some(s=>s.period===p)){problems.push('Không khớp TKB: chọn đúng buổi/tiết hoặc nhờ Trợ lý đề xuất lịch.');break;}
  }
 }
 const centralized=['ngữ văn','toán','tiếng anh','lịch sử'];
 if(centralized.includes(String(r.subject||'').trim().toLocaleLowerCase('vi')))
  problems.push('Môn này kiểm tra tập trung cuối kỳ I theo Kế hoạch 400; không đăng ký lịch không tập trung trong đợt này.');
 if(r.className&&!/^(10|11|12)\/(?:[1-9]|[1-9][0-9])$/.test(r.className))problems.push('Lớp chưa đúng định dạng.');
 if(r.date&&(r.date<'2026-12-14'||r.date>examEnd(r.subject)))problems.push('Ngày ngoài thời gian kiểm tra của môn: 14/12/2026–'+(examEnd(r.subject)==='2027-01-09'?'09':'05')+'/01/2027.');
 if(['2026-12-24','2026-12-25'].includes(r.date))problems.push('Không tổ chức kiểm tra ngày 24–25/12/2026.');
 if(r.start&&r.end&&+r.start>+r.end)problems.push('Tiết bắt đầu lớn hơn tiết kết thúc.');
 const fixed={'2026-12-21':{'Sáng':'12','Chiều':'11'},'2026-12-22':{'Sáng':'10','Chiều':'12'},'2026-12-23':{'Sáng':'11','Chiều':'10'}};
 if(fixed[r.date]?.[r.session]===r.className.split('/')[0])problems.push('Trùng buổi kiểm tra tập trung của khối.');
 return problems;
}
function currentDraft(){
 return {
  className:$('a21Class').value.trim(),subject:$('a21Subject').value,
  date:viToIso($('a21Date').value),session:$('a21Session').value,
  start:$('a21Start').value,end:$('a21End').value,
  assessment:$('a21Assessment').value,roomType:$('a21RoomType').value,room:chosenRoom()
 };
}
function displayDate(s){
 const m=String(s||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);
 return m?m[3]+'/'+m[2]+'/'+m[1]:'—';
}
function updatePreview(){
 const p=currentDraft(),row=$('a21PreviewBody'),flag=$('a21PreviewState'),warning=$('a21PreviewWarning');
 if(!row||!flag||!warning)return;
 const empty=!p.className&&!p.subject&&!p.date&&!p.session&&!p.start&&!p.end&&!p.assessment;
 if(empty){
  row.innerHTML='<tr><td colspan="7">Chọn môn, lớp, ngày và tiết để xem trước.</td></tr>';
  flag.textContent='Chưa đủ thông tin';warning.textContent='';return;
 }
 const rawDay=dateInput.value.trim();
 const dateInvalid=!!rawDay&&!viToIso(rawDay);
 const r={...p,start:Number(p.start),end:Number(p.end)};
 const issues=localCheck(r);
 if(!p.room)issues.push('Chọn phòng trong danh mục hoặc ghi rõ phòng/khu vực khác.');
 if(dateInvalid)issues.unshift('Ngày không đúng định dạng Việt Nam dd/mm/yyyy hoặc không tồn tại.');
 const incomplete=!p.className||!p.subject||!p.date||!p.session||!p.start||!p.end||!p.assessment||!p.room;
 row.innerHTML='<tr>'+[
  p.className,p.subject,displayDate(p.date),p.session,
  p.start?(p.start+(p.end&&p.end!==p.start?'–'+p.end:'')):'—',
  p.assessment,(roomTypes[p.roomType]||'Phòng học')+(p.room?' – '+p.room:'')
 ].map(x=>'<td>'+esc(x||'—')+'</td>').join('')+'</tr>';
 flag.textContent=issues.length?'Có lỗi cần sửa':incomplete?'Chưa đủ thông tin':'Sẵn sàng kiểm tra lịch';
 flag.style.color=issues.length?'#ab3032':incomplete?'#70511d':'#096947';
 warning.textContent=issues.length?issues.join(' • '):
  incomplete?'Điền đầy đủ các trường có dấu * trước khi lưu.':'';
 warning.style.color=issues.length?'#a72a33':'#6b5b31';
}
['input','change'].forEach(evt=>form.addEventListener(evt,updatePreview));
function approvalText(x){
 const rv=x.review||{};
 const chief=rv.chiefName||rv.chief||'';
 const approver=rv.approverName||rv.approver||'';
 const fmt=t=>{if(!t)return '';const d=new Date(t);return Number.isFinite(d.getTime())?d.toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',year:'numeric'}):'';};
 if(x.status==='APPROVED'){
  return '✓ Đã được TTCM '+esc(chief||'của tổ')+' xác nhận'+(rv.confirmedAt?' ('+esc(fmt(rv.confirmedAt))+')':'')
  +' và BGH '+esc(approver||'của trường')+' phê duyệt'+(rv.approvedAt?' ('+esc(fmt(rv.approvedAt))+')':'')+'.';
 }
 if(x.status==='WAIT_BGH')return '✓ Đã được TTCM '+esc(chief||'của tổ')+' xác nhận'+(rv.confirmedAt?' ('+esc(fmt(rv.confirmedAt))+')':'')+'; đang chờ BGH phê duyệt.';
 if(x.status==='DRAFT')return 'Bản nháp đã lưu trên EDOS; chưa gửi TTCM.';
 if(x.status==='WAIT_TTCM')return '✓ Đã gửi TTCM – chờ rà soát và xác nhận.';
 return esc(labels[x.status]||x.status||'');
}
const ktExportHost=document.createElement('div');table.insertAdjacentElement('afterend',ktExportHost);ktExportHost.hidden=true;
window.HVAKTExport?.mount(ktExportHost,{kind:'personal',load:()=>get('ktScheduleList')});
function render(){
 ktExportHost.hidden=!ready||!actor?.username;
 if(!ready){table.textContent='Chưa kết nối bảng lịch chung toàn trường.';return;}
 const rows=remote.filter(x=>x.username===actor?.username);
 if(!rows.length){table.textContent=registration?.eligibility==='NOT_REQUIRED'?'':'Thầy/cô chưa đăng ký lịch kiểm tra nào.';ktExportHost.hidden=!slots().length;return;}
 table.innerHTML='<strong>Đăng ký của tôi</strong>'+rows.map(x=>`
 <div class="a21-schedule-entry"><span><b>${esc(x.className)} – ${esc(x.subject)}</b> · ${esc(displayDate(x.date))} · ${esc(x.session)} · Tiết ${esc(x.start)}–${esc(x.end)} · ${esc(x.room||'Chưa có phòng')}
 <small style="display:block;color:#52738d;line-height:1.6">${approvalText(x)}</small></span>
</div>`).join('');
}
function refresh(){
 let token;try{token=auth();}catch(_){token='';}
 if(inflight&&token&&inflightSession===token)return inflight;
 const job=refreshData(token);inflight=job;inflightSession=token;
 job.finally(()=>{if(inflight===job){inflight=null;inflightSession='';}});return job;
}
async function refreshData(token){
 const turn=++requestId;
 qClose(true);if(quickEntry)quickEntry.hidden=true;ready=false;loading=true;registration=null;registrationWindow=null;windowNotice.hidden=true;loadedAt=0;paintEligibility();updateActorCard(null);testSetAllowed(false);matrixInvalidate(true);render();status('Đang tải dữ liệu – Thầy/cô vui lòng không thao tác!',true);
 if(relogin)relogin.hidden=true;
 $('a21SaveDraft').disabled=true;
 try{
  // Kiểm tra phiên trước khi mở kết nối, không để người dùng chờ timeout vô ích.
  auth();
  const d=await get('ktScheduleList',{registrationContext:1});
  if(turn!==requestId||!byCode()||auth()!==token)return;
  remote=d.items||[];actor=d.actor||{};if(!actor.username||!(actor.name||actor.hoTen)||!(actor.team||actor.toBoPhan))throw Error('Chưa xác minh đầy đủ thông tin giáo viên.');registration=d.registration||null;registrationWindow=d.window||null;windowReceivedAt=Date.now();updateActorCard(actor);applyRegistration();testSetAllowed(actor.testAllowed===true);
  ready=registration?.version==='A31_TKB_R2'&&!registration.error;
  loading=false;loadedAt=ready?Date.now():0;loadedSession=ready?token:'';
  if(quickEntry)quickEntry.hidden=!ready||!slots().length||!canRegister();
  paintWindow();paintEligibility();render();
  status(ready?'':gvNotice(registration?.error)||'Chưa đối chiếu được thời khóa biểu. Chưa thể lưu đăng ký.',!ready);$('a21ConnectionActions').hidden=ready;$('a21SaveDraft').disabled=!ready||!slots().length||!canRegister(!!editingId);
  if(ready)openQuickOnEntry();
 }catch(e){
  if(turn!==requestId)return;
  ready=false;loading=false;loadedAt=0;loadedSession='';registration=null;applyRegistration();render();updateActorCard(null);$('a21ConnectionActions').hidden=false;void testProbe(turn);
  const msg=gvNotice(e.message||e);
  const expired=/phiên.*(?:hết hạn|không hợp lệ|chưa hợp lệ)|cần đăng nhập|AUTH_REQUIRED|SESSION_INVALID/i.test(msg);
  if(relogin)relogin.hidden=!expired;
  status((expired?'Cần đăng nhập lại EDOS: ':'Chưa kết nối được dữ liệu lịch chung: ')+msg+
  (expired?'':' Chưa thể ghi nhận đăng ký.'),true);
 }
}
$('a21RetryConnection')?.addEventListener('click',refresh);
btn.addEventListener('click',()=>{
 if(!byCode())return;
 markAction('schedule');panel.hidden=false;
 submissionPanel?.classList.add('hidden');
 $('previewPanel')?.classList.add('hidden');
 autoOpenQuick=true;let same=false;try{same=ready&&auth()===loadedSession&&Date.now()-loadedAt<30000;}catch(_){}if(same)openQuickOnEntry();else void refresh();panel.scrollIntoView({behavior:'smooth',block:'start'});
});
submitAction?.addEventListener('click',()=>{
 if(!byCode())return;
 autoOpenQuick=false;markAction('submission');panel.hidden=true;
 // The original NVS_A22_Controller listener still opens the existing submission form.
});

$('a21ScheduleClose')?.addEventListener('click',()=>{autoOpenQuick=false;qClose(true);testClose();matrixInvalidate(true);panel.hidden=true;btn.classList.remove('a21-action-active');btn.setAttribute('aria-pressed','false');});
function editReasonDialog(x){
 return new Promise(resolve=>{const d=document.createElement('dialog');d.className='a11-dialog';const head=document.createElement('div');head.className='a11-dialog-head';const h=document.createElement('h3');h.textContent='ĐỀ NGHỊ SỬA LỊCH';head.append(h);const body=document.createElement('div');body.className='a11-dialog-body';const p=document.createElement('p');p.textContent=x.className+' – '+x.subject+' · Gửi TTCM xem xét.';const t=document.createElement('textarea');t.rows=4;t.maxLength=500;t.placeholder='Nhập lý do điều chỉnh (ít nhất 5 ký tự)';t.style.cssText='width:100%;padding:8px';body.append(p,t);const actions=document.createElement('div');actions.className='a11-dialog-actions';const cancel=document.createElement('button'),send=document.createElement('button');cancel.className='btn secondary';cancel.textContent='Quay lại';send.className='btn';send.textContent='Gửi đề nghị';send.disabled=true;t.oninput=()=>send.disabled=t.value.trim().length<5;let value='';cancel.onclick=()=>d.close();send.onclick=()=>{value=t.value.trim();d.close()};actions.append(cancel,send);d.append(head,body,actions);d.addEventListener('close',()=>{d.remove();resolve(value)},{once:true});document.body.append(d);d.showModal();t.focus();});
}
table.addEventListener('click',async e=>{
 const reqId=e.target.closest('[data-request-edit]')?.dataset.requestEdit;
 if(reqId){if(busy||!ready||!canRegister(true))return;const x=remote.find(r=>r.id===reqId&&r.username===actor?.username&&r.status==='WAIT_TTCM');if(!x)return;const owner=actor.username;const reason=await editReasonDialog(x);if(!reason||busy||!canRegister(true)||actor?.username!==owner)return;busy=true;try{const d=await post('ktScheduleSave',{view:'requestEdit',recordId:reqId,reason});await refresh();status(d.message);}catch(err){status(err.message,true);}finally{busy=false;}return;}
 const sendId=e.target.closest('[data-send]')?.dataset.send;
 if(sendId){
  if(busy||!ready||!canRegister())return;
  const draft=remote.find(x=>x.id===sendId&&x.username===actor?.username&&x.status==='DRAFT');
  if(!draft)return;
  // Ensure a deliberate user action; don't silently forward when saving.
  if(!await window.hvaA21Dialog('Xác nhận gửi lịch kiểm tra','Gửi lịch '+draft.className+' – '+draft.subject+' cho TTCM '+(actor?.team||'')+'? Sau khi gửi, không thể sửa trực tiếp.','Xác nhận gửi'))return;if(busy||!ready||!remote.some(x=>x.id===sendId&&x.username===actor?.username&&x.status==='DRAFT'))return;
  busy=true;const btn=e.target.closest('button');if(btn)btn.disabled=true;
  try{
   const sent=await post('ktScheduleSave',{sendId,expectedUpdatedAt:draft.updatedAt||'',requestId:txId('send',[sendId,draft.updatedAt])});
   await refresh();
   status(sent.message||'Đã gửi đăng ký cho TTCM.');if(ready&&remote.some(x=>x.id===sendId&&x.username===actor?.username&&['WAIT_TTCM','WAIT_BGH','APPROVED'].includes(x.status)))await window.hvaA21Dialog('Gửi lịch thành công','Đăng ký '+draft.className+' – '+draft.subject+' đã chuyển đến TTCM.','Đóng',true);
  }catch(err){status('CHƯA gửi TTCM: '+String(err.message||err),true);}
  finally{busy=false;if(btn?.isConnected)btn.disabled=false;}
  return;
 }
 const id=e.target.closest('[data-edit]')?.dataset.edit;if(!id||busy||!canRegister(true))return;
 const x=remote.find(r=>r.id===id&&r.username===actor?.username&&(
  r.status==='DRAFT'||r.status==='WAIT_TTCM'&&!String(r.room||'').trim()));if(!x)return;
 form.dataset.editingLegacy=x.status==='WAIT_TTCM'?'true':'false';
 const save=$('a21SaveDraft');
 if(save)save.textContent=x.status==='WAIT_TTCM'?'Cập nhật phòng cho lịch đã gửi':'Lưu nháp trên EDOS';
 editingId=x.id;editingVersion=x.updatedAt||'';singleMode=true;paintEligibility();matrixInvalidate(true);
 gradeSelect.value=String(x.className||'').split('/')[0];
 buildClassSelect(gradeSelect.value,x.className,x.subject);
 const vals={a21Subject:x.subject,a21Date:isoToVi(x.date),a21Session:x.session,a21Start:x.start,a21End:x.end,a21Assessment:x.assessment,a21RoomType:x.roomType||'CLASSROOM',a21Room: /^P\.\s*(?:0[1-9]|1[0-7])$/.test(x.room||'')?x.room:'OTHER'};
 $('a21RoomOther').value=vals.a21Room==='OTHER'?(x.room||''):'';
 for(const [k,v] of Object.entries(vals))$(k).value=String(v);
 calendarClose();setRoomMode();if($('a21Room').value==='OTHER')$('a21RoomOther').value=x.room||'';updatePreview();
 status(x.status==='WAIT_TTCM'?'Đang bổ sung phòng cho lịch ĐÃ GỬI TTCM: '+x.className+' – '+x.subject+'. Không đăng ký lại lịch này.':'Đang sửa nháp '+x.className+' – '+x.subject+'.');form.scrollIntoView({block:'start',behavior:'smooth'});
});
form.addEventListener('submit',async e=>{
 e.preventDefault();if(busy)return;
 if(!ready||!canRegister(!!editingId)){status('Chưa mở đăng ký hoặc đã hết thời hạn cho phép.',true);return;}
 // A matching legacy WAIT_TTCM record without room must be updated, not duplicated.
 if(!editingId){
  const cls=$('a21Class').value.trim(),sub=$('a21Subject').value.trim();
  const legacy=remote.filter(x=>x.username===actor?.username&&x.status==='WAIT_TTCM'&&!String(x.room||'').trim()
    &&x.className===cls&&x.subject===sub&&x.date===viToIso($('a21Date').value)&&x.session===$('a21Session').value);
  if(legacy.length===1){editingId=legacy[0].id;editingVersion=legacy[0].updatedAt||'';form.dataset.editingLegacy='true';}
 }
 const r={id:editingId||'',className:$('a21Class').value.trim(),subject:$('a21Subject').value.trim(),
 date:viToIso($('a21Date').value),session:$('a21Session').value,start:+$('a21Start').value,end:+$('a21End').value,
 assessment:$('a21Assessment').value,roomType:$('a21RoomType').value,room:chosenRoom()};
 const issues=localCheck(r);if(!r.room)issues.unshift('Cần nhập số/tên phòng hoặc khu vực kiểm tra.');if(!r.date)issues.unshift('Ngày kiểm tra phải nhập đúng định dạng dd/mm/yyyy.');if(issues.length){status(issues.join(' • '),true);return;}
 busy=true;form.querySelector('button[type="submit"]').disabled=true;
 try{
  const data=await post('ktScheduleSave',{record:r,expectedUpdatedAt:editingVersion,requestId:txId('single',r)});
  // Older deployed module 35 may acknowledge the save without persisting room.
  // Preserve the form and verify both the POST result and subsequent GET.
  const ack=data.item||{};
  if(!ack.id||String(ack.id)!==String(r.id||ack.id)||String(ack.room||'').trim()!==r.room){
   throw Error('Chưa xác nhận được phòng '+r.room+'. Thông tin đang nhập được giữ nguyên. Vui lòng kiểm tra danh sách đã lưu hoặc liên hệ quản trị.');
  }
  await refresh();
  const saved=remote.find(x=>x.id===ack.id&&x.username===actor?.username);
  if(!ready||!saved||String(saved.room||'').trim()!==r.room){
   throw Error('Chưa kiểm tra được phòng '+r.room+' trong lịch đã lưu. Không đăng ký lại trước khi kiểm tra danh sách; vui lòng liên hệ quản trị.');
  }
  editingId='';editingVersion='';delete form.dataset.editingLegacy;
  if($('a21SaveDraft'))$('a21SaveDraft').textContent='Lưu nháp trên EDOS';
  form.reset();buildClassSelect('');calendarClose();setRoomMode();updatePreview();
  status(saved.status==='DRAFT'?'✓ Đã lưu bản nháp với phòng '+saved.room+'. Chọn Gửi TTCM trong danh sách bên dưới.':
   '✓ Đã cập nhật phòng '+saved.room+' cho lịch ĐÃ GỬI TTCM; không cần gửi lại.');
 }catch(err){status('CHƯA lưu được lịch: '+String(err.message||err)+' Thầy/cô có thể điều chỉnh hoặc bấm Trợ lý đề xuất lịch.',true);}
 finally{busy=false;form.querySelector('button[type="submit"]').disabled=!ready||!canRegister(!!editingId);}
});
const suggestBox=document.createElement('section');suggestBox.style.cssText='margin:12px 0;padding:12px;border:1px solid #b8d7fc;border-radius:10px;background:#f6faff';
const suggestBtn=document.createElement('button');suggestBtn.type='button';suggestBtn.className='secondary';suggestBtn.textContent='✦ Trợ lý đề xuất lịch';suggestBtn.style.cssText='color:#1C6BFF;font-weight:700';
const suggestions=document.createElement('div');suggestions.setAttribute('role','status');suggestions.style.marginTop='8px';
suggestBox.append(suggestBtn,suggestions);$('a21SaveDraft')?.parentElement?.insertAdjacentElement('beforebegin',suggestBox);
const proposalKey=()=>JSON.stringify({id:editingId,record:currentDraft()});
form.addEventListener('input',()=>{suggestions.replaceChildren();});
form.addEventListener('change',()=>{suggestions.replaceChildren();});
suggestBtn.onclick=async()=>{
 if(busy)return;
 suggestions.textContent='';
 if(!ready){suggestions.textContent='Chưa đối chiếu được thời khóa biểu và lịch kiểm tra chung.';return;}
 if(form.dataset.editingLegacy==='true'){suggestions.textContent='Lịch đã gửi chỉ được bổ sung phòng, không được thay đổi ca.';return;}
 const record={...currentDraft(),id:editingId,start:Number($('a21Start').value),end:Number($('a21End').value)};
 if(!record.className||!record.subject||!record.room||!record.assessment||!record.start||!record.end||record.start>record.end){suggestions.textContent='Chọn lớp, môn, hình thức, phòng và khoảng tiết để xác định số tiết cần kiểm tra.';return;}
 const key=proposalKey(),turn=requestId;busy=true;suggestBtn.disabled=true;suggestions.textContent='Đang đối chiếu TKB và đăng ký toàn trường…';
 try{
  const d=await post('ktScheduleSuggest',{record});
  if(key!==proposalKey()||turn!==requestId){suggestions.textContent='Thông tin đã thay đổi. Bấm đề xuất lại.';return;}
  const rows=Array.isArray(d.suggestions)?d.suggestions:[];
  suggestions.textContent=rows.length?'Chọn một ca đề xuất; hệ thống kiểm tra lại khi lưu.':'Không tìm thấy ca phù hợp với số tiết và phòng đã chọn. Liên hệ TTCM nếu cần điều chỉnh.';
  rows.forEach(r=>{
   const b=document.createElement('button');b.type='button';b.className='secondary';b.style.cssText='display:block;margin:6px 0;text-align:left';
   b.textContent=displayDate(r.date)+' · '+r.session+' · Tiết '+r.start+(r.end!==r.start?'–'+r.end:'')+' · '+r.room;
   b.onclick=()=>{if(busy||proposalKey()!==key||turn!==requestId){suggestions.textContent='Thông tin đã thay đổi. Bấm đề xuất lại.';return;}
    dateInput.value=isoToVi(r.date);syncClassSession();$('a21Session').value=r.session;$('a21Start').value=String(r.start);$('a21End').value=String(r.end);
    calendarClose();updatePreview();suggestions.textContent='Đã điền ca đề xuất. Rà soát và lưu nháp nếu phù hợp.';};
   suggestions.appendChild(b);
  });
 }catch(e){suggestions.textContent='Chưa lấy được đề xuất: '+gvNotice(e.message);}finally{busy=false;suggestBtn.disabled=false;}
};

/* A.3.1 R3 — weekly matrix. Server evaluates each candidate; no client-only reservation. */
const matrixPanel=$('a31MatrixPanel'),matrixOpen=$('a31MatrixOpen'),matrixWeek=$('a31MatrixWeek'),matrixLength=$('a31MatrixLength'),matrixTables=$('a31MatrixTables'),matrixMsg=$('a31MatrixStatus');
let matrixSeq=0;
const matrixKey=()=>{const r=currentDraft();return JSON.stringify([editingId,actor?.username,r.className,r.subject,r.assessment,r.roomType,r.room,matrixWeek?.value,matrixLength?.value]);};
const matrixSetMsg=(s,error=false)=>{if(matrixMsg){matrixMsg.textContent=s;matrixMsg.style.color=error?'#a22732':'#17467b';}};
function matrixInvalidate(close=false){
 matrixSeq++;
 if(matrixTables)matrixTables.replaceChildren();
 if(matrixPanel){if(close)matrixPanel.hidden=true;else if(!matrixPanel.hidden)matrixSetMsg('Thông tin đã thay đổi. Bấm Kiểm tra lại để cập nhật các ca.');}
}
const matrixLabels={AVAILABLE:'Có thể chọn',BLOCKED:'Không đủ điều kiện',OTHER:'Lớp/môn khác',NO_TKB:'Chưa có TKB',EXCLUDED:'Không đăng ký'};
function matrixCellDecision(cell,conflict=false){
 if(!cell)return {state:'NO_TKB',reason:'Không có dữ liệu ca.'};
 if(cell.state==='AVAILABLE'){
  if(Number.isInteger(cell.subjectCount)&&Number.isInteger(cell.subjectLimit)&&cell.subjectCount>=cell.subjectLimit)return {state:'BLOCKED',reason:'Lớp đã đủ '+cell.subjectLimit+' môn kiểm tra trong buổi này.'};
  if(conflict)return {state:'BLOCKED',reason:'Trùng ca với lớp khác đang chọn.'};
 }
 if(cell.state==='EXCLUDED'&&cell.candidate)return {state:'BLOCKED',reason:cell.reason||'Ngày này không được đăng ký.'};
 return {state:cell.state,reason:cell.reason||''};
}
function matrixRedReason(button,decision){
 if(decision.state!=='BLOCKED')return;
 const reason=document.createElement('small');reason.className='a31-block-reason';reason.textContent=decision.reason||'Không đủ điều kiện.';button.append(reason);button.title=reason.textContent;
}
// Keep the server's 70-cell contract; render only verified teaching shifts.
function matrixBookingHeader(th,cell){
 if(!cell||!Number.isInteger(cell.subjectCount)||!Number.isInteger(cell.subjectLimit))return;
 const el=document.createElement('small');el.className='a31-booking-count';
 el.textContent=cell.subjectCount+'/'+cell.subjectLimit+' môn';
 if(cell.subjectCount>=cell.subjectLimit)el.classList.add('a31-booking-full');
 th.append(el);
}
function matrixBookingDetails(td,cell){
 const rows=Array.isArray(cell?.bookings)?cell.bookings:[];
 if(!rows.length)return;
 const wrap=document.createElement('div');wrap.className='a31-booking-list';
 const status={DRAFT:'Nháp giữ chỗ',WAIT_TTCM:'Chờ TTCM',WAIT_BGH:'Chờ BGH',APPROVED:'Đã duyệt'};
 for(const x of rows){
  const box=document.createElement('div');box.className='a31-booking-item';
  for(const [tag,value] of [['strong',(x.className?x.className+' – ':'')+x.subject],['span',x.teacher],['small',x.room||'Chưa có phòng'],['small',status[x.status]||'Đã đăng ký']]){
   const el=document.createElement(tag);el.textContent=value||'—';box.append(el);
  }wrap.append(box);
 }td.append(wrap);
}
function selectedClassSessions(classes,allowed){
 const sets=classes.map(x=>typeof x==='string'?classSessions(x):classSessions(x?.className,x?.subject));
 if(!sets.length||sets.some(ss=>!ss.length||!ss.some(s=>allowed.includes(s))))throw Error('Buổi học của lớp đã chọn không khớp dữ liệu TKB. Vui lòng rà soát.');
 return ['Sáng','Chiều'].filter(s=>allowed.includes(s)&&sets.some(ss=>ss.includes(s)));
}
function matrixDisplaySessions(data,classes){
 if(data?.bookingOverlay!=='A31_BOOKINGS_R1')throw Error('Cần cập nhật module 35 để hiển thị các ca đã đăng ký và giới hạn môn mới.');
 const sessions=data?.teachingSessions;
 if(!Array.isArray(sessions)||!sessions.length||sessions.some(s=>!['Sáng','Chiều'].includes(s)))throw Error('Cần cập nhật module 35 để xác định đầy đủ buổi dạy của giáo viên.');
 return selectedClassSessions(classes,sessions);
}
function drawMatrix(data,key,seq,turn){
 const el=(tag,txt)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;return e;};
 const map=new Map(data.cells.map(x=>[x.date+'|'+x.session+'|'+x.start,x]));
 const days=['T2','T3','T4','T5','T6','T7','CN'];
 const displaySessions=matrixDisplaySessions(data,[{className:classSelect.value,subject:subjectSelect.value}]);
 const available=data.cells.filter(x=>displaySessions.includes(x.session)&&matrixCellDecision(x).state==='AVAILABLE').length;
 matrixTables.replaceChildren();
 for(const session of displaySessions){
  const wrap=el('div');wrap.className='a31-matrix-scroll';
  const t=el('table');t.className='a31-matrix-table';
  t.append(el('caption','BUỔI '+session.toLocaleUpperCase('vi')));
  const head=el('thead'),hr=el('tr');hr.append(el('th','Tiết'));
  data.dates.forEach((d,i)=>{const th=el('th',days[i]);th.append(el('div',displayDate(d).slice(0,5)));matrixBookingHeader(th,map.get(d+'|'+session+'|1'));th.scope='col';hr.append(th);});head.append(hr);t.append(head);
  const body=el('tbody');
  for(let p=1;p<=5;p++){
   const row=el('tr'),th=el('th',String(p));th.scope='row';row.append(th);
   for(const d of data.dates){
    const td=el('td'),cell=map.get(d+'|'+session+'|'+p);
    if(!cell){td.textContent='—';row.append(td);continue;}
    const b=el('button');b.type='button';b.className='a31-matrix-cell';const decision=matrixCellDecision(cell);b.dataset.state=decision.state;
    b.append(el('strong',cell.label||'—'),el('small',matrixLabels[decision.state]||'Không xác định'));matrixRedReason(b,decision);
    b.title=cell.reason||'';b.setAttribute('aria-label',displayDate(d)+' '+session+' tiết '+p+': '+(cell.label||'')+' '+(cell.reason||''));
    b.disabled=decision.state!=='AVAILABLE';
    if(decision.state==='AVAILABLE'){
     b.setAttribute('aria-pressed',String(viToIso(dateInput.value)===cell.date&&$('a21Session').value===cell.session&&Number($('a21Start').value)===cell.start&&Number($('a21End').value)===cell.end));
     b.onclick=()=>{
      if(busy||!ready||matrixSeq!==seq||requestId!==turn||matrixKey()!==key){matrixInvalidate();matrixSetMsg('Dữ liệu đã thay đổi. Vui lòng kiểm tra lại.',true);return;}
      dateInput.value=isoToVi(cell.date);syncClassSession();$('a21Session').value=cell.session;$('a21Start').value=String(cell.start);$('a21End').value=String(cell.end);
      calendarClose();suggestions.replaceChildren();updatePreview();
      matrixTables.querySelectorAll('[aria-pressed]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
      matrixSetMsg('Đã chọn '+displayDate(cell.date)+' · '+cell.session+' · Tiết '+cell.start+(cell.start!==cell.end?'–'+cell.end:'')+'. Rà soát bảng xem trước và lưu nháp.');
     };
    }
    td.append(b);matrixBookingDetails(td,cell);row.append(td);
   }
   body.append(row);
  }
  t.append(body);wrap.append(t);matrixTables.append(wrap);
 }
 matrixSetMsg('Buổi học của lớp đã chọn: '+displaySessions.join(' và ')+' · '+(available?'Có '+available+' ca có thể chọn trong tuần. Bấm ô xanh để điền lịch; ô đỏ đã khóa và ghi rõ lý do. Các thẻ bên dưới ô là lịch đã đăng ký của lớp đang chọn.':'Tuần này không còn ca phù hợp. Thầy cô vui lòng chọn tuần khác.'));
}
async function matrixLoad(){
 if(!matrixPanel||!matrixTables)return;
 matrixPanel.hidden=false;matrixInvalidate();
 if(!ready){matrixSetMsg('Chưa đối chiếu được thời khóa biểu và lịch kiểm tra chung.',true);return;}
 if(form.dataset.editingLegacy==='true'){matrixSetMsg('Lịch đã gửi chỉ được bổ sung phòng; không được thay đổi ca.',true);return;}
 if(busy){matrixSetMsg('Đang xử lý yêu cầu khác. Bấm Kiểm tra lại sau khi hoàn tất.',true);return;}
 const record={...currentDraft(),id:editingId};
 if(!record.className||!record.subject||!record.assessment||!record.room){matrixSetMsg('Chọn lớp, môn, hình thức và phòng kiểm tra trước khi đăng ký.',true);return;}
 const key=matrixKey(),seq=matrixSeq,turn=requestId;
 matrixSetMsg('Đang kiểm tra TKB và các đăng ký toàn trường…');
 busy=true;
 try{
  const d=await post('ktScheduleSuggest',{record,view:'matrix',week:matrixWeek.value,length:Number(matrixLength.value)});
  if(seq!==matrixSeq||turn!==requestId||key!==matrixKey())return;
  const m=d.matrix;
  if(m?.version!=='A31_MATRIX_R3'||m.week!==matrixWeek.value||m.length!==Number(matrixLength.value)||!Array.isArray(m.dates)||m.dates.length!==7||!Array.isArray(m.cells)||m.cells.length!==70)throw Error('Chưa tải đầy đủ bảng chọn lịch kiểm tra.');
  drawMatrix(m,key,seq,turn);
 }catch(e){if(seq===matrixSeq)matrixSetMsg('Chưa tải được ma trận: '+gvNotice(e.message),true);}
 finally{busy=false;}
}
if(matrixOpen){
 matrixOpen.onclick=()=>{if(!matrixPanel.hidden){matrixInvalidate(true);return;}const p=currentDraft(),n=Number(p.end)-Number(p.start)+1;if(p.start&&p.end&&n>=1&&n<=5)matrixLength.value=String(n);void matrixLoad();matrixPanel.scrollIntoView({behavior:'smooth',block:'nearest'});};
 $('a31MatrixRefresh').onclick=()=>void matrixLoad();
 $('a31MatrixClose').onclick=()=>matrixInvalidate(true);
 matrixWeek.onchange=matrixLength.onchange=()=>void matrixLoad();
 const watch=new Set(['a21Grade','a21Class','a21Subject','a21Assessment','a21Room','a21RoomType','a21RoomOther']);
 for(const evt of ['input','change'])form.addEventListener(evt,e=>{if(watch.has(e.target.id))matrixInvalidate();});
 form.addEventListener('reset',()=>matrixInvalidate(true));
}


/* A.3.1 TEST R1 — completely separate dialog; only read-only test requests. */
const testEntry=$('a31TestEntry'),testDialog=$('a31TestDialog'),testTeacher=$('a31TestTeacher'),testClass=$('a31TestClass'),testStatus=$('a31TestStatus'),testResult=$('a31TestResult'),testTables=$('a31TestTables');
let testRoster=[],testSeq=0,testCheckSeq=0,testCap=false;
function testMsg(s,error=false){if(testStatus){testStatus.textContent=s;testStatus.style.color=error?'#a22732':'#17467b';}}
function testInvalidate(){testSeq++;testCheckSeq++;if(testTables){testTables.replaceChildren();testTables.hidden=true;}if(testResult)testResult.replaceChildren();}
function testClose(){testInvalidate();testRoster=[];if(testDialog?.open)testDialog.close();}
function testSetAllowed(allowed){testCap=false;if(testEntry)testEntry.hidden=true;testClose();}
async function testProbe(turn){try{const d=await post('ktScheduleSuggest',{view:'testCapability'});if(turn===requestId&&byCode())testSetAllowed(d.mode==='A31_TEST_R1'&&d.readOnly===true);}catch(_){if(turn===requestId)testSetAllowed(false);}}
function testValidate(d){if(d?.mode!=='A31_TEST_R1'||d.readOnly!==true)throw Error('Chưa kết nối được chức năng kiểm thử.');return d;}
function testPerson(){return testRoster.find(t=>t.username===testTeacher.value);}
function testClassOptions(){
 testClass.replaceChildren(new Option('Chọn lớp – môn',''));const t=testPerson();
 (t?.classes||[]).forEach((x,i)=>testClass.add(new Option(x.className+' – '+x.subject+' ('+classSessions(x.className,x.subject).join(' / ')+')',String(i))));
 testClass.disabled=!t?.classes?.length;
}
async function testCatalog(){
 testInvalidate();const seq=testSeq;testRoster=[];testTeacher.replaceChildren(new Option('Đang tải danh mục…',''));testTeacher.disabled=true;testClassOptions();testMsg('Đang đối chiếu nhân sự và TKB chính thức…');
 try{const d=testValidate(await post('ktScheduleSuggest',{view:'testCatalog'}));if(seq!==testSeq||!testDialog.open)return;
  testRoster=Array.isArray(d.teachers)?d.teachers:[];testTeacher.replaceChildren(new Option('Chọn giáo viên',''));let group=null,last='';
  testRoster.forEach(t=>{if(!group||last!==t.team){group=document.createElement('optgroup');group.label=t.team;testTeacher.append(group);last=t.team;}group.append(new Option(t.name,t.username));});
  testTeacher.disabled=!testRoster.length;testMsg(testRoster.length?'Đã tải '+testRoster.length+' giáo viên có lớp/môn phù hợp trong nguồn TKB.':'Không có giáo viên phù hợp trong nguồn TKB.',!testRoster.length);
 }catch(e){if(seq===testSeq&&testDialog.open)testMsg('Chưa tải được danh mục: '+gvNotice(e.message),true);}
}
function testPayload(view,extra={}){
 const t=testPerson(),x=t?.classes?.[Number(testClass.value)];
 if(!t||testClass.value===''||!x)throw Error('Chọn giáo viên và lớp – môn.');
 const room=$('a31TestRoom').value==='OTHER'?$('a31TestRoomOther').value.trim():$('a31TestRoom').value;
 if(!room)throw Error('Chọn phòng / khu vực kiểm thử.');
 const length=Number($('a31TestLength').value);
 return {view,targetUsername:t.username,week:$('a31TestWeek').value,length,scenario:$('a31TestScenario').value,record:{className:x.className,subject:x.subject,assessment:$('a31TestAssessment').value,roomType:$('a31TestRoomType').value,room,start:1,end:length,...extra}};
}
function testDrawMatrix(m,seq){
 if(m?.version!=='A31_MATRIX_R3'||m.dates?.length!==7||m.cells?.length!==70)throw Error('Ma trận kiểm thử chưa đầy đủ.');
 const el=(tag,txt)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;return e;};
 const displaySessions=matrixDisplaySessions(m,[testPerson()?.classes?.[Number(testClass.value)]]);
 const map=new Map(m.cells.map(x=>[x.date+'|'+x.session+'|'+x.start,x]));testTables.replaceChildren();testTables.hidden=false;
 for(const session of displaySessions){
  const wrap=el('div');wrap.className='a31-matrix-scroll';const t=el('table');t.className='a31-matrix-table';t.append(el('caption','BUỔI '+session.toLocaleUpperCase('vi')));
  const h=el('thead'),hr=el('tr');hr.append(el('th','Tiết'));m.dates.forEach((d,i)=>{const th=el('th',['T2','T3','T4','T5','T6','T7','CN'][i]);th.append(el('div',displayDate(d).slice(0,5)));matrixBookingHeader(th,map.get(d+'|'+session+'|1'));hr.append(th);});h.append(hr);t.append(h);
  const body=el('tbody');for(let p=1;p<=5;p++){const row=el('tr');row.append(el('th',String(p)));for(const d of m.dates){const td=el('td'),x=map.get(d+'|'+session+'|'+p);if(!x){td.textContent='—';row.append(td);continue;}
   const b=el('button');b.type='button';b.className='a31-matrix-cell';const decision=matrixCellDecision(x);b.dataset.state=decision.state;b.title=decision.reason;b.append(el('strong',x.label||'—'),el('small',matrixLabels[decision.state]||'Không xác định'));matrixRedReason(b,decision);b.disabled=decision.state!=='AVAILABLE';
   b.onclick=()=>{if(seq!==testSeq||!testDialog.open||decision.state!=='AVAILABLE')return;if(x.state==='BLOCKED'){testCheckSeq++;testResult.textContent=displayDate(x.date)+' · '+x.session+' · Tiết '+x.start+': '+x.reason;testResult.style.color='#a22732';}else{testTables.querySelectorAll('[aria-pressed]').forEach(z=>z.setAttribute('aria-pressed','false'));b.setAttribute('aria-pressed','true');void testCheck(x,seq);}};
   td.append(b);matrixBookingDetails(td,x);row.append(td);
  }body.append(row);}t.append(body);wrap.append(t);testTables.append(wrap);
 }
 const n=m.cells.filter(x=>displaySessions.includes(x.session)&&matrixCellDecision(x).state==='AVAILABLE').length;testMsg('Buổi học của lớp đã chọn: '+displaySessions.join(' và ')+' · Có '+n+' ca phù hợp trong tuần. Bấm ô xanh để kiểm tra lại; ô đỏ đã khóa và ghi rõ lý do. Thẻ bên dưới ô là lịch đã đăng ký của lớp đang chọn. Không có ca nào được lưu.');
}
async function testCheck(x,seq){
 const checkTurn=++testCheckSeq;
 testResult.textContent='Đang kiểm tra lại ca đã chọn…';testResult.style.color='#17467b';
 try{const p=testPayload('testCheck',{date:x.date,session:x.session,start:x.start,end:x.end});const d=testValidate(await post('ktScheduleSuggest',p));if(seq!==testSeq||checkTurn!==testCheckSeq||!testDialog.open)return;
  testResult.style.color=d.allowed===true?'#096947':'#a22732';testResult.textContent=(d.allowed===true?'ĐẠT – ':'KHÔNG ĐẠT – ')+displayDate(x.date)+' · '+x.session+' · Tiết '+x.start+'–'+x.end+' · '+d.message+' (Kiểm thử, không ghi CSDL).';
 }catch(e){if(seq===testSeq&&checkTurn===testCheckSeq&&testDialog.open){testResult.style.color='#a22732';testResult.textContent=e.message;}}
}
async function testRun(view){
 testInvalidate();const seq=testSeq;try{const p=testPayload(view);testMsg('Đang đối chiếu TKB và lịch kiểm tra chung…');const d=testValidate(await post('ktScheduleSuggest',p));if(seq!==testSeq||!testDialog.open)return;
  if(view==='testMatrix'){testDrawMatrix(d.matrix,seq);return;}
  const rows=Array.isArray(d.suggestions)?d.suggestions:[];testMsg(rows.length?'Chọn một ca để kiểm tra lại.':p.scenario==='REAL'?'Không tìm được ca phù hợp với dữ liệu hiện có.':'Kịch bản giả lập tạo xung đột ở mọi ca; không có đề xuất.');
  testResult.style.color='#17467b';rows.forEach(x=>{const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=displayDate(x.date)+' · '+x.session+' · Tiết '+x.start+'–'+x.end;b.onclick=()=>{if(seq===testSeq&&testDialog.open)void testCheck(x,seq);};testResult.append(b);});
 }catch(e){if(seq===testSeq&&testDialog.open)testMsg('Chưa thực hiện được kiểm thử: '+gvNotice(e.message),true);}
}
if(testEntry&&testDialog){
 $('a31TestRoom').replaceChildren(...Array.from($('a21Room').options).map(o=>new Option(o.textContent,o.value)));
 $('a31TestOpen').onclick=()=>{if(!testCap)return;if(typeof testDialog.showModal!=='function'){status('Trình duyệt chưa hỗ trợ cửa sổ kiểm thử.',true);return;}if(!testDialog.open)testDialog.showModal();void testCatalog();};
 $('a31TestClose').onclick=testClose;testDialog.addEventListener('close',()=>{testInvalidate();testRoster=[];});
 testTeacher.onchange=()=>{testClassOptions();testInvalidate();testMsg('Chọn lớp – môn và mở ma trận.');};
 for(const id of ['a31TestClass','a31TestWeek','a31TestLength','a31TestAssessment','a31TestRoomType','a31TestRoom','a31TestRoomOther','a31TestScenario']){const e=$(id);e.addEventListener('change',()=>{if(id==='a31TestRoom')$('a31TestRoomOther').hidden=e.value!=='OTHER';testInvalidate();testMsg('Đã đổi thông tin. Mở lại ma trận hoặc đề xuất lịch.');});if(id==='a31TestRoomOther')e.addEventListener('input',testInvalidate);}
 $('a31TestMatrix').onclick=()=>void testRun('testMatrix');$('a31TestSuggest').onclick=()=>void testRun('testSuggest');$('a31TestReload').onclick=()=>void testCatalog();
}


/* A.3.1 QUICK R1 — shared real/test UI; test mode never invokes save. */
const quickEntry=$('a31QuickEntry'),quickDialog=$('a31QuickDialog'),quickPairs=$('a31QuickPairs'),quickTables=$('a31QuickTables'),quickPicked=$('a31QuickPicked'),quickWeek=$('a31QuickWeek');
let qMode='',qTarget='',qConfigs=[],qPending=[],qMatrix=null,qSeq=0,qBusy=false,qOwner='',qEdit=null;
const qKey=r=>r.className+'|'+r.subject;
const qOptional=r=>false; // All assigned subjects and educational activities require registration.
let qDeferred=new Set(),qDeferredOwner='';
function qSavedRecord(x){return qMode==='real'?remote.find(r=>r.username===qOwner&&qKey(r)===qKey(x)&&!['CANCELLED','RETURNED'].includes(r.status)):null;}
function qSaved(x){return !!qSavedRecord(x);}
function qDefer(x,after){if(qBusy||qConfirming||qEdit||qSaved(x)||qPending.some(r=>qKey(r)===qKey(x)))return;const k=qKey(x);if(after){qDeferred.add(k);x.checked=false;}else{qDeferred.delete(k);x.checked=true;}qInvalidate();qRenderConfigs();qMsg(after?'Đã chuyển '+x.className+' – '+x.subject+' sang đăng ký sau. Các ca khác vẫn được giữ.':'Đã đưa lớp – môn vào danh sách chọn. Mở ma trận để đăng ký.');}
// Real GV and BGH simulation use the exact same multi-class dialog and renderer.
function ownPairs(){return Array.from(new Map(slots().map(s=>[qKey(s),{className:s.className,subject:s.subject}])).values());}
function openQuickOnEntry(){
 if(guideOnEntry&&ready&&byCode()&&!panel.hidden){guideOnEntry=false;autoOpenQuick=false;showRegistrationGuide();return;}
 if(!autoOpenQuick)return;autoOpenQuick=false;
 if(!ready||!canRegister()||!actor?.username||panel.hidden||!byCode()||busy||qBusy||actor.testAllowed||testDialog?.open||quickDialog?.open)return;
 const pairs=ownPairs();
 if(pairs.length)qOpen('real',actor,pairs);
}
const qEl=(tag,txt)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;return e;};
let guideOnEntry=new URLSearchParams(location.search).get('guide')==='kt01';
const guideBtn=qEl('button','HƯỚNG DẪN ĐĂNG KÝ');guideBtn.type='button';guideBtn.className='secondary';guideBtn.style.cssText='color:#1556cb;font-weight:800;margin:8px 0;padding:9px 14px;border:1px solid #bdd5f4;border-radius:8px;background:#eff6ff';form.before(guideBtn);
function showRegistrationGuide(){
 if(document.getElementById('kt01RegistrationGuide')?.open)return;
 const d=qEl('dialog');d.id='kt01RegistrationGuide';d.className='a11-dialog';d.style.cssText='width:min(660px,94vw);max-height:90dvh;overflow:auto';
 const head=qEl('div');head.className='a11-dialog-head';const h=qEl('h3');const brand=qEl('span','HVA–');const edos=qEl('span','EDOS');edos.className='kt01-guide-edos';h.append(brand,edos,document.createTextNode(' | HƯỚNG DẪN ĐĂNG KÝ LỊCH KIỂM TRA'));head.append(h);
 const body=qEl('div');body.className='a11-dialog-body';const intro=qEl('p','Kiểm tra cuối học kỳ I – năm học 2026–2027. Chỉ đăng ký môn kiểm tra tại lớp theo TKB. Toán, Ngữ văn, Lịch sử và Tiếng Anh kiểm tra tập trung.');body.append(intro);
 if(registrationWindow?.opensAt&&registrationWindow?.closesAt)body.append(qEl('p','Thời hạn đăng ký: '+windowDate(registrationWindow.opensAt)+' – '+windowDate(registrationWindow.closesAt)+'.'));
 const ol=qEl('ol');ol.style.cssText='padding-left:22px;line-height:1.65';for(const s of ['Mở A.3.1 – Đăng ký lịch kiểm tra. Hệ thống tự nhận diện tài khoản, lớp và môn theo TKB.','Chọn lớp – môn, số tiết, hình thức và phòng kiểm tra. GDĐP, HĐTN–HN cũng phải đăng ký đầy đủ theo phân công.','Mở ma trận chung, chọn tuần và ca phù hợp. Ô đã có lịch của GV khác giúp đối chiếu trùng tiết; chọn ca mới của cùng lớp sẽ thay ca chưa lưu.','Kiểm tra tất cả, sau đó lưu nháp tất cả. Bản nháp chưa được gửi TTCM.','Ngay trong giao diện đăng ký, rà soát các thẻ lớp, sửa nếu cần, xuất lịch và bấm GỬI TTCM TẤT CẢ. Kiểm tra trạng thái Đã gửi TTCM.','Trong thời hạn và khi BGH cho phép, sửa bản nháp hoặc đề nghị sửa lịch đã gửi. Hết hạn chỉ tra cứu và tải lịch đã lưu.']){const li=qEl('li');const pos=s.indexOf('. ');if(pos>=0){li.append(qEl('strong',s.slice(0,pos+1)),document.createTextNode(s.slice(pos+1)));}else li.textContent=s;li.style.marginBottom='12px';ol.append(li);}body.append(ol);
 const note=qEl('p','Lưu ý: Thời gian kiểm tra tại lớp: 14/12/2026–05/01/2027; riêng GDTC và GDQP–AN đến 09/01/2027. Không đăng ký kiểm tra ngày 24–25/12/2026. Chỉ chọn ca được hệ thống xác nhận. Không gửi lại khi chưa đối chiếu kết quả giao dịch.');note.style.cssText='background:#fff4df;border-radius:8px;padding:10px;color:#87520c';body.append(note);
 const actions=qEl('div');actions.className='a11-dialog-actions';const close=qEl('button','Đóng');close.type='button';close.className='btn secondary';const open=qEl('button','Mở đăng ký');open.type='button';open.className='btn';open.disabled=!ready||!canRegister()||!slots().length;close.onclick=()=>d.close();open.onclick=()=>{d.close();if(ready&&canRegister()&&slots().length&&!quickDialog?.open)qOpen('real',actor,ownPairs());};actions.append(close,open);d.append(head,body,actions);document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();
}
guideBtn.onclick=showRegistrationGuide;
function qMsg(msg,error=false){$('a31QuickStatus').textContent=msg;$('a31QuickStatus').style.color=error?'#a22732':'#17467b';}
function qDefaultFields(x,assessment){return isExtraSubject(x.subject)?{length:1,assessment,roomType:'OUTDOOR',roomChoice:'OTHER',other:''}:{length:1,assessment,roomType:'CLASSROOM',roomChoice:qDefaultRoom(x.className),other:''};}
function qDefaultRoom(cls){
 const a=['10/1','10/2','10/3','10/4','10/5','10/6','10/7','10/8','10/9','11/1','11/2','11/3','11/4','11/5','11/6'];
 const b=['11/7','11/8','11/9','12/1','12/2','12/3','12/4','12/5','12/6','12/7','12/8','12/9','12/10','12/11','12/12'];
 let n=Math.max(a.indexOf(cls),b.indexOf(cls));return n>=0?'P. '+String(n+1).padStart(2,'0'):'';
}
function qInvalidate(){qSeq++;qMatrix=null;quickTables.replaceChildren();quickTables.hidden=true;}
function qAlive(seq){return quickDialog?.open&&seq===qSeq&&(qMode==='test'?testCap&&testDialog.open:ready&&actor?.username===qOwner);}
// Progress counts distinct classes; a class with multiple subjects is complete
// only when every class/subject pair has a selected or previously saved active slot.
function qProgress(configs,pending,previous){
 const picked=new Set(pending.map(qKey)),saved=new Set(previous.map(qKey)),groups=new Map();
 for(const x of configs.filter(r=>!qOptional(r))){if(!groups.has(x.className))groups.set(x.className,[]);groups.get(x.className).push(x);}
 const result={total:groups.size,selected:0,previous:0,missing:[],complete:0};
 for(const [cls,rows] of groups){
  const left=rows.filter(x=>!picked.has(qKey(x))&&!saved.has(qKey(x)));
  if(left.length)result.missing.push({className:cls,pairs:left,partial:left.length!==rows.length});
  else if(rows.some(x=>picked.has(qKey(x))))result.selected++;
  else result.previous++;
 }
 result.complete=result.selected+result.previous;
 return result;
}
let qSendingTtcm=null,qSendReceipt=null;
function qSendButtonState(sending,drafts,receipt){
 if(sending)return {label:sending.phase==='verify'?'ĐANG ĐỐI CHIẾU '+sending.done+'/'+sending.total+' CA…':'ĐANG GỬI TTCM '+Math.min(sending.done+1,sending.total)+'/'+sending.total+' CA…',state:'sending'};
 if(receipt&&receipt.ok&&!drafts)return {label:'✓ ĐÃ GỬI TTCM ('+receipt.confirmed+'/'+receipt.total+' ca)',state:'sent'};
 return {label:'GỬI TTCM TẤT CẢ ('+drafts+' ca đã lưu)',state:'idle'};
}
function qSendPaint(){
 const b=$('a31QuickSendAll');if(!b)return;
 const state=qSendButtonState(qSendingTtcm,Number(b.dataset.drafts||0),qSendReceipt);
 b.textContent=state.label;b.dataset.sendState=state.state;
 if(qSendingTtcm){b.disabled=true;b.setAttribute('aria-busy','true');}else b.removeAttribute('aria-busy');
}
function qRenderProgress(){
 const box=$('a31QuickProgress');if(!box)return;
 const previous=qMode==='real'?remote.filter(r=>r.username===qOwner&&!['CANCELLED','RETURNED'].includes(r.status)):[];
 const p=qProgress(qConfigs,qPending,previous);
 box.replaceChildren();
 const line=qEl('div');line.className='a31-quick-progress-line';
 const stat=(label,n,kind)=>{const el=qEl('span',label+' '+n+' lớp');el.className='a31-progress-stat '+kind;line.append(el);};
 stat('Tổng:',p.total,'total');stat('Đã chọn đủ:',p.selected,'done');
 if(p.previous)stat('Đã đăng ký trước:',p.previous,'done');
 stat('Còn thiếu:',p.missing.length,p.missing.length?'missing':'done');
 box.append(line);
 const bar=qEl('progress');bar.max=Math.max(p.total,1);bar.value=p.complete;bar.className='a31-quick-progress-bar';bar.setAttribute('aria-label','Số lớp đã đủ ca: '+p.complete+'/'+p.total);box.append(bar);
 if(p.missing.length){
  const missing=qEl('div');missing.className='a31-quick-missing';
  missing.append(qEl('strong',p.missing.some(x=>x.partial)?'Lớp/môn còn thiếu ca:':'Lớp chưa chọn ca:'));
  for(const x of p.missing)for(const r of x.pairs)missing.append(qLaterRow(r));
  box.append(missing);
 }else if(p.total){const ok=qEl('div','✓ Đã đủ ca cho tất cả các lớp trong danh mục.');ok.className='a31-quick-all-done';box.append(ok);}
 const optional=qConfigs.filter(qOptional);if(optional.length){const section=qEl('div');section.className='a31-quick-missing';section.append(qEl('strong','Đăng ký bổ sung (nếu có) – chưa tính vào tỷ lệ bắt buộc'));for(const x of optional){if(qPending.some(r=>qKey(r)===qKey(x))||qSaved(x)){section.append(qEl('div',x.className+' – '+x.subject+' · '+(qSaved(x)?'Đã lưu':'Đang chọn')));}else section.append(qLaterRow(x));}box.append(section);}
 if(qMode==='real'){
  const drafts=previous.filter(r=>r.status==='DRAFT');
  const send=qEl('button','');send.id='a31QuickSendAll';send.dataset.drafts=String(drafts.length);send.type='button';send.className='a21-send-ttcm';send.style.cssText='margin:10px 0 4px;padding:10px 15px;background:#1c6bff;color:white;border:0;border-radius:8px;font-weight:800';send.disabled=!ready||qBusy||qConfirming||!!qEdit||!!qPending.length||!drafts.length||!canRegister();if(drafts.length&&!canRegister())box.append(qEl('p','Đăng ký đang khóa hoặc hết hạn. Vui lòng tải lại dữ liệu để kiểm tra thời hạn.'));send.onclick=()=>void qSendAll(drafts);box.append(send);qSendPaint();if(qSendingTtcm||qSendReceipt){const feedback=qEl('p',qSendingTtcm?'Thầy cô vui lòng không thao tác trong khi hệ thống gửi và đối chiếu dữ liệu.':qSendReceipt.message);feedback.className='a31-send-feedback';feedback.dataset.kind=qSendingTtcm?'busy':qSendReceipt.ok?'success':'warning';feedback.setAttribute('role','status');box.append(feedback);}
  if(qPending.length)box.append(qEl('small','Lưu các ca đang chọn trước khi gửi TTCM.'));
 }
 if(qMode==='test')box.append(qEl('small','Kiểm thử: tiến độ chỉ tính các ca mô phỏng đang chọn, không tính đăng ký đã lưu.'));
}
function qLaterRow(x){const deferred=qDeferred.has(qKey(x));const line=qEl('div');line.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:4px 0';const detail=qEl('span',x.className+' – '+x.subject+(deferred?' · Đăng ký sau':!x.checked?' · Chưa đưa vào ma trận':''));detail.className='a31-missing-chip';const b=qEl('button',deferred||qOptional(x)&&!x.checked?'Đăng ký bổ sung':'Đăng ký sau');b.type='button';b.className='secondary';b.disabled=qBusy;b.style.cssText='padding:6px 10px;font-weight:700;color:#1556cb';b.onclick=()=>qDefer(x,!(deferred||qOptional(x)&&!x.checked));line.append(detail,b);return line;}
function qControls(){
 $('a31QuickCount').textContent=qConfigs.filter(x=>x.checked).length+'/'+qConfigs.length+' lớp – môn';
 const all=$('a31QuickAll'),required=qConfigs.filter(x=>!qOptional(x)&&!qSaved(x)&&!qDeferred.has(qKey(x)));all.checked=!!required.length&&required.every(x=>x.checked);all.indeterminate=required.some(x=>x.checked)&&!all.checked;
 $('a31QuickPickedCount').textContent=qPending.length+' ca đang chọn';qRenderProgress();
 $('a31QuickCheck').disabled=qBusy||!qPending.length;
 $('a31QuickSave').hidden=qMode==='test';$('a31QuickSave').textContent=qEdit?'LƯU LỊCH ĐÃ SỬA':'LƯU NHÁP TẤT CẢ';$('a31QuickSave').disabled=!ready||qBusy||!qPending.length||!canRegister(!!qEdit);
 $('a31QuickMatrix').disabled=qBusy||!qConfigs.some(x=>x.checked);quickWeek.disabled=qBusy;all.disabled=qBusy||!!qEdit;
}
function qRenderConfigs(){
 quickPairs.replaceChildren();
 let optionalHeading=false;
 for(const x of qConfigs){
  if(qOptional(x)&&!optionalHeading){optionalHeading=true;const h=qEl('div','ĐĂNG KÝ BỔ SUNG (NẾU CÓ)');h.style.cssText='grid-column:1/-1;font-weight:800;color:#D97706;margin:14px 0 6px';quickPairs.append(h);}
  const card=qEl('div');card.className='a31-quick-pair';card.dataset.checked=String(x.checked);
  const label=qEl('label'),ck=qEl('input');ck.type='checkbox';ck.checked=x.checked;
  const locked=qPending.some(r=>qKey(r)===qKey(x)),saved=qSaved(x),isEdit=qEdit&&qKey(qEdit)===qKey(x);ck.disabled=qBusy||locked||saved||!!qEdit;
  ck.onchange=()=>{x.checked=ck.checked;if(ck.checked)qDeferred.delete(qKey(x));qInvalidate();qRenderConfigs();qMsg('Đã đổi lớp; mở ma trận để cập nhật.');};
  label.append(ck,qEl('strong',x.className+' – '+x.subject+' · '+(isSaturdayHDTN(x.className,x.subject)?'Chiều / Sáng T7':classSession(x.className,x.subject))+(isExtraSubject(x.subject)?' (trái buổi)':'')));card.append(label);
  const fields=qEl('div');fields.className='a31-quick-fields';
  function select(labelText,k,opts){
   const l=qEl('label',labelText),s=qEl('select');opts.forEach(o=>s.add(new Option(o.label,o.value)));
   s.value=String(x[k]||'');s.disabled=qBusy||locked||!x.checked;if(k==='assessment'){s.required=!!x.checked;s.setAttribute('aria-label','Hình thức kiểm tra, đánh giá '+x.className+' – '+x.subject);if(x.checked&&!x.assessment){l.style.color='#b91c1c';s.style.borderColor='#d97706';}}
   s.onchange=()=>{x[k]=k==='length'?Number(s.value):s.value;qInvalidate();qRenderConfigs();qMsg('Đã đổi thông tin; mở ma trận để kiểm tra lại.');};l.append(s);fields.append(l);
  }
  select('Hình thức kiểm tra, đánh giá (*)','assessment',Array.from($('a21Assessment').options).map(o=>({label:o.textContent,value:o.value})));
  select('Số tiết','length',[1,2,3,4,5].map(n=>({label:n+' tiết',value:String(n)})));
  select('Địa điểm','roomType',Array.from($('a21RoomType').options).map(o=>({label:o.textContent,value:o.value})));
  select('Phòng / khu vực','roomChoice',Array.from($('a21Room').options).map(o=>({label:o.textContent,value:o.value})));
  if(x.roomChoice==='OTHER'){
   const l=qEl('label','Ghi rõ phòng'),i=qEl('input');i.value=x.other||'';i.maxLength=90;i.disabled=qBusy||locked||!x.checked;i.oninput=()=>{x.other=i.value;qInvalidate();qMsg('Đã đổi phòng; mở ma trận để cập nhật.');};l.append(i);fields.append(l);
  }
  fields.hidden=!x.checked;fields.style.display=x.checked?'':'none';card.append(fields);
  const savedRow=qSavedRecord(x);
  const action=(title,fn,disabled=false)=>{const b=qEl('button',title);b.type='button';b.className='secondary';b.style.cssText='margin:6px 6px 0 0;color:#1556cb;font-weight:700';b.disabled=disabled||qBusy||qConfirming;b.onclick=fn;card.append(b);};
  if(locked)card.append(qEl('small','Đã chọn ca; bỏ ca trước khi đổi thông tin.'));
  if(savedRow){card.append(qEl('small',displayDate(savedRow.date)+' · '+savedRow.session+' · Tiết '+savedRow.start+(Number(savedRow.start)===Number(savedRow.end)?'':'–'+savedRow.end)+' · '+savedRow.room+' · '+(savedRow.assessment||'Chưa có hình thức')+' · '+(labels[savedRow.status]||savedRow.status)));
   if(isEdit)action('Hủy sửa',()=>qEndEdit());
   else if(!qEdit&&savedRow.status==='DRAFT'&&canRegister(true))action('Sửa lịch',()=>qBeginEdit(savedRow),!!qPending.length);
   else if(!qEdit&&savedRow.status==='WAIT_TTCM'&&canRegister(true)){if(savedRow.editRequest?.status==='PENDING')card.append(qEl('small','Đang chờ TTCM cho phép sửa'));else action('Đề nghị sửa lịch',()=>void qRequestEdit(savedRow),!!qPending.length);}
  }else if(qOptional(x)&&!locked&&!qEdit&&!x.checked){action('Đăng ký bổ sung',()=>qDefer(x,false),!canRegister()&&qMode==='real');}
  else if(qDeferred.has(qKey(x)))card.append(qEl('small','Đăng ký sau – tích chọn để đăng ký lại.'));
  quickPairs.append(card);
 }qControls();
}
function qBeginEdit(row){
 if(!ready||qMode!=='real'||qBusy||qConfirming||qPending.length||qEdit||!canRegister(true)||row.username!==qOwner||row.status!=='DRAFT')return;
 const x=qConfigs.find(a=>qKey(a)===qKey(row));if(!x){qMsg('Lịch này không còn trong TKB hiện hành. Liên hệ BGH để xác minh.',true);return;}
 qEdit={...row};qConfigs.forEach(a=>a.checked=a===x);
 x.length=Number(row.end)-Number(row.start)+1;x.assessment=row.assessment;x.roomType=row.roomType||'CLASSROOM';
 const rooms=Array.from($('a21Room').options).map(o=>o.value);x.roomChoice=rooms.includes(row.room)&&row.room!=='OTHER'?row.room:'OTHER';x.other=x.roomChoice==='OTHER'?row.room||'':'';
 quickWeek.value=qWeekFor(row.date);qInvalidate();qRenderConfigs();qRenderPending();qMsg('Đang sửa lịch '+row.className+' – '+row.subject+'. Lịch cũ được giữ nguyên đến khi máy chủ xác nhận lưu.');void qLoad();
}
function qWeekFor(date){return ['2026-12-14','2026-12-21','2026-12-28','2027-01-04'].filter(w=>w<=date).pop()||'2026-12-14';}
function qEndEdit(){
 if(qBusy||qConfirming)return;qEdit=null;qPending=[];qConfigs.forEach(x=>x.checked=!qSaved(x)&&!qOptional(x)&&!qDeferred.has(qKey(x)));qInvalidate();qRenderConfigs();qRenderPending();qMsg('Đã hủy sửa; lịch đã lưu không thay đổi.');
}
async function qEditMatrix(pair,week){
 const d=await post('ktScheduleSuggest',{view:'matrix',record:{...pair,id:qEdit.id},week,length:pair.length});
 const m=d.matrix;if(m?.version!=='A31_MATRIX_R3'||m.cells?.length!==70||!Array.isArray(m.teachingSessions))throw Error('Máy chủ chưa trả ma trận sửa lịch.');
 return {...m,version:'A31_QUICK_R1',cells:m.cells.map(c=>({...c,subject:pair.subject,candidate:{className:pair.className,subject:pair.subject,assessment:pair.assessment,roomType:pair.roomType,room:pair.room,date:c.date,session:c.session,start:c.start,end:c.end}}))};
}
async function qReloadWorkspace(owner,message){
 qPending=[];qEdit=null;qInvalidate();
 const token=auth(),d=await get('ktScheduleList',{registrationContext:1});
 if(auth()!==token||actor?.username!==owner||!quickDialog.open||qOwner!==owner||d.actor?.username!==owner)throw Error('Phiên đã thay đổi. Hãy tải lại lịch.');
 remote=d.items||[];actor=d.actor;registration=d.registration||null;registrationWindow=d.window||null;windowReceivedAt=Date.now();
 ready=registration?.version==='A31_TKB_R2'&&!registration.error;paintWindow();applyRegistration();render();
 if(!ready)throw Error('Chưa xác minh lại TKB.');
 const assessment=qMode==='test'?'Kiểm tra viết':'';
 const old=new Map(qConfigs.map(x=>[qKey(x),x]));
 qConfigs=ownPairs().sort((a,b)=>Number(qOptional(a))-Number(qOptional(b))||a.className.localeCompare(b.className,'vi',{numeric:true})||a.subject.localeCompare(b.subject,'vi')).map(x=>({...qDefaultFields(x,assessment),...old.get(qKey(x)),...x,checked:!qSaved(x)&&!qOptional(x)&&!qDeferred.has(qKey(x))}));
 qRenderConfigs();qRenderPending();qMsg(message);
}
async function qRequestEdit(row){
 if(!ready||qBusy||qConfirming||qPending.length||qEdit||!canRegister(true)||row.username!==qOwner||row.status!=='WAIT_TTCM')return;
 const owner=qOwner,seq=qSeq;qConfirming=true;let reason='';
 try{reason=await editReasonDialog(row);}finally{qConfirming=false;}
 if(!reason||!qAlive(seq)||!canRegister(true))return;qBusy=true;qRenderConfigs();qRenderPending();
 try{const d=await post('ktScheduleSave',{view:'requestEdit',recordId:row.id,reason});await qReloadWorkspace(owner,d.message||'Đã gửi đề nghị sửa.');}catch(e){qMsg(gvNotice(e.message),true);}finally{qBusy=false;if(quickDialog.open&&qOwner===owner){qRenderConfigs();qRenderPending();}}
}
function qSentSummary(configs,records,owner,requested){
 const own=records.filter(x=>x.username===owner);
 const accepted=new Set(['WAIT_TTCM','WAIT_BGH','APPROVED']);
 const expected=new Set(configs.map(qKey));
 const sent=new Set(own.filter(x=>accepted.has(x.status)).map(qKey));
 const submitted=[...expected].filter(k=>sent.has(k)).length;
 const confirmed=requested.filter(r=>own.some(x=>x.id===r.id&&accepted.has(x.status))).length;
 const remainingDraft=own.some(x=>x.status==='DRAFT');
 return {total:expected.size,submitted,confirmed,complete:expected.size>0&&submitted===expected.size&&!remainingDraft};
}
async function qSendAll(drafts){
 if(!ready||qBusy||qConfirming||qEdit||qPending.length||!canRegister()||qMode!=='real'||!drafts.length)return;
 const seq=qSeq,owner=qOwner;
 if(!await qConfirm('XÁC NHẬN GỬI TTCM','Gửi '+drafts.length+' ca đã lưu? Sau khi gửi chỉ sửa khi được phép.','Gửi TTCM'))return;
 if(!qAlive(seq)||qBusy||!canRegister())return;
 qBusy=true;qSendReceipt=null;qSendingTtcm={total:drafts.length,done:0,phase:'send'};qRenderConfigs();qRenderPending();let done=0,error='',receipt=null;
 try{for(const row of drafts){if(!qAlive(seq)||!canRegister()||row.username!==owner||row.status!=='DRAFT')throw Error('Phiên hoặc thời hạn đăng ký đã thay đổi.');
  qSendingTtcm.done=done;qSendPaint();qMsg('Đang gửi '+(done+1)+'/'+drafts.length+' ca – thầy/cô vui lòng không thao tác!',true);const d=await post('ktScheduleSave',{sendId:row.id,expectedUpdatedAt:row.updatedAt||'',requestId:txId('send',[row.id,row.updatedAt])});
  if(d.item?.id!==row.id||!['WAIT_TTCM','WAIT_BGH','APPROVED'].includes(d.item.status))throw Error('Chưa xác nhận lịch '+row.className);done++;qSendingTtcm.done=done;
 }}catch(e){error=gvNotice(e.message);}
 finally{
  try{
   qSendingTtcm.phase='verify';qSendPaint();await qReloadWorkspace(owner,'Đang đối chiếu kết quả gửi…');
   const summary=qSentSummary(qConfigs,remote,owner,drafts);
   if(summary.confirmed===drafts.length){
    const name=String(actor?.name||actor?.hoTen||'').trim();
    const who=name?'thầy/cô '+name:'thầy/cô';
    const message=summary.complete?'Thầy/cô đã hoàn tất đăng ký '+summary.submitted+'/'+summary.total+' lớp – môn và gửi TTCM thành công. Vui lòng theo dõi kết quả rà soát trong mục Đăng ký của tôi. Cảm ơn '+who+' đã thực hiện đăng ký!':'Đã gửi TTCM '+summary.confirmed+'/'+drafts.length+' lịch trong lượt này. Tiến độ đã gửi: '+summary.submitted+'/'+summary.total+' lớp – môn. Vui lòng hoàn thành các lịch còn thiếu. Cảm ơn '+who+'!';
    receipt={title:summary.complete?'HOÀN TẤT ĐĂNG KÝ LỊCH KIỂM TRA':'GỬI TTCM THÀNH CÔNG',message,ok:true,confirmed:summary.confirmed,total:drafts.length};
    qMsg(message);$('a31QuickStatus').style.color='#176146';
   }else{const message='Đã xác nhận '+summary.confirmed+'/'+drafts.length+' lịch đã gửi. Chưa hoàn tất lượt gửi. '+(error?'Lưu ý: '+error+' ':'')+'Kiểm tra danh sách trước khi gửi các lịch còn lại.';receipt={title:'CHƯA HOÀN TẤT GỬI TTCM',message,ok:false,confirmed:summary.confirmed,total:drafts.length};qMsg(message,true);}
  }catch(e){const message='Đã nhận xác nhận '+done+' lịch; chưa đối chiếu lại được danh sách. Không gửi lại trước khi làm mới dữ liệu. '+gvNotice(e.message);receipt={title:'CHƯA XÁC MINH KẾT QUẢ GỬI TTCM',message,ok:false,confirmed:0,total:drafts.length};qMsg(message,true);ready=false;}
  qSendingTtcm=null;qSendReceipt=receipt;qBusy=false;if(quickDialog.open&&qOwner===owner){qRenderConfigs();qRenderPending();}
 }
 if(receipt&&quickDialog.open&&qOwner===owner&&actor?.username===owner){
  qConfirming=true;
  try{if(typeof window.hvaA21Dialog==='function')await window.hvaA21Dialog(receipt.title,receipt.message,'Đóng',true);else window.alert(receipt.title+'\n'+receipt.message);}finally{qConfirming=false;if(quickDialog.open&&qOwner===owner)qControls();}
 }
}
function qConfigRecords(){
 const rows=qConfigs.filter(x=>x.checked).map(x=>({className:x.className,subject:x.subject,length:x.length,assessment:x.assessment,roomType:x.roomType,room:x.roomChoice==='OTHER'?String(x.other||'').trim():x.roomChoice}));
 const missing=rows.find(r=>!r.room||!r.assessment||!r.roomType);
 if(missing)throw Error('Chọn đầy đủ hình thức kiểm tra, đánh giá, địa điểm và phòng cho lớp '+missing.className+' – '+missing.subject+'.');
 if(!rows.length)throw Error('Chọn ít nhất một lớp.');return rows;
}
function qRenderPending(){
 quickPicked.replaceChildren();
 if(!qPending.length)quickPicked.append(qEl('p','Chưa chọn ca. Bấm ô xanh trên ma trận.'));
 for(const r of qPending.slice().sort((a,b)=>a.className.localeCompare(b.className,'vi',{numeric:true})||a.subject.localeCompare(b.subject,'vi'))){
  const box=qEl('div');box.className='a31-quick-picked';
  const info=qEl('div');info.append(qEl('strong',r.className+' – '+r.subject),qEl('div',displayDate(r.date)+' · '+r.session+' · Tiết '+r.start+(Number(r.start)===Number(r.end)?'':'–'+r.end)+' · '+r.room+' · '+r.assessment));
  const b=qEl('button','Bỏ chọn');b.type='button';b.className='secondary';b.disabled=qBusy;b.onclick=()=>{qPending=qPending.filter(x=>qKey(x)!==qKey(r));qRenderPending();qRenderConfigs();void qLoad();};box.append(info,b);quickPicked.append(box);
 }qControls();
}
function qConflict(r){
 return qHasConflict(qPending,r);
}
function qHasConflict(pending,r){return pending.some(x=>x.className!==r.className&&x.date===r.date&&x.session===r.session&&Number(x.start)<=Number(r.end)&&Number(r.start)<=Number(x.end));
}
function qReplaceClass(pending,r){return pending.filter(x=>x.className!==r.className).concat({...r});
}
function qDraw(m){
 quickTables.replaceChildren();quickTables.hidden=false;
 const map=new Map(m.cells.map(x=>[x.date+'|'+x.session+'|'+x.start,x]));
 for(const session of selectedClassSessions(qConfigs.filter(x=>x.checked),m.teachingSessions)){
  const wrap=qEl('div');wrap.className='a31-matrix-scroll';const t=qEl('table');t.className='a31-matrix-table';t.append(qEl('caption','BUỔI '+session.toLocaleUpperCase('vi')));
  const h=qEl('thead'),hr=qEl('tr');hr.append(qEl('th','Tiết'));m.dates.forEach((d,i)=>{const th=qEl('th',['T2','T3','T4','T5','T6','T7','CN'][i]);th.append(qEl('div',displayDate(d).slice(0,5)));hr.append(th);});h.append(hr);t.append(h);const body=qEl('tbody');
  for(let p=1;p<=5;p++){const row=qEl('tr');row.append(qEl('th',String(p)));for(const d of m.dates){
   const td=qEl('td'),x=map.get(d+'|'+session+'|'+p);if(!x){row.append(td);continue;}
   const picked=qPending.find(r=>r.date===d&&r.session===session&&r.start<=p&&r.end>=p),r=x.candidate;
   const decision=matrixCellDecision(x,!!r&&qConflict(r));const state=picked?'SELECTED':decision.state==='SELECTED'?'BLOCKED':decision.state;
   const b=qEl('button');b.type='button';b.className='a31-matrix-cell';b.dataset.state=state;
   b.append(qEl('strong',picked?picked.className:x.label||'—'),qEl('small',picked?picked.subject:x.subject||''),qEl('small',picked?'Đang chọn':matrixLabels[state]||'Không xác định'));if(!picked)matrixRedReason(b,{state,reason:decision.state==='SELECTED'?'Ca đã thay đổi; mở ma trận để cập nhật.':decision.reason});
   if(Number.isInteger(x.subjectCount)&&!picked)b.append(qEl('small',x.subjectCount+'/'+x.subjectLimit+' môn'));
   b.disabled=qBusy||qMatrix!==m||!['AVAILABLE','SELECTED'].includes(state)||(!picked&&!r);
   b.onclick=()=>{
    if(qBusy||qMatrix!==m||!quickDialog.open)return;
    if(picked){qPending=qPending.filter(z=>qKey(z)!==qKey(picked));qRenderPending();qRenderConfigs();void qLoad();return;}
    if(state!=='AVAILABLE'||!r||matrixCellDecision(x,qConflict(r)).state!=='AVAILABLE')return;
    const replaced=qPending.some(z=>z.className===r.className);qPending=qReplaceClass(qPending,r);qDeferred.delete(qKey(r));qRenderPending();qRenderConfigs();qDraw(m);if(replaced){void qLoad();}else{qWeekNotice(m,'Đã chọn '+r.className+' – '+r.subject+'. ');}
   };
   td.append(b);matrixBookingDetails(td,x);row.append(td);
  }body.append(row);}t.append(body);wrap.append(t);quickTables.append(wrap);
 }
}
function qRequest(view,payload={}){return post('ktScheduleSuggest',{view:qMode==='test'?'test'+view[0].toUpperCase()+view.slice(1):view,...(qMode==='test'?{targetUsername:qTarget}:{}),...payload});}
function qWeekNotice(m,prefix=''){
 const saved=new Set(qConfigs.filter(qSaved).map(qKey)),picked=new Set(qPending.map(qKey));const remaining=qConfigs.filter(x=>x.checked&&!saved.has(qKey(x))&&!picked.has(qKey(x)));const keys=new Set(remaining.map(qKey));const available=new Set(m.cells.filter(c=>c.candidate&&keys.has(qKey(c.candidate))&&matrixCellDecision(c,qConflict(c.candidate)).state==='AVAILABLE').map(c=>qKey(c.candidate)));const missing=remaining.filter(x=>!available.has(qKey(x)));if(missing.length){qMsg(prefix+(missing.length===remaining.length?'Tuần này không còn ca phù hợp. Thầy cô vui lòng chọn tuần khác.':'Một số lớp/môn chưa có ca phù hợp trong tuần này. Thầy cô vui lòng chọn tuần khác cho: '+missing.map(x=>x.className+' – '+x.subject).join('; ')+'.'),true);}else qMsg(prefix+(remaining.length?'Bấm ô xanh để chọn; ô đỏ đã khóa và ghi rõ lý do. Chuyển tuần vẫn giữ ca đã chọn.':'Đã đủ ca cho các lớp/môn đang chọn. Có thể kiểm tra và lưu các ca.'));}
async function qLoad(){
 if(qBusy||!quickDialog.open)return;const old=qMatrix&&qMatrix.week===quickWeek.value?qMatrix:null; qSeq++;qMatrix=null;if(!old){quickTables.replaceChildren();quickTables.hidden=true;}else quickTables.querySelectorAll('button').forEach(b=>b.disabled=true);const seq=qSeq;
 try{
  const pairs=qConfigRecords();qBusy=true;qRenderConfigs();qRenderPending();qMsg('Đang đối chiếu TKB và lịch chung…');
  const d=qEdit?null:await qRequest('quickMatrix',{pairs,pending:qPending,week:quickWeek.value});
  const m=qEdit?await qEditMatrix(pairs[0],quickWeek.value):d.quick;
  if(!qAlive(seq))return;
  if(qMode==='test')testValidate(d);if(m?.version!=='A31_QUICK_R1'||m.cells?.length!==70||m.dates?.length!==7||!Array.isArray(m.teachingSessions)||!m.teachingSessions.length)throw Error('Cần cập nhật module 35 mới nhất.');
  qMatrix=m;qWeekNotice(m);
 }catch(e){if(qAlive(seq))qMsg(gvNotice(e.message),true);}
 finally{qBusy=false;if(qAlive(seq)){qRenderConfigs();qRenderPending();if(qMatrix)qDraw(qMatrix);}}
}
async function qCheck(){
 if(qBusy||!qPending.length)return;const seq=qSeq;qBusy=true;qRenderConfigs();qRenderPending();if(qMatrix)qDraw(qMatrix);qMsg('Đang kiểm tra tất cả ca đã chọn…');
 try{let d;if(qEdit){const row=qPending[0],pair={...row,length:Number(row.end)-Number(row.start)+1},m=await qEditMatrix(pair,qWeekFor(row.date));if(!m.cells.some(c=>c.date===row.date&&c.session===row.session&&c.start===row.start&&c.end===row.end&&c.state==='AVAILABLE'))throw Error('Ca sửa không còn phù hợp. Mở lại ma trận.');d={checked:1};}else d=await qRequest('quickCheck',{pending:qPending});if(!qAlive(seq))return;if(qMode==='test')testValidate(d);if(d.checked!==qPending.length)throw Error('Hệ thống chưa xác nhận đủ số ca.');qMsg('ĐẠT: '+d.checked+' ca hợp lệ tại thời điểm kiểm tra. Chưa ghi dữ liệu.');}
 catch(e){if(qAlive(seq))qMsg(gvNotice(e.message),true);}finally{qBusy=false;if(qAlive(seq)){qRenderConfigs();qRenderPending();if(qMatrix)qDraw(qMatrix);}}
}
let qConfirming=false;
async function qConfirm(title,message,accept){
 if(qConfirming||typeof window.hvaA21Dialog!=='function')return false;
 qConfirming=true;
 try{return await window.hvaA21Dialog(title,message,accept);}
 finally{qConfirming=false;}
}
async function qSave(){
 if(qMode!=='real'||qBusy||qConfirming||!qPending.length||!ready||!canRegister(!!qEdit)||actor?.username!==qOwner)return;
 const seq=qSeq,owner=qOwner,records=qPending.map(r=>({...r})),edit=qEdit?{...qEdit}:null;
 if(!await qConfirm('XÁC NHẬN LƯU NHÁP','Thầy/cô có '+records.length+' ca kiểm tra đã chọn.\nLưu nháp trên HVA–EDOS? Hồ sơ chưa gửi TTCM.','Lưu nháp'))return;
 if(!qAlive(seq)||qBusy||qMode!=='real'||qOwner!==owner||actor?.username!==owner||!ready||!canRegister(!!edit))return;
 qBusy=true;qRenderConfigs();qRenderPending();qMsg('Đang kiểm tra và lưu các ca…');
 try{
  const d=edit?await post('ktScheduleSave',{record:{...records[0],id:edit.id},expectedUpdatedAt:edit.updatedAt||'',requestId:txId('edit',[edit.id,edit.updatedAt,records[0]])}):await post('ktScheduleSave',{view:'quickBatch',records,requestId:txId('quick',records)});if(!qAlive(seq))return;
  if(edit){if(d.item?.id!==edit.id||d.item?.status!=='DRAFT'||d.item?.username!==owner)throw Error('Máy chủ chưa xác nhận sửa đúng lịch.');d.items=[d.item];}
  if(!Array.isArray(d.items)||d.items.length!==records.length||d.items.some(x=>!x.id||x.status!=='DRAFT'||x.username!==qOwner))throw Error('Hệ thống chưa xác nhận đầy đủ. Kiểm tra danh sách đã lưu trước khi thử lại.');
  const ids=d.items.map(x=>x.id);try{await qReloadWorkspace(owner,'Máy chủ đã xác nhận lưu '+ids.length+' ca. Rà soát thẻ lịch và bấm GỬI TTCM TẤT CẢ khi hoàn thành.');if(!ready||!ids.every((id,i)=>remote.some(r=>r.id===id&&r.username===owner&&r.status==='DRAFT'&&['className','subject','date','session','start','end','room','assessment','roomType'].every(k=>String(r[k]??'')===String(records[i][k]??'')))))throw Error('Chưa đọc lại đúng nội dung các lịch đã lưu.');}catch(e){ready=false;qMsg('Máy chủ đã xác nhận lưu, nhưng chưa đọc lại đầy đủ. Đóng và làm mới dữ liệu; không đăng ký lại. '+gvNotice(e.message),true);}
 }catch(e){if(qAlive(seq))qMsg('Chưa xác nhận lưu: '+gvNotice(e.message)+' Không tự gửi lại; kiểm tra danh sách đã lưu nếu mất kết nối.',true);}
 finally{qBusy=false;if(quickDialog.open&&qOwner===owner){qRenderConfigs();qRenderPending();if(qMatrix)qDraw(qMatrix);}}
}
function qClose(force=false){
 if(force){qReset();return;}
 if(qBusy||qConfirming)return;
 if(!qPending.length){qReset();return;}
 const seq=qSeq,owner=qOwner,mode=qMode;
 void qConfirm('XÁC NHẬN ĐÓNG ĐĂNG KÝ','Thầy/cô có '+qPending.length+' ca kiểm tra chưa lưu.\nNếu đóng, các ca này sẽ bị bỏ. Dữ liệu đã lưu trên HVA–EDOS không bị ảnh hưởng.','Đóng và bỏ ca').then(ok=>{
  if(ok&&!qBusy&&quickDialog?.open&&qSeq===seq&&qOwner===owner&&qMode===mode)qReset();
 });
}
function qReset(){
 qSendingTtcm=null;qSendReceipt=null;qInvalidate();qEdit=null;qMode='';qTarget='';qOwner='';qConfigs=[];qPending=[];if(quickDialog?.contains(ktExportHost)) table.insertAdjacentElement('afterend',ktExportHost);if(quickDialog?.open)quickDialog.close();
}
function qOpen(mode,person,classes){
 if(qBusy||!quickDialog||typeof quickDialog.showModal!=='function')return;
 qSendingTtcm=null;qSendReceipt=null;qMode=mode;qEdit=null;qTarget=person.username;qOwner=actor?.username||'';qPending=[];qInvalidate();const deferOwner=mode+'|'+qOwner+'|'+qTarget;if(qDeferredOwner!==deferOwner){qDeferred=new Set();qDeferredOwner=deferOwner;}
 const assessment=mode==='test'?'Kiểm tra viết':'';
 const seen=new Set();qConfigs=classes.filter(r=>{const k=qKey(r);if(seen.has(k))return false;seen.add(k);return true;}).sort((a,b)=>Number(qOptional(a))-Number(qOptional(b))||a.className.localeCompare(b.className,'vi',{numeric:true})||a.subject.localeCompare(b.subject,'vi')).map(r=>({...r,checked:!qOptional(r)&&!qDeferred.has(qKey(r)),...qDefaultFields(r,assessment)}));
 if(mode==='real')qConfigs.forEach(x=>{if(remote.some(r=>r.username===qOwner&&qKey(r)===qKey(x)&&!['CANCELLED','RETURNED'].includes(r.status)))x.checked=false;});
 $('a31QuickTitle').textContent=mode==='test'?'KIỂM THỬ ĐĂNG KÝ NHIỀU LỚP':'ĐĂNG KÝ LỊCH KIỂM TRA KHÔNG TẬP TRUNG';$('a31QuickActor').textContent=person.name+' · '+person.team;$('a31QuickWarning').hidden=mode!=='test';
 quickWeek.value='2026-12-14';if(mode==='real')(quickDialog.querySelector('.a31-test-body')||quickDialog).append(ktExportHost);quickDialog.showModal();qRenderConfigs();qRenderPending();
 qMsg(mode==='test'?'Đã chọn tất cả lớp/môn để mô phỏng trên lịch thật. Rà soát phòng, số tiết và hình thức.':'Đã chọn các lớp – môn chưa đăng ký, bao gồm GDĐP và HĐTN–HN. Mỗi lớp chỉ chọn một ca trong một lượt.');
 if(qConfigs.some(x=>x.checked)&&qConfigs.filter(x=>x.checked).every(x=>x.roomChoice&&x.assessment&&(x.roomChoice!=='OTHER'||String(x.other||'').trim())))void qLoad();
}
if(quickEntry&&quickDialog){
 $('a31QuickOpen').onclick=()=>{if(ready&&!busy&&canRegister()&&actor?.username)qOpen('real',actor,ownPairs());};
 $('a31QuickTestOpen').onclick=()=>{const t=testPerson();if(!testCap||!t){testMsg('Chọn giáo viên trước.',true);return;}qOpen('test',t,t.classes||[]);};
 $('a31QuickAll').onchange=e=>{qConfigs.forEach(x=>{if(!qOptional(x)&&!qSaved(x)&&!qDeferred.has(qKey(x))&&!qPending.some(r=>qKey(r)===qKey(x)))x.checked=e.target.checked;});qInvalidate();qRenderConfigs();qMsg('Đã đổi danh sách lớp. Mở ma trận để cập nhật.');};
 $('a31QuickClose').onclick=()=>qClose();quickDialog.addEventListener('cancel',e=>{e.preventDefault();qClose();});$('a31QuickMatrix').onclick=()=>void qLoad();quickWeek.onchange=()=>void qLoad();$('a31QuickCheck').onclick=()=>void qCheck();$('a31QuickSave').onclick=()=>void qSave();
}

async function refreshSubmissionActor(){const turn=++requestId;updateActorCard(null);try{auth();const d=await get('ktScheduleList');if(turn!==requestId||!needsActor())return;const a=d.actor||{};if(!a.username||!(a.name||a.hoTen)||!(a.team||a.toBoPhan))throw Error('Thiếu thông tin nhân sự từ máy chủ.');updateActorCard(a);}catch(e){if(turn===requestId&&needsActor())updateActorCard(null);}}
function refreshForCode(){if(byCode())refresh();else if(needsActor())refreshSubmissionActor();else{requestId++;updateActorCard(null);}}
$('code')?.addEventListener('change',()=>{sync();refreshForCode();});sync();render();updateActorCard(null);setRoomMode();updatePreview();refreshForCode();
// Reflect the server-clock deadline without interrupting selected but unsaved slots.
let lastWindowUI='';
setInterval(()=>{if(!byCode()||!ready||!registrationWindow||busy||qBusy||qConfirming)return;const state=String(canRegister())+'|'+String(canRegister(true));if(state===lastWindowUI)return;lastWindowUI=state;paintWindow();paintEligibility();render();if(quickEntry)quickEntry.hidden=!slots().length||!canRegister();$('a21SaveDraft').disabled=!canRegister(!!editingId);if(quickDialog?.open&&qMode==='real'){qRenderConfigs();if(!canRegister())qMsg('Đã hết thời hạn đăng ký. Không thể lưu các ca chưa gửi.',true);}},1000);
})();