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
