/* HVA Lich cong tac: permission-aware view, per-cell dictation, photo draft. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const ids=['2','3','4','5','6','7','CN'].flatMap(d=>['sang_','chieu_','ghichu_'].map(k=>k+d));
let allowed=false,active=null,recognition=null;
function role(){
 const sources=[];
 for(const storage of [localStorage,sessionStorage]){
   for(const k of ['user','hvaUser','hva_user','currentUser','nvsUser','HVA_USER']){
     try{const o=JSON.parse(storage.getItem(k)||'null');if(o&&typeof o==='object')sources.push(o)}catch(_){}
   }
 }
 const vals=[];
 for(const o of sources)for(const k of ['workPosition','position','role','chucVu','viTriViecLam','vaiTro','jobTitle','positionName','tenChucVu','chuc_danh','chuc_vu','title','userRole','chucDanh'])if(typeof o[k]==='string')vals.push(o[k]);
 const raw=vals.join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').toLowerCase();
 return {raw,authorized:/(hieu truong|pho hieu truong|ban giam hieu|\bbgh\b|to truong van phong|ttvp)/.test(raw),hasRole:!!raw};
}
function status(t){const x=$('hvaCalendarAssistStatus');if(x)x.textContent=t}
function showView(){
 if(typeof window.switchViewTab==='function')window.switchViewTab('view-lich-tuan');const p=$('editorPage'),v=$('view-lich-tuan');if(p)p.classList.remove('hidden');if(v)v.classList.remove('hidden');
}
function secureUI(){
 const r=role(); const isManageMode=(()=>{try{return new URLSearchParams(window.parent.location.search).get('mode')==='manage'}catch(_){return false}})();allowed=r.authorized&&isManageMode; document.documentElement.dataset.hvaCalendarPermission=allowed?'editor':'viewer';
 const create=$('btnDropdownTaoLich'),menu=$('dropdownMenuTaoLich'),view=$('tab-view-lich-tuan');
 const head=$('headerUserRole');if(head&&r.raw==='')head.textContent='Chưa xác minh tài khoản';
 if(create){create.disabled=!allowed;create.setAttribute('aria-disabled',String(!allowed));create.title=allowed?'Tạo lịch công tác':'Chỉ Ban Giám hiệu và Tổ trưởng Văn phòng được tạo lịch';create.style.cssText+=allowed?';opacity:1':';opacity:.43;filter:grayscale(1);cursor:not-allowed;pointer-events:none';}
 if(!allowed){
   if(menu)menu.classList.add('hidden');
   for(const b of document.querySelectorAll('[onclick*="selectTaoLichTab"]')){b.disabled=true;b.style.pointerEvents='none'}
   const prev=window.selectTaoLichTab;if(typeof prev==='function')window.selectTaoLichTab=function(){showView();status('Chỉ BGH và Tổ trưởng Văn phòng được tạo lịch.');};
   for(const id of ids){const e=$(id);if(e){e.readOnly=true;e.setAttribute('aria-readonly','true')}}
   const add=$('hvaCalendarAssistant');if(add)add.hidden=true;
   showView();
 } else {if(create){create.style.cssText+=';background:#fbbf24!important;color:#163b60!important;opacity:1!important;filter:none!important;pointer-events:auto!important';}if(view)view.style.cssText+=';background:#fbbf24!important;color:#0f3458!important;font-weight:900!important'}
 if(!allowed&&view)view.style.cssText+=';background:#fbbf24!important;color:#0f3458!important;font-weight:900!important';
}
function apply(id,txt){
 if(!allowed){status('Tài khoản không được tạo lịch.');return}
 const e=$(id);if(!e)return;
 e.value=(e.value.trim()?e.value.trim()+'\n':'')+txt.trim();
 e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));
 e.focus();status('Đã nhập vào '+id+'. Vui lòng kiểm tra nội dung trước khi lưu.');
}
function listen(id){
 if(!allowed)return;const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SR){status('Trình duyệt này chưa hỗ trợ nhận giọng nói. Hãy dùng Chrome hoặc Edge và cho phép micro.');return}
 if(recognition){try{recognition.stop()}catch(_){}recognition=null;}
 const r=new SR();recognition=r;active=id;r.lang='vi-VN';r.interimResults=true;r.continuous=false;
 const e=$(id);if(!e)return;const before=e.value;let finalText='';
 r.onresult=ev=>{let interim='';for(let i=ev.resultIndex;i<ev.results.length;i++){const chunk=ev.results[i][0].transcript;if(ev.results[i].isFinal)finalText+=chunk+' ';else interim+=chunk}e.value=before+(before.trim()?'\n':'')+(finalText+interim).trim();status('Đang ghi âm cho ô '+id+'…')};
 r.onend=()=>{recognition=null;if(finalText.trim())applyVoiceEnd(e,before,finalText);else {e.value=before;status('Không nhận được lời đọc. Vui lòng thử lại.')}};
 r.onerror=ev=>{status('Micro: '+ev.error+'. Kiểm tra quyền micro và thử lại.')};
 try{r.start();status('Đang nghe: '+id+'. Hãy đọc nội dung, hệ thống sẽ ghi vào đúng ô.')}catch(err){status('Không mở được micro: '+err.message)}
}
function applyVoiceEnd(e,before,text){e.value=before+(before.trim()?'\n':'')+text.trim();e.dispatchEvent(new Event('input',{bubbles:true}));e.focus();status('Đã ghi lời đọc. Vui lòng kiểm tra và chỉnh sửa trước khi lưu.')}
function attachMics(){
 if(!allowed)return;
 ids.forEach(id=>{const e=$(id);if(!e||e.dataset.hvaMic)return;e.dataset.hvaMic='1';const parent=e.parentElement;if(!parent)return;const b=document.createElement('button');b.type='button';b.textContent='🎙 Đọc vào ô';b.className='hva-mic-btn';b.title='Nhập tiếng Việt bằng micro';b.addEventListener('click',()=>listen(id));parent.appendChild(b)});
}
// Read locally, never send school photos to an external AI API without explicit authorization.
let photoSeq=0,photoBusy=false,lastPhoto=null,previewUrl='',tesseractLoad=null,structuredDraft=null,fillBusy=false;
function parseText(str){
 const rows=[],unmapped=[];let day='',segment='',row=null;
 const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
 const days={'hai':'2','ba':'3','tu':'4','nam':'5','sau':'6','bay':'7','2':'2','3':'3','4':'4','5':'5','6':'6','7':'7','chu nhat':'CN','cn':'CN'};
 for(const line of String(str||'').split(/\r?\n/)){
  let s=line.trim();if(!s)continue;let plain=norm(s);
  const dm=plain.match(/^(?:thu\s*(hai|ba|tu|nam|sau|bay|[2-7])|t([2-7])|(chu nhat|cn))(?=\s|[,:.\-–/]|$)/);
  if(dm){day=days[dm[1]||dm[2]||dm[3]];segment='';row=null;s=s.slice(dm[0].length).replace(/^[\s,:.\-–]+/,'');s=s.replace(/^(?:ngay\s*)?\(?\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\)?[\s,:.\-–]*/i,'');plain=norm(s);}
  const sm=plain.match(/^(sang|chieu|ghi chu)(?=\s|[,:.\-–]|$)/);
  if(sm){segment=sm[1]==='ghi chu'?'ghichu':sm[1];row=null;s=s.slice(sm[0].length).replace(/^[\s,:.\-–]+/,'');}
  if(!s)continue;
  if(day&&segment){if(!row){row={id:segment+'_'+day,text:s};rows.push(row);}else row.text+='\n'+s;}
  else unmapped.push(s);
 }
 return {rows,unmapped};
}
function structuredRows(proposal){
 if(!Array.isArray(proposal?.rows)||!Array.isArray(proposal?.unmapped))throw Error('Trợ lý chưa phân loại được ngày và buổi.');
 const rows=[],unmapped=proposal.unmapped.filter(x=>typeof x==='string'&&x.trim()).map(x=>x.trim());
 for(const r of proposal.rows){const id=String(r?.session||'')+'_'+String(r?.day||''),text=typeof r?.text==='string'?r.text.trim():'';if(!text)continue;if(!ids.includes(id)){unmapped.push(text);continue;}rows.push({id,text});}
 return {rows,unmapped};
}
function mergeCells(rows,snapshot){const changes=new Map();for(const r of rows){const old=changes.has(r.id)?changes.get(r.id):String(snapshot[r.id]||'');const text=r.text.trim();if(!text||old.trim()===text||old.split('\n').some(x=>x.trim()===text)||old.endsWith('\n'+text))continue;changes.set(r.id,old.trim()?old.trim()+'\n'+text:text);}return changes;}
function currentPhotoDraft(){const value=$('hvaPhotoDraft')?.value||'';return structuredDraft&&structuredDraft.value===value?structuredDraft.result:parseText(value);}
function fitCalendarCell(e){if(!e)return;e.style.height='auto';e.style.height=Math.max(72,e.scrollHeight+2)+'px';}
function photoStatus(message,error=false){const x=$('hvaCalendarAssistStatus');if(x){x.textContent=message;x.style.color=error?'#b42332':'#1556cb';x.style.fontWeight='700';}}
function photoControls(busy){photoBusy=busy;const retry=$('hvaPhotoRetry'),fill=$('hvaFillDraft');if(retry)retry.disabled=busy||fillBusy||!lastPhoto;if(fill)fill.disabled=busy||fillBusy||!currentPhotoDraft().rows.length;const ai=$('hvaPhotoAI'),consent=$('hvaPhotoAIConsent'),input=$('hvaPhotoInput'),clear=$('hvaPhotoClear');if(ai)ai.disabled=busy||fillBusy||!lastPhoto||!consent?.checked;if(input)input.disabled=busy||fillBusy;if(clear)clear.disabled=busy||fillBusy||!lastPhoto;}
function validPhoto(file){return !!file&&!!file.size&&file.size<=20*1024*1024&&(/^image\//.test(file.type||'')||/\.(?:jpe?g|png|webp|heic|heif)$/i.test(file.name||''));}
function clipboardPhoto(data){if(!data)return null;for(const item of Array.from(data.items||[])){if(item.kind==='file'&&/^image\//.test(item.type||'')){const f=item.getAsFile();if(f)return f;}}return Array.from(data.files||[]).find(f=>/^image\//.test(f.type||''))||null;}
function stagePhoto(file){if(!allowed||photoBusy||fillBusy)return false;if(!validPhoto(file)){photoStatus('Ảnh không hợp lệ hoặc vượt 20 MB. Chọn JPG, PNG hoặc WebP rõ nét.',true);return false;}
 const url=URL.createObjectURL(file);if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=url;lastPhoto=file;photoSeq++;const consent=$('hvaPhotoAIConsent');if(consent)consent.checked=false;const preview=$('hvaPhotoPreview');if(preview){preview.src=url;preview.hidden=false;}const name=$('hvaPhotoName');if(name)name.textContent='Đã nhận ảnh · '+Math.max(1,Math.round(file.size/1024))+' KB';photoControls(false);photoStatus('Đã nhận ảnh. Chọn cách đọc bên dưới. Bản nháp cũ (nếu có) vẫn được giữ.');return true;}
function clearPhoto(){if(!allowed||photoBusy||fillBusy)return;photoSeq++;lastPhoto=null;if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl='';const p=$('hvaPhotoPreview');if(p){p.hidden=true;p.removeAttribute('src');}const n=$('hvaPhotoName');if(n)n.textContent='Chưa có ảnh';const input=$('hvaPhotoInput');if(input)input.value='';photoControls(false);photoStatus('Đã bỏ ảnh. Nội dung bản nháp được giữ nguyên.');}
function bounded(p,ms,msg){let timer;return Promise.race([p,new Promise((_,reject)=>timer=setTimeout(()=>reject(Error(msg)),ms))]).finally(()=>clearTimeout(timer));}
function loadTesseract(){
 if(window.Tesseract?.createWorker)return Promise.resolve(window.Tesseract);
 if(tesseractLoad)return tesseractLoad;
 tesseractLoad=new Promise((resolve,reject)=>{const sc=document.createElement('script');sc.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';let done=false;const finish=(err)=>{if(done)return;done=true;clearTimeout(timer);if(err){sc.remove();reject(err);}else resolve(window.Tesseract);};const timer=setTimeout(()=>finish(Error('Quá thời gian tải bộ nhận dạng. Kiểm tra kết nối mạng.')),20000);sc.onload=()=>finish(window.Tesseract?.createWorker?null:Error('Bộ nhận dạng chưa khởi tạo.'));sc.onerror=()=>finish(Error('Không tải được thư viện nhận dạng từ CDN.'));document.head.append(sc);}).catch(e=>{tesseractLoad=null;throw e;});
 return tesseractLoad;
}
async function normalizePhoto(file,mime='image/png'){
 const src=URL.createObjectURL(file);
 try{
  const img=new Image();await bounded(new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Trình duyệt không mở được ảnh. Hãy dùng JPG, PNG hoặc WebP; ảnh HEIC cần chuyển đổi trước.'));img.src=src;}),12000,'Không mở được ảnh trong thời gian cho phép.');
  const w=img.naturalWidth,h=img.naturalHeight;if(!w||!h)throw Error('Ảnh không có kích thước hợp lệ.');
  const scale=Math.min(1,3000/Math.max(w,h));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));const ctx=canvas.getContext('2d');if(!ctx)throw Error('Trình duyệt không hỗ trợ xử lý ảnh.');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
  return await bounded(new Promise((resolve,reject)=>canvas.toBlob(x=>x?resolve(x):reject(Error('Không chuyển đổi được ảnh.')),mime,0.92)),12000,'Không chuyển đổi được ảnh.');
 }finally{URL.revokeObjectURL(src);}
}
async function photo(file,mode='local'){
 if(!allowed||photoBusy||fillBusy||!file)return;
 if(mode==='ai'&&!$('hvaPhotoAIConsent')?.checked){photoStatus('Cần xác nhận quyền gửi ảnh để Trợ lý HVA–EDOS xử lý.',true);return;}
 if(!validPhoto(file)){photoStatus('Ảnh không hợp lệ hoặc vượt 20 MB. Chọn JPG, PNG hoặc WebP rõ nét.',true);return;}
 const seq=++photoSeq;lastPhoto=file;
 const text=$('hvaPhotoDraft'),preview=$('hvaPhotoPreview');if(!text)return;const original=text.value;
 if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=URL.createObjectURL(file);if(preview){preview.src=previewUrl;preview.hidden=false;}
 let worker=null,expired=false;photoControls(true);photoStatus('Đang mở và chuẩn hóa ảnh…');
 try{
  const image=await normalizePhoto(file,mode==='ai'?'image/jpeg':'image/png');if(seq!==photoSeq)return;
  if(mode==='ai'){
   if(typeof window.hvaLtApi!=='function')throw Error('Chưa kết nối API lịch tuần.');
   photoStatus('Đang kiểm tra quyền và kết nối Trợ lý HVA–EDOS…');const available=await window.hvaLtApi('vtImageStatus',{imageContext:'LICH_CONG_TAC'});if(seq!==photoSeq)return;
   if(available.version!=='VT_IMAGE_1'||available.calendarVersion!=='VT_CALENDAR_IMAGE_R1'||available.imageContext!=='LICH_CONG_TAC')throw Error('Cần cập nhật module Văn thư để hỗ trợ đọc ảnh lịch. Có thể dùng nút Đọc cục bộ.');
   if(available.enabled!==true)throw Error('Dịch vụ đọc ảnh dùng chung chưa được bật. Có thể dùng nút Đọc cục bộ.');
   if(image.size>8*1024*1024)throw Error('Ảnh sau chuẩn hóa vượt 8 MB. Hãy chụp từng phần.');
   const uri=await bounded(new Promise((resolve,reject)=>{const fr=new FileReader();fr.onload=()=>resolve(String(fr.result||''));fr.onerror=()=>reject(Error('Không mã hóa được ảnh.'));fr.readAsDataURL(image);}),12000,'Không mã hóa được ảnh.');
   if(seq!==photoSeq)return;if(!$('hvaPhotoAIConsent')?.checked)throw Error('Chưa xác nhận quyền gửi ảnh.');
   const m=uri.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/);if(!m)throw Error('Ảnh đã chuẩn hóa không hợp lệ.');
   photoStatus('Trợ lý HVA–EDOS đang đọc ảnh – thầy/cô vui lòng không thao tác…');
   const result=await window.hvaLtApi('vtReadHscvImage',{imageContext:'LICH_CONG_TAC',consent:true,mimeType:m[1],imageBase64:m[2]});if(seq!==photoSeq)return;
   if(result.calendarVersion!=='VT_CALENDAR_IMAGE_R1'||result.imageContext!=='LICH_CONG_TAC'||result.requiresReview!==true||typeof result.proposal?.draft!=='string'||!result.proposal.draft.trim())throw Error('Trợ lý HVA–EDOS chưa trả bản nháp hợp lệ.');
   if(text.value!==original){photoStatus('Đã đọc ảnh nhưng bản nháp đã được chỉnh sửa. Không ghi đè bản đang soạn.',true);return;}
   const parsed=structuredRows(result.proposal);text.value=result.proposal.draft;structuredDraft={value:text.value,result:parsed};photoStatus(parsed.rows.length?'Đã xác định '+parsed.rows.length+' mục lịch. Bấm ĐIỀN VÀO BẢNG LỊCH để chỉnh sửa trực tiếp.'+(parsed.unmapped.length?' Còn '+parsed.unmapped.length+' mục chưa rõ, được giữ riêng để đối chiếu.':''):'Chưa xác định được ngày/buổi. Vui lòng dùng ảnh rõ hơn hoặc nhập trực tiếp vào bảng lịch.',!!parsed.unmapped.length||!parsed.rows.length);return;
  }
  photoStatus('Đang tải bộ nhận dạng tiếng Việt…');const t=await loadTesseract();if(seq!==photoSeq)return;
  const pending=t.createWorker('vie+eng',1,{logger:m=>{if(seq===photoSeq){const p=Number.isFinite(m.progress)?' '+Math.round(m.progress*100)+'%':'';photoStatus((m.status==='recognizing text'?'Đang đọc chữ trên ảnh':'Đang chuẩn bị bộ nhận dạng')+p+'…');}}});
  pending.then(w=>{if(expired||seq!==photoSeq)Promise.resolve(w.terminate()).catch(()=>{});},()=>{});
  try{worker=await bounded(pending,60000,'Không tải được mô hình tiếng Việt trong thời gian cho phép. Kiểm tra mạng rồi bấm Đọc lại ảnh.');}catch(e){expired=true;throw e;}
  if(seq!==photoSeq)return;
  const result=await bounded(worker.recognize(image),90000,'Nhận dạng quá thời gian cho phép. Thử ảnh rõ hơn hoặc nhập thủ công.');
  if(seq!==photoSeq)return;const draft=String(result?.data?.text||'').trim();
  if(!draft||!/[a-zA-ZÀ-ỹ0-9]{2,}/.test(draft))throw Error('Không nhận dạng được chữ có nghĩa. Ảnh viết tay hoặc ảnh mờ có thể vượt khả năng OCR.');
  if(text.value!==original){photoStatus('Đã đọc ảnh nhưng bản nháp đã được chỉnh sửa trong lúc xử lý. Không ghi đè nội dung đang soạn; bấm Đọc lại ảnh khi sẵn sàng.',true);return;}
  text.value=draft;structuredDraft=null;const parsed=parseText(draft);
  photoStatus(parsed.rows.length?'Đã nhận dạng bản nháp; '+parsed.rows.length+' mục có thể phân vào lịch. '+(parsed.unmapped.length?'Còn '+parsed.unmapped.length+' dòng chưa xác định ngày/buổi. ':'')+'Thầy/cô đối chiếu ảnh, chỉnh sửa trước khi điền.':'Đã đọc được chữ nhưng chưa xác định ngày/buổi. Chỉnh bản nháp theo mẫu Thứ Hai sáng: … trước khi điền.',!parsed.rows.length||!!parsed.unmapped.length);
 }catch(e){if(seq===photoSeq)photoStatus('CHƯA ĐỌC ĐƯỢC ẢNH: '+String(e.message||e).slice(0,220)+' Bản nháp cũ được giữ nguyên.',true);}
 finally{if(worker)try{await bounded(Promise.resolve(worker.terminate()),3000,'');}catch(_){}if(seq===photoSeq)photoControls(false);}
}
async function fillDraft(){
 if(!allowed||photoBusy||fillBusy)return;
 const t=$('hvaPhotoDraft')?.value||'',result=currentPhotoDraft(),rows=result.rows;
 if(!rows.length){photoStatus('Chưa xác định được ngày/buổi. Dùng ảnh rõ hơn hoặc nhập trực tiếp vào bảng lịch.',true);return;}
 if(rows.some(r=>!ids.includes(r.id)||!$(r.id)||$(r.id).readOnly||$(r.id).disabled)){photoStatus('Bảng lịch chưa sẵn sàng để chỉnh sửa.',true);return;}
 const editor=$('tab-tao-lich-tuan');if(!editor||editor.classList.contains('hidden')){photoStatus('Vui lòng mở bảng tạo lịch tuần trước khi điền.',true);return;}
 const snapshot=Object.fromEntries(ids.map(id=>[id,$(id)?.value||''])),week=['2','3','4','5','6','7','CN'].map(d=>$('date_'+d)?.value||'').join('|'),changes=mergeCells(rows,snapshot);
 if(!changes.size){photoStatus('Các nội dung này đã có trong bảng lịch. Không điền trùng.');return;}
 if(typeof window.hvaLtDialog!=='function'){photoStatus('Chưa mở được hộp xác nhận EDOS. Vui lòng tải lại trang.',true);return;}
 fillBusy=true;photoControls(false);
 try{
 const existing=[...changes.keys()].filter(id=>snapshot[id].trim()).length;
 if(!await window.hvaLtDialog({title:'ĐIỀN VÀO BẢNG LỊCH',message:'Điền nội dung vào '+changes.size+' ô Sáng, Chiều hoặc Ghi chú?',note:(existing?'Bổ sung vào '+existing+' ô đã có nội dung, không ghi đè. ':'')+(result.unmapped.length?'Còn '+result.unmapped.length+' mục chưa rõ được giữ riêng, không tự gán vào ngày/buổi. ':'')+'Chỉ chỉnh sửa bản đang soạn, không tự lưu hoặc phát hành.',accept:'Điền vào bảng lịch',cancel:'Quay lại',icon:'calendar'}))return;
 if(!allowed||photoBusy||($('hvaPhotoDraft')?.value||'')!==t||editor.classList.contains('hidden')||ids.some(id=>$(id)?.value!==snapshot[id])||week!==['2','3','4','5','6','7','CN'].map(d=>$('date_'+d)?.value||'').join('|')){photoStatus('Lịch hoặc nội dung đã thay đổi. Vui lòng kiểm tra lại trước khi điền.',true);return;}
 for(const [id,value] of changes){const e=$(id);e.value=value;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));fitCalendarCell(e);}
 const first=$(changes.keys().next().value);first?.scrollIntoView({block:'center',behavior:'smooth'});first?.focus({preventScroll:true});
 photoStatus('Đã điền '+changes.size+' ô vào bảng lịch. Thầy/cô chỉnh sửa trực tiếp trước khi lưu.'+(result.unmapped.length?' Còn '+result.unmapped.length+' mục chưa rõ ở bản nháp phía trên.':''),!!result.unmapped.length);
 }finally{fillBusy=false;photoControls(false);}
}
function init(){
 const brand=document.querySelector('.hva-pro-header-inner');if(brand){const legacy=brand.querySelector('.hva-pro-version');if(legacy)legacy.hidden=true;}
 const root=document.createElement('section');root.id='hvaCalendarAssistant';root.className='hva-calendar-assist';root.innerHTML='<h3>🎙 TRỢ LÝ NHẬP LỊCH CÔNG TÁC</h3><p>Chọn nút micro ngay dưới ô Sáng, Chiều hoặc Ghi chú và đọc tiếng Việt. Có thể dán hoặc chọn ảnh lịch để tạo bản nháp.</p><div id="hvaPhotoDrop" class="hva-photo-drop" tabindex="0" role="group" aria-label="Vùng dán ảnh lịch"><strong>DÁN ẢNH LỊCH CÔNG TÁC</strong><p>Sao chép ảnh, bấm vào vùng này rồi nhấn Ctrl+V (Mac: Cmd+V), hoặc kéo thả ảnh.</p><label class="hva-photo-pick">Chọn ảnh từ thiết bị<input id="hvaPhotoInput" type="file" accept="image/*" /></label><span id="hvaPhotoName" aria-live="polite">Chưa có ảnh</span><button type="button" id="hvaPhotoClear" disabled>Bỏ ảnh</button></div><p>Ảnh chỉ dùng để tạo bản nháp, không tự phát hành.</p><img id="hvaPhotoPreview" alt="Ảnh lịch đã tải lên" hidden/><textarea id="hvaPhotoDraft" placeholder="Nội dung nhận dạng để đối chiếu. Chỉnh trực tiếp trong bảng lịch sau khi điền." rows="5"></textarea><label style="display:block;font-size:14px;font-weight:600;color:#183b62;line-height:1.65;margin:10px 0"><input type="checkbox" id="hvaPhotoAIConsent"> Cho phép Trợ lý HVA–EDOS gửi ảnh đến dịch vụ AI của Google để nhận dạng. Chỉ sử dụng ảnh được phép xử lý bằng AI.</label><div class="hva-photo-actions"><button type="button" id="hvaPhotoAI" disabled>ĐỌC BẰNG TRỢ LÝ HVA–EDOS</button><button type="button" id="hvaPhotoRetry" disabled>ĐỌC CHỮ IN (DỰ PHÒNG)</button><button type="button" id="hvaFillDraft">ĐIỀN VÀO BẢNG LỊCH</button></div><div role="status" id="hvaCalendarAssistStatus" aria-live="polite">Dán hoặc chọn ảnh, sau đó chọn cách đọc.</div>';
 const input=$('sang_2');const grid=input?.closest('section')||input?.closest('div[class*="card"]')||input?.closest('table')?.parentElement;
 if(grid)grid.parentElement.insertBefore(root,grid);else document.querySelector('main')?.prepend(root);
 const drop=$('hvaPhotoDrop');drop?.addEventListener('click',e=>{if(!e.target.closest('label,input,button'))drop.focus();});
 drop?.addEventListener('paste',e=>{if(!allowed)return;const file=clipboardPhoto(e.clipboardData);if(!file)return;e.preventDefault();if(photoBusy){photoStatus('Đang đọc ảnh. Vui lòng chờ hoàn tất.',true);return;}stagePhoto(file);});
 drop?.addEventListener('dragover',e=>{if(allowed){e.preventDefault();if(e.dataTransfer)e.dataTransfer.dropEffect=photoBusy?'none':'copy';}});
 drop?.addEventListener('drop',e=>{if(!allowed)return;e.preventDefault();if(photoBusy)return;const files=Array.from(e.dataTransfer?.files||[]);if(files.length!==1){photoStatus('Vui lòng chọn một ảnh mỗi lần.',true);return;}stagePhoto(files[0]);});
 $('hvaPhotoClear')?.addEventListener('click',clearPhoto);
 $('hvaPhotoInput')?.addEventListener('change',e=>{const file=e.target.files?.[0];if(file)stagePhoto(file);e.target.value='';});$('hvaPhotoAIConsent')?.addEventListener('change',()=>photoControls(photoBusy));$('hvaPhotoAI')?.addEventListener('click',()=>{if(lastPhoto&&!photoBusy)void photo(lastPhoto,'ai');});$('hvaFillDraft')?.addEventListener('click',fillDraft);$('hvaPhotoRetry')?.addEventListener('click',()=>{if(lastPhoto&&!photoBusy)void photo(lastPhoto);});
 $('hvaPhotoDraft')?.addEventListener('input',()=>photoControls(photoBusy));secureUI();attachMics();if(allowed)for(const id of ids){const e=$(id);if(e){e.classList.add('hva-calendar-edit-cell');e.addEventListener('input',()=>fitCalendarCell(e));}}photoControls(false);showView();if(!allowed&&!role().hasRole)status('Chưa xác minh vai trò đăng nhập. Chỉ được xem lịch.');
}
const css=document.createElement('style');css.textContent='.hva-pro-version{display:none!important} .hva-mic-btn:active{transform:scale(.98)} .hva-mic-btn:focus-visible{outline:3px solid #fbbf24;outline-offset:2px} @media(max-width:700px){.hva-pro-header-inner{gap:8px!important}.hva-calendar-assist{padding:12px!important;margin:12px 0!important}.hva-calendar-assist h3{font-size:14px!important}#btnDropdownTaoLich{white-space:nowrap!important}.hva-photo-controls{display:block!important}.hva-photo-controls label{display:block!important;margin-bottom:12px}} '+'.hva-calendar-assist{background:#fff;border:1px solid #bbd8f5;border-radius:18px;padding:18px;margin:16px 0;color:#153f67;box-shadow:0 8px 25px #0a4e8520}.hva-calendar-assist h3{font-weight:900;font-size:16px;margin-bottom:8px}.hva-calendar-assist p,.hva-photo-controls span{font-size:12px;color:#536d89;margin-bottom:12px}.hva-photo-controls{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin:10px 0}.hva-photo-controls label{cursor:pointer;font-weight:800}.hva-photo-controls input{font-size:11px;max-width:100%}.hva-calendar-assist textarea{width:100%;padding:10px;border:1px solid #c1d7ee;border-radius:10px;display:block;margin:10px 0;font-size:13px}.hva-calendar-assist button,.hva-mic-btn{background:#075b9c;color:#fff;border:0;border-radius:8px;padding:8px 11px;font-size:11px;font-weight:800;cursor:pointer}.hva-mic-btn{display:block;margin:5px 0;background:#e4f2ff;color:#075b9c;border:1px solid #bbd9f5}.hva-calendar-assist #hvaPhotoPreview{max-width:100%;max-height:250px;object-fit:contain;margin:12px 0;border-radius:8px}.hva-calendar-assist #hvaCalendarAssistStatus{margin-top:10px;font-size:12px;color:#24628f}';css.textContent+=' .hva-calendar-assist .hva-photo-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:14px 0 0}.hva-calendar-assist .hva-photo-actions button{box-sizing:border-box;width:100%;min-width:0;min-height:44px;white-space:normal;overflow-wrap:anywhere;line-height:1.4;font-size:13px;padding:10px 12px;margin:0}.hva-calendar-assist .hva-photo-actions #hvaFillDraft{grid-column:1/-1;background:#1C6BFF}.hva-calendar-assist .hva-photo-actions button:disabled{background:#e5edf7!important;color:#536b85!important;cursor:not-allowed}.hva-calendar-assist .hva-photo-actions button:focus-visible{outline:3px solid #FF9B25;outline-offset:2px}@media(max-width:700px){.hva-calendar-assist .hva-photo-actions{grid-template-columns:minmax(0,1fr);gap:10px}.hva-calendar-assist .hva-photo-actions button{font-size:14px;min-height:46px}}';css.textContent+=' .hva-calendar-assist .hva-photo-drop{border:2px dashed #aac9ec;background:#f4f8ff;border-radius:12px;padding:16px;text-align:center;margin:12px 0;outline:none;display:flex;flex-direction:column;align-items:center;gap:8px}.hva-photo-drop:focus-within{border-color:#1C6BFF;box-shadow:0 0 0 3px #1c6bff20}.hva-photo-drop p{margin:0;font-size:13px}.hva-photo-drop .hva-photo-pick{position:relative;display:inline-flex;align-items:center;justify-content:center;min-height:42px;padding:8px 16px;background:white;border:1px solid #adc9ed;border-radius:8px;color:#1556cb;font-weight:700;cursor:pointer;overflow:hidden}.hva-photo-pick input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}.hva-photo-drop #hvaPhotoName{font-size:12px;color:#526b85}.hva-photo-drop #hvaPhotoClear{background:white;color:#1556cb;border:1px solid #adc9ed;min-height:36px}.hva-photo-drop #hvaPhotoClear:disabled{opacity:.5;cursor:not-allowed}';css.textContent+=' .hva-calendar-edit-cell{font-size:16px!important;line-height:1.6!important;color:#172b40!important;background:#fff!important;min-height:72px;overflow-y:hidden;font-weight:500!important;resize:vertical!important}.hva-calendar-edit-cell::placeholder{color:#718096!important;font-weight:400!important;font-size:13px!important}.hva-calendar-assist #hvaPhotoDraft{font-size:15px!important;line-height:1.6;color:#172b40;background:#fff;min-height:110px}.hva-calendar-assist #hvaPhotoPreview{max-height:460px!important}.hva-calendar-assist #hvaCalendarAssistStatus{font-size:14px!important}';document.head.appendChild(css);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();