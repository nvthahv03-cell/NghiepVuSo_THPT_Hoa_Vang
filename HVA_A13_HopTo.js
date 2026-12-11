/* A.1.3 (2) only. Authenticated server storage, draft on device, print for real signatures. */
(function(){'use strict';
const params=new URLSearchParams(location.search);if(params.get('type')!=='hop')return;
const adminView=params.get('view')==='qt',testView=params.get('test')==='1'&&!adminView;
const testTeams=['Toán - Tin','Ngữ văn','Ngoại Ngữ','Sử - Địa - GD KT&PL','Vật lí - Công nghệ','Hóa học','Sinh - GDTC - QPAN'];
let testTeam='',testRows=[];
const $=id=>document.getElementById(id),URL_API='https://script.google.com/macros/s/AKfycbzZBemNxnkqhIT2iz0CdtdFJqhlOu8LgZMzmnNjMxSGZRrz-ULuvEZb7MbKoufelWNY/exec';
const fields=['date','type','start','end','activityTitle','place','chair','secretary','total','present','absent','previous','content','discussion','conclusion','evidence'];
let cap=null,owner='',busy=false,lastSaved=null,previewSnapshot='',requestEpoch=0,signEpoch=0,signToken='',signImage='';
function auth(){const a=window.HVAPersonnel?.ensureAuth?.();if(!a?.getSessionState?.().validLocal)throw Error('Vui lòng đăng nhập lại HVA–EDOS.');return a;}
function token(){try{return String(auth().withAuthBody({}).sessionToken||'');}catch(_){return '';}}
async function api(action,body={}){if(testView&&action!=='a13HopCapabilities'&&!(action==='a13HopReadImages'&&cap?.canTestReadImages===true&&body.testMode===true))throw Error('Chế độ kiểm thử: không gọi tuyến lưu, ký hoặc truy xuất hồ sơ thật.');const t=token();if(!t)throw Error('Phiên đăng nhập đã hết hạn.');const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),45000);try{const r=await auth().postJson(URL_API,{action,...body},{signal:controller.signal});if(!r.ok)throw Error('Chưa kết nối được hệ thống.');const d=await r.json();if(t!==token())throw Error('Tài khoản đã thay đổi.');if(d.success!==true)throw Error(d.message||'Chưa xác nhận được kết quả.');return d;}finally{clearTimeout(timer);}}
function status(s,error=false){const n=$('hopStatus');n.textContent=s;n.dataset.error=String(error);}
function collect(){const d={};for(const k of fields)d[k]=$(k).value.trim();d.method=$('hopMethod').value;d.tasks=[...$('tasks').querySelectorAll('.task-row')].map(r=>Object.fromEntries([...r.querySelectorAll('[data-field]')].map(x=>[x.dataset.field,x.value.trim()])));return d;}
function key(){return (testView?'HVA_A13_TEST_DRAFT_'+testTeam+'_':'HVA_A13_HOP_DRAFT_')+cap.actor.username;}
function available(){return !!(!adminView&&cap&&owner&&owner===token()&&(testView?cap.canReadAll&&testTeam:cap.canSave));}
function controls(){for(const id of ['hopSaveDraft','hopPreview','hopRecord','hopRestore'])$(id).disabled=busy||!available()||(id==='hopRestore'&&!sessionStorage.getItem(key()));photoControls();}
function appendTasks(rows){$('tasks').replaceChildren();for(const item of rows||[]){$('add').click();const row=$('tasks').lastElementChild;for(const input of row.querySelectorAll('[data-field]'))input.value=String(item[input.dataset.field]||'');}}
function saveDraft(){if(!available())return;try{sessionStorage.setItem(key(),JSON.stringify(collect()));status('Đã lưu bản nháp trong phiên trình duyệt này. Chưa ghi sổ.');document.dispatchEvent(new Event('hopDraftSaved'));controls();}catch(_){status('Không lưu được bản nháp. Không đóng trang.',true);}}
function restore(){if(!available())return;try{const d=JSON.parse(sessionStorage.getItem(key())||'null');if(!d)return;if(!confirm('Khôi phục bản nháp đã lưu trong phiên này?'))return;for(const k of fields)$(k).value=String(d[k]??'');$('hopMethod').value=d.method||'';appendTasks(d.tasks);$('total').dispatchEvent(new Event('input',{bubbles:true}));status('Đã khôi phục bản nháp.');}catch(e){status('Không đọc được bản nháp.',true);}}
function node(tag,text,parent,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;if(parent)parent.append(n);return n;}
function fmt(s){return /^\d{4}-\d{2}-\d{2}$/.test(s||'')?s.split('-').reverse().join('/'):s||'';}
function render(d,receipt){const out=$('hopPaper');out.replaceChildren();const hdr=node('div',undefined,out,'hop-paper-head');const left=node('div',undefined,hdr);node('div','TRƯỜNG THPT HÒA VANG',left);node('strong','TỔ '+(testView?testTeam:(d.team||cap.actor.team)).toUpperCase(),left,'hop-school-rule');const right=node('div',undefined,hdr);node('strong','CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM',right);node('strong','Độc lập - Tự do - Hạnh phúc',right,'hop-motto-rule');node('h2','BIÊN BẢN HỌP TỔ CHUYÊN MÔN',out);node('p','Năm học 2026–2027',out,'hop-center');if(testView)node('p','KIỂM THỬ – KHÔNG CÓ GIÁ TRỊ PHÁP LÝ',out,'hop-center hop-bold');node('p',receipt?receipt.status+' | Mã hồ sơ: '+receipt.id:'BẢN DỰ THẢO – CHƯA GHI SỔ',out,'hop-center hop-state');node('p',d.activityTitle,out,'hop-center hop-bold');
const line=(k,v)=>{const p=node('p',undefined,out);node('strong',k+': ',p);p.append(document.createTextNode(v||'—'));};
line('Thời gian',d.start+(d.end?' – '+d.end:'')+', ngày '+fmt(d.date));line('Địa điểm',d.place);line('Chủ trì',d.chair);line('Thư ký',d.secretary);line('Thành viên','Có mặt '+d.present+'/'+d.total+'; vắng '+(Number(d.total)-Number(d.present)));if(d.absent)line('Vắng mặt và lý do',d.absent);
node('h3','I. NỘI DUNG CUỘC HỌP',out);for(const [k,v] of [['Đánh giá nhiệm vụ kỳ trước',d.previous],['Nội dung cuộc họp',d.content],['Ý kiến thảo luận',d.discussion],['Kết luận của chủ trì',d.conclusion]])if(v)line(k,v);
if(d.tasks?.length){node('h3','II. PHÂN CÔNG NHIỆM VỤ',out);const table=node('table',undefined,out),head=node('tr',undefined,table);for(const h of ['STT','Nhiệm vụ','Người thực hiện','Thời hạn'])node('th',h,head);d.tasks.forEach((x,i)=>{const tr=node('tr',undefined,table);for(const v of [String(i+1),x.task,x.person,fmt(x.due)])node('td',v,tr);});}
if(d.evidence)line('Tài liệu kèm theo',d.evidence);if(d.end)node('p','Cuộc họp kết thúc lúc '+d.end+' cùng ngày.',out);
const sign=node('div',undefined,out,'hop-sign');for(const [role,name] of [['THƯ KÝ',d.secretary],['CHỦ TRÌ',d.chair]]){const s=node('div',undefined,sign);node('strong',role,s);const proof=receipt?.proofs?.[role==='THƯ KÝ'?'secretary':'chair'];node('p',proof?(testView?'Đã xác nhận mô phỏng':'Đã xác nhận điện tử nội bộ'):receipt?.method==='ELECTRONIC'?'Chờ xác nhận điện tử':'(Ký, ghi rõ họ tên)',s);if(proof)node('p',new Date(proof.at).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}),s);else if(receipt?.method!=='ELECTRONIC')node('div',undefined,s,'hop-sign-space');node('strong',name,s);}
}
function check(){ $('check').click();if(! $('form').checkValidity())return false;const d=collect();if(!['PAPER','ELECTRONIC'].includes(d.method)){status('Chọn hình thức ký.',true);return false;}if(d.method==='ELECTRONIC'&&!testView&&!cap.canElectronic){status('Chưa kết nối bộ xác thực ký điện tử.',true);return false;}if(!d.total||!d.present||+d.present<1||+d.present>+d.total||d.chair.trim().toLowerCase()===d.secretary.trim().toLowerCase()){status('Kiểm tra số thành viên, chủ trì và thư ký.',true);return false;}return true;}
function preview(){if(!available()||!check())return;const d=collect();lastSaved=null;clearSign();$('hopSignBox').hidden=true;$('hopTestSign').hidden=true;$('hopDialogStatus').textContent=(testView?'MÔ PHỎNG – ':'')+'Hình thức ký: '+(d.method==='PAPER'?'Ký tay':'Ký điện tử nội bộ');previewSnapshot=JSON.stringify(d);render(d,null);$('hopPreviewRecord').hidden=false;$('hopDialog').showModal();}
async function record(){if(busy||!available()||!check())return;const d=collect(),snap=JSON.stringify(d);if(previewSnapshot!==snap){status('Nội dung đã thay đổi, vui lòng xem trước lại.',true);return;}if(testView){if(!confirm('Ghi sổ MÔ PHỎNG trên thiết bị? Không gửi Backend.'))return;const item={id:'TEST-'+Date.now(),team:testTeam,title:d.activityTitle,date:d.date,form:d,method:d.method,status:'KIỂM THỬ – đã ghi sổ mô phỏng',proofs:{}};testRows.push(item);sessionStorage.removeItem(key());showSaved(item);status(item.status);document.dispatchEvent(new Event('hopDraftSaved'));void loadSaved();return;}if((!d.end||d.type==='Họp định kỳ')&&cap.meetingRules!=='A13_HOP_PERIODIC_OPTIONAL_END_R1'){status('Backend chưa cập nhật quy tắc họp định kỳ / giờ kết thúc không bắt buộc. Có thể lưu nháp và xem trước; chưa ghi sổ chính thức.',true);$('hopDialogStatus').textContent=$('hopStatus').textContent;return;}if(!confirm('Xác nhận cuộc họp đã kết thúc và lưu biên bản theo nội dung thực tế? Không tự giao nhiệm vụ.'))return;busy=true;controls();$('hopPreviewRecord').disabled=true;$('hopClose').disabled=true;$('hopPrint').disabled=true;status('Đang lưu biên bản…');$('hopDialogStatus').textContent='Đang lưu và đối chiếu dữ liệu…';try{const t=token(),hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(cap.actor.username+'|'+snap)),requestId='A13_'+Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');if(t!==token()||snap!==JSON.stringify(collect()))throw Error('Nội dung hoặc tài khoản đã thay đổi.');const res=await api('a13HopSave',{form:d,method:d.method,requestId,confirmed:true,meetingCompleted:true});if(!res.id||res.team!==cap.actor.team||!res.item||res.item.method!==d.method)throw Error('Chưa xác nhận hồ sơ đã lưu.');sessionStorage.removeItem(key());showSaved(res.item);$('hopDialogStatus').textContent='Đã lưu thành công. Cảm ơn thầy/cô! '+(d.method==='PAPER'?'In biên bản để hai người ký tay.':'Chủ trì và thư ký xác nhận bằng tài khoản riêng.');status(res.status);document.dispatchEvent(new Event('hopDraftSaved'));void loadSaved();}catch(e){$('hopDialogStatus').textContent='Chưa xác nhận lưu: '+e.message+' Có thể kiểm tra và thử lại cùng nội dung; hệ thống chống ghi trùng.';status($('hopDialogStatus').textContent,true);}finally{busy=false;$('hopClose').disabled=false;$('hopPrint').disabled=false;$('hopPreviewRecord').disabled=false;controls();}}
function clearSign(){signEpoch++;signToken='';signImage='';$('hopCCCD').value='';$('hopSignImage').value='';$('hopSignConfirm').checked=false;$('hopSignMsg').textContent='';signControls();}
function signRole(item){if(testView)return '';return item?.chairSigner===cap?.actor.username?'chair':item?.secretarySigner===cap?.actor.username?'secretary':'';}
function signControls(){const role=signRole(lastSaved);$('hopSignSubmit').disabled=busy||!role||!!lastSaved?.proofs?.[role]||!signToken||!signImage||!$('hopSignConfirm').checked||owner!==token();}
function showSaved(item){clearSign();lastSaved=item;render(item.form,item);$('hopPreviewRecord').hidden=true;$('hopDialogStatus').textContent=item.status;const role=signRole(item);$('hopTestSign').hidden=!(testView&&item.method==='ELECTRONIC');$('hopSignBox').hidden=testView||adminView||!(item.method==='ELECTRONIC'&&cap?.canElectronic&&role&&!item.proofs?.[role]);$('hopSignRole').textContent=role==='chair'?'Chủ trì xác nhận':'Thư ký xác nhận';signControls();}
async function loadSaved(){
 const t=token(),seq=requestEpoch,root=$('hopSavedList');
 if(testView){if(!available())return;root.replaceChildren();for(const item of testRows.filter(x=>x.team===testTeam)){const row=node('div',undefined,root,'hop-saved-row');node('strong',item.title+' · '+item.status,row);const b=node('button','Mở bản mô phỏng',row,'secondary');b.type='button';b.onclick=()=>{if(!available())return;showSaved(item);$('hopDialog').showModal();};}if(!root.children.length)node('p','Chưa có bản ghi mô phỏng trong phiên này.',root);return;}
 if(!cap||!t||owner!==t||adminView&&!cap.canReadAll||!adminView&&cap.canReadAll)return;
 $('hopSavedReload').disabled=true;root.textContent='Đang tải dữ liệu – Thầy cô vui lòng không thao tác!';
 try{
  const data=await api('a13HopList');if(t!==token()||owner!==t||seq!==requestEpoch)return;
  if(!Array.isArray(data.items))throw Error('Máy chủ chưa trả danh sách hợp lệ.');
  root.replaceChildren();for(const item of data.items){const row=node('div',undefined,root,'hop-saved-row');node('strong',fmt(item.date)+' · '+item.title,row);node('p',item.team+' · '+item.status,row);const b=node('button','Mở biên bản',row,'secondary');b.type='button';b.onclick=()=>{if(busy||owner!==token())return;showSaved(item);$('hopDialog').showModal();};}
  if(!data.items.length)node('p',cap.canReadAll?'Chưa có biên bản của các tổ chuyên môn trong dữ liệu đã tải.':'Chưa có biên bản được giao ký hoặc đã lập.',root);
 }catch(e){if(seq===requestEpoch&&owner===t)root.textContent='Chưa tải được biên bản: '+e.message;}
 finally{if(seq===requestEpoch)$('hopSavedReload').disabled=false;}
}
async function verifySigner(){if(testView)return;const role=signRole(lastSaved),t=token(),epoch=++signEpoch,cccd=$('hopCCCD').value.trim();signToken='';$('hopCCCD').value='';signControls();if(!role||!/^\d{12}$/.test(cccd)){ $('hopSignMsg').textContent='Nhập đúng CCCD 12 chữ số của chính mình.';return;} $('hopVerify').disabled=true;$('hopSignMsg').textContent='Đang xác thực…';try{const d=await api('nvsA11VerifySigner',{username:cap.actor.username,cccd});if(epoch!==signEpoch||t!==token())return;if(!d.verificationToken)throw Error('Chưa xác thực được người ký.');signToken=String(d.verificationToken);$('hopSignMsg').textContent='Xác thực thành công.';}catch(e){if(epoch===signEpoch)$('hopSignMsg').textContent='Chưa xác thực được CCCD.';}finally{$('hopVerify').disabled=false;signControls();}}
function readSignature(){const f=$('hopSignImage').files?.[0];signImage='';$('hopSignConfirm').checked=false;signControls();if(!f)return;if(f.size>1000000||!['image/png','image/jpeg','image/webp'].includes(f.type)){$('hopSignMsg').textContent='Chọn ảnh chữ ký PNG/JPEG/WebP tối đa 1 MB.';return;}const epoch=signEpoch,r=new FileReader();r.onload=()=>{if(epoch!==signEpoch||$('hopSignImage').files?.[0]!==f)return;signImage=String(r.result);signControls();};r.onerror=()=>{$('hopSignMsg').textContent='Không đọc được ảnh chữ ký.';};r.readAsDataURL(f);}
async function signSaved(){if(testView)return;const item=lastSaved,role=signRole(item),t=token();if(busy||!role||!signToken||!signImage||!$('hopSignConfirm').checked||owner!==t)return;busy=true;signControls();$('hopClose').disabled=true;$('hopPrint').disabled=true;$('hopSignMsg').textContent='Đang xác nhận và đối chiếu…';try{const d=await api('a13HopSign',{id:item.id,signing:{method:'ELECTRONIC',snapshot:item.snapshot,confirmed:true,verificationToken:signToken,signerVerified:true,signed:true,chuKyBase64:signImage}});if(t!==token()||d.item?.id!==item.id||!d.item.proofs?.[role])throw Error('Chưa xác nhận được kết quả ký.');showSaved(d.item);$('hopDialogStatus').textContent=d.item.status+' — Cảm ơn thầy/cô!';void loadSaved();}catch(e){clearSign();$('hopSignMsg').textContent=e.message+' Kiểm tra lại hồ sơ trước khi ký lại.';}finally{busy=false;$('hopClose').disabled=false;$('hopPrint').disabled=false;signControls();}}
function gate(message,error=false,retry=false){
 $('form').hidden=true;$('teamAssistant').hidden=true;$('hopPhotoCard').hidden=true;$('hopSaved').hidden=true;
 $('hopRoleNote').hidden=true;$('hopAdminLink').hidden=true;$('hopTestLink').hidden=true;$('hopTestPanel').hidden=true;$('hopSavedList').replaceChildren();$('hopAccess').hidden=false;
 $('hopAccessText').textContent=message;$('hopAccessText').style.color=error?'#b4232c':'#1556cb';$('hopAccessRetry').hidden=!retry;
}
async function probe(){
 const seq=++requestEpoch,t=token();
 if(owner&&owner!==t){testRows=[];testTeam='';resetPhotos();clearSign();if($('hopDialog').open)$('hopDialog').close();}
 cap=null;owner='';gate('Đang xác thực quyền truy cập biên bản – Thầy cô vui lòng không thao tác!');controls();
 try{
  const d=await api('a13HopCapabilities');
  if(seq!==requestEpoch||t!==token())return;
  if(d.version!=='A13_HOP_R2'||!d.actor?.username||typeof d.canSave!=='boolean'||typeof d.canReadAll!=='boolean')throw Error('Chưa xác nhận được quyền phân hệ.');
  cap=d;owner=t;$('team').value=d.actor.team||'';
  if(testView){if(!d.canReadAll){gate('Chỉ BGH đã xác thực mới được kiểm thử.',true,false);return;}
   $('hopAccess').hidden=true;$('hopTestPanel').hidden=false;$('hopTestTeam').replaceChildren(new Option('Chọn tổ chuyên môn',''),...testTeams.map(x=>new Option(x,x)));$('hopTestTeam').value='';testTeam='';$('hopTestTeam').onchange=()=>{if(!cap?.canReadAll||owner!==token())return;if($('form').hidden===false&&!confirm('Đổi tổ kiểm thử? Dữ liệu chưa lưu sẽ bị xóa.')){$('hopTestTeam').value=testTeam;return;}testTeam=$('hopTestTeam').value;resetPhotos();$('form').reset();$('tasks').replaceChildren();$('team').value=testTeam;const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());$('date').value=['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-');$('aiPrompt').value='';$('aiResult').value='';$('aiOutput').hidden=true;$('chair').value='Chủ trì mẫu';$('secretary').value='Thư ký mẫu';$('hopMethod').querySelector('[value=ELECTRONIC]').disabled=false;$('hopSavedTitle').textContent='SỔ KIỂM THỬ – DỮ LIỆU MÔ PHỎNG';$('form').hidden=$('teamAssistant').hidden=$('hopPhotoCard').hidden=$('hopSaved').hidden=!testTeam;status('KIỂM THỬ – không lưu vào kho chính thức.');controls();void loadSaved();};return;}
  if(adminView&&!d.canReadAll){gate('Chỉ Ban Giám hiệu có quyền tra cứu biên bản tại Quản trị.',true,false);return;}
  if(!adminView&&d.canReadAll){$('hopAccess').hidden=true;$('hopRoleNote').textContent='Tác vụ lập biên bản dành cho TTCM. Ban Giám hiệu tra cứu hồ sơ tại Quản trị.';$('hopRoleNote').hidden=false;$('hopAdminLink').hidden=false;$('hopTestLink').hidden=false;return;}
  $('hopMethod').querySelector('[value=ELECTRONIC]').disabled=!d.canElectronic;
  $('hopSavedTitle').textContent=d.canReadAll?'BIÊN BẢN CÁC TỔ CHUYÊN MÔN':d.canSave?'BIÊN BẢN ĐÃ LẬP / CẦN KÝ':'BIÊN BẢN ĐƯỢC GIAO KÝ';
  if(adminView||!d.canSave){
   $('hopRoleNote').textContent=d.canReadAll?'Ban Giám hiệu · Tra cứu biên bản các tổ chuyên môn.':'Mở biên bản được giao ký bên dưới.';
   $('hopRoleNote').hidden=false;
  }else{
   if(!$('chair').value)$('chair').value=d.actor.name;
   if(!$('total').value&&d.members?.length)$('total').value=d.members.length;
   const list=$('hopMembers');list.replaceChildren();for(const p of d.members||[]){const o=document.createElement('option');o.value=p.name;list.append(o);}
   status('Sẵn sàng lập biên bản tổ '+d.actor.team+'.');
   $('hopPhotoCard').hidden=false;$('form').hidden=false;$('teamAssistant').hidden=false;
  }
  $('hopAccess').hidden=true;$('hopSaved').hidden=false;void loadSaved();
 }catch(e){if(seq===requestEpoch){cap=null;owner='';gate('Chưa xác thực được quyền: '+e.message,true,true);}}
 finally{if(seq===requestEpoch)controls();}
}

// Image intake is separate from signature verification and never auto-saves a record.
let photos=[],photoResult=null,photoBusy=false,photoEpoch=0;
const photoLabels={date:'Ngày họp',type:'Loại cuộc họp',start:'Giờ bắt đầu',end:'Giờ kết thúc',activityTitle:'Tên cuộc họp',place:'Địa điểm',chair:'Chủ trì',secretary:'Thư ký',total:'Tổng số thành viên',present:'Số có mặt',absent:'Vắng mặt và lý do',previous:'Đánh giá nhiệm vụ kỳ trước',content:'Nội dung cuộc họp',discussion:'Ý kiến thảo luận',conclusion:'Kết luận của chủ trì'};
function photoStatus(s,error=false){$('hopPhotoStatus').textContent=s;$('hopPhotoStatus').dataset.error=String(error);}
function photoAllowed(){return available()&&(testView||cap.canReadImages===true);}
function photoControls(){
 const allowed=photoAllowed()&&!busy&&!photoBusy;
 for(const id of ['hopPhotoCamera','hopPhotoPick','hopPhotoClear','hopPhotoConsent'])$(id).disabled=!allowed;
 $('hopPhotoRead').disabled=!allowed||!photos.length||!$('hopPhotoConsent').checked;
 $('hopPhotoApply').disabled=!allowed||!photoResult;
 $('hopPhotoAvailability').textContent=testView?(cap?.canTestReadImages?'KIỂM THỬ: chỉ dùng ảnh giả định; AI đọc ảnh thật.':'KIỂM THỬ: chọn ảnh để thử thao tác; nút đọc trả dữ liệu mẫu, không đọc ảnh thật.') : !available()?'Đang kiểm tra quyền lập biên bản.':cap.canReadImages?'Chụp hoặc tải ảnh sổ giấy, theo đúng thứ tự trang.':'Chức năng đọc ảnh chưa được kết nối; vẫn có thể nhập biên bản trực tiếp.';
 for(const b of $('hopPhotoPages').querySelectorAll('button'))b.disabled=!allowed||b.dataset.edge==='1';
}
function invalidatePhoto(){photoEpoch++;photoResult=null;$('hopPhotoResult').hidden=true;$('hopPhotoFields').replaceChildren();$('hopPhotoUncertain').replaceChildren();}
function resetPhotos(){invalidatePhoto();photos.forEach(x=>URL.revokeObjectURL(x.url));photos=[];$('hopPhotoConsent').checked=false;paintPhotos();}
function paintPhotos(){const root=$('hopPhotoPages');root.replaceChildren();photos.forEach((x,i)=>{
 const row=node('div',undefined,root,'hop-photo-row');const img=node('img',undefined,row);img.src=x.url;img.alt='Trang '+(i+1);const info=node('div',undefined,row);node('strong','Trang '+(i+1),info);node('small',x.file.name+' · '+Math.ceil(x.file.size/1024)+' KB',info);
 const a=node('div',undefined,row,'hop-photo-order');
 for(const [label,delta] of [['↑',-1],['↓',1],['Xóa',0]]){const b=node('button',label,a,'secondary');b.type='button';b.setAttribute('aria-label',delta===0?'Xóa trang '+(i+1):'Chuyển trang '+(i+1)+(delta<0?' lên':' xuống'));b.dataset.edge=String(delta!==0&&(i+delta<0||i+delta>=photos.length)?1:0);b.onclick=()=>{if(!photoAllowed()||photoBusy||busy)return;if(delta===0){URL.revokeObjectURL(x.url);photos.splice(i,1);}else if(i+delta>=0&&i+delta<photos.length){[photos[i],photos[i+delta]]=[photos[i+delta],photos[i]];}invalidatePhoto();paintPhotos();};}
 });photoControls();}
function addPhotos(files){if(!photoAllowed()||photoBusy||busy)return;
 const incoming=Array.from(files||[]);if(!incoming.length)return;
 if(photos.length+incoming.length>6){photoStatus('Tối đa 6 ảnh mỗi lượt. Chia thành nhóm trang nhỏ hơn.',true);return;}
 if(incoming.some(f=>!['image/png','image/jpeg','image/webp'].includes(f.type)||!f.size||f.size>4*1024*1024)||photos.reduce((n,x)=>n+x.file.size,0)+incoming.reduce((n,f)=>n+f.size,0)>8*1024*1024){photoStatus('Ảnh PNG/JPEG/WebP, tối đa 4 MB/trang và 8 MB/lượt. Chọn ảnh nhỏ hơn.',true);return;}
 for(const file of incoming)photos.push({file,url:URL.createObjectURL(file)});
 invalidatePhoto();paintPhotos();photoStatus('Đã chọn '+photos.length+' trang. Kiểm tra thứ tự rồi đọc ảnh.');
}
function readFile(f){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>{const s=String(reader.result||''),i=s.indexOf(',');if(i<0)return reject(Error('Không đọc được ảnh.'));resolve({mimeType:f.type,imageBase64:s.slice(i+1)});};reader.onerror=()=>reject(Error('Không đọc được ảnh.'));reader.readAsDataURL(f);});}
function paintPhotoProposal(p){
 const root=$('hopPhotoFields'),warnings=$('hopPhotoUncertain');root.replaceChildren();warnings.replaceChildren();
 for(const [k,v] of Object.entries(p.fields||{})){if(!Object.hasOwn(photoLabels,k)||typeof v!=='string'||!v)continue;
  const row=node('label',undefined,root,'hop-photo-field');const ck=node('input',undefined,row);ck.type='checkbox';ck.dataset.photoField=k;const current=$(k).value.trim();ck.checked=!current||current===v;
  const box=node('div',undefined,row);node('strong',photoLabels[k],box);node('div',v,box,'hop-photo-value');if(current&&current!==v)node('small','Đang có nội dung: '+current+' — chỉ thay khi tích chọn.',box,'hop-photo-old');
 }
 if(p.tasks?.length){const row=node('label',undefined,root,'hop-photo-field');const ck=node('input',undefined,row);ck.type='checkbox';ck.dataset.photoField='tasks';ck.checked=!$('tasks').children.length;const box=node('div',undefined,row);node('strong','Thêm '+p.tasks.length+' nhiệm vụ nhận dạng được',box);p.tasks.forEach(x=>node('div',x.task+' · '+x.person+' · '+fmt(x.due),box,'hop-photo-value'));}
 for(const x of p.uncertain||[])node('li',String(x),warnings);$('hopPhotoWarning').hidden=!warnings.children.length;
 $('hopPhotoResult').hidden=false;photoControls();
}
async function readPhotos(){
 if(!photoAllowed()||photoBusy||busy||!photos.length||!$('hopPhotoConsent').checked)return;
 const t=token(),seq=++photoEpoch;photoBusy=true;photoResult=null;$('hopPhotoResult').hidden=true;photoControls();photoStatus('Đang đọc '+photos.length+' trang biên bản…');
 try{const images=await Promise.all(photos.map(x=>readFile(x.file)));if(t!==token()||seq!==photoEpoch||!photoAllowed())throw Error('Phiên hoặc ảnh đã thay đổi.');
 const d=testView&&!cap.canTestReadImages?{requiresReview:true,pages:images.length,proposal:{fields:{activityTitle:'Cuộc họp kiểm thử (dữ liệu mẫu)',content:'Nội dung giả định để kiểm tra chức năng điền biểu mẫu.',conclusion:'Kết luận mẫu – không trích xuất từ ảnh.'},tasks:[],uncertain:['Mô phỏng: ảnh chưa được AI đọc.']}}:await api('a13HopReadImages',{images,consent:true,...(testView?{testMode:true}:{})});
 if(t!==token()||seq!==photoEpoch||!photoAllowed())return;
 if(d.requiresReview!==true||!d.proposal||typeof d.proposal.fields!=='object'||!Array.isArray(d.proposal.tasks)||!Array.isArray(d.proposal.uncertain))throw Error('Kết quả chưa đúng biểu mẫu.');
 photoResult=d.proposal;paintPhotoProposal(photoResult);photoStatus(testView&&!cap.canTestReadImages?'Đã tạo dữ liệu MÔ PHỎNG, không phải kết quả đọc ảnh.':'Đã đọc '+d.pages+' trang. Đối chiếu ảnh và chọn nội dung cần điền.');}
 catch(e){if(seq===photoEpoch&&t===token())photoStatus(e.name==='AbortError'?'Trợ lý chưa phản hồi. Thử chia nhóm ảnh nhỏ hơn.':e.message,true);}
 finally{photoBusy=false;photoControls();}
}
function applyPhotos(){
 if(!photoAllowed()||!photoResult||busy||photoBusy)return;
 const selected=[...$('hopPhotoFields').querySelectorAll('input:checked')].map(x=>x.dataset.photoField);
 if(!selected.length)return photoStatus('Chọn nội dung cần điền.',true);
 const overwrite=selected.filter(k=>k!=='tasks'&&$(k).value.trim()&&$(k).value.trim()!==photoResult.fields[k]);
 if(!confirm('Điền nội dung đã chọn vào biên bản? '+(overwrite.length?'Thay nội dung hiện tại tại: '+overwrite.map(k=>photoLabels[k]).join(', ')+'. ':'')+'Rà soát kỹ trước khi ghi sổ.'))return;
 for(const k of selected){if(k==='tasks'){const old=collect().tasks,keys=new Set(old.map(x=>JSON.stringify(x)));for(const x of photoResult.tasks){if(keys.has(JSON.stringify(x)))continue;$('add').click();const row=$('tasks').lastElementChild;for(const el of row.querySelectorAll('[data-field]'))el.value=x[el.dataset.field]||'';keys.add(JSON.stringify(x));}continue;}
 if(Object.hasOwn(photoLabels,k)&&typeof photoResult.fields[k]==='string'){$(k).value=photoResult.fields[k];$(k).dispatchEvent(new Event('input',{bubbles:true}));}}
 $('form').dispatchEvent(new Event('input',{bubbles:true}));previewSnapshot='';photoStatus('Đã điền nội dung đã chọn. Rà soát các vị trí chưa rõ và thông tin bắt buộc; chưa ghi sổ.');$('form').scrollIntoView({behavior:'smooth',block:'start'});
}
function initPhotos(){
 for(const id of ['hopPhotoCamera','hopPhotoPick'])$(id).onchange=e=>{addPhotos(e.target.files);e.target.value='';};
 $('hopPhotoPaste').addEventListener('paste',e=>{const fs=[...(e.clipboardData?.items||[])].filter(x=>x.kind==='file'&&x.type.startsWith('image/')).map(x=>x.getAsFile()).filter(Boolean);if(fs.length){e.preventDefault();addPhotos(fs);}});
 $('hopPhotoClear').onclick=()=>{if(!photoBusy){resetPhotos();photoStatus('Đã bỏ ảnh đang chọn.');}};
 $('hopPhotoConsent').onchange=photoControls;$('hopPhotoRead').onclick=readPhotos;$('hopPhotoApply').onclick=applyPhotos;
 photoControls();
}

function init(){initPhotos();for(const [id,role] of [['hopTestChair','chair'],['hopTestSecretary','secretary']])$(id).onclick=()=>{if(!testView||!available()||!lastSaved||!testRows.includes(lastSaved))return;lastSaved.proofs[role]={at:new Date().toISOString()};lastSaved.status='KIỂM THỬ – '+(lastSaved.proofs.chair&&lastSaved.proofs.secretary?'đủ hai xác nhận mô phỏng':'chờ xác nhận mô phỏng còn lại');showSaved(lastSaved);void loadSaved();};$('hopSaveDraft').onclick=saveDraft;$('hopRestore').onclick=restore;$('hopPreview').onclick=preview;$('hopRecord').onclick=preview;$('hopPreviewRecord').onclick=record;$('hopClose').onclick=()=>{if(!busy)$('hopDialog').close();};$('hopPrint').onclick=()=>window.print();$('hopDialog').addEventListener('cancel',e=>{if(busy)e.preventDefault();});$('hopRetry').onclick=probe;$('hopAccessRetry').onclick=probe;$('hopSavedReload').onclick=loadSaved;$('hopVerify').onclick=verifySigner;$('hopSignImage').onchange=readSignature;$('hopCCCD').oninput=()=>{signEpoch++;signToken='';signControls();};$('hopSignConfirm').onchange=signControls;$('hopSignSubmit').onclick=signSaved;$('hopDialog').addEventListener('close',clearSign);window.addEventListener('storage',()=>{if(owner!==token()){requestEpoch++;cap=null;owner='';testRows=[];testTeam='';resetPhotos();clearSign();if($('hopDialog').open)$('hopDialog').close();gate('Phiên đã thay đổi. Kiểm tra lại quyền truy cập.',true,true);controls();}});void probe();}
window.addEventListener('pagehide',()=>{photoEpoch++;photos.forEach(x=>URL.revokeObjectURL(x.url));photos=[];photoResult=null;});
window.addEventListener('pageshow',e=>{if(e.persisted){resetPhotos();photoStatus('Chọn lại ảnh để tiếp tục.');void probe();}});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
