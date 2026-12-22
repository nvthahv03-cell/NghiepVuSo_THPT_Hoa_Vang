const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const src=fs.readFileSync(__dirname+'/../EDOS_Passkey_Pilot.js','utf8');
function build(query,enable){
 const els=new Map(),events={},store=new Map(),calls=[],timers=[];
 const get=id=>{if(!els.has(id))els.set(id,{value:id==='dthtLoginUser'?'pilot':'',disabled:true,hidden:true,style:{},classList:{add(){}},addEventListener(n,cb){this[n]=cb},showModal(){},close(){},focus(){},type:'password'});return els.get(id)};
 const response={id:'mock',rawId:'mock',type:'public-key',response:{}};
 function PK(){};PK.parseRequestOptionsFromJSON=x=>x;PK.parseCreationOptionsFromJSON=x=>x;
 const context={URLSearchParams,location:{search:query},window:null,document:{getElementById:get},isSecureContext:true,PublicKeyCredential:PK,
 navigator:{credentials:{get:async()=>({toJSON:()=>response}),create:async()=>({toJSON:()=>response})}},
 currentUser:()=>JSON.parse(store.get('user')||'{}'),authToken:()=>store.get('hvaSessionToken')||'',
 DTHT_STANDALONE_BACKEND:'mock',NVS_localStore:{setItem:(k,v)=>store.set(k,v)},edosLoginSubmitting:false,
 initPortal(){},dispatchEvent(){},addEventListener:(name,cb)=>events[name]=cb,Event:class{},dthtTogglePassword(){},AbortController,Date,
 setTimeout:(cb)=>{timers.push(cb);return timers.length;},clearTimeout(){},
 fetch:async(_,o)=>{const p=JSON.parse(o.body);calls.push(p.action);let d={ok:true};
  if(p.action==='passkeyStatus')d.enabled=enable;
  if(p.action==='passkeyLoginBegin')Object.assign(d,{challenge:'challenge',options:{}});
  if(p.action==='passkeyLoginFinish')Object.assign(d,{sessionToken:'token',hetHanLuc:Date.now()+10000,nguoiDung:{username:'pilot'}});
  return{ok:true,json:async()=>d};}
 };
 context.window=context;vm.runInNewContext(src,context);
 return {get,store,calls,timers,context};
}
(async()=>{
 let a=build('',true);assert.equal(a.calls.length,0);assert.equal(a.timers.length,0);
 const flush=async()=>{for(let i=0;i<10;i++)await Promise.resolve()};
 a=build('?passkey_pilot=1',false);a.timers[0]();await flush();assert.equal(a.get('edosBiometricLoginBtn').disabled,true);
 a=build('?passkey_pilot=1',true);a.timers[0]();await flush();assert.equal(a.get('edosBiometricLoginBtn').disabled,false);
 await a.get('edosBiometricLoginBtn').click();assert.equal(a.store.get('hvaSessionToken'),'token');assert.deepEqual(a.calls,['passkeyStatus','passkeyLoginBegin','passkeyLoginFinish']);
 console.log('PASS: normal mode inert, disabled server leaves methods unavailable, verified pilot session accepted');
})().catch(e=>{console.error(e);process.exitCode=1});
