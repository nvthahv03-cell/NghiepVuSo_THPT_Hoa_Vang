/* BD Home R2 – navigation can be shown to signed-in EDOS users while BD is not connected.
   This never authorizes data operations; the module/backend still verify every request. */
(function(){
 'use strict';
 const a=document.getElementById('hvaBDGate');if(!a)return;
 const API='https://script.google.com/macros/s/AKfycbzZBemNxnkqhIT2iz0CdtdFJqhlOu8LgZMzmnNjMxSGZRrz-ULuvEZb7MbKoufelWNY/exec';
 const FLAG='hvaBDHomeServerSettingV1';
 let seq=0,observed='',known=null;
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
 function lastFlag(){
  if(known!==null)return known;
  for(const st of stores())try{
   const v=st.getItem(FLAG);if(v==='0'||v==='1')return v==='1';
  }catch(_){}
  return null;
 }
 function rememberFlag(enabled){
  known=enabled;
  for(const st of stores())try{st.setItem(FLAG,enabled?'1':'0')}catch(_){}
 }
 function current(id,token){const s=session();return id===seq&&s&&s.token===token}
 function fallback(id,token){
  // Only a navigation link to the public learning catalogue; retain a known server OFF setting.
  if(current(id,token))a.hidden=lastFlag()===false;
 }
 async function paint(){
  const id=++seq,s=session();observed=s?s.token+'|'+s.expiry:'';a.hidden=true;if(!s)return;
  let timer,controller;
  try{
   controller=typeof AbortController==='function'?new AbortController():null;
   const options={method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'bdHocVuSoR1',op:'home',sessionToken:s.token}),cache:'no-store'};
   if(controller)options.signal=controller.signal;
   const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{if(controller)controller.abort();reject(new Error('BD home timeout'))},8000)});
   const result=await Promise.race([fetch(API,options).then(async r=>({status:r.status,data:r.status===401||r.status===403?null:await r.json()})),timeout]);
   if(!current(id,s.token))return;
   if(result.status===401||result.status===403){a.hidden=true;return}
   const x=result.data;
   if(x&&x.module==='bdHocVuSoR1'){
    if(x.ok===true&&x.data&&typeof x.data.enabled==='boolean'){
     rememberFlag(x.data.enabled);a.hidden=!x.data.enabled;
    }else a.hidden=true; // A connected module's denial must never be bypassed.
    return;
   }
   // Legacy router does not yet expose BD. Allow signed-in staff to open the learning catalogue.
   fallback(id,s.token);
  }catch(_){fallback(id,s.token)}finally{clearTimeout(timer)}
 }
 function checkSession(){
  const s=session(),key=s?s.token+'|'+s.expiry:'';
  if(key!==observed)paint();
 }
 addEventListener('nvs:login-success',paint);addEventListener('pageshow',paint);
 addEventListener('online',paint);
 addEventListener('storage',e=>{if(!e.key||['user','hvaSessionToken','hvaSessionExpiresAt',FLAG].includes(e.key)){if(e.key===FLAG)known=null;paint()}});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)paint()});
 setInterval(checkSession,3000);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',paint,{once:true});else paint();
})();
