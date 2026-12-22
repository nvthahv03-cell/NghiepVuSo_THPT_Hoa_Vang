'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const path=require('node:path');
// Run from the repository: node tests/edos_login_fast.test.cjs
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8').replace(/\r\n/g,'\n');
assert.match(html,/<form id="edosLoginForm" method="post"/);
assert.match(html,/<div class="dtht-input-wrap" id="edosLoginPasswordWrap">/);
assert(!/edosDetectPasswordMode|edosSchedulePasswordMode|action:\s*['"]getLoginPasswordMode/.test(html));
// The two planned device methods must remain non-submitting until a verified backend enables them.
for(const id of ['edosBiometricLoginBtn','edosDeviceLoginBtn']){
 const tag=html.match(new RegExp('<button[^>]*id="'+id+'"[^>]*>'))?.[0];
 assert(tag&&/\btype="button"/.test(tag)&&/\bdisabled\b/.test(tag)&&!/\bonclick=/.test(tag));
}
assert.match(html,/<style id="edos-login-modern-20261222">/);
const login=html.slice(html.indexOf('let edosLoginSubmitting=false;'),html.indexOf('function logoutHVA(){'))+
 html.slice(html.indexOf('async function dthtStandaloneLogin(){'),html.indexOf('\n}',html.indexOf('async function dthtStandaloneLogin(){'))+2);
const pwd=html.match(/<script id="nvs-pwd-script">([\s\S]*?)<\/script>/)[1];
const createContext=(pass,reply,username='test.user')=>{
 const el=new Map(),store=new Map(),requests=[],events=[],listeners={},timers=new Map();
 let n=0,hidden=false,portalCalls=0;
 const element=id=>{
  if(!el.has(id))el.set(id,{value:'',style:{},type:'password',disabled:false,hidden:true,readOnly:false,textContent:'',
   classList:{add(v){if(id==='dthtAuth'&&v==='hidden')hidden=true;},remove(v){if(id==='dthtAuth'&&v==='hidden')hidden=false;}},
   addEventListener(name,cb){this[name]=cb},querySelectorAll(){return []},reset(){},setAttribute(){},focus(){this.focused=true},closest(){return {setAttribute(){}}}
  });return el.get(id)
 };
 const storage={setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k)||null,removeItem:k=>store.delete(k)};
 const ctx={
  $:element,DTHT_STANDALONE_BACKEND:'https://backend.invalid/mock',NVS_localStore:storage,NVS_sessionStore:storage,
  AbortController,DOMException,performance:{now:()=>1},Date,Event:class{constructor(type){this.type=type}},
  console:{info(){},warn(){}},setTimeout:(cb,ms)=>{timers.set(++n,{cb,ms});return n},clearTimeout:id=>timers.delete(id),
  initPortal(){portalCalls++},authToken:()=>storage.getItem('hvaSessionToken')||'',
  dispatchEvent:evt=>{events.push(evt.type);for(let cb of listeners[evt.type]||[])cb(evt)},
  addEventListener:(name,cb)=>{(listeners[name]??=[]).push(cb)},
  document:{getElementById:element},
  fetch:async(url,options)=>{assert.equal(url,'https://backend.invalid/mock');requests.push(JSON.parse(options.body));assert(options.signal||requests.at(-1).action==='changePassword');return reply(options,requests.at(-1))},
  location:{reload(){}}
 };
 ctx.window=ctx;vm.createContext(ctx);vm.runInContext(login,ctx);vm.runInContext(pwd,ctx);
 element('dthtLoginUser').value=username;element('dthtLoginPass').value=pass;
 const start=()=>vm.runInContext('dthtStandaloneLogin()',ctx);
 return {ctx,element,store,requests,events,timers,start,hidden:()=>hidden,portalCalls:()=>portalCalls}
};
const valid=(meta={})=>({ok:true,nguoiDung:{tenDangNhap:'test.user',...meta},sessionToken:'mock-session-token',hetHanLuc:Date.now()+60000});
const reply=(d)=>async()=>({ok:true,json:async()=>d});
const ensureReady=env=>{assert.equal(env.element('dthtLoginBtn').disabled,false);assert.equal(env.element('dthtLoginPass').readOnly,false);assert(![...env.timers.values()].some(t=>[10000,45000].includes(t.ms)))};
(async()=>{
 for(const [name,input,expected,meta] of [
  ['personal','TeSt@567','TeSt@567',{passwordChanged:true,mustChangePassword:false}],
  ['personal with spaces',' TeSt@567 ',' TeSt@567 ',{passwordChanged:true}],
  ['initial digits','0012','HVA@0012',{mustChangePassword:true,passwordChanged:false}],
  ['initial full','HVA@0012','HVA@0012',{mustChangePassword:true}],
  ['temporary','Tmp@5678','Tmp@5678',{mustChangePassword:true,passwordChanged:true}],
  ['personal matching initial format','HVA@9999','HVA@9999',{passwordChanged:true,mustChangePassword:false}]
 ]){
  const env=createContext(input,reply(valid(meta)));
  await env.start();
  assert.equal(env.requests.length,1);
  assert.equal(env.requests[0].action,'login');assert.equal(env.requests[0].matKhau,expected);
  assert.equal(env.hidden(),true);assert.equal(env.portalCalls(),1);assert.equal(env.element('dthtLoginPass').value,'');
  assert.equal(env.store.get('hvaSessionToken'),'mock-session-token');assert(![...env.store.values()].includes(input));
  if(meta.mustChangePassword)assert.equal(env.element('nvs-pwd-modal').hidden,false);
  ensureReady(env);console.log('PASS '+name)
 }
 for(const [name,input,username] of [['blank','', 'user'],['missing user','Test@123',''],['short','123','user']]){
  const env=createContext(input,reply(valid()),username);await env.start();assert.equal(env.requests.length,0);assert(!env.hidden());ensureReady(env);console.log('PASS '+name)
 }
 for(const [name,res] of [['bad password',{ok:false,message:'raw backend rejection'}],['missing token',{...valid(),sessionToken:''}],['expired session',{...valid(),hetHanLuc:1}]]){
  const env=createContext('Test@123',reply(res));await env.start();assert.equal(env.requests.length,1);assert(!env.hidden());assert.equal(env.store.size,0);ensureReady(env);console.log('PASS '+name)
 }
 let release;
 const double=createContext('Test@123',()=>new Promise(r=>release=r));
 const first=double.start();await double.start();assert.equal(double.requests.length,1);assert.equal(double.element('dthtLoginPass').readOnly,true);
 release({ok:true,json:async()=>valid()});await first;ensureReady(double);console.log('PASS concurrent submit');
 const failed=createContext('Test@123',async()=>{throw new TypeError('Failed to fetch')});await failed.start();assert(!failed.hidden());ensureReady(failed);assert.equal(failed.requests.length,1);console.log('PASS network failure');
 const timeout=createContext('Test@123',(opts)=>new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')))));
 const pending=timeout.start();[...timeout.timers.values()].find(t=>t.ms===45000).cb();await pending;assert(!timeout.hidden());assert.match(timeout.element('dthtAuthMsg').textContent,/45 giây/);ensureReady(timeout);console.log('PASS timeout');
 for(const [name,old,expected] of [['initial','0012','HVA@0012'],['temporary','Temp@123','Temp@123']]){
  const env=createContext(old,async(_,req)=>({ok:true,json:async()=>req.action==='login'?valid({mustChangePassword:true}):{ok:true}}));
  await env.start();
  env.element('nvs-pwd-old').value=old;env.element('nvs-pwd-new').value='New@9876';env.element('nvs-pwd-confirm').value='New@9876';
  await env.element('nvs-pwd-form').submit({preventDefault(){}});
  assert.deepEqual(env.requests[1],{action:'changePassword',sessionToken:'mock-session-token',matKhauCu:expected,matKhauMoi:'New@9876'});
  assert(!env.store.has('hvaSessionToken'));console.log('PASS change '+name)
 }
})().catch(e=>{console.error(e);process.exitCode=1});
