(() => {
'use strict';
const api='https://script.google.com/macros/s/AKfycbzZBemNxnkqhIT2iz0CdtdFJqhlOu8LgZMzmnNjMxSGZRrz-ULuvEZb7MbKoufelWNY/exec';
const $=id=>document.getElementById(id);
const launch=$('directReceiptLaunch');if(!launch)return;
const dlg=document.createElement('dialog');dlg.id='directReceiptDialog';
dlg.style.cssText='width:min(540px,94vw);max-height:92vh;overflow:auto;border:1px solid #dbe5ee;border-radius:16px;padding:18px;color:#19334c;background:white';
dlg.innerHTML='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><strong style="color:#1C6BFF">TIẾP NHẬN HỒ SƠ TRỰC TIẾP</strong><button type="button" id="drClose" class="btn outline">Đóng</button></div><p class="dr-safety"><strong>Chỉ chụp nhãn ngoài phong bì.</strong> Không chụp nội dung đề, đáp án hoặc tài liệu mật.</p><label style="display:flex;gap:8px;align-items:start"><input id="drConsent" type="checkbox" style="width:auto"> Tôi xác nhận ảnh được phép gửi cho Trợ lý đọc.</label><label style="display:flex;gap:8px;align-items:start"><input id="drAuto" type="checkbox" style="width:auto"> Tự lưu khi khớp đầy đủ (tùy chọn).</label><div class="dr-photo-actions"><button id="drCamera" type="button" class="btn primary" disabled>📷 Chụp ảnh</button><button id="drUpload" type="button" class="btn outline" disabled>Chọn ảnh</button></div><input id="drCameraFile" type="file" accept="image/*" capture="environment" hidden><input id="drUploadFile" type="file" accept="image/jpeg,image/png,image/webp" hidden><img id="drPreview" alt="Ảnh nhãn hồ sơ" hidden style="max-width:100%;max-height:220px;object-fit:contain"><div id="drStatus" role="status" aria-live="polite" style="color:#b42332;margin:12px 0"></div><form id="drForm" hidden><div class="field"><label for="drPerson">Giáo viên</label><select id="drPerson" required></select></div><div class="field"><label for="drKind">Loại hồ sơ</label><input id="drKind" required maxlength="250"></div><div class="two"><div class="field"><label for="drSubject">Môn</label><input id="drSubject"></div><div class="field"><label for="drGrade">Khối</label><input id="drGrade"></div></div><div class="two"><div class="field"><label for="drYear">Năm học</label><input id="drYear"></div><div class="field"><label for="drTerm">Học kỳ</label><input id="drTerm"></div></div><div class="two"><div class="field"><label for="drDate">Ngày giao</label><input id="drDate" type="date"></div><div class="field"><label for="drTime">Giờ giao</label><input id="drTime" type="time"></div></div><p class="hint">Nếu thiếu cả ngày và giờ, dùng thời điểm hệ thống ghi nhận. Nếu chỉ thiếu một phần, BGH xác nhận phần còn thiếu; không suy đoán.</p><button id="drSend" type="submit" class="btn primary">Xác nhận và lưu hồ sơ</button></form>';
document.body.appendChild(dlg);
let enabled=false,busy=false,photo=null,ticket='',proposal=null;
function status(s){const el=$('drStatus');el.textContent=s;el.dataset.state=/^(Đã lưu và tạo thông báo|Đã đối soát hồ sơ)/.test(s)?'success':/^(Đang |Trợ lý đang |Đã khớp)/.test(s)?'busy':'notice';}
function controls(){const ok=enabled&&!busy&&$('drConsent').checked;$('drCamera').disabled=!ok;$('drUpload').disabled=!ok;$('drSend').disabled=!ok||!ticket;$('drConsent').disabled=busy;$('drAuto').disabled=busy;$('drClose').disabled=busy;}
function clear(){photo=null;ticket='';proposal=null;$('drPreview').removeAttribute('src');$('drPreview').hidden=true;$('drForm').hidden=true;$('drCameraFile').value='';$('drUploadFile').value='';controls();}
async function call(action,data={}){
 const auth=window.HVAPersonnel?.ensureAuth?.();
 if(!auth?.getSessionState?.().validLocal)throw Error('Phiên hết hạn. Vui lòng đăng nhập lại.');
 const response=await auth.postJson(api,{action,...data});
 const r=typeof response?.json==='function'?await response.json():response;
 if(!r||r.success!==true){if(r?.partial===true&&r.receiptId)throw Error('Đã lưu sổ '+r.receiptId+' nhưng chưa xác nhận thông báo. Kiểm tra sổ trước khi đọc lại cùng ảnh.');throw Error(r?.message||'Backend chưa xác nhận thành công.');}
 return r;
}
launch.onclick=async()=>{if(dlg.open)return;dlg.showModal();enabled=false;busy=true;clear();$('drConsent').checked=false;$('drAuto').checked=false;controls();status('Đang kiểm tra kết nối Backend…');try{const r=await call('directReceiptStatus');enabled=r.enabled===true&&r.version==='DIRECT_RECEIPT_R1';status(enabled?'Chọn chụp ảnh hoặc tải ảnh.'+(r.revision==='20261214-R2'?' · Backend R2':' · Backend chưa xác nhận R2'):(r.revision==='20261214-R2'?'Backend R2 chưa kích hoạt: kiểm tra quyền pilot, thư mục và cấu hình AI.':'Chưa kích hoạt Backend tiếp nhận trực tiếp. Không gửi hoặc lưu dữ liệu.'));}catch(e){status('Chưa sẵn sàng: '+e.message);}finally{busy=false;controls();}};
$('drConsent').onchange=controls;$('drClose').onclick=()=>{if(!busy){clear();dlg.close();}};
dlg.addEventListener('cancel',e=>{e.preventDefault();if(!busy){clear();dlg.close();}});
$('drCamera').onclick=()=>$('drCameraFile').click();$('drUpload').onclick=()=>$('drUploadFile').click();
function toData(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(Error('Không đọc được ảnh.'));reader.readAsDataURL(file);});}
async function read(file){
 if(!file||busy||!enabled||!$('drConsent').checked)return;
 clear();busy=true;controls();status('Trợ lý đang đọc ảnh – vui lòng không thao tác.');
 try{
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>3*1024*1024)throw Error('Chọn ảnh JPG, PNG hoặc WebP không quá 3 MB.');
  const url=await toData(file);photo={mimeType:file.type,imageBase64:url.split(',')[1],consent:true};$('drPreview').src=url;$('drPreview').hidden=false;
  const r=await call('directReceiptRead',photo);ticket=r.ticket;proposal=r.proposal;
  if(!ticket||!proposal||!Array.isArray(r.people))throw Error('Kết quả đọc ảnh chưa đầy đủ.');
  const select=$('drPerson');select.replaceChildren(new Option('Chọn giáo viên',''));r.people.forEach(p=>select.add(new Option([p.hoTen,p.to].filter(Boolean).join(' – '),p.username)));
  select.value=proposal.username||'';
  for(const [id,key] of Object.entries({drKind:'kind',drSubject:'subject',drGrade:'grade',drYear:'schoolYear',drTerm:'term',drDate:'date',drTime:'time'}))$(id).value=proposal[key]||'';
  if(r.exact===true&&$('drAuto').checked){status('Đã khớp dữ liệu; đang lưu và gửi thông báo…');await send(proposal,true);return;}
  $('drForm').hidden=false;status('Cần BGH kiểm tra thông tin trước khi gửi.');
 }catch(e){status('Chưa hoàn thành: '+e.message+' Kiểm tra lại sổ trước khi gửi lại.');if(ticket)$('drForm').hidden=false;}
 finally{busy=false;controls();}
}
async function send(data,auto){const r=await call('directReceiptCommit',{...photo,ticket,data,auto,reviewed:!auto});if(!r.stored||!r.notificationCreated)throw Error('Chưa xác minh đủ sổ và thông báo.');clear();status((r.duplicate?'Đã đối soát hồ sơ: ':'Đã lưu và tạo thông báo: ')+r.recipient+' · '+r.receiptId+' (chưa xác nhận GV đã xem).');}
$('drCameraFile').onchange=e=>read(e.target.files[0]);$('drUploadFile').onchange=e=>read(e.target.files[0]);
$('drForm').onsubmit=async e=>{e.preventDefault();if(busy||!ticket||!$('drConsent').checked)return;const d={username:$('drPerson').value,kind:$('drKind').value,subject:$('drSubject').value,grade:$('drGrade').value,schoolYear:$('drYear').value,term:$('drTerm').value,date:$('drDate').value,time:$('drTime').value};if(!confirm('Xác nhận lưu và gửi riêng cho '+$('drPerson').selectedOptions[0].text+'?'))return;busy=true;controls();try{status('Đang lưu và gửi…');await send(d,false);}catch(e){status('Chưa hoàn thành: '+e.message);}finally{busy=false;controls();}};
})();
