/**
 * EDOS PUSH AUTO PILOT – READ ONLY DB_04_ThongBao. No change to existing publish flow.
 * Run edosPushPilotDispatch_ with a one-minute Apps Script time trigger ONLY after remote test PASS.
 * Separate flag EDOS_PUSH_PILOT_AUTO=YES and explicitly registered test device.
 * Never enable school-wide. No message contents, usernames or document titles sent to relay.
 */
function edosPushPilotCandidates_(rows,entry,now){
 const seen=new Set(entry.seen||[]),attempts=entry.attempts||{};
 return rows.filter(r=>typeof r.id==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(r.id)&&r.user===entry.user&&r.created instanceof Date&&Number.isFinite(r.created.getTime())&&r.created.getTime()>entry.autoFrom&&r.created.getTime()<=now&&r.created.getTime()>now-3600000&&r.read===false&&r.status==='MỚI'&&!seen.has(r.id)&&(!attempts[r.id]||attempts[r.id].count<3)).sort((a,b)=>a.created-b.created||a.id.localeCompare(b.id));
}
function edosPushPilotDispatch_(){
 const props=PropertiesService.getScriptProperties();
 if(props.getProperty('EDOS_PUSH_PILOT_ENABLED')!=='YES'||props.getProperty('EDOS_PUSH_PILOT_AUTO')!=='YES')return {enabled:false};
 const cfg=edosPushPilotConfig_(props);if(!cfg.ready)return {enabled:false};
 const allowed=new Set(String(props.getProperty('EDOS_PUSH_PILOT_USERS')||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean));
 const ss=SpreadsheetApp.openById('1RU3RgDunFVTw316Bl1sYCk0JwHXH3sbMwzwN9-86VlA'),sheet=ss.getSheetByName('DB_04_ThongBao');
 if(!sheet||sheet.getSheetId()!==1180970305)throw Error('EDOS PUSH: sai bảng nguồn.');
 const expected=['Mã thông báo','Mã phát hành','Mã đối tượng','Username người nhận','Họ tên người nhận','Tiêu đề','Nội dung','Loại','Thời gian tạo','Đã đọc','Thời gian đọc','Điểm đến','Trạng thái','Username người gửi','Người gửi'];
 if(JSON.stringify(sheet.getRange(1,1,1,15).getValues()[0])!==JSON.stringify(expected))throw Error('EDOS PUSH: cấu trúc bảng nguồn đã thay đổi.');
 const count=Math.min(2000,Math.max(0,sheet.getLastRow()-1));if(!count)return {enabled:true,accepted:0};
 const first=sheet.getLastRow()-count+1,ids=sheet.getRange(first,1,count,1).getValues(),users=sheet.getRange(first,4,count,1).getValues(),times=sheet.getRange(first,9,count,2).getValues(),states=sheet.getRange(first,13,count,1).getValues();
 const rows=ids.map((v,i)=>({id:String(v[0]||''),user:String(users[i][0]||'').trim().toLowerCase(),created:times[i][0],read:times[i][1],status:String(states[i][0]||'').trim()}));
 const keys=Object.keys(props.getProperties()).filter(k=>k.indexOf('EDOS_PUSH_PILOT_SUB_')===0).slice(0,20);
 let accepted=0,failed=0;
 for(const key of keys){
  const lock=LockService.getScriptLock();if(!lock.tryLock(2000))continue;
  let item,claim;
  try{
   const raw=props.getProperty(key);if(!raw)continue;
   const e=JSON.parse(raw),now=Date.now();
   if(e.expiresAt<=now){props.deleteProperty(key);continue;}
   if(!allowed.has(e.user)||!e.autoFrom||e.autoUntil<=now||!edosPushPilotEndpoint_(e.subscription&&e.subscription.endpoint))continue;
   if(e.claim&&e.claim.until>now)continue;
   if((e.seen||[]).length>=20){e.autoUntil=0;props.setProperty(key,JSON.stringify(e));continue;}
   const candidate=edosPushPilotCandidates_(rows,e,now)[0];if(!candidate)continue;
   const id=candidate.id;
   e.attempts=e.attempts||{};
   // Bound property size: never store notification text; expire pilot rather than drop dedupe history.
   if(Object.keys(e.attempts).length>=10&&!e.attempts[id]){e.autoUntil=0;props.setProperty(key,JSON.stringify(e));continue;}
   const prior=e.attempts[id]||{count:0};e.attempts[id]={count:prior.count+1};
   claim={id,nonce:Utilities.getUuid(),until:now+90000,registeredAt:e.autoFrom};e.claim=claim;props.setProperty(key,JSON.stringify(e));item=e;
  }finally{lock.releaseLock();}
  if(!item)continue;
  let ok=false,gone=false;
  try{
   // Re-read opt-in immediately before transmission; no send on known unregister/disable.
   const current=JSON.parse(props.getProperty(key)||'null');
   if(!current||current.claim?.nonce!==claim.nonce||current.autoUntil<=Date.now()||props.getProperty('EDOS_PUSH_PILOT_AUTO')!=='YES')continue;
   const payload={id:'auto-'+edosPushPilotHash_(key+'|'+claim.id).slice(0,48),subscription:item.subscription};
   const res=UrlFetchApp.fetch(cfg.url+'/send',{method:'post',contentType:'application/json',headers:{Authorization:'Bearer '+cfg.secret},payload:JSON.stringify(payload),muteHttpExceptions:true,followRedirects:false});
   if(res.getResponseCode()===200){const d=JSON.parse(res.getContentText());ok=d.ok===true;gone=d.gone===true;}
  }catch(_){}
  if(!lock.tryLock(2000))continue;
  try{
   const current=JSON.parse(props.getProperty(key)||'null');if(!current||current.claim?.nonce!==claim.nonce)continue;
   if(gone){props.deleteProperty(key);failed++;continue;}
   if(ok){current.seen=[...new Set([...(current.seen||[]),claim.id])];delete current.attempts[claim.id];accepted++;}
   else failed++;
   delete current.claim;props.setProperty(key,JSON.stringify(current));
  }finally{lock.releaseLock();}
 }
 return {enabled:true,accepted,failed};
}
