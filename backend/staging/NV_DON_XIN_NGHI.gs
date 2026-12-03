/**
 * HVA-EDOS | Đơn xin nghỉ – STAGING 04/12/2026.
 * Dùng chung phiên nvsActor_, nguồn nvA52People_, CSDL EDOS_NV_DB_ID.
 * Không khai báo doGet/doPost. Không tự duyệt nghỉ, không tự phân công.
 * Router POST: nvLeaveCapabilities, nvLeaveSubmit, nvLeaveList, nvLeaveImpact.
 * Chỉ bật trong CSDL thử nghiệm bằng EDOS_LEAVE_STAGING_ENABLED=TRUE.
 * EDOS_LEAVE_ROSTER_JSON: bản đồ username -> {kind:'GV'|'NV',reviewer:'username'}.
 * Quản trị xác minh bản đồ với nhân sự chính thức; không nhận role từ trình duyệt.
 */
const NV_LEAVE_HEADERS_=['ID','Owner','Team','Kind','Status','Payload JSON','History JSON'];
const NV_LEAVE_ACTIONS_=['nvLeaveCapabilities','nvLeaveSubmit','nvLeaveList','nvLeaveImpact'];
function nvLeaveKey_(x){return String(x??'').normalize('NFC').trim().toLowerCase();}
function nvLeaveNeed_(v,msg){if(!v)throw Error(msg);}
function nvLeaveDate_(s){
 const d=new Date(String(s)+'T00:00:00Z');
 nvLeaveNeed_(/^\d{4}-\d{2}-\d{2}$/.test(s||'')&&Number.isFinite(+d)&&d.toISOString().slice(0,10)===s,'Ngày không hợp lệ.');
 return d;
}
function nvLeaveIdentity_(a,people,roster){
 const key=nvLeaveKey_,need=nvLeaveNeed_;
 const cfg=Object.entries(roster).filter(([u])=>key(u)===key(a.username));
 if(!cfg.length)return null;
 need(cfg.length===1,'Cấu hình nhân sự không duy nhất.');
 const v=cfg[0][1],rs=people.filter(x=>key(x.username)===key(v.reviewer));
 need(['GV','NV'].includes(v.kind)&&rs.length===1&&key(rs[0].username)!==key(a.username)&&key(a.team),'Chưa xác định tuyến tiếp nhận.');
 const reviewer=rs[0],role=String(reviewer.role||'').trim().toUpperCase();
 need(v.kind==='GV'?(role==='TTCM'&&key(reviewer.team)===key(a.team))||role==='PHT':role==='TTVP'||role==='PHT'||role==='HT','Tuyến tiếp nhận không phù hợp.');
 return {kind:v.kind,reviewer:reviewer.username};
}
function nvLeaveInput_(p){
 const need=nvLeaveNeed_,start=String(p.start||''),end=String(p.end||'');
 const days=(+nvLeaveDate_(end)-+nvLeaveDate_(start))/86400000;
 need(days>=0&&days<=365,'Khoảng nghỉ không hợp lệ (giới hạn thử nghiệm 366 ngày).');
 const scope=String(p.scope||''),category=String(p.category||''),reason=String(p.reason||'').trim(),handover=String(p.handover||'').trim();
 need(['DAY','AM','PM','OTHER'].includes(scope),'Chọn phạm vi nghỉ.');
 need(['REQUEST','ENTITLEMENT_NOTICE','URGENT_NOTICE'].includes(category),'Chọn loại hồ sơ.');
 need(reason.length>0&&reason.length<=1000&&handover.length<=1500,'Lý do hoặc nội dung bàn giao không hợp lệ.');
 const hours=String(p.hours||'').trim();
 need(hours.length<=150&&(scope!=='OTHER'||hours),'Ghi rõ khung giờ xin nghỉ.');
 return {start,end,scope,category,reason,handover,hours:scope==='OTHER'?hours:''};
}
function nvLeaveView_(h,owner){
 const data=JSON.parse(h[5]);
 // Không chuyển lý do cá nhân sang nghiệp vụ dạy thay.
 return {id:h[0],owner:h[1],team:h[2],kind:h[3],status:h[4],data:owner?data:{start:data.start,end:data.end,scope:data.scope,hours:data.hours,category:data.category,handover:data.handover,reviewer:data.reviewer},history:owner?JSON.parse(h[6]):[]};
}
function nvLeaveCore_(action,p,a,people,roster,rows,uuid,now){
 const need=nvLeaveNeed_,key=nvLeaveKey_,identity=nvLeaveIdentity_(a,people,roster);
 const own=h=>key(h[1])===key(a.username);
 const reviewer=h=>{const d=JSON.parse(h[5]),u=people.filter(x=>key(x.username)===key(h[1]));if(u.length!==1)return false;const cfg=nvLeaveIdentity_(u[0],people,roster);return cfg&&key(cfg.reviewer)===key(a.username)&&key(d.reviewer)===key(a.username);};
 if(action==='nvLeaveCapabilities')return {success:true,staging:true,canSubmit:!!identity,canReview:Object.values(roster).some(x=>key(x.reviewer)===key(a.username)),identity:{hoTen:a.hoTen,position:a.position,role:a.role,team:a.team,kind:identity?.kind||''}};
 if(action==='nvLeaveList')return {success:true,staging:true,items:rows.filter(h=>own(h)||reviewer(h)).map(h=>nvLeaveView_(h,own(h)))};
 if(action==='nvLeaveImpact'){
   const found=rows.filter(h=>h[0]===String(p.id||'')&&reviewer(h));need(found.length===1,'Không có quyền rà soát hồ sơ.');
   const h=found[0],data=JSON.parse(h[5]);return {success:true,staging:true,impact:{id:h[0],kind:h[3],start:data.start,end:data.end,scope:data.scope,hours:data.hours,route:h[3]==='GV'?'1.2.2':'1.2.3',handover:data.handover,requiresReview:true,assignmentEnabled:false}};
 }
 need(action==='nvLeaveSubmit'&&identity,'Chưa được cấp quyền gửi đơn.');
 const requestId=String(p.requestId||'').trim();need(/^[A-Za-z0-9-]{16,100}$/.test(requestId),'Thiếu mã giao dịch.');
 const input=nvLeaveInput_(p);
 const prior=rows.find(h=>own(h)&&JSON.parse(h[5]).requestId===requestId);
 if(prior){need(JSON.stringify(JSON.parse(prior[5]).input)===JSON.stringify(input),'Mã giao dịch đã dùng cho nội dung khác.');return {success:true,staging:true,id:prior[0],status:prior[4],duplicate:true,notificationSent:false};}
 need(!rows.some(h=>own(h)&&!['DA_HUY','TU_CHOI'].includes(h[4])&&(()=>{const d=JSON.parse(h[5]);return d.start<=input.end&&d.end>=input.start})()),'Đã có hồ sơ nghỉ trùng ngày; cần đối chiếu, không khai báo lại.');
 const id='NGHI-'+uuid(),status=input.category==='REQUEST'?'CHO_TIEP_NHAN':'DA_BAO_CAO';
 const data={...input,input,requestId,reviewer:identity.reviewer,source:'SELF',coordinationRequired:true};
 const values=[id,a.username,a.team,identity.kind,status,JSON.stringify(data),JSON.stringify([{at:now,by:a.username,event:'SUBMIT'}])];
 return {success:true,staging:true,id,status,notificationSent:false,write:values};
}
function nvLeaveRoute_(action,p){
 let lock;
 try{
   nvLeaveNeed_(NV_LEAVE_ACTIONS_.includes(action),'Action không hợp lệ.');
   const prop=PropertiesService.getScriptProperties();
   nvLeaveNeed_(prop.getProperty('EDOS_LEAVE_STAGING_ENABLED')==='TRUE','Chưa mở thử nghiệm Đơn xin nghỉ.');
   const roster=JSON.parse(prop.getProperty('EDOS_LEAVE_ROSTER_JSON')||'{}');
   nvLeaveNeed_(roster&&typeof roster==='object'&&!Array.isArray(roster)&&Object.keys(roster).length,'Chưa cấu hình danh sách thử nghiệm.');
   const session=nvsActor_(p),people=nvA52People_(),matches=people.filter(x=>session&&nvLeaveKey_(x.username)===nvLeaveKey_(session.username));
   nvLeaveNeed_(matches.length===1,'Phiên hoặc nhân sự không hợp lệ.');
   lock=LockService.getScriptLock();nvLeaveNeed_(lock.tryLock(5000),'Hệ thống bận.');
   const ss=SpreadsheetApp.openById(hvaEdosRequiredProperty_('EDOS_NV_DB_ID'));
   // Không tự tạo sheet trong CSDL chưa được quản trị chuẩn bị.
   const sh=ss.getSheetByName('NV_DON_XIN_NGHI');
   nvLeaveNeed_(sh&&sh.getRange(1,1,1,7).getDisplayValues()[0].every((v,i)=>v===NV_LEAVE_HEADERS_[i]),'Chưa có bảng thử nghiệm đúng cấu trúc.');
   const rows=sh.getLastRow()>1?sh.getRange(2,1,sh.getLastRow()-1,7).getValues():[];
   const result=nvLeaveCore_(action,p,matches[0],people,roster,rows,()=>Utilities.getUuid(),new Date().toISOString());
   if(result.write){sh.appendRow(result.write);SpreadsheetApp.flush();delete result.write;}
   return nvsResp_(result);
 }catch(e){return nvsResp_({success:false,message:String(e.message||e)})}
 finally{if(lock&&lock.hasLock())lock.releaseLock();}
}
