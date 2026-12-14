(() => {
'use strict';
const api='https://script.google.com/macros/s/AKfycbzZBemNxnkqhIT2iz0CdtdFJqhlOu8LgZMzmnNjMxSGZRrz-ULuvEZb7MbKoufelWNY/exec';
const $=id=>document.getElementById(id);
const launch=$('directReceiptLaunch');if(!launch)return;
const dlg=document.createElement('dialog');dlg.id='directReceiptDialog';
dlg.style.cssText='width:min(540px,94vw);max-height:92vh;overflow:auto;border:1px solid #dbe5ee;border-radius:16px;padding:18px;color:#19334c;background:white';
dlg.innerHTML='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><strong style="color:#1C6BFF">TIẾP NHẬN HỒ SƠ TRỰC TIẾP</strong><button type="button" id="drClose" class="btn outline">Đóng</button></div><p class="dr-safety">Chỉ chụp nhãn ngoài hồ sơ, không chụp tài liệu mật. Không lưu ảnh.</p><label class="dr-consent"><input id="drConsent" type="checkbox" style="width:auto"> Xác nhận thông tin được phép xử lý</label><div class="dr-photo-actions" style="grid-template-columns:repeat(3,minmax(0,1fr))"><button id="drCamera" type="button" class="btn outline" disabled>📷 Chụp ảnh</button><button id="drUpload" type="button" class="btn outline" disabled>Tải ảnh</button><button id="drText" type="button" class="btn outline" disabled>Nhập liệu</button></div><section id="drTextPanel" hidden class="dr-text-panel"><label for="drInputText">Nội dung bàn giao</label><div class="dr-text-line"><textarea id="drInputText" rows="2" maxlength="2000" placeholder="Nói hoặc gõ họ tên GV, hồ sơ, môn, khối… (có thể để trống)"></textarea><button id="drMic" type="button" class="btn outline" aria-label="Nhập bằng giọng nói">🎙 Mic</button></div><div class="dr-text-actions"><button id="drParseText" type="button" class="btn primary">Tiếp tục</button></div><p id="drMicStatus" role="status"></p></section><input id="drCameraFile" type="file" accept="image/*" capture="environment" hidden><input id="drUploadFile" type="file" accept="image/jpeg,image/png,image/webp" hidden><img id="drPreview" alt="Ảnh nhãn hồ sơ" hidden style="max-width:100%;max-height:220px;object-fit:contain"><div id="drStatus" role="status" aria-live="polite" style="color:#b42332;margin:12px 0"></div><form id="drForm" hidden><div class="field"><label for="drPerson">Giáo viên</label><select id="drPerson" required></select></div><div class="field"><label for="drKind">Loại hồ sơ</label><input id="drKind" required maxlength="250"></div><div class="two"><div class="field"><label for="drSubject">Môn</label><input id="drSubject"></div><div class="field"><label for="drGrade">Khối</label><input id="drGrade"></div></div><div class="two"><div class="field"><label for="drYear">Năm học</label><input id="drYear"></div><div class="field"><label for="drTerm">Học kỳ</label><input id="drTerm"></div></div><div class="field"><label for="drWhen">Thời điểm tiếp nhận (giờ Việt Nam)</label><input id="drWhen" type="text" required maxlength="16" placeholder="dd/mm/yyyy HH:mm" autocomplete="off"><p class="dr-time-hint">Tự điền lúc tiếp nhận; chỉnh nếu giao trước đó.</p></div><details id="drMore"><summary>Ghi chú (nếu có)</summary><textarea id="drNote" rows="2" maxlength="500" style="width:100%" aria-label="Chi tiết bàn giao"></textarea></details><button id="drSend" type="submit" class="btn primary">Xác nhận và gửi</button></form>';
document.body.appendChild(dlg);
const node=(tag,t,cls)=>{const el=document.createElement(tag);if(t!=null)el.textContent=t;if(cls)el.className=cls;return el;};
function vnExpiryParse(value){
 const m=/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})$/.exec(String(value||'').trim());
 if(!m)return NaN;
 const [,d,mo,y,h,mi]=m;
 if(+y<1000||+mo<1||+mo>12||+d<1||+d>31||+h>23||+mi>59)return NaN;
 const t=Date.parse(y+'-'+mo+'-'+d+'T'+h+':'+mi+':00+07:00');
 if(!Number.isFinite(t))return NaN;
 const local=new Date(t+7*3600000).toISOString().slice(0,16);
 return local===y+'-'+mo+'-'+d+'T'+h+':'+mi?t:NaN;
}
function vnReopenDate(value){
 if(!value)return '';
 const t=Date.parse(value);if(!Number.isFinite(t))return '';
 const s=new Date(t+7*3600000).toISOString();
 return s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4)+' '+s.slice(11,16);
}

function vnPickerParts(value,now=Date.now()){
 const parsed=vnExpiryParse(value), t=Number.isFinite(parsed)?parsed:now;
 const d=new Date(t+7*3600000);
 return {year:d.getUTCFullYear(),month:d.getUTCMonth(),day:d.getUTCDate(),hour:d.getUTCHours(),minute:d.getUTCMinutes()};
}
function vnPickerValue(p){
 const pad=n=>String(n).padStart(2,'0');
 return pad(p.day)+'/'+pad(p.month+1)+'/'+p.year+' '+pad(p.hour)+':'+pad(p.minute);
}
function vnMonthDays(y,m){return new Date(Date.UTC(y,m+1,0)).getUTCDate();}
function vnExpiryPicker(input){
 const wrap=node('div',null,'nv-expiry-wrap'), line=node('div',null,'nv-expiry-line');
 const trigger=node('button',null,'nv-expiry-trigger');
 trigger.type='button';trigger.title='Chọn ngày và giờ';trigger.setAttribute('aria-label','Chọn ngày và giờ');trigger.setAttribute('aria-expanded','false');
 trigger.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="17" height="17" rx="2"/><path d="M6 2v4M15 2v4M2 9h17"/><circle cx="17.5" cy="17.5" r="5.5" fill="white"/><path d="M17.5 14.5v3.5l2 1.3"/></svg>';
 line.append(input,trigger);wrap.append(line);
 const panel=node('div',null,'nv-expiry-panel');panel.hidden=true;wrap.append(panel);
 let selected=null,year=0,month=0;
 const close=()=>{panel.hidden=true;trigger.setAttribute('aria-expanded','false');};
 function draw(){
  panel.replaceChildren();
  const nav=node('div',null,'nv-expiry-nav'),prev=node('button','‹'),next=node('button','›');
  prev.type=next.type='button';prev.setAttribute('aria-label','Tháng trước');next.setAttribute('aria-label','Tháng sau');
  const move=delta=>{const d=new Date(Date.UTC(year,month+delta,1));year=d.getUTCFullYear();month=d.getUTCMonth();draw();};
  prev.onclick=()=>move(-1);next.onclick=()=>move(1);
  nav.append(prev,node('strong','Tháng '+(month+1)+'/'+year),next);panel.append(nav);
  const grid=node('div',null,'nv-expiry-grid');for(const day of ['T2','T3','T4','T5','T6','T7','CN'])grid.append(node('span',day));
  const offset=(new Date(Date.UTC(year,month,1)).getUTCDay()+6)%7;
  for(let i=0;i<offset;i++)grid.append(node('span',''));
  for(let d=1;d<=vnMonthDays(year,month);d++){
   const b=node('button',String(d));b.type='button';b.setAttribute('aria-label',vnPickerValue({year,month,day:d,hour:0,minute:0}).slice(0,10));
   const active=selected.year===year&&selected.month===month&&selected.day===d;
   b.setAttribute('aria-pressed',String(active));if(active)b.classList.add('selected');
   b.onclick=()=>{selected.year=year;selected.month=month;selected.day=d;draw();};grid.append(b);
  }panel.append(grid);
  const time=node('div',null,'nv-expiry-time');
  const select=(max,value,label,key)=>{const s=node('select');s.setAttribute('aria-label',label);for(let i=0;i<=max;i++){const o=node('option',String(i).padStart(2,'0'));o.value=String(i);s.append(o);}s.value=String(value);s.onchange=()=>{selected[key]=Number(s.value);};return s;};
  time.append(node('span','Giờ'),select(23,selected.hour,'Giờ (24 giờ)','hour'),node('span',':'),select(59,selected.minute,'Phút','minute'));panel.append(time);
  const foot=node('div',null,'nv-expiry-nav'),cancel=node('button','Hủy'),apply=node('button','Chọn');cancel.type=apply.type='button';apply.className='nv-expiry-apply';
  cancel.onclick=()=>{close();trigger.focus();};apply.onclick=()=>{input.value=vnPickerValue(selected);close();input.focus();};foot.append(cancel,apply);panel.append(foot);
 }
 trigger.onclick=()=>{if(busy)return;if(!panel.hidden){close();return;}selected=vnPickerParts(input.value);year=selected.year;month=selected.month;draw();panel.hidden=false;trigger.setAttribute('aria-expanded','true');};
 wrap.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){e.preventDefault();close();trigger.focus();}});
 return wrap;
}

const when=$('drWhen'),whenParent=when.parentNode,whenNext=when.nextSibling;whenParent.insertBefore(vnExpiryPicker(when),whenNext);
const uiStyle=document.createElement('style');uiStyle.textContent="\n#directReceiptDialog .nv-expiry-wrap{width:min(100%,330px)}\n#directReceiptDialog .nv-expiry-line{display:flex;align-items:stretch;gap:6px}\n#directReceiptDialog .nv-expiry-line input{flex:1;min-width:0;max-width:none!important}\n#directReceiptDialog .nv-expiry-trigger{display:grid;place-items:center;flex:0 0 44px;border:1px solid #b9cde9;border-radius:8px;background:#fff;color:#1c6bff;cursor:pointer}\n#directReceiptDialog .nv-expiry-panel{margin-top:6px;padding:10px;border:1px solid #bdd5f4;border-radius:10px;background:white;box-shadow:0 3px 12px #163b6514}\n#directReceiptDialog .nv-expiry-panel[hidden]{display:none!important}\n#directReceiptDialog .nv-expiry-nav,#directReceiptDialog .nv-expiry-time{display:flex;align-items:center;justify-content:space-between;gap:6px;margin:4px 0}\n#directReceiptDialog .nv-expiry-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px;text-align:center;margin:8px 0}\n#directReceiptDialog .nv-expiry-grid span{font-size:12px;color:#617287;padding:4px 0}\n#directReceiptDialog .nv-expiry-panel button{border:1px solid #dbe5f1;background:white;border-radius:6px;padding:6px;color:#19334c;cursor:pointer;min-height:32px;font:inherit}\n#directReceiptDialog .nv-expiry-grid button{padding:4px 0}\n#directReceiptDialog .nv-expiry-grid button.selected,#directReceiptDialog .nv-expiry-panel button.nv-expiry-apply{background:#1c6bff;color:white;border-color:#1c6bff}\n#directReceiptDialog .nv-expiry-time select{width:auto;min-width:60px;border:1px solid #b9cde9;border-radius:6px;background:white;color:#19334c;padding:5px;font:inherit}\n\n#directReceiptDialog .dr-consent{display:flex;gap:6px;align-items:center;font-size:13px;margin:5px 0}\n#directReceiptDialog .dr-photo-actions{gap:5px;margin:8px 0}\n#directReceiptDialog .dr-photo-actions .btn{font-size:13px;min-height:40px;padding:6px 3px}\n#directReceiptDialog .dr-text-panel{margin:6px 0;padding:8px;border:1px solid #bdd5f4;border-radius:8px}\n#directReceiptDialog .dr-text-line,#directReceiptDialog .dr-text-actions{display:flex;align-items:center;gap:6px;margin-top:5px}\n#directReceiptDialog .dr-text-line textarea{flex:1;min-width:0;width:100%;box-sizing:border-box}\n#directReceiptDialog .dr-link{border:0;background:transparent;color:#1c6bff;text-decoration:underline;padding:6px;cursor:pointer;font:inherit}\n#directReceiptDialog #drMicStatus:empty{display:none}\n#directReceiptDialog #drStatus[data-state=\"notice\"]{color:#19334c!important}\n#directReceiptDialog #drStatus[data-state=\"error\"]{color:#b42332!important}\n#directReceiptDialog .dr-time-hint{font-size:12px;color:#617287;margin:4px 0}\n#directReceiptDialog #drMore{font-size:13px;margin:6px 0 10px}\n#directReceiptDialog #drMore summary{cursor:pointer;color:#1c6bff}\n#directReceiptDialog #drForm .field label{margin-bottom:3px;font-size:13px}\n#directReceiptDialog #drForm .field input,#directReceiptDialog #drForm .field select{min-height:38px;padding:7px 8px}\n#directReceiptDialog #drSend{min-height:44px;margin-top:4px}\n#directReceiptDialog .nv-expiry-wrap{width:100%}\n";uiStyle.textContent=uiStyle.textContent.replace(/<\/?style[^>]*>/g,'');document.head.appendChild(uiStyle);
let enabled=false,textEnabled=false,textAiEnabled=false,busy=false,photo=null,ticket='',proposal=null,mode='IMAGE',recognition=null,owner='';
const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
function stopMic(){if(recognition){const r=recognition;recognition=null;try{r.abort();}catch(_){} }$('drMic').textContent='🎙 Mic';}
function status(s){const el=$('drStatus');el.textContent=s;el.dataset.state=/^(Đã lưu và tạo thông báo|Đã đối soát hồ sơ)/.test(s)?'success':/^(Đang |Trợ lý đang |Đã khớp)/.test(s)?'busy':/^(Chưa |Không |Nhập |Cần nhập)/.test(s)?'error':'notice';}
function controls(){const ok=!busy&&$('drConsent').checked;$('drCamera').disabled=!ok||!enabled;$('drUpload').disabled=!ok||!enabled;$('drText').disabled=!ok||!textEnabled;$('drSend').disabled=!ok||!ticket||(mode==='TEXT'?!textEnabled:!enabled);$('drMic').disabled=!ok||!textEnabled||!Speech;$('drParseText').disabled=!ok||!textEnabled;$('drInputText').disabled=busy;$('drConsent').disabled=busy;$('drClose').disabled=busy;}
function clear(){stopMic();mode='IMAGE';photo=null;ticket='';proposal=null;$('drTextPanel').hidden=true;$('drInputText').value='';$('drNote').value='';$('drMore').open=false;$('drWhen').value='';$('drMicStatus').textContent='';$('drPreview').removeAttribute('src');$('drPreview').hidden=true;$('drForm').hidden=true;$('drCameraFile').value='';$('drUploadFile').value='';controls();}
async function call(action,data={}){
 const auth=window.HVAPersonnel?.ensureAuth?.();
 if(!auth?.getSessionState?.().validLocal)throw Error('Phiên hết hạn. Vui lòng đăng nhập lại.');
 const token=auth.withAuthBody({}).sessionToken;if(!token||(owner&&owner!==token))throw Error('Phiên đã thay đổi; mở lại chức năng.');
 const response=await auth.postJson(api,{action,...data});
 if(window.HVAPersonnel?.ensureAuth?.()?.withAuthBody({}).sessionToken!==token)throw Error('Phiên đã thay đổi.');
 const r=typeof response?.json==='function'?await response.json():response;
 if(!r||r.success!==true){if(r?.partial===true&&r.receiptId)throw Error('Đã lưu sổ '+r.receiptId+' nhưng chưa xác nhận thông báo. Kiểm tra sổ trước khi thử lại.');throw Error(r?.message||'Backend chưa xác nhận thành công.');}
 return r;
}
launch.onclick=async()=>{if(dlg.open)return;dlg.showModal();enabled=textEnabled=textAiEnabled=false;owner='';busy=true;clear();$('drConsent').checked=false;controls();status('Đang kiểm tra kết nối Backend…');try{const r=await call('directReceiptStatus');owner=window.HVAPersonnel.ensureAuth().withAuthBody({}).sessionToken;enabled=r.enabled===true&&r.version==='DIRECT_RECEIPT_R1'&&r.imageRetention===false;textEnabled=r.revision==='20261214-R3'&&r.textEnabled===true;textAiEnabled=textEnabled&&r.textAiEnabled===true;status(textEnabled&&!enabled?'Có thể nhập liệu. Chụp/tải ảnh cần Backend xác nhận chế độ không lưu ảnh.':textEnabled?'Chọn phương thức tiếp nhận. Ảnh chỉ dùng để đọc thông tin, không lưu vào Drive. · Backend R3':enabled?'Chụp ảnh hoặc tải ảnh. Nhập liệu cần Backend R3.':'Chưa kích hoạt Backend tiếp nhận trực tiếp. Không gửi hoặc lưu dữ liệu.');}catch(e){status('Chưa sẵn sàng: '+e.message);}finally{busy=false;controls();}};
$('drConsent').onchange=()=>{if(!$('drConsent').checked)stopMic();controls();};$('drClose').onclick=()=>{if(!busy){clear();dlg.close();}};
dlg.addEventListener('cancel',e=>{e.preventDefault();if(!busy){clear();dlg.close();}});
$('drCamera').onclick=()=>$('drCameraFile').click();$('drUpload').onclick=()=>$('drUploadFile').click();
$('drText').onclick=()=>{if(busy||!textEnabled)return;clear();mode='TEXT';$('drTextPanel').hidden=false;controls();$('drInputText').focus();if(!Speech)$('drMicStatus').textContent='Thiết bị chưa hỗ trợ Mic; thầy/cô vẫn có thể gõ rồi nhấn Tiếp tục.';};
$('drMic').onclick=()=>{if(recognition){try{recognition.stop();}catch(_){}return;}if(!Speech||busy||!$('drConsent').checked)return;try{const r=new Speech();recognition=r;r.lang='vi-VN';r.continuous=false;r.interimResults=false;r.onstart=()=>{if(recognition===r){$('drMic').textContent='Dừng Mic';$('drMicStatus').textContent='Đang nghe…';}};r.onresult=e=>{if(recognition!==r||mode!=='TEXT'||!dlg.open||!$('drConsent').checked)return;const t=Array.from(e.results).slice(e.resultIndex).map(x=>x[0].transcript).join(' ');$('drInputText').value=($('drInputText').value+' '+t).trim().slice(0,2000);$('drMicStatus').textContent='Đã chuyển lời nói thành văn bản; kiểm tra lại nội dung.';};r.onerror=()=>{if(recognition===r)$('drMicStatus').textContent='Không nhận dạng được giọng nói; có thể nhập bằng bàn phím.';};r.onend=()=>{if(recognition===r){recognition=null;$('drMic').textContent='🎙 Mic';if($('drMicStatus').textContent==='Đang nghe…')$('drMicStatus').textContent='Đã dừng Mic.';}};r.start();}catch(e){stopMic();$('drMicStatus').textContent='Không mở được Mic.';}};
function fill(r,receivedAt=Date.now()){ ticket=r.ticket;proposal=r.proposal;if(!ticket||!proposal||!Array.isArray(r.people))throw Error('Kết quả chưa đầy đủ.');const select=$('drPerson');select.replaceChildren(new Option('Chọn giáo viên',''));r.people.forEach(p=>select.add(new Option([p.hoTen,p.to].filter(Boolean).join(' – '),p.username)));select.value=proposal.username||'';for(const [id,key] of Object.entries({drKind:'kind',drSubject:'subject',drGrade:'grade',drYear:'schoolYear',drTerm:'term',drNote:'note'}))$(id).value=proposal[key]||'';const explicit=mode==='TEXT'&&/^\d{4}-\d{2}-\d{2}$/.test(proposal.date||'')&&/^\d{2}:\d{2}$/.test(proposal.time||'')?proposal.date.slice(8,10)+'/'+proposal.date.slice(5,7)+'/'+proposal.date.slice(0,4)+' '+proposal.time:'';$('drWhen').value=Number.isFinite(vnExpiryParse(explicit))?explicit:vnPickerValue(vnPickerParts('',receivedAt));$('drMore').open=!!proposal.note;}

function drLocalProposal(text,people){
 const norm=x=>String(x||'').normalize('NFC').toLocaleLowerCase('vi').replace(/\s+/g,' ').trim();
 const s=norm(text),out={username:'',kind:'',subject:'',grade:'',schoolYear:'',term:'',note:''};
 const padded=' '+s.replace(/[,:;.!?()]/g,' ')+' ';
 const matches=people.filter(p=>{const n=norm(p.hoTen);return n&&padded.includes(' '+n+' ');});
 if(matches.length===1)out.username=matches[0].username;
 const year=s.match(/\b(20\d{2})\s*[-–—/]\s*(20\d{2})\b/);
 if(year&&Number(year[2])===Number(year[1])+1)out.schoolYear=year[1]+'-'+year[2];
 const term=s.match(/(?:^|\s)(?:ck|hk|cuối\s*k[ỳì]|học\s*k[ỳì])\s*(ii|i|2|1)(?=$|[\s,.;:])/i);
 if(term)out.term=/^(ii|2)$/i.test(term[1])?'2':'1';
 const grade=s.match(/(?:khối|lớp)\s*(10|11|12)(?=$|[\s,.;:/])/);
 if(grade)out.grade=grade[1];
 const subject=s.match(/môn\s+(giáo dục kinh tế và pháp luật|giáo dục quốc phòng và an ninh|giáo dục thể chất|tiếng anh|ngữ văn|lịch sử|địa lí|địa lý|vật lí|vật lý|hóa học|hoá học|sinh học|tin học|công nghệ|toán)(?=$|[\s,.;:])/);
 if(subject)out.subject=subject[1].charAt(0).toUpperCase()+subject[1].slice(1);
 const kind=/(?:^|\s)đáp án(?=$|\s)/.test(s)?'Đáp án':/(?:^|\s)đề\s+(?:kiểm tra|kt|thi)(?=$|\s)/.test(s)?'Đề kiểm tra':/(?:^|\s)kiểm tra(?=$|\s)/.test(s)?'Kiểm tra':'';
 if(kind)out.kind=kind+(out.term?' cuối kỳ '+(out.term==='2'?'II':'I'):'');
 return out;
}

async function readText(){if(busy||!textEnabled||!$('drConsent').checked||mode!=='TEXT')return;
 const inputText=$('drInputText').value.trim(),receivedAt=Date.now();stopMic();busy=true;ticket='';proposal=null;$('drForm').hidden=true;controls();status('Đang mở biểu mẫu…');
 try{
  const r=await call('directReceiptRead',{inputMode:'TEXT',inputText:'',manual:true,consent:true});
  if(!Array.isArray(r.people))throw Error('Chưa tải được danh mục nhân sự.');
  r.proposal=Object.assign({},r.proposal,drLocalProposal(inputText,r.people));fill(r,receivedAt);
  $('drForm').hidden=false;status('Bổ sung ô còn thiếu rồi xác nhận gửi GV và CC TTCM.');
  $('drForm').scrollIntoView({block:'nearest',behavior:'smooth'});
 }catch(e){status('Chưa mở được biểu mẫu: '+e.message);}finally{busy=false;controls();}
}
$('drParseText').onclick=readText;
function toData(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(Error('Không đọc được ảnh.'));reader.readAsDataURL(file);});}

const drImageTypes=['image/jpeg','image/png','image/webp'];
const drMaxBytes=3*1024*1024;
async function prepareReceiptImage(file){
 const type=String(file.type||'').toLowerCase();
 if(!file.size)throw Error('Ảnh rỗng. Vui lòng chụp lại.');
 if(file.size>40*1024*1024)throw Error('Ảnh gốc vượt 40 MB. Vui lòng chụp lại.');
 if(drImageTypes.includes(type)&&file.size<=drMaxBytes)return file;
 if(type&&!type.startsWith('image/'))throw Error('Tệp không phải ảnh. Vui lòng chọn ảnh nhãn hồ sơ.');
 if(!type&&!/\.(?:jpe?g|png|webp|heic|heif|avif)$/i.test(file.name||''))throw Error('Không xác định được định dạng ảnh.');
 const url=URL.createObjectURL(file),img=new Image();
 let canvas;
 try{
  await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Điện thoại chưa hỗ trợ đọc định dạng ảnh này. Hãy chụp lại bằng camera hoặc chọn ảnh JPG/PNG.'));img.src=url;});
  const w=img.naturalWidth,h=img.naturalHeight;
  if(!w||!h)throw Error('Không đọc được kích thước ảnh.');
  canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Trình duyệt chưa hỗ trợ nén ảnh.');
  for(const max of [2560,2048,1600,1280]){
   const scale=Math.min(1,max/Math.max(w,h));
   canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(img,0,0,canvas.width,canvas.height);
   for(const quality of [0.9,0.82,0.72]){
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
    if(blob&&blob.type==='image/jpeg'&&blob.size>0&&blob.size<=drMaxBytes)return blob;
   }
  }
  throw Error('Không thể nén ảnh dưới 3 MB. Hãy chụp riêng phần nhãn, rõ chữ.');
 }finally{URL.revokeObjectURL(url);img.onload=img.onerror=null;img.src='';if(canvas){canvas.width=0;canvas.height=0;}}
}

async function read(file){
 if(!file||busy||!enabled||!$('drConsent').checked)return;
 const receivedAt=Date.now();clear();busy=true;controls();status('Trợ lý đang đọc ảnh…');
 try{
  status('Đang chuẩn bị ảnh…');const prepared=await prepareReceiptImage(file);
  const url=await toData(prepared);photo={mimeType:prepared.type,imageBase64:url.split(',')[1],consent:true};status('Trợ lý đang đọc ảnh…');$('drPreview').src=url;$('drPreview').hidden=false;
  const r=await call('directReceiptRead',photo);fill(r,receivedAt);
  $('drPreview').removeAttribute('src');$('drPreview').hidden=true;
  $('drForm').hidden=false;status('Kiểm tra thông tin và xác nhận.');
 }catch(e){status('Chưa đọc được ảnh: '+e.message+' Chưa thực hiện lưu/gửi hồ sơ.');if(ticket)$('drForm').hidden=false;}
 finally{busy=false;controls();}
}
async function send(data,auto){const r=await call('directReceiptCommit',{...(mode==='TEXT'?{inputMode:'TEXT',consent:true}:photo),ticket,data,auto,reviewed:!auto});if(!r.stored||!r.notificationCreated)throw Error('Chưa xác minh đủ sổ và thông báo.');clear();status((r.duplicate?'Đã đối soát hồ sơ: ':'Đã lưu và tạo thông báo: ')+r.recipient+' · '+r.receiptId+' (chưa xác nhận GV đã xem).'+(r.ccRecipient?' · CC: '+r.ccRecipient:r.ccWarning?' · '+r.ccWarning:''));}
$('drCameraFile').onchange=e=>read(e.target.files[0]);$('drUploadFile').onchange=e=>read(e.target.files[0]);
$('drForm').onsubmit=async e=>{e.preventDefault();if(busy||!ticket||!$('drConsent').checked)return;const d={username:$('drPerson').value,kind:$('drKind').value,subject:$('drSubject').value,grade:$('drGrade').value,schoolYear:$('drYear').value,term:$('drTerm').value,date:'',time:'',note:$('drNote').value};const t=vnExpiryParse($('drWhen').value);if(!Number.isFinite(t)||t>Date.now()+60000){status('Nhập ngày giờ hợp lệ, không ở tương lai.');$('drWhen').focus();return;}const civil=new Date(t+7*3600000).toISOString();d.date=civil.slice(0,10);d.time=civil.slice(11,16);stopMic();busy=true;controls();try{status('Đang lưu và gửi…');await send(d,false);}catch(e){status('Chưa hoàn thành: '+e.message);}finally{busy=false;controls();}};
})();
