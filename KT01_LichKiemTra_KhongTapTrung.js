/* KT01 | TTCM batch approval, BGH decision; shared with NVS A.2.1.
   No separate personnel store, no separate doGet/doPost. */
(function(){
'use strict';
const API='https://script.google.com/macros/s/AKfycbzZBemNxnkqhIT2iz0CdtdFJqhlOu8LgZMzmnNjMxSGZRrz-ULuvEZb7MbKoufelWNY/exec';
const pageView=new URLSearchParams(location.search).get('view')||'',windowOnly=pageView==='registration-window',approvalOnly=pageView==='approval';
const root=document.createElement('section');root.className='panel';root.id='kt01ScheduleModule';root.style.cssText='padding:20px;margin:16px 0;border:2px solid #9acded;border-radius:16px;background:white';
root.innerHTML=`<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
<h2 id="ktlWorkspaceTitle" style="color:#1556cb;margin:0">Điều phối lịch kiểm tra tại lớp</h2>
<button id="ktlRefresh" type="button" style="padding:11px 14px;border:1px solid #a8cde6;border-radius:9px">Làm mới lịch</button></div>
<div id="ktlInfo" style="font-size:13px;margin:13px 0;padding:12px;background:#eef7ff;border-radius:9px" role="status">Đang kiểm tra kết nối Backend…</div>
<div id="ktlActorInfo" style="font-size:12px;color:#164b73;padding:10px 12px;background:#f4faff;border:1px solid #d3e7f6;border-radius:9px" aria-live="polite">Đang xác minh tài khoản EDOS…</div>
<details id="ktlWindowPanel" hidden style="margin:14px 0;border:1px solid #bdd5f4;border-radius:10px;padding:14px;background:#f8fbff"><summary style="font-weight:800;color:#1556cb;cursor:pointer">THIẾT LẬP ĐỢT ĐĂNG KÝ – CUỐI HỌC KỲ I</summary>
<p id="ktlWindowState" role="status"></p><div class="ktl-window-grid"><section class="ktl-date-block"><strong>01. MỞ ĐĂNG KÝ</strong><div class="ktl-date-fields"><label>Ngày mở <input id="ktlWindowStart" type="text" inputmode="numeric" maxlength="10" placeholder="dd/mm/yyyy" autocomplete="off"></label><label>Giờ mở <input id="ktlWindowStartTime" type="text" inputmode="numeric" maxlength="5" placeholder="HH:mm" autocomplete="off"></label></div></section><section class="ktl-date-block"><strong>02. HẾT HẠN ĐĂNG KÝ</strong><div class="ktl-date-fields"><label>Ngày hết hạn <input id="ktlWindowEnd" type="text" inputmode="numeric" maxlength="10" placeholder="dd/mm/yyyy" autocomplete="off"></label><label>Giờ hết hạn <input id="ktlWindowEndTime" type="text" inputmode="numeric" maxlength="5" placeholder="HH:mm" autocomplete="off"></label></div></section></div><p class="ktl-window-help">Định dạng ngày dd/mm/yyyy; giờ 24 giờ (HH:mm), múi giờ Việt Nam.</p>
<label style="display:block;margin:10px 0"><input id="ktlWindowEdit" type="checkbox"> Cho phép điều chỉnh trong thời hạn</label><label style="display:block;margin:10px 0"><input id="ktlWindowClosed" type="checkbox"> Đóng đăng ký thủ công</label><p style="font-size:13px">Hết hạn sẽ tự động khóa ghi dữ liệu trên backend. Thời hạn đăng ký không phải thời gian tổ chức kiểm tra.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" id="ktlWindowSave" style="padding:10px">Lưu thiết lập</button><button type="button" id="ktlWindowPublish" style="padding:10px">Lưu và phát hành thông báo</button></div></details>
<section id="ktlEditRequests" hidden style="margin:14px 0;padding:14px;background:#fff9ed;border:1px solid #e9d9aa;border-radius:10px"><strong>ĐỀ NGHỊ SỬA LỊCH ĐANG CHỜ XỬ LÝ</strong><div id="ktlEditList"></div></section>
<div id="ktlInboxPanel" style="margin:12px 0;padding:12px;background:#f3f9ff;border:1px solid #c4deef;border-radius:10px" hidden>
<strong>Thông báo KT01 gửi đến tài khoản</strong>
<div id="ktlInboxList" style="margin-top:7px;font-size:13px"></div></div>
<div id="ktlTeamArea" hidden>
 <h3 style="color:#13547f">TTCM – Xác nhận lịch của tổ</h3>
 <div id="ktlPccmReview" style="padding:11px 12px;border-radius:9px;background:#fff9eb;border:1px solid #e9d9aa;margin:9px 0;font-size:12px" aria-live="polite">Đang đối chiếu PCCM...</div>
 <label style="display:block;margin:9px 0">Xác nhận đã rà soát đủ giáo viên, lớp, môn phải đăng ký
 <input id="ktlComplete" type="checkbox"> <b>Đã đối chiếu phân công chuyên môn và xác nhận lịch tổ đầy đủ</b></label>
 <label style="display:block;margin:9px 0">Căn cứ rà soát / trường hợp không phải đăng ký
 <textarea id="ktlCompleteNote" style="display:block;width:100%;min-height:65px;border:1px solid #c1d8e9;border-radius:9px;padding:9px" placeholder="Đã rà soát các lớp/môn theo phân công; các trường hợp không đăng ký..."></textarea></label>
 <button type="button" id="ktlSubmit" style="padding:10px 14px;border-radius:9px">Xác nhận lịch tổ – Gửi BGH</button><p id="ktlSubmitStatus" role="status" aria-live="polite" style="margin:10px 0;font-weight:700;white-space:pre-wrap"></p>
 </div>
<div id="ktlBatchArea"><h3 style="color:#13547f">Hồ sơ lịch trình BGH</h3><div id="ktlBatches">Chưa tải danh sách.</div></div>
<h3 id="ktlRecordsTitle" style="color:#13547f">Lịch kiểm tra của giáo viên</h3>
<div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:12px" id="ktlTable"><thead><tr>
<th>Giáo viên</th><th>Tổ</th><th>Lớp</th><th>Môn</th><th>Ngày</th><th>Buổi / Tiết</th><th>Phòng / Khu vực</th><th>Trạng thái</th></tr></thead><tbody></tbody></table></div>
<div id="ktlDecision" hidden style="margin-top:18px;padding:14px;border:1px solid #b9d7e8;border-radius:10px">
<strong id="ktlSelectedTitle"></strong>
<div id="ktlSelectedRecords" style="margin:11px 0;padding:12px;background:#f2f8ff;border-radius:10px;font-size:12px;line-height:1.75;max-height:320px;overflow:auto"></div>
<label style="display:block;margin:9px 0">Ý kiến BGH<textarea id="ktlComment" rows="2" style="width:100%;padding:10px;border:1px solid #bdcfe2;border-radius:9px" placeholder="Lý do khi trả lại TTCM"></textarea></label>
<div style="display:flex;gap:9px;flex-wrap:wrap">
<button type="button" id="ktlApprove" style="padding:10px 14px">Phê duyệt lịch tổ</button>
<button type="button" id="ktlReturn" style="padding:10px 14px">Trả lại TTCM</button>
</div></div>`;
const main=document.querySelector('main');
if(!main)return;
const slot=document.getElementById('kt01SchedulePane');
if(slot)slot.append(root);else main.insertBefore(root,main.firstChild?.nextSibling||null);
const $=id=>document.getElementById(id);
root.classList.toggle('ktl-window-only',windowOnly);root.classList.toggle('ktl-approval-only',approvalOnly);
if(windowOnly){$('ktlWorkspaceTitle').textContent='THIẾT LẬP THỜI HẠN ĐĂNG KÝ KIỂM TRA';const title=document.querySelector('.hva-kt-page-title');if(title)title.textContent='THIẾT LẬP THỜI HẠN ĐĂNG KÝ KIỂM TRA';const tabs=document.querySelector('.kt01-task-tabs');if(tabs)tabs.hidden=true;}
if(approvalOnly){$('ktlWorkspaceTitle').textContent='HỒ SƠ XÁC NHẬN VÀ PHÊ DUYỆT LỊCH KIỂM TRA';}
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
let records=[],batches=[],actor=null,selected='',ready=false,busy=false;
let inbox=[],pccm=null,signingVersion='',teamSnapshot='',registrationWindow=null;
function teamStatus(s,error=false){const e=$('ktlSubmitStatus');e.textContent=s;e.style.color=error?'#B42332':'#176146';status(s,error);}
const statusText={WAIT_TTCM:'Chờ TTCM',WAIT_BGH:'Chờ BGH',APPROVED:'Đã phê duyệt',RETURNED:'BGH trả lại'};
function status(s,error=false){const e=$('ktlInfo');e.textContent=s;e.style.background=error?'#fff1eb':'#eef7ff';e.style.color=error?'#a93231':'#0b5686';}
function auth(){
 const a=window.HVAPersonnel?.ensureAuth?.();
 if(!a?.getSessionState?.().validLocal)throw Error('Phiên EDOS không hợp lệ; vui lòng đăng nhập lại tại Trang chủ.');
 return a.withAuthBody({}).sessionToken;
}
function jsonpRead(action,token){
 return new Promise((resolve,reject)=>{
 const cb='ktlCallback'+Date.now()+'_'+Math.floor(Math.random()*999999),url=new URL(API);
 url.searchParams.set('action',action);url.searchParams.set('sessionToken',token);url.searchParams.set('callback',cb);
 const script=document.createElement('script');let timer,done=false;
 const finish=()=>{clearTimeout(timer);script.remove();try{delete window[cb]}catch(_){}};
 const fail=msg=>{if(done)return;done=true;finish();reject(Object.assign(Error(msg),{transport:true}));};
 window[cb]=d=>{if(done)return;done=true;finish();d?.ok&&d?.success?resolve(d):reject(Error(d?.message||'Backend thiếu tuyến '+action));};
 script.onerror=()=>fail('Không tải được JSONP KT01.');
 script.onload=()=>{if(!done)setTimeout(()=>fail('Backend không trả callback JSONP.'),300);};
 timer=setTimeout(()=>fail('Backend KT01 không phản hồi JSONP.'),16000);
 script.src=url.toString();document.head.appendChild(script);
 });
}
async function jsonp(action){
 const token=auth();
 try{return await jsonpRead(action,token);}catch(first){
  if(!first.transport)throw first;
  if(auth()!==token)throw Error('Phiên EDOS đã thay đổi; vui lòng tải lại.');
  const url=new URL(API);url.searchParams.set('action',action);url.searchParams.set('sessionToken',token);
  const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),15000);
  try{
   let response;try{response=await fetch(url.toString(),{method:'GET',cache:'no-store',signal:ac.signal});}
   catch(_){throw Error(first.message+' Kênh GET dự phòng cũng không kết nối được. Kiểm tra mạng hoặc Web App Apps Script.');}
   if(!response.ok)throw Error('Backend KT01 trả HTTP '+response.status+'.');
   let d;try{d=await response.json();}catch(_){throw Error('Backend KT01 không trả JSON hợp lệ. Kiểm tra phiên bản Web App.');}
   if(auth()!==token)throw Error('Phiên EDOS đã thay đổi; vui lòng tải lại.');
   if(!d?.ok||!d?.success)throw Error(d?.message||'Backend chưa xác nhận '+action);
   return d;
  }finally{clearTimeout(timer);}
 }
}
async function post(action,payload){
 const sessionToken=auth(),ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),120000);
 try{const r=await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action,sessionToken,...payload}),signal:ctrl.signal});
 if(!r.ok)throw Object.assign(Error('Backend HTTP '+r.status),{uncertain:true});
 const d=await r.json();if(auth()!==sessionToken)throw Object.assign(Error('Phiên đã thay đổi.'),{uncertain:true});if(!d?.success||!d?.ok)throw Object.assign(Error(d?.message||'Backend chưa xác nhận.'),{serverRejected:true});
 return d;
 }catch(e){if(e.serverRejected)throw e;throw Object.assign(Error(e.name==='AbortError'?'Máy chủ chưa phản hồi sau 120 giây.':e.message),{uncertain:true});}finally{clearTimeout(timer);}
}
function signingDialog(snapshot,rows,title,note){
 return new Promise((resolve,reject)=>{
 if(signingVersion!=='KT01_SIGN_R1'||!snapshot||!rows.length){reject(Error('Cần cập nhật module 35 mới và tải lại hồ sơ trước khi ký.'));return;}
 const owner=actor.username,token=auth(),dlg=document.createElement('dialog');dlg.className='ktl-sign-dialog';dlg.setAttribute('aria-labelledby','ktl-sign-title');
 const add=(tag,t,parent=dlg)=>{const e=document.createElement(tag);if(t)e.textContent=t;parent.append(e);return e};
 const isApproval=title.startsWith('BGH');const head=add('header','');head.className='ktl-sign-head';const h=add('h2',isApproval?'Phê duyệt lịch kiểm tra':'Xác nhận lịch kiểm tra',head);h.id='ktl-sign-title';add('p',String(rows[0]?.team||actor.team||'')+' · '+rows.length+' lịch',head);const content=add('div','');content.className='ktl-sign-body';const info=add('section','',content);info.className='ktl-sign-info';add('strong',actor.name||owner,info);add('p',note?'Ý kiến: '+note:'Không có ý kiến bổ sung.',info);
 const review=add('details','',content);review.className='ktl-sign-review';add('summary','Xem danh sách '+rows.length+' lịch',review);const preview=add('div','',review);preview.className='ktl-sign-list';rows.forEach(x=>{const row=add('div','',preview);row.className='ktl-sign-record';add('strong',x.className+' · '+x.subject,row);add('small',x.teacher,row);add('small',viDate(x.date)+' · '+x.session+' · Tiết '+x.start+(x.end!==x.start?'–'+x.end:'')+' · '+x.room,row);});
 const methodLabel=add('label','Hình thức ký',content);methodLabel.className='ktl-sign-field';const method=add('select','',methodLabel);method.add(new Option('Chọn hình thức ký',''));method.add(new Option('Ký tay – chờ bản giấy','PAPER'));method.add(new Option('Ký điện tử nội bộ – như DTHT','ELECTRONIC'));
 const box=add('section','',content);box.hidden=true;box.className='ktl-sign-electronic';
 add('p','1. Xác thực CCCD chính chủ',box).className='ktl-sign-step';add('small','Không lưu CCCD hoặc ảnh chữ ký vào Sheet. Xác nhận nội bộ, không phải chữ ký số CA.',box);
 const cccd=add('input','',box);cccd.type='password';cccd.inputMode='numeric';cccd.maxLength=12;cccd.autocomplete='off';cccd.placeholder='CCCD 12 chữ số';cccd.setAttribute('aria-label','CCCD chính chủ');
 const verify=add('button','Xác thực CCCD',box);verify.type='button';const fileLabel=add('label','Bước 2: Chọn ảnh chữ ký của chính mình (bắt buộc)',box);fileLabel.style.cssText='display:block;margin:12px 0 5px;font-weight:800;color:#1556cb';const file=add('input','',fileLabel);file.style.cssText='display:block;width:100%;margin-top:6px';file.type='file';file.accept='image/png,image/jpeg,image/webp';file.setAttribute('aria-label','Ảnh chữ ký chính chủ');
 const img=add('img','',box);img.hidden=true;img.alt='Ảnh chữ ký xem trước';img.style.cssText='max-width:180px;max-height:80px;object-fit:contain';
 const msg=add('p','',box);msg.setAttribute('role','status');
 const lab=add('label','',content),ck=add('input','',lab);lab.className='ktl-sign-check';ck.type='checkbox';add('span','Tôi đã rà soát và xác nhận nội dung hồ sơ.',lab);
 const foot=add('footer','');foot.className='ktl-sign-footer';const submit=add('button',isApproval?'Xác nhận phê duyệt':'Xác nhận và gửi',foot);submit.type='button';submit.className='ktl-sign-primary';
 const requirements=add('p','',foot);requirements.setAttribute('role','status');requirements.setAttribute('aria-live','polite');requirements.className='ktl-sign-requirements';submit.setAttribute('aria-describedby','ktl-sign-requirements');requirements.id='ktl-sign-requirements';foot.prepend(requirements);const cancel=add('button','Quay lại',foot);cancel.type='button';cancel.className='ktl-sign-secondary';
 let verificationToken='',image='',generation=0,finished=false;
 function sync(){const missing=[];if(!method.value)missing.push('chọn hình thức ký');if(method.value==='ELECTRONIC'){if(!verificationToken)missing.push('xác thực CCCD');if(!image)missing.push('chọn ảnh chữ ký');}if(!ck.checked)missing.push('tích xác nhận');submit.disabled=missing.length>0;submit.style.opacity=submit.disabled?'.6':'1';requirements.style.color=missing.length?'#B42332':'#176146';requirements.textContent=missing.length?'Còn thiếu: '+missing.join(' · ')+'.':'Đã đủ điều kiện xác nhận.';}
 function clear(){generation++;verificationToken='';image='';cccd.value='';file.value='';img.removeAttribute('src');img.hidden=true;ck.checked=false;msg.textContent='';sync()}
 method.onchange=()=>{clear();box.hidden=method.value!=='ELECTRONIC'};
 cccd.oninput=()=>{generation++;verificationToken='';ck.checked=false;sync()};
 verify.onclick=async()=>{const n=++generation,entered=cccd.value.trim();if(!/^\d{12}$/.test(entered)){msg.textContent='Nhập đúng 12 chữ số.';return;}cccd.value='';verificationToken='';ck.checked=false;sync();verify.disabled=true;msg.textContent='Đang xác thực…';try{const d=await post('nvsA11VerifySigner',{username:owner,cccd:entered});if(finished||n!==generation||auth()!==token)return;if(!d.verificationToken)throw Error('Thiếu mã xác minh.');verificationToken=String(d.verificationToken);msg.textContent='Xác thực thành công; mã có hiệu lực ngắn hạn.';}catch(e){if(!finished&&n===generation)msg.textContent='Chưa xác thực được CCCD.';}finally{verify.disabled=false;sync()}};
 file.onchange=()=>{const f=file.files?.[0];image='';img.hidden=true;ck.checked=false;sync();if(!f)return;if(f.size>1000000||!['image/png','image/jpeg','image/webp'].includes(f.type)){msg.textContent='Ảnh PNG/JPEG/WebP tối đa 1 MB.';return;}const reader=new FileReader();reader.onload=()=>{if(finished||file.files?.[0]!==f||method.value!=='ELECTRONIC')return;image=String(reader.result);img.src=image;img.hidden=false;sync()};reader.onerror=()=>{if(finished||file.files?.[0]!==f)return;image='';img.hidden=true;msg.textContent='Không đọc được ảnh chữ ký. Vui lòng chọn lại tệp.';sync();};reader.readAsDataURL(f)};
 ck.onchange=sync;cancel.onclick=()=>dlg.close();dlg.addEventListener('close',()=>{finished=true;clear();dlg.remove();resolve(null)});
 submit.onclick=()=>{if(submit.disabled)return;try{if(auth()!==token||actor?.username!==owner)throw Error('Phiên đã thay đổi.');const s={version:'KT01_SIGN_R1',snapshot,method:method.value,confirmed:true};if(method.value==='ELECTRONIC')Object.assign(s,{verificationToken,signerVerified:true,signed:true,chuKyBase64:image});finished=true;clear();dlg.remove();resolve(s);}catch(e){finished=true;clear();dlg.remove();reject(e)}};
 document.body.append(dlg);sync();try{dlg.showModal();}catch(e){finished=true;clear();dlg.remove();reject(e);}
 });
}
function formatVN(t){
 if(!t)return '';
 const d=new Date(t);return Number.isFinite(d.getTime())?
 d.toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',year:'numeric'}):String(t);
}
function approvalLabel(x){
 if(x.status==='APPROVED')return '✓ Đã được TTCM '+esc(x.chiefName||x.chief||'')+' xác nhận và BGH '+esc(x.approverName||x.approver||'')+' phê duyệt.';
 if(x.status==='WAIT_BGH')return '✓ Đã được TTCM '+esc(x.chiefName||x.chief||'')+' xác nhận, chờ BGH phê duyệt.';
 return esc(statusText[x.status]||x.status);
}
const ktExportHost=document.createElement('div');$('ktlTable').parentElement.insertAdjacentElement('beforebegin',ktExportHost);ktExportHost.hidden=true;
window.HVAKTExport?.mount(ktExportHost,{kind:'management',load:()=>jsonp('ktScheduleList')});
function localDateTime(s){if(!s)return '';const d=new Date(s);if(!Number.isFinite(d.getTime()))return '';return new Date(d.getTime()+7*3600000).toISOString().slice(0,16);}
function viDate(iso){const m=String(iso||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?m[3]+'/'+m[2]+'/'+m[1]:'—';}
function windowInput(date,time){const m=String(date||'').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/),t=String(time||'').trim().match(/^([01]\d|2[0-3]):([0-5]\d)$/);if(!m||!t)throw Error('Nhập đúng ngày dd/mm/yyyy và giờ HH:mm (24 giờ).');const iso=m[3]+'-'+m[2]+'-'+m[1],d=new Date(iso+'T00:00:00Z');if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==iso)throw Error('Ngày không hợp lệ.');return iso+'T'+t[0];}
// Keep visible fields in Vietnamese format; the pickers write to the same validated fields.
function attachWindowPicker(id,isTime){
 const field=$(id),wrap=document.createElement('div');wrap.className='ktl-picker-wrap';field.before(wrap);wrap.append(field);
 const b=document.createElement('button');b.type='button';b.className='ktl-picker-button';b.setAttribute('aria-label',isTime?'Chọn giờ':'Chọn ngày');b.title=isTime?'Chọn giờ':'Chọn ngày';
 const icon=document.createElement('i');icon.className=isTime?'bi bi-clock':'bi bi-calendar3';icon.setAttribute('aria-hidden','true');b.append(icon);wrap.append(b);
 b.onclick=()=>{if(document.getElementById('ktlPickerDialog')?.open)return;const d=document.createElement('dialog');d.id='ktlPickerDialog';d.className='ktl-picker-dialog';const head=document.createElement('h3');head.textContent=isTime?'CHỌN GIỜ (24 GIỜ)':'CHỌN NGÀY';d.append(head);
 const body=document.createElement('div');body.className='ktl-picker-body';d.append(body);const actions=document.createElement('div');actions.className='ktl-picker-actions';
 const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Quay lại';cancel.onclick=()=>d.close();const ok=document.createElement('button');ok.type='button';ok.textContent='Chọn';ok.className='ktl-picker-ok';actions.append(cancel,ok);d.append(actions);
 if(isTime){const [hh,mm]=/^([01]\d|2[0-3]):[0-5]\d$/.test(field.value)?field.value.split(':'):['17','00'];const select=(max,value,label)=>{const l=document.createElement('label');l.textContent=label;const s=document.createElement('select');for(let n=0;n<=max;n++){const v=String(n).padStart(2,'0');s.add(new Option(v,v));}s.value=value;l.append(s);body.append(l);return s;};body.classList.add('ktl-time-options');const h=select(23,hh,'Giờ'),m=select(59,mm,'Phút');ok.onclick=()=>{field.value=h.value+':'+m.value;field.dispatchEvent(new Event('change',{bubbles:true}));d.close();};}
 else{let date;try{const v=windowInput(field.value,'00:00');date=new Date(v.slice(0,10)+'T00:00:00Z');}catch(_){date=new Date(Date.now()+7*3600000);date=new Date(date.toISOString().slice(0,10)+'T00:00:00Z');}let year=date.getUTCFullYear(),month=date.getUTCMonth(),selected=date.toISOString().slice(0,10);const nav=document.createElement('div');nav.className='ktl-calendar-nav';const prev=document.createElement('button'),next=document.createElement('button'),title=document.createElement('strong');prev.type=next.type='button';prev.textContent='‹';next.textContent='›';prev.setAttribute('aria-label','Tháng trước');next.setAttribute('aria-label','Tháng sau');nav.append(prev,title,next);body.append(nav);const grid=document.createElement('div');grid.className='ktl-calendar-grid';body.append(grid);function draw(){title.textContent='Tháng '+(month+1)+' / '+year;grid.replaceChildren();for(const t of ['T2','T3','T4','T5','T6','T7','CN']){const s=document.createElement('strong');s.textContent=t;grid.append(s);}const first=new Date(Date.UTC(year,month,1)),offset=(first.getUTCDay()+6)%7,count=new Date(Date.UTC(year,month+1,0)).getUTCDate();for(let i=0;i<offset;i++)grid.append(document.createElement('span'));for(let n=1;n<=count;n++){const iso=new Date(Date.UTC(year,month,n)).toISOString().slice(0,10),cell=document.createElement('button');cell.type='button';cell.textContent=n;cell.setAttribute('aria-label',viDate(iso));cell.setAttribute('aria-pressed',String(iso===selected));cell.onclick=()=>{selected=iso;draw();};grid.append(cell);}}function step(delta){const v=new Date(Date.UTC(year,month+delta,1));year=v.getUTCFullYear();month=v.getUTCMonth();draw();}prev.onclick=()=>step(-1);next.onclick=()=>step(1);ok.onclick=()=>{field.value=viDate(selected);field.dispatchEvent(new Event('change',{bubbles:true}));d.close();};draw();}
 d.addEventListener('close',()=>{d.remove();b.focus();},{once:true});document.body.append(d);d.showModal();};
}
for(const id of ['ktlWindowStart','ktlWindowEnd']){attachWindowPicker(id,false);attachWindowPicker(id+'Time',true);}
function setWindowFields(prefix,value){const v=localDateTime(value);$(prefix).value=v?viDate(v):'';$(prefix+'Time').value=v?v.slice(11,16):'';}
function paintWindow(){
 const w=registrationWindow;const pane=$('ktlWindowPanel');pane.hidden=!actor?.bgh||!windowOnly;if(!actor?.bgh||!windowOnly)return;
 pane.open=true;
 const supported=w?.version==='KT01_WINDOW_R1';
 $('ktlWindowState').textContent=supported?({UNCONFIGURED:'Chưa thiết lập. Chưa mở đăng ký.',OPEN:'ĐANG MỞ ĐĂNG KÝ',SCHEDULED:'Chưa đến giờ mở',CLOSED:'Đã đóng thủ công',EXPIRED:'Đã hết hạn'}[w.status]||w.status):'Cần cập nhật module 35 mới.';
 setWindowFields('ktlWindowStart',w?.opensAt);setWindowFields('ktlWindowEnd',w?.closesAt);$('ktlWindowEdit').checked=w?.allowEdit===true;$('ktlWindowClosed').checked=w?.closed===true;
 $('ktlWindowSave').disabled=!supported;$('ktlWindowPublish').disabled=!supported;
}
function managerConfirm(title,body){return new Promise(resolve=>{const d=document.createElement('dialog');d.style.cssText='width:min(480px,92vw);padding:20px;border:1px solid #bdd5f4;border-radius:12px';const h=document.createElement('h3');h.style.color='#1556cb';h.textContent=title;const p=document.createElement('p');p.textContent=body;const cancel=document.createElement('button'),ok=document.createElement('button');cancel.textContent='Quay lại';ok.textContent='Xác nhận';let yes=false;cancel.onclick=()=>d.close();ok.onclick=()=>{yes=true;d.close();};d.append(h,p,cancel,ok);d.addEventListener('close',()=>{d.remove();resolve(yes)},{once:true});document.body.append(d);d.showModal();cancel.focus();});}
async function saveWindow(publish){if(!ready||busy||!actor?.bgh||registrationWindow?.version!=='KT01_WINDOW_R1')return;let a,b;try{a=windowInput($('ktlWindowStart').value,$('ktlWindowStartTime').value);b=windowInput($('ktlWindowEnd').value,$('ktlWindowEndTime').value);if(a>=b)throw Error('Hạn cuối phải sau giờ mở đăng ký.');}catch(e){status(e.message,true);return;}const w={expectedRevision:registrationWindow.revision,opensAt:a+'+07:00',closesAt:b+'+07:00',allowEdit:$('ktlWindowEdit').checked,closed:$('ktlWindowClosed').checked,publish};busy=true;try{if(!await managerConfirm(publish?'PHÁT HÀNH THÔNG BÁO KT01':'LƯU THỜI HẠN KT01',viDate(a)+' '+a.slice(11,16)+' – '+viDate(b)+' '+b.slice(11,16)+' (giờ Việt Nam). '+(publish?'Gửi thông báo đến GV có môn kiểm tra tại lớp theo TKB.':'Chỉ lưu cấu hình.')))return;const d=await post('ktScheduleSave',{view:'configureWindow',window:w});await load();status(d.message+(publish?' · '+d.recipients+' tài khoản.':''));}catch(e){status('Chưa xác nhận thiết lập: '+e.message,true);}finally{busy=false;}}
function paintEditRequests(){const rows=records.filter(x=>x.status==='WAIT_TTCM'&&x.editRequest?.status==='PENDING');$('ktlEditRequests').hidden=!(actor?.chief||actor?.bgh)||!rows.length;$('ktlEditList').innerHTML=rows.map(x=>'<div style="padding:10px;border-bottom:1px solid #ddd"><b>'+esc(x.teacher)+' · '+esc(x.className)+' – '+esc(x.subject)+'</b><p>'+esc(x.editRequest.reason)+'</p><button type="button" data-edit-grant="'+esc(x.id)+'" data-decision="GRANT">Cho phép sửa</button> <button type="button" data-edit-grant="'+esc(x.id)+'" data-decision="DENY">Từ chối</button></div>').join('');}
function render(){
 paintWindow();paintEditRequests();if(windowOnly){$('ktlEditRequests').hidden=true;$('ktlInboxPanel').hidden=true;$('ktlTeamArea').hidden=true;$('ktlBatchArea').hidden=true;$('ktlRecordsTitle').hidden=true;$('ktlTable').parentElement.hidden=true;ktExportHost.hidden=true;$('ktlDecision').hidden=true;const name=$('kt01IdentityName'),role=$('kt01IdentityRole');if(name)name.textContent=actor?.name||'Chưa xác minh';if(role)role.textContent=actor?.team||'';if(actor&&!actor.bgh)status('Chỉ BGH được thiết lập thời hạn.',true);return;}
 ktExportHost.hidden=!ready||!(actor?.chief===true||actor?.bgh===true);
 $('ktlTeamArea').hidden=!actor?.chief;
 const identity=$('ktlActorInfo');
 identity.textContent=actor
  ?'Tài khoản EDOS: '+(actor.name||actor.username)+' · '+(actor.team||'Chưa rõ tổ')+' · Quyền: '+([actor.chief?'TTCM':'',actor.bgh?'BGH':''].filter(Boolean).join(', ')||'Giáo viên')
  :'Chưa xác minh được tài khoản EDOS.';
 if(actor){const name=$('kt01IdentityName'),role=$('kt01IdentityRole');if(name)name.textContent=actor.name||actor.username||'Tài khoản EDOS';if(role)role.textContent=[actor.team,actor.bgh?'BGH':actor.chief?'TTCM':'Giáo viên'].filter(Boolean).join(' · ');}

 const noticePanel=$('ktlInboxPanel'),noticeList=$('ktlInboxList');
 noticePanel.hidden=!inbox.length;
 noticeList.innerHTML=inbox.map(n=>'<div style="padding:8px 0;border-bottom:1px solid #d9e7f2">'+
  '<b>'+esc(n.title)+'</b> '+(n.read?'':'<span style="color:#ac4a11;font-weight:700">• Chưa đọc</span>')+
  '<div>'+esc(n.content)+'</div><small>'+esc(formatVN(n.createdAt))+'</small>'+
  (n.read?'':' <button type="button" data-ktl-read="'+esc(n.id)+'" class="secondary" style="font-size:11px;padding:4px 9px">Đã đọc</button>')+
  '</div>').join('');
 const reviewBox=$('ktlPccmReview'),submitBtn=$('ktlSubmit');
 if(actor?.chief){
  const sent=batches.find(x=>x.team===actor.team&&['WAIT_BGH','APPROVED'].includes(x.status));
  const ok=!!pccm?.ready&&records.some(x=>x.team===actor.team&&x.status==='WAIT_TTCM');
  submitBtn.disabled=!ok||busy;
  if(ok&&sent){$('ktlSubmitStatus').textContent='Có hồ sơ bổ sung đủ điều kiện trình BGH; giữ nguyên hồ sơ trước.';$('ktlSubmitStatus').style.color='#176146';}else if(sent){$('ktlSubmitStatus').textContent='Đã gửi BGH · Mã hồ sơ: '+sent.id+' · '+(sent.status==='APPROVED'?'Đã phê duyệt':'Chờ BGH')+' · '+formatVN(sent.submittedAt);$('ktlSubmitStatus').style.color='#176146';}
  submitBtn.title=ok?'Đã đối chiếu đầy đủ danh mục PCCM':'Cần hoàn tất danh mục PCCM và đủ đăng ký mới được gửi BGH';
  reviewBox.style.background=ok?'#effaf0':'#fff9eb';
  reviewBox.textContent=!pccm?'Chưa tải được kết quả đối chiếu PCCM.':
   'PCCM: '+pccm.submitted+'/'+pccm.total+' lớp–môn đã gửi. '+
   (ok?'Đủ điều kiện để TTCM xác nhận và trình BGH.':
     'CHƯA ĐỦ: '+(pccm.missing||[]).slice(0,12).join('; ')+
     (pccm.errors||[]).join('; '));
 }
 const tbody=$('ktlTable').querySelector('tbody');
 const visible=records.slice().sort((a,b)=>String(a.date+a.session+a.className).localeCompare(String(b.date+b.session+b.className)));
 tbody.innerHTML=visible.map(x=>`<tr style="border-top:1px solid #dae8f1"><td style="padding:8px">${esc(x.teacher)}</td><td style="padding:8px">${esc(x.team)}</td><td style="padding:8px">${esc(x.className)}</td>
 <td style="padding:8px">${esc(x.subject)}</td><td style="padding:8px">${esc(viDate(x.date))}</td><td style="padding:8px">${esc(x.session)} · ${esc(x.start)}–${esc(x.end)}</td>
 <td style="padding:8px">${esc(x.room||'Chưa có phòng')}</td>
 <td style="padding:8px">${esc(statusText[x.status]||x.status)}</td></tr>`).join('');
 if(!visible.length)tbody.innerHTML='<tr><td colspan="8" style="padding:12px">Chưa có lịch đăng ký trong phạm vi được xem.</td></tr>';
 $('ktlBatches').innerHTML=batches.map(x=>`<div style="margin:7px 0;padding:10px;border:1px solid #d2e4ef;border-radius:10px">
 <b>${esc(x.team)}</b> · ${esc(x.count)} lịch
 <small style="display:block;color:#176146;font-weight:700;line-height:1.7">${approvalLabel(x)}</small>
 <small style="display:block;color:#54738b;line-height:1.6">Xác nhận: ${esc(formatVN(x.submittedAt))}${x.decidedAt?' · Quyết định BGH: '+esc(formatVN(x.decidedAt)):''}${x.comment?' · Ý kiến BGH: '+esc(x.comment):''}</small><small style="display:block;color:#1556cb">${[x.chiefProof,x.approvalProof].filter(Boolean).map(p=>esc(p.name)+' · '+esc(p.status==='CHO_KY_TAY'?'Chờ ký tay':'Xác nhận điện tử nội bộ')+' · '+esc(formatVN(p.at))).join(' | ')||'Chưa có bằng chứng ký theo chuẩn mới'}</small>
 ${actor?.bgh&&x.status==='WAIT_BGH'?'<button type="button" data-batch="'+esc(x.id)+'" style="margin-top:7px;padding:8px 12px">Xem và duyệt</button>':''}
 </div>`).join('')||'Chưa có tổ trình lịch.';
}
async function load(){
 ready=false;ktExportHost.hidden=true;status(windowOnly?'Đang tải cấu hình thời hạn – Thầy/cô vui lòng không thao tác!':'Đang đọc lịch đăng ký chung và hồ sơ các tổ...');
 try{
 const [r,b]=windowOnly?[await jsonp('ktScheduleList'),{}]:await Promise.all([jsonp('ktScheduleList'),jsonp('ktScheduleBatches')]);
 actor=r.actor;records=r.items||[];batches=b.batches||[];inbox=r.inbox||[];pccm=r.pccm||null;registrationWindow=r.window||null;signingVersion=r.signingVersion===b.signingVersion?r.signingVersion:'';teamSnapshot=r.teamSnapshot||'';ready=true;
 render();if(windowOnly){status(actor?.bgh?'Đã tải cấu hình thời hạn.':'Chỉ BGH được thiết lập thời hạn.',!actor?.bgh);return;}status(records.length+' lịch · '+batches.filter(x=>x.status==='WAIT_BGH').length+' chờ BGH · '+batches.filter(x=>x.status==='APPROVED').length+' đã duyệt');
 }catch(e){actor=null;records=[];batches=[];inbox=[];pccm=null;registrationWindow=null;render();status('KT01 chưa kết nối quy trình lịch: '+e.message,true);}
}
$('ktlRefresh').addEventListener('click',load);
$('ktlWindowSave').onclick=()=>void saveWindow(false);$('ktlWindowPublish').onclick=()=>void saveWindow(true);
$('ktlEditList').onclick=async e=>{const b=e.target.closest('[data-edit-grant]');if(!b||busy||!ready)return;busy=true;try{if(!await managerConfirm('XỬ LÝ ĐỀ NGHỊ',b.dataset.decision==='GRANT'?'Trả lịch về bản nháp để GV sửa và gửi lại TTCM?':'Từ chối đề nghị sửa lịch?'))return;const d=await post('ktScheduleSave',{view:'grantEdit',recordId:b.dataset.editGrant,decision:b.dataset.decision});await load();status(d.message);}catch(err){status(err.message,true);}finally{busy=false;}};

$('ktlInboxList').addEventListener('click',async e=>{
 const id=e.target.closest('[data-ktl-read]')?.dataset.ktlRead;if(!id||busy)return;
 busy=true;try{await post('ktScheduleSave',{notificationReadId:id});await load();}
 catch(err){status('Chưa đánh dấu được thông báo: '+String(err.message||err),true);}
 finally{busy=false;}
});
$('ktlSubmit').addEventListener('click',async()=>{
 if(!ready||busy)return;busy=true;const btn=$('ktlSubmit'),original=btn.textContent;btn.disabled=true;let dispatched=false,selectedRows=[];
 try{
 const note=$('ktlCompleteNote').value.trim();if(!$('ktlComplete').checked||note.length<10)throw Error('Xác nhận đã rà soát và ghi căn cứ ít nhất 10 ký tự.');
 const team=actor.team,owner=actor.username,session=auth(),snapshot=teamSnapshot;selectedRows=records.filter(x=>x.status==='WAIT_TTCM'&&x.team===team);
 teamStatus('Chọn hình thức ký, tích xác nhận và bấm Xác nhận và gửi trong hộp thoại.');
 const signing=await signingDialog(snapshot,selectedRows,'TTCM – XÁC NHẬN VÀ TRÌNH BGH',note);
 if(!signing){teamStatus('Đã đóng hộp ký. Hồ sơ chưa gửi BGH.',true);return;}
 if(auth()!==session||actor?.username!==owner||teamSnapshot!==snapshot)throw Error('Phiên hoặc hồ sơ thay đổi. Tải lại trước khi gửi.');
 dispatched=true;btn.textContent='ĐANG GỬI BGH…';teamStatus('ĐANG GỬI BGH – Thầy cô vui lòng không thao tác hoặc đóng trang.',true);
 const d=await post('ktScheduleTeamSubmit',{confirmComplete:true,completenessNote:note,signing});
 if(!d.batch?.id||d.batch.status!=='WAIT_BGH'||!d.batch.chiefProof)throw Object.assign(Error('Backend chưa trả đủ mã hồ sơ và bằng chứng xác nhận.'),{uncertain:true});
 await load();
 const hit=batches.find(x=>x.id===d.batch.id&&['WAIT_BGH','APPROVED'].includes(x.status));
 if(hit)teamStatus('ĐÃ GỬI BGH THÀNH CÔNG · Mã hồ sơ: '+hit.id+' · '+hit.count+' lịch · '+formatVN(hit.submittedAt));
 else teamStatus('Máy chủ đã trả mã hồ sơ '+d.batch.id+' nhưng chưa đối chiếu được danh sách. Không gửi lại; bấm Làm mới lịch.',true);
 }catch(e){
 if(dispatched){await load();const hit=batches.find(x=>x.team===actor?.team&&['WAIT_BGH','APPROVED'].includes(x.status)&&selectedRows.length>0&&selectedRows.every(r=>records.some(y=>y.id===r.id&&y.batchId===x.id)));if(hit){teamStatus('Đã ghi nhận hồ sơ · '+hit.id+' · '+formatVN(hit.submittedAt));}
 else teamStatus((e.serverRejected?'Máy chủ từ chối gửi: ':'CHƯA XÁC NHẬN ĐƯỢC KẾT QUẢ: ')+e.message+(e.serverRejected?'':' · Không gửi lại ngay; bấm Làm mới lịch và đối chiếu với BGH.'),true);}
 else teamStatus('Chưa gửi BGH: '+e.message,true);
 }finally{busy=false;btn.textContent=original;btn.disabled=!ready||!pccm?.ready||!records.some(x=>x.team===actor?.team&&x.status==='WAIT_TTCM');}
});
$('ktlBatches').addEventListener('click',e=>{
 const id=e.target.closest('[data-batch]')?.dataset.batch;if(!id||!actor?.bgh)return;
 selected=id;const x=batches.find(b=>b.id===id);$('ktlDecision').hidden=false;
 const selectedRows=records.filter(v=>v.batchId===id);
 $('ktlSelectedTitle').textContent='BGH xem xét lịch tổ '+(x?.team||'')+' · '+selectedRows.length+' đăng ký';
 $('ktlSelectedRecords').innerHTML=selectedRows.length
  ?'<b>Lịch thuộc đúng hồ sơ đang phê duyệt:</b>'+selectedRows.map(v=>
  '<div style="padding:7px 0;border-bottom:1px solid #d5e4ef">'+esc(v.className)+' · '+esc(v.subject)+
  ' · '+esc(String(v.date||'').split('-').reverse().join('/'))+' · '+esc(v.session)+' · Tiết '+esc(v.start)+'–'+esc(v.end)+
  ' · '+esc(v.room||'Chưa có phòng')+' · GV '+esc(v.teacher)+'</div>').join('')
  :'<span style="color:#a42731">Không có bản đăng ký thuộc hồ sơ này. Không được phê duyệt.</span>';
 $('ktlApprove').disabled=selectedRows.length===0;
 $('ktlComment').value='';
 $('ktlDecision').scrollIntoView({block:'nearest',behavior:'smooth'});
});
async function decide(decision){
 if(!ready||!actor?.bgh||!selected||busy)return;
 busy=true;
 try{
  const batchId=selected,comment=$('ktlComment').value.trim();let signing;if(decision==='APPROVED'){signing=await signingDialog(batches.find(x=>x.id===batchId)?.snapshot,records.filter(x=>x.batchId===batchId),'BGH – PHÊ DUYỆT HỒ SƠ LỊCH KIỂM TRA',comment);if(!signing)return;}const d=await post('ktScheduleDecide',{batchId,decision,comment,signing});if(decision==='APPROVED'&&!d.batch?.approvalProof)throw Error('Backend chưa trả bằng chứng xác nhận; tải lại hồ sơ để đối chiếu.');
  $('ktlDecision').hidden=true;selected='';status(d.message);await load();
 }catch(e){status('Chưa ghi quyết định: '+e.message,true);}
 finally{busy=false;}
}
$('ktlApprove').addEventListener('click',()=>decide('APPROVED'));
$('ktlReturn').addEventListener('click',()=>decide('RETURNED'));
load();
})();