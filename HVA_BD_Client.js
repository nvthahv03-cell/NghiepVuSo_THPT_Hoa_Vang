/* BD R5: short-lived, same-tab authenticated catalog snapshot. Never cache authorization or edit results. */
(function(w){
 'use strict';
 const KEY='hvaBDCatalogR5', TTL=60000;
 function storage(){try{return w.sessionStorage}catch(_){return null}}
 function session(){
  for(const key of ['NVS_localStore','NVS_sessionStore','localStorage','sessionStorage'])try{
   const s=w[key],token=String(s?.getItem('hvaSessionToken')||'').trim(),raw=s?.getItem('hvaSessionExpiresAt'),n=Number(raw),expiry=n?(n<1e12?n*1000:n):Date.parse(raw);
   if(token&&Number.isFinite(expiry)&&expiry>Date.now())return token;
  }catch(_){}
  return '';
 }
 async function tag(token){
  if(!token||!w.crypto?.subtle)return '';
  return [...new Uint8Array(await w.crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)))].map(x=>x.toString(16).padStart(2,'0')).join('');
 }
 function clear(){try{storage()?.removeItem(KEY)}catch(_){}}
 function valid(x){return !!x?.actor?.key&&Array.isArray(x.courses)&&typeof x.quick?.enabled==='boolean'}
 async function read(token=session()){
  try{if(!token||token!==session())return null;const owner=await tag(token);if(!owner||token!==session())return null;
   const x=JSON.parse(storage()?.getItem(KEY)||'null');
   if(!x||x.owner!==owner||!Number.isFinite(x.at)||Date.now()<x.at||Date.now()-x.at>TTL||!valid(x.data)){clear();return null}
   return x.data;
  }catch(_){return null}
 }
 async function write(data,token=session()){
  try{if(!valid(data)||!token||token!==session())return;const owner=await tag(token);if(!owner||token!==session())return;
   // Only authenticated catalog and minimal actor (no roster, student rows, or results).
   storage()?.setItem(KEY,JSON.stringify({owner,at:Date.now(),data:{actor:data.actor,courses:data.courses,quick:data.quick,deployR2:data.deployR2}}));
  }catch(_){}
 }
 w.HVABDCache={read,write,clear,session};
})(window);
