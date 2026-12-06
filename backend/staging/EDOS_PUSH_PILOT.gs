/**
 * EDOS PUSH V1 – PILOT ONLY. Do not attach to publishDocument until real device tests pass.
 * Uses deployed nvsActor_(payload), hvaJSON_(object). Confirm nvsActor_ validates session token server-side.
 * Script Properties: EDOS_PUSH_PILOT_ENABLED=YES; EDOS_PUSH_PILOT_USERS=comma-separated usernames;
 * EDOS_PUSH_VAPID_PUBLIC; EDOS_PUSH_RELAY_URL (HTTPS service URL without trailing slash);
 * EDOS_PUSH_RELAY_SECRET (>=32 random chars). Never expose private VAPID key or relay secret.
 */
function edosPushPilotRoute_(p){
 const reply=x=>hvaJSON_(Object.assign({ok:x.success===true},x));
 try{
  const props=PropertiesService.getScriptProperties(),actor=nvsActor_(p);
  const user=String(actor&&actor.username||'').trim().toLowerCase();
  if(!user)throw Error('Phiên đăng nhập không hợp lệ.');
  const allow=String(props.getProperty('EDOS_PUSH_PILOT_USERS')||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
  const cfg=edosPushPilotConfig_(props);
  const enabled=props.getProperty('EDOS_PUSH_PILOT_ENABLED')==='YES'&&allow.includes(user)&&cfg.ready;
  if(p.action==='edosPushPilotStatus')return reply({success:true,enabled,version:'EDOS_PUSH_PILOT_1',publicKey:enabled?cfg.publicKey:'',autoAvailable:enabled&&props.getProperty('EDOS_PUSH_PILOT_AUTO')==='YES'});
  if(!enabled&&p.action!=='edosPushPilotUnregister')throw Error('Chưa mở kiểm thử Web Push cho tài khoản.');
  if(!['edosPushPilotRegister','edosPushPilotUnregister','edosPushPilotTest'].includes(p.action))throw Error('Tác vụ không hợp lệ.');
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(3000))throw Error('Đang xử lý, vui lòng thử lại.');
  let entry,key;
  try{
   const endpoint=String(p.endpoint||p.subscription&&p.subscription.endpoint||'');
   if(!edosPushPilotEndpoint_(endpoint))throw Error('Endpoint không hợp lệ.');
   key='EDOS_PUSH_PILOT_SUB_'+edosPushPilotHash_(endpoint);
   const current=props.getProperty(key);
   entry=current?JSON.parse(current):null;
   if(p.action==='edosPushPilotUnregister'){
    if(entry&&entry.user===user)props.deleteProperty(key);
    return reply({success:true});
   }
   if(p.action==='edosPushPilotRegister'){
    const s=p.subscription;
    if(!s||!s.keys||!/^[A-Za-z0-9_-]{87}$/.test(s.keys.p256dh||'')||!/^[A-Za-z0-9_-]{22}$/.test(s.keys.auth||''))throw Error('Khóa thiết bị không hợp lệ.');
    const active=Object.keys(props.getProperties()).filter(k=>k.indexOf('EDOS_PUSH_PILOT_SUB_')===0);
    if(!current&&active.length>=20)throw Error('Đã đạt giới hạn thiết bị kiểm thử.');
    if(entry&&entry.user!==user&&entry.expiresAt>Date.now())throw Error('Thiết bị đang liên kết tài khoản khác; hủy liên kết trước.');
    const now=Date.now(),auto=p.auto===true&&props.getProperty('EDOS_PUSH_PILOT_AUTO')==='YES';
    props.setProperty(key,JSON.stringify({user,subscription:{endpoint,keys:{p256dh:s.keys.p256dh,auth:s.keys.auth}},expiresAt:now+86400000,lastTest:0,autoFrom:auto?now:0,autoUntil:auto?now+3600000:0,seen:[],attempts:{}}));
    return reply({success:true,version:'EDOS_PUSH_PILOT_1',autoEnabled:auto});
   }
   if(!entry||entry.user!==user||entry.expiresAt<=Date.now())throw Error('Chưa đăng ký thiết bị hoặc đăng ký hết hạn.');
   if(Date.now()-Number(entry.lastTest||0)<30000)throw Error('Mỗi thiết bị chỉ gửi thử một lần trong 30 giây.');
   entry.lastTest=Date.now();props.setProperty(key,JSON.stringify(entry));
  }finally{lock.releaseLock();}
  const res=UrlFetchApp.fetch(cfg.url+'/send',{method:'post',contentType:'application/json',headers:{Authorization:'Bearer '+cfg.secret},payload:JSON.stringify({id:'pilot-'+Utilities.getUuid(),subscription:entry.subscription}),muteHttpExceptions:true,followRedirects:false});
  if(res.getResponseCode()!==200)throw Error('Relay chưa xác nhận yêu cầu.');
  const data=JSON.parse(res.getContentText());
  if(data.ok!==true)throw Error(data.gone?'Đăng ký đã hết hiệu lực; hủy và đăng ký lại.':'Dịch vụ push chưa tiếp nhận yêu cầu.');
  return reply({success:true,accepted:true,message:'Dịch vụ push đã tiếp nhận; cần xác nhận hiển thị trên thiết bị.'});
 }catch(e){return reply({success:false,message:String(e.message||e).slice(0,200)});}
}
function edosPushPilotHash_(v){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,v,Utilities.Charset.UTF_8).map(b=>('0'+((b+256)%256).toString(16)).slice(-2)).join('');}
function edosPushPilotEndpoint_(v){return typeof v==='string'&&v.length<=2048&&/^https:\/\/(?:fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|push\.services\.mozilla\.com|(?:[a-z0-9-]+\.)?push\.apple\.com)\//i.test(v);}
function edosPushPilotConfig_(p){
 const url=String(p.getProperty('EDOS_PUSH_RELAY_URL')||'').trim().replace(/\/$/,''),secret=String(p.getProperty('EDOS_PUSH_RELAY_SECRET')||''),publicKey=String(p.getProperty('EDOS_PUSH_VAPID_PUBLIC')||'').trim();
 return {url,secret,publicKey,ready:/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(url)&&secret.length>=32&&/^[A-Za-z0-9_-]{87}$/.test(publicKey)};
}

// EDOS PUSH V1 – AUTO PILOT (integrated; do not install separate AUTO file).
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
