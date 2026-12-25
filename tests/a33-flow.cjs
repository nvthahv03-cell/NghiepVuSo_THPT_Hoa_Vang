const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const today='2026-12-23',tomorrow='2026-12-24',rows=[],roles=['gv','bgh','tk','gv2'];
let seq=0;
const sheet={getLastRow:()=>rows.length,getRange:(i,j,n)=>({getDisplayValues:()=>rows.slice(i-1,i-1+n),getValues:()=>rows.slice(i-1,i-1+n)}),appendRow:r=>rows.push(r)};
const slots=['gv','gv2'].map((username,i)=>({id:'kt'+i,username,teacher:'GV '+i,subject:'Toán',className:'12/'+(i+1),date:today,session:'Sáng',start:1,end:2,assessment:'Viết',room:'A'+i,status:'APPROVED'}));
slots.push({...slots[0],id:'draft',status:'DRAFT'});
const env={
 hvaKTLActor_:p=>{if(!roles.includes(p.sessionToken))throw Error();return {username:p.sessionToken,name:p.sessionToken,bgh:p.sessionToken==='bgh'}},
 nvsResp_:d=>d,nvsGetPeople_:()=>roles.map(username=>({username,hoTen:username})),
 CommonDb:{ensureSheet:(k,h)=>{if(!rows.length)rows.push(h);return sheet}},
 Utilities:{getUuid:()=>String(++seq),formatDate:()=>today+'T15:00'},
 LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},SpreadsheetApp:{flush(){}},
 hvaKTLSh_:()=>({getLastRow:()=>slots.length+1}),hvaKTLRead_:()=>slots.map(data=>({data}))
};
vm.runInNewContext(fs.readFileSync('backend/patches/NV_A33_TO_CHUC_KIEM_TRA.gs','utf8'),env);
const api=p=>env.hvaA33Route_(p.action,p),read=user=>api({action:'nvsA33Read',sessionToken:user});
const context={name:'Cuối HKI',from:'2026-12-14',to:'2027-01-05',due:'2027-01-05T17:00',secretary:'tk'};
function write(user,op,data={},overrides={}){
 const c=read(user),item=c.slots?.[0];
 return api({action:'nvsA33Write',sessionToken:user,op,event:c.event,configRev:c.cfg?.rev,request:'A33-0000000000000'+(++seq),id:item?.origin.id,origin:item?.origin,rev:item?.record?.rev||'',data,...overrides});
}
const ok=r=>assert(r.success,r.message),no=r=>assert(!r.success,'expected rejection');
no(read('x'));no(write('gv','CREATE',context));ok(write('bgh','CREATE',context));
if(process.argv[2]==='--serve'){
 require('node:readline').createInterface({input:process.stdin}).on('line',l=>console.log(JSON.stringify(api(JSON.parse(l)))));
}else{
 assert.equal(read('gv').slots.length,1);assert.equal(read('bgh').slots.length,2);assert.equal(read('gv').sessions.length,0);
 const t={date:today,session:'Chiều',start:1,end:2,room:'A2',reason:'Điều động'};
 no(write('gv','MOVE',{...t,session:'Sáng',room:'A1'}));
 ok(write('gv','MOVE',t));no(write('gv','APPROVE',{comment:''}));ok(write('bgh','RETURN',{comment:'Cập nhật'}));
 ok(write('gv','MOVE',t));ok(write('bgh','APPROVE',{comment:''}));assert.equal(read('gv').slots[0].origin.session,'Sáng');
 no(write('gv','REPORT',{total:42,absent:2,missing:'S1',note:''}));
 ok(write('gv','REPORT',{total:42,absent:2,missing:'S1\nS2',note:''}));
 no(write('gv','FINISH',{ids:[]},{rev:''}));no(write('gv','RESULT',{done:['S1']}));
 const plan={...t,start:3,end:4,paper:'Mã đề 2',format:'Viết'};
 ok(write('gv','MAKEUP',plan));ok(write('bgh','APPROVE',{comment:''}));
 const result={done:['S1'],evidence:'https://drive.google.com/file/d/test',note:'S2 vắng'};
 no(write('gv','RESULT',{...result,evidence:''}));no(write('gv','RESULT',{...result,done:['S3']}));
 ok(write('gv','RESULT',result));assert.equal(read('gv').slots[0].record.remaining.join(','),'S2');
 ok(write('gv','MAKEUP',{...plan,start:5,end:5}));ok(write('bgh','APPROVE',{comment:''}));ok(write('gv','RESULT',{...result,done:['S2']}));
 const ids=read('gv').slots.map(x=>x.record.rev);ok(write('gv','FINISH',{ids},{rev:''}));assert(read('gv').closed);
 no(write('gv','REPORT',{}));assert.equal(read('gv2').slots.length,1);
 ok(write('gv2','DIFF',{...t,total:36,absent:0,missing:'',note:''}));assert(!read('gv2').canFinish);
 const other=read('bgh').slots[1];ok(write('bgh','APPROVE',{comment:''},{id:other.origin.id,origin:other.origin,rev:other.record.rev}));
 assert(read('gv2').canFinish);
 const ca={date:today,time:'07:00',subject:'10 • Toán',total:300,absent:1,student:0,staff:0,missing:'S1',studentNote:'',staffNote:'',handling:'',minutes:''};
 no(write('gv','SESSION',ca,{ca:1}));no(write('tk','SESSION',ca,{ca:7}));no(write('tk','SESSION',{...ca,staff:1},{ca:1}));
 for(let i=1;i<=6;i++)ok(write('tk','SESSION',ca,{ca:i}));
 assert.equal(read('bgh').sessions.filter(x=>x.status==='SENT').length,6);
 const rev=read('tk').sessions[0].rev;no(write('tk','SESSION',ca,{ca:1,rev}));
 ok(write('bgh','REOPEN_CA',{comment:'Bổ sung'},{ca:1,rev}));no(write('tk','SESSION',ca,{ca:1,rev}));
 console.log('PASS KT01 scope, approval, returns, deviations, partial makeup, evidence, finalization, secretary, 6 sessions, stale versions');
}
