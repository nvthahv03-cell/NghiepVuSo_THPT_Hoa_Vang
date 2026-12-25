(()=>{
'use strict';
const $=id=>document.getElementById(id);
const endpoint='https://script.google.com/macros/s/AKfycbzZBemNxnkqhIT2iz0CdtdFJqhlOu8LgZMzmnNjMxSGZRrz-ULuvEZb7MbKoufelWNY/exec';
const visible=new URLSearchParams(location.search).get('code')||'A.3.1';
if(!/^A\.3\.[1-4]$/.test(visible)||!window.HVA_A22_DEFS){
 $('state').textContent='Không xác định được biểu mẫu. Trở lại Nghiệp vụ để chọn lại.';$('form').hidden=true;return;
}
const code=visible.replace('A.3.','A.2.'),def=window.HVA_A22_DEFS[code],number=Number(code.at(-1)),signed=number<=2;
const text=(tag,value)=>{const n=document.createElement(tag);n.textContent=value;return n};
['Hồ sơ đợt','Bù / kiểm tra lại','Báo cáo chung','Sau kiểm tra'].forEach((name,i)=>{
 const id='A.3.'+(i+1),a=text('a',id+' · '+name);
 a.href=i===2?'./NVS_A33.html':'?code='+id;if(id===visible)a.setAttribute('aria-current','page');
 $('tabs').append(a);
});
if(number===3&&new URLSearchParams(location.search).get('general')!=='1'){
 location.replace('./NVS_A33.html');return;
}
$('links').hidden=number!==1;
$('legacy').href='./NVS_BieuMau_NghiepVu.html?code='+code;
$('heading').textContent=document.title=visible+' · '+def.title;
$('purpose').textContent=def.purpose;
$('topic').textContent='2. '+['Thành phần hồ sơ','Thông tin đợt bổ sung','Tình hình kiểm tra','Kết quả và hướng xử lý'][number-1];
$('title').value=def.title;
const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));
const yr=+parts.year-(+parts.month<8?1:0);
$('schoolYear').value=yr+'–'+(yr+1);$('date').value=[parts.year,parts.month,parts.day].join('-');
$('methodBox').hidden=!signed;$('method').required=signed;
for(const spec of def.fields){
 const label=text('label',spec.label);
 if(spec.required)label.append(text('b',' *'));
 const input=document.createElement(['textarea','select'].includes(spec.type)?spec.type:'input');
 input.id='exam_'+spec.key;input.required=spec.required;
 if(spec.type==='select'){input.add(new Option('Chọn nội dung',''));for(const option of spec.options)input.add(new Option(option,option))}
 else if(spec.type==='textarea'){input.maxLength=8000;label.className='wide'}
 else {input.type=spec.type;if(spec.type==='number'){input.min=0;input.max=1000000;input.step=1}else input.maxLength=350}
 label.append(input);$('fields').append(label);
}
const base=['title','date','schoolYear','subject','content','result','evidence'];
const value=id=>$(id).value.trim();
let actor=null,busy=false,readyToken='',snapshot='',requestId='',sent=false,dirty=false,checking=false;
function session(){
 for(const key of ['localStorage','sessionStorage'])try{
  const st=window[key],v=st.getItem('hvaSessionExpiresAt'),n=Number(v),expires=n?(n<1e12?n*1000:n):Date.parse(v);
  if(expires>Date.now()&&st.getItem('hvaSessionToken'))return st.getItem('hvaSessionToken');
 }catch{}
 return '';
}
const ready=()=>!!actor&&!!readyToken&&session()===readyToken;
function packet(){
 return {code,owner:actor?.username||'',method:signed?value('method'):'REPORT',...Object.fromEntries(base.map(k=>[k,value(k)])),extras:Object.fromEntries(def.fields.map(f=>[f.key,value('exam_'+f.key)]))};
}
async function api(action,token,document){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),45000);
 try{
  const res=await fetch(endpoint,{method:'POST',credentials:'omit',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action,sessionToken:token,document}),signal:ctrl.signal});
  if(!res.ok)throw Error();
  const d=await res.json();
  if(d.success!==true||d.version!=='EDOS-EXAM-1'||!(d.bghCount>0&&d.ccCount>0)||token!==session())throw Error();
  return d;
 }finally{clearTimeout(timer)}
}
function showHistory(rows){
 const box=$('history');box.replaceChildren();
 for(const r of rows.filter(a=>a.code===code))box.append(text('p',[r.title,r.recordId,r.status,new Date(r.createdAt).toLocaleDateString('vi-VN')].join(' · ')));
 if(!box.childElementCount)box.textContent='Không có hồ sơ mục này trong danh sách gần đây.';
}
async function connect(){
 if(busy||checking)return;
 checking=true;$('retry').disabled=true;readyToken='';$('state').className='';$('send').disabled=true;
 $('state').textContent='Đang kiểm tra nơi nhận…';$('identity').textContent='';$('targets').textContent='';$('history').textContent='Chưa tải danh sách.';
 const token=session();
 try{
  if(!token)throw Error();
  const d=await api('nvsExamContext',token);
  if(!d.actor?.username||!d.actor.name||!d.actor.team||!Array.isArray(d.history))throw Error();
  if(actor&&actor.username!==d.actor.username){dirty=false;location.reload();return}
  actor=d.actor;readyToken=token;
  $('identity').textContent=actor.name+' · '+actor.team;
  $('targets').textContent='Nơi nhận theo phân quyền EDOS • BGH '+d.bghCount+' • Đồng nhận '+d.ccCount;
  $('state').className='ready';$('state').textContent='Đã xác nhận người nộp và nơi nhận. Chỉ ghi nhận sau khi EDOS trả mã hồ sơ.';
  showHistory(d.history);
 }catch{
  $('state').textContent=(token?'Chưa xác nhận được tuyến nhận A.3. Kiểm tra kết nối hoặc dùng biểu mẫu trước đây.':'Vui lòng đăng nhập EDOS để gửi hồ sơ.')+' Có thể xem trước và tải bản nháp.';
 }finally{checking=false;$('retry').disabled=false}
}
$('retry').onclick=()=>connect().then(update);
function update(){
 const dept=$('exam_nguonDe')?.value==='Sở GD&ĐT';
 $('files').hidden=dept;$('department').hidden=!dept;$('preview').disabled=dept||sent;
 $('preview').textContent=sent?'Đã tiếp nhận':ready()?'Xem trước và gửi':'Xem trước';
}
function changed(){
 dirty=true;sent=false;$('receipt').hidden=true;$('message').textContent='';
 for(const field of $('form').querySelectorAll('input,textarea,select'))field.setCustomValidity('');
 update();
}
$('form').oninput=e=>{if(e.target.id!=='file')changed()};
const draftKey=()=>ready()?'EDOS_EXAM_'+actor.username+'_'+code:'';
const draft=()=>({schema:'EDOS-EXAM-DRAFT-1',...packet()});
function restore(d){
 if(d?.schema!=='EDOS-EXAM-DRAFT-1'||d.code!==code||!d.extras||d.owner&&(!ready()||d.owner!==actor.username))throw Error();
 for(const id of base.concat('method',def.fields.map(f=>'exam_'+f.key))){
  const v=id.startsWith('exam_')?d.extras[id.slice(5)]:d[id];
  $(id).value=typeof v==='string'?v:'';
 }
 changed();$('message').textContent='Đã khôi phục bản nháp. Kiểm tra trước khi nộp.';
}
$('draft').onclick=()=>{
 try{if(!draftKey())throw Error();sessionStorage.setItem(draftKey(),JSON.stringify(draft()));dirty=false;$('message').textContent='Đã lưu trong phiên của tài khoản này. Chưa gửi.'}
 catch{$('message').textContent='Chưa lưu được trong phiên. Có thể tải bản nháp trên thiết bị cá nhân.'}
};
$('restore').onclick=()=>{try{if(!draftKey())throw Error();restore(JSON.parse(sessionStorage.getItem(draftKey())))}catch{$('message').textContent='Không có bản nháp phù hợp trong phiên này.'}};
$('download').onclick=()=>{
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(draft())],{type:'application/json'}));a.download=visible+'-nhap.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
};
$('upload').onclick=()=>$('file').click();
$('file').onchange=async()=>{
 const f=$('file').files[0];if(!f)return;
 try{if(f.size>250000)throw Error();restore(JSON.parse(await f.text()))}catch{$('message').textContent='Tệp không đúng biểu mẫu hoặc tài khoản.'}finally{$('file').value=''}
};
$('form').onsubmit=e=>{
 e.preventDefault();if(busy||sent||$('preview').disabled)return;
 const d=packet();
 for(const field of $('form').querySelectorAll('[required]'))if(!field.value.trim()){field.setCustomValidity('Vui lòng nhập nội dung.');field.reportValidity();return}
 if(+d.schoolYear.slice(5)!==+d.schoolYear.slice(0,4)+1){$('schoolYear').setCustomValidity('Năm kết thúc phải liền sau năm bắt đầu.');$('schoolYear').reportValidity();return}
 if(!/^https:\/\/(drive|docs)\.google\.com\/[^\s\\]+$/i.test(d.evidence)){$('evidence').setCustomValidity('Cần liên kết HTTPS đến tài liệu trên Drive hoặc Docs.');$('evidence').reportValidity();return}
 const json=JSON.stringify(d);
 if(json!==snapshot){
  snapshot=json;
  requestId='EXAM-'+crypto.randomUUID();
 }
 $('paper').textContent=['TRƯỜNG THPT HÒA VANG',visible+' · '+d.title,'BẢN XEM TRƯỚC • CHƯA GỬI',ready()?$('identity').textContent:'Chưa xác nhận tài khoản',d.schoolYear+' · '+d.date.split('-').reverse().join('/'),...def.fields.map(f=>d.extras[f.key]?f.label+' — '+(f.type==='date'?d.extras[f.key].split('-').reverse().join('/'):d.extras[f.key]):''),d.subject,d.content,d.result,signed?'Người nộp khai báo • '+$('method').selectedOptions[0].textContent:'',d.evidence,$('targets').textContent].filter(Boolean).join('\n');
 $('send').disabled=!ready();$('status').textContent=ready()?'Xác nhận đã kiểm tra nội dung và quyền truy cập liên kết trước khi gửi.':'Chưa xác nhận tài khoản và nơi nhận. Hồ sơ chưa gửi.';
 $('review').showModal();
};
$('review').oncancel=e=>{if(busy)e.preventDefault()};
$('edit').onclick=()=>$('review').close();$('print').onclick=()=>window.print();
$('send').onclick=async()=>{
 if(busy||sent||!ready()||!$('review').open||snapshot!==JSON.stringify(packet())){$('status').textContent='Kiểm tra lại phiên và nội dung trước khi gửi.';return}
 busy=true;$('send').disabled=$('edit').disabled=$('print').disabled=true;$('status').textContent='Đang gửi, vui lòng chờ mã tiếp nhận…';
 try{
  const r=await api('nvsExamSubmit',readyToken,{...JSON.parse(snapshot),clientRequestId:requestId});
  if(!r.recordId||!r.status)throw Error();
  sent=true;dirty=false;$('review').close();$('receipt').hidden=false;
  $('receipt').textContent='Mã hồ sơ '+r.recordId+' • '+r.status+' • BGH '+r.bghCount+' • Đồng nhận '+r.ccCount;
  $('message').textContent='';$('receipt').scrollIntoView({block:'center'});
  try{sessionStorage.removeItem(draftKey())}catch{}
  snapshot='';requestId='';update();
 }catch{$('status').textContent='Chưa xác nhận tiếp nhận. Tra cứu trước khi thử lại. Nếu giữ nguyên nội dung, EDOS dùng lại mã yêu cầu.';$('send').disabled=!ready()}
 finally{busy=false;$('edit').disabled=$('print').disabled=false;if(sent)void connect().then(update)}
};
window.addEventListener('pageshow',e=>{if(e.persisted&&!ready()){dirty=false;location.reload()}});
window.addEventListener('storage',e=>{if(actor&&(!e.key||e.key==='hvaSessionToken')&&!ready()){dirty=false;location.reload()}});
window.addEventListener('beforeunload',e=>{if(dirty||busy){e.preventDefault();e.returnValue=''}});
update();void connect().then(update);
})();
