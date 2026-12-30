/* BD Home R3 – stable navigation for a signed-in EDOS session.
   The cached flag controls navigation only; BD data remain server-authorized. */
(function(){
 'use strict';
 const a=document.getElementById('hvaBDGate');if(!a)return;
 const API='https://script.google.com/macros/s/AKfycbzZBemNxnkqhIT2iz0CdtdFJqhlOu8LgZMzmnNjMxSGZRrz-ULuvEZb7MbKoufelWNY/exec';
 const FLAG='hvaBDHomeServerSettingV1', REFRESH=120000, RETRY=15000, TIMEOUT=25000;
 let observedToken='',known=null,deniedToken='',nextCheck=0,flight=null,generation=0;
 function stores(){
  const out=[];
  for(const key of ['NVS_localStore','NVS_sessionStore','localStorage','sessionStorage']){
   try{const st=window[key];if(st&&typeof st.getItem==='function'&&!out.includes(st))out.push(st)}catch(_){}
  }
  return out;
 }
 function session(){
  for(const st of stores())try{
   const token=String(st.getItem('hvaSessionToken')||'').trim(),raw=st.getItem('hvaSessionExpiresAt'),n=Number(raw);
   const expiry=n?(n<1e12?n*1000:n):Date.parse(raw);
   if(token&&Number.isFinite(expiry)&&expiry>Date.now())return {token,expiry};
  }catch(_){}
  return null;
 }
 function cachedFlag(){
  for(const st of stores())try{const v=st.getItem(FLAG);if(v==='0'||v==='1')return v==='1'}catch(_){}
  return null;
 }
 function rememberFlag(enabled){
  known=enabled;
  const value=enabled?'1':'0';
  // Write only on change so another tab cannot cause an unnecessary refresh loop.
  for(const st of stores())try{if(st.getItem(FLAG)!==value)st.setItem(FLAG,value)}catch(_){}
 }
 function render(s){
  // Signed-in users get the navigation link immediately. Only a confirmed OFF
  // or explicit authentication denial hides it; no sensitivity to latency.
  a.hidden=!s||known===false||deniedToken===s.token;
 }
 function invalidate(){
  generation++;const prev=flight;flight=null;
  if(prev?.controller)try{prev.controller.abort()}catch(_){}
 }
 function readCache(){
  const value=cachedFlag();
  if(value===null||value===known)return;
  if(known!==null||flight){invalidate();nextCheck=Date.now()+REFRESH;}
  known=value;
 }
 function authDenied(x){
  const m=String(x?.message||'').normalize('NFC').trim();
  return /^(?:Yêu cầu đăng nhập EDOS|Phiên đăng nhập không hợp lệ|Tài khoản không thuộc danh sách nhân sự đang làm việc)(?:[.!]|$)/iu.test(m);
 }
 async function refresh(s){
  if(flight)return;
  const id=++generation,controller=typeof AbortController==='function'?new AbortController():null,request={id,controller};
  flight=request;let timer;
  // Apps Script may wait on another operation. Longer timeout and coalescing
  // avoid repeated requests on login, pageshow, online and visibility events.
  try{
   const options={method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'bdHocVuSoR1',op:'home',sessionToken:s.token}),cache:'no-store'};
   if(controller)options.signal=controller.signal;
   const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{if(controller)controller.abort();reject(new Error('BD home timeout'))},TIMEOUT)});
   const result=await Promise.race([fetch(API,options).then(async r=>({status:r.status,data:r.status===401||r.status===403?null:await r.json()})),timeout]);
   const current=session();if(id!==generation||current?.token!==s.token)return;
   const x=result.data;
   if(result.status===401||result.status===403||(x?.module==='bdHocVuSoR1'&&x.ok!==true&&authDenied(x))){
    deniedToken=s.token;nextCheck=Date.now()+RETRY;
   }else if(x?.module==='bdHocVuSoR1'&&x.ok===true&&typeof x.data?.enabled==='boolean'){
    deniedToken='';rememberFlag(x.data.enabled);nextCheck=Date.now()+REFRESH;
   }else{
    // Backend temporarily busy, data unavailable, legacy router or malformed
    // response: retain navigation state. Never elevate or cache data rights.
    nextCheck=Date.now()+RETRY;
   }
   render(current);
  }catch(_){if(id===generation&&session()?.token===s.token){nextCheck=Date.now()+RETRY;render(session())}}
  finally{clearTimeout(timer);if(flight===request)flight=null;}
 }
 function tick(){
  const s=session(),token=s?.token||'';
  if(token!==observedToken){invalidate();observedToken=token;deniedToken='';nextCheck=0;}
  render(s);
  if(!s||document.hidden||flight||Date.now()<nextCheck)return;
  refresh(s);
 }
 function sync(){readCache();tick()}
 known=cachedFlag();
 addEventListener('nvs:login-success',sync);
 addEventListener('pageshow',sync);
 addEventListener('online',sync);
 addEventListener('storage',e=>{
  if(e.key===FLAG){
   const value=e.newValue==='1'?true:e.newValue==='0'?false:null;
   if(value!==null&&value!==known){invalidate();known=value;nextCheck=Date.now()+REFRESH;render(session());}
   else if(value===null)sync();
  }else if(!e.key||['user','hvaSessionToken','hvaSessionExpiresAt'].includes(e.key))sync();
 });
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
 setInterval(tick,3000);
 // Script is deferred, so the gate already exists. No initial network wait.
 tick();
})();
