const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('fs'),path=require('path');
const source=fs.readFileSync(path.join(__dirname,'../HVA_SDB_V2_Status.js'),'utf8');
async function run(valid,response){
 let click,called=0,payload;
 const btn={disabled:false,addEventListener(name,fn){assert.equal(name,'click');click=fn;}},status={textContent:''};
 const auth={getSessionState:()=>({validLocal:valid}),postJson:async(url,body,opts)=>{called++;payload=body;assert.match(url,/^https:\/\/script.google.com\/macros\/s\//);assert.equal(opts.cache,'no-store');assert.equal(body.action,'sdbV2');assert.equal(body.op,'list');assert.deepEqual(Object.keys(body).sort(),['action','op']);return response;}};
 const win={document:{getElementById(id){return id==='sdbV2CheckSource'?btn:status;}},HVAPersonnel:{ensureAuth:()=>auth}};
 vm.runInNewContext(source,{window:win,AbortController,setTimeout,clearTimeout});
 assert.equal(called,0);await click();assert.equal(btn.disabled,false);return {called,text:status.textContent,payload};
}
(async()=>{
 const res=o=>({ok:true,text:async()=>JSON.stringify(o)});
 let x=await run(false,null);assert.equal(x.called,0);assert.match(x.text,/Đăng nhập lại/);
 x=await run(true,res({ok:false,code:'NOT_READY',message:'private data'}));assert.equal(x.called,1);assert.match(x.text,/chưa sẵn sàng/);assert(!x.text.includes('private'));
 x=await run(true,res({ok:false,code:'FORBIDDEN'}));assert.match(x.text,/quyền/);
 x=await run(true,res({ok:true,pilot:true,actor:{id:'mock'},lessons:[{id:'secret'}]}));assert.match(x.text,/1 tiết/);assert(!x.text.includes('secret'));
 x=await run(true,{ok:true,text:async()=>'<html>Login</html>'});assert.match(x.text,/chưa trả phản hồi/);
 console.log('5/5 source check tests passed');
})().catch(e=>{console.error(e);process.exitCode=1});
