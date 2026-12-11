/** A.1.3 (2). Add to existing doPost before hvaEdosExtraPost_:
 * if (['a13HopCapabilities','a13HopSave','a13HopList'].includes(action)) return hvaA13HopRoute_(action,payload);
 * Only TTCM saves its own team's minutes. BGH reads all. No electronic signature.
 */
const HVA_A13_HOP_DB_='1EfgyLEwFFthxT2VdgolnGOu7-xtTrsw9dA-B4f4vWvk';
const HVA_A13_HOP_TAB_='NV_A13_HOP_TO';
const HVA_A13_HOP_HEAD_=['Mã hồ sơ','Tổ chuyên môn','Ngày họp','Giờ bắt đầu','Tên cuộc họp','Người lập','Tài khoản','Thời điểm lưu','Trạng thái','Mã yêu cầu','Nội dung JSON'];
function hvaA13HopNorm_(v){return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().trim().replace(/\s+/g,' ');}
function hvaA13HopContext_(p){
 const a=nvsActor_(p||{}),username=hvaA13HopNorm_(a&&a.username);
 if(!username)throw Error('Phiên đăng nhập không hợp lệ.');
 const raw=nvsGetPeople_();if(!Array.isArray(raw))throw Error('Chưa truy xuất được nhân sự.');
 const people=raw.map(x=>({username:hvaA13HopNorm_(x.username||x.tenDangNhap),name:String(x.hoTen||x.name||'').trim(),team:String(x.to||x.toBoPhan||x.tenTo||'').trim(),roles:[x.chucVu,x.vaiTro,x.viTriViecLam].map(hvaA13HopNorm_)})).filter(x=>x.username&&x.name&&x.team);
 const hits=people.filter(x=>x.username===username);if(hits.length!==1)throw Error('Không xác định duy nhất người dùng.');
 const actor=hits[0],chief=actor.roles.some(x=>/^(ttcm|to truong chuyen mon|to truong)$/.test(x)),bgh=actor.roles.some(x=>/^(ht|pht|hieu truong|pho hieu truong|ban giam hieu|bgh)$/.test(x));
 if(!chief&&!bgh)throw Error('Chỉ TTCM và BGH được truy cập hồ sơ họp tổ.');
 const members=people.filter(x=>hvaA13HopNorm_(x.team)===hvaA13HopNorm_(actor.team)).map(x=>({username:x.username,name:x.name}));
 return {actor,chief,bgh,members};
}
function hvaA13HopValidate_(f,ctx){
 if(!ctx.chief)throw Error('Chỉ TTCM được ghi sổ của tổ mình.');
 f=f||{};const d={};const fields=['date','type','start','end','activityTitle','place','chair','secretary','absent','previous','content','discussion','conclusion','evidence'];
 for(const k of fields){if(f[k]!=null&&typeof f[k]!=='string')throw Error('Dữ liệu không hợp lệ: '+k);d[k]=String(f[k]||'').trim();if(d[k].length>(['previous','content','discussion','conclusion','absent'].includes(k)?12000:1500))throw Error('Nội dung quá dài.');}
 if(['date','type','start','end','activityTitle','place','chair','secretary','content','conclusion'].some(k=>!d[k]))throw Error('Cần bổ sung thông tin cuộc họp và kết luận.');
 if(!['Họp triển khai nhiệm vụ','Họp đột xuất','Họp xét chọn','Họp đánh giá','Cuộc họp khác'].includes(d.type))throw Error('Loại cuộc họp không hợp lệ.');
 const date=new Date(d.date+'T00:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(d.date)||!Number.isFinite(+date)||date.toISOString().slice(0,10)!==d.date)throw Error('Ngày họp không hợp lệ.');
 if(![d.start,d.end].every(x=>/^([01]\d|2[0-3]):[0-5]\d$/.test(x))||d.end<=d.start)throw Error('Giờ họp không hợp lệ.');
 if(Date.parse(d.date+'T'+d.end+':00+07:00')>Date.now())throw Error('Chỉ ghi sổ sau khi cuộc họp kết thúc.');
 d.total=Number(f.total);d.present=Number(f.present);
 if(f.total===''||f.present===''||!Number.isInteger(d.total)||!Number.isInteger(d.present)||d.total<1||d.present<1||d.present>d.total||d.total>200)throw Error('Số lượng thành viên không hợp lệ.');
 if(d.present<d.total&&!d.absent)throw Error('Ghi thành viên vắng và lý do.');
 if(hvaA13HopNorm_(d.chair)===hvaA13HopNorm_(d.secretary))throw Error('Chủ trì và thư ký phải khác nhau.');
 if(d.evidence&&!/^https:\/\/(?:drive|docs)\.google\.com\/[^\s]+$/.test(d.evidence))throw Error('Liên kết tài liệu không hợp lệ.');
 if(!Array.isArray(f.tasks)||f.tasks.length>50)throw Error('Danh sách nhiệm vụ không hợp lệ.');
 d.tasks=f.tasks.map(t=>{const task=String(t.task||'').trim(),person=String(t.person||'').trim(),due=String(t.due||'');const dt=new Date(due+'T00:00:00Z');if(!task||!person||task.length>1500||person.length>500||!/^\d{4}-\d{2}-\d{2}$/.test(due)||!Number.isFinite(+dt)||dt.toISOString().slice(0,10)!==due||due<d.date)throw Error('Nhiệm vụ thiếu nội dung, người thực hiện hoặc hạn hợp lệ.');return {task,person,due};});
 d.team=ctx.actor.team;d.year='2026–2027';if(JSON.stringify(d).length>45000)throw Error('Biên bản vượt dung lượng lưu một hồ sơ. Rút gọn hoặc đính kèm tài liệu.');
 return d;
}
function hvaA13HopSheet_(create){
 const db=SpreadsheetApp.openById(HVA_A13_HOP_DB_);let sh=db.getSheetByName(HVA_A13_HOP_TAB_);
 if(!sh&&create){sh=db.insertSheet(HVA_A13_HOP_TAB_);sh.getRange(1,1,1,HVA_A13_HOP_HEAD_.length).setValues([HVA_A13_HOP_HEAD_]);sh.setFrozenRows(1);}
 if(sh&&sh.getRange(1,1,1,HVA_A13_HOP_HEAD_.length).getDisplayValues()[0].join('|')!==HVA_A13_HOP_HEAD_.join('|'))throw Error('Cấu trúc kho biên bản chưa đúng.');
 return sh;
}
function hvaA13HopRows_(sh){return sh&&sh.getLastRow()>1?sh.getRange(2,1,sh.getLastRow()-1,HVA_A13_HOP_HEAD_.length).getDisplayValues():[];}
function hvaA13HopRoute_(action,p){
 try{
  const ctx=hvaA13HopContext_(p);
  if(action==='a13HopCapabilities'){hvaA13HopSheet_(false);return nvsResp_({success:true,version:'A13_HOP_R1',actor:{username:ctx.actor.username,name:ctx.actor.name,team:ctx.actor.team},canSave:ctx.chief,canReadAll:ctx.bgh,members:ctx.chief?ctx.members:[]});}
  if(action==='a13HopList'){const rows=hvaA13HopRows_(hvaA13HopSheet_(false)).filter(r=>ctx.bgh||hvaA13HopNorm_(r[1])===hvaA13HopNorm_(ctx.actor.team));return nvsResp_({success:true,items:rows.map(r=>({id:r[0],team:r[1],date:r[2],title:r[4],author:r[5],savedAt:r[7],status:r[8],form:JSON.parse(r[10])}))});}
  if(action!=='a13HopSave'||p.confirmed!==true)throw Error('Chưa xác nhận nội dung biên bản.');
  const request=String(p.requestId||'');if(!/^A13_[a-f0-9]{64}$/.test(request))throw Error('Mã yêu cầu không hợp lệ.');
  const d=hvaA13HopValidate_(p.form,ctx),json=JSON.stringify(d),lock=LockService.getScriptLock();if(!lock.tryLock(15000))throw Error('Đang lưu hồ sơ khác. Vui lòng thử lại.');
  try{
   const sh=hvaA13HopSheet_(true),rows=hvaA13HopRows_(sh),old=rows.find(r=>r[9]===request&&r[6]===ctx.actor.username);
   if(old){if(old[10]!==json)throw Error('Mã yêu cầu đã dùng cho nội dung khác.');return nvsResp_({success:true,id:old[0],savedAt:old[7],team:old[1],status:old[8],replayed:true});}
   if(rows.some(r=>hvaA13HopNorm_(r[1])===hvaA13HopNorm_(d.team)&&r[2]===d.date&&r[3]===d.start))throw Error('Đã có biên bản của tổ tại thời điểm này. Kiểm tra hồ sơ đã lưu, không ghi trùng.');
   const id='BBHT-'+Utilities.getUuid(),at=new Date().toISOString(),status='Đã lưu – chờ ký';
   const row=[id,d.team,d.date,d.start,d.activityTitle,ctx.actor.name,ctx.actor.username,at,status,request,json];
   const n=sh.getLastRow()+1;sh.getRange(n,1,1,row.length).setNumberFormat('@').setValues([row.map(v=>/^[=+\-@]/.test(v)?"'"+v:v)]);SpreadsheetApp.flush();
   const verify=sh.getRange(n,1,1,row.length).getDisplayValues()[0];if(verify[0]!==id||verify[9]!==request||verify[10]!==json)throw Error('Chưa xác nhận được dữ liệu lưu. Không tạo biên bản mới; kiểm tra lại.');
   return nvsResp_({success:true,id,savedAt:at,team:d.team,status});
  }finally{lock.releaseLock();}
 }catch(e){return nvsResp_({success:false,message:String(e.message||e).slice(0,350)});}
}
