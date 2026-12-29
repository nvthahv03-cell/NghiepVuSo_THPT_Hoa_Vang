/* BD R1 – independent home UI integration; only a server-authenticated response enables regular-user access. */
(function(){
 'use strict';
 const a=document.getElementById('hvaBDGate');if(!a)return;
 const API='https://script.google.com/macros/s/AKfycbzZBemNxnkqhIT2iz0CdtdFJqhlOu8LgZMzmnNjMxSGZRrz-ULuvEZb7MbKoufelWNY/exec';
 let seq=0;
 function session(){try{for(const st of [localStorage,sessionStorage]){const token=String(st.getItem('hvaSessionToken')||'').trim(),raw=st.getItem('hvaSessionExpiresAt'),n=Number(raw),expiry=n?(n<1e12?n*1000:n):Date.parse(raw),u=JSON.parse(st.getItem('user')||'{}');if(token&&expiry>Date.now())return {token,u}}}catch{}return null}
 function role(u){return String([u?.chucVu,u?.viTriViecLam,u?.vaiTro,u?.role].join(' ')).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()}
 async function paint(){
  const id=++seq,s=session();a.hidden=true;if(!s)return;
  // BGH-only visual pilot while the route is not available; backend remains the authority for data.
  const pilot=/\b(bgh|hieu truong|pht|ht|ban giam hieu)\b/.test(role(s.u));
  a.hidden=!pilot;
  try{const r=await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'bdHocVuSoR1',op:'home',sessionToken:s.token}),signal:AbortSignal.timeout(12000),cache:'no-store'});const x=await r.json();
   if(id!==seq||session()?.token!==s.token)return;
   if(x.module==='bdHocVuSoR1'&&x.ok){a.hidden=!x.data.enabled;return}
   // Module is not yet connected; show pilot only to the locally identified BGH, never grant server permissions.
   a.hidden=!pilot;
  }catch(e){if(id===seq&&session()?.token===s.token)a.hidden=!pilot}
 }
 addEventListener('nvs:login-success',paint);addEventListener('pageshow',paint);addEventListener('storage',e=>{if(!e.key||['user','hvaSessionToken','hvaSessionExpiresAt'].includes(e.key))paint()});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',paint,{once:true});else paint();
})();
