const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..'),code=fs.readFileSync(path.join(root,'HVA_MyWork_R1.js'),'utf8'),html=fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/\r\n/g,'\n'),list=fs.readFileSync(path.join(root,'NVS_GiaoViec_TheoDoi.html'),'utf8');
const ctx=vm.createContext({console,Date,URL});ctx.window=ctx;vm.runInContext(code,ctx);
const MW=ctx.HVA_MyWork,task=(id,status,extra={})=>({recordId:id,view:'mine',assignee:'gv-a',title:'Việc '+id,status,...extra});
const ksId='NV-KS3_'+'a'.repeat(64);
const test=(name,fn)=>{fn();console.log('PASS',name)};
test('photo scenario: one real task, ten overdue notifications do not become the second task',()=>{assert.equal(MW.total([task('1','Chưa tiếp nhận')],[],null),1);assert.equal(MW.total([],[],null),0);assert.equal(MW.total([task('1','Chưa tiếp nhận')],[],{status:'PENDING'}),2);});
test('teacher tasks only, explicit ownership, dedup by recordId, reject unknown conflicts',()=>{
 const raw=[task('1','Chưa tiếp nhận'),task('1','Chưa tiếp nhận'),task('2','Đang thực hiện'),task('2','Đã hoàn thành'),task('3','Chưa tiếp nhận',{view:'assigned'}),task('4','Chưa tiếp nhận',{assignee:'gv-b'}),{view:'mine',status:'Chưa tiếp nhận'}];
 const rows=MW.rows(raw,'general','GV-A');assert.equal(rows.length,2);assert.equal(MW.summary(rows).actionable,1);assert.equal(MW.summary(rows).unknown,1);
});
test('review, submitted, completed, cancelled and unknown statuses not actionable',()=>{
 const a=['Chờ xác nhận','Đã hoàn thành','Đã hủy','Chờ phê duyệt','Đã nộp','Tạm dừng','','Kỳ lạ'].map((s,i)=>task(i+1,s));
 const g=MW.summary(a);assert.equal(g.actionable,0);assert.equal(g.review,3);assert.equal(g.done,1);assert.equal(g.inactive,2);assert.equal(g.unknown,2);
});
test('real pending, active, revise, returned, overdue tasks remain visible',()=>{
 const a=['Chưa tiếp nhận','Đang thực hiện','Yêu cầu bổ sung','Trả lại','Quá hạn'].map((s,i)=>task(i+1,s));
 const g=MW.summary(a);assert.equal(g.actionable,5);assert.equal(g.doing,3);assert.equal(MW.state(task('6','Đang thực hiện',{late:'Quá hạn'})),'overdue');
});
test('KS3 authenticated self-attestation overrides stale task status; missing journal not treated as pending',()=>{
 const yes=task('1','Chưa tiếp nhận',{taskId:ksId,ks3Events:{confirmAt:'2026-12-31T00:00:00Z'}});
 const no=task('2','Chưa tiếp nhận',{taskId:ksId,ks3Events:{confirmAt:''}});
 const unavailable=task('3','Chưa tiếp nhận',{taskId:ksId});
 assert.equal(MW.state(yes),'done');assert.equal(MW.label(yes),'Đã tự xác nhận');assert.equal(MW.state(no),'pending');assert.equal(MW.state(unavailable),'unknown');assert.equal(MW.summary([yes,no,unavailable]).actionable,1);
});
test('KT tasks counted with own source IDs and statuses; unknown never inferred',()=>{
 const a=MW.rows([{id:'kt1',status:'ĐƯỢC GIAO'},{id:'kt1',status:'ĐƯỢC GIAO'},{id:'kt2',status:'ĐANG THỰC HIỆN'},{id:'kt3',status:'HOÀN THÀNH'},{id:'kt4',status:''}],'kt','gv-a');
 assert.equal(a.length,4);assert.equal(MW.summary(a).actionable,2);assert.equal(MW.summary(a).unknown,1);
});
function block(start,end){const a=html.indexOf(start),b=html.indexOf(end,a+start.length);assert.ok(a>=0&&b>a,start);return html.slice(a,b)}
const ownerCode=block(" function workSession(id=identity()){"," let polls=[]");
const countCode=block(" function updateWorkCount(){","  const calendarMemory=");
const loadCode=block(" function loadWork(force){"," function isGeneralNotice(");
const renderCode=block(" function renderWork(){"," function loadWork(force){");
const harness=vm.createContext({console,Date,URL,document:{querySelector:()=>null},DTHT_STANDALONE_BACKEND:'https://example.invalid/api'});
harness.window=harness;vm.runInContext(code,harness);
harness.responses=[];harness.fetch=(url,opts)=>new Promise(resolve=>harness.responses.push({url,opts,resolve}));
vm.runInContext(`
let id={username:'gv-a',token:'token-a'},workOwner='',myTasks=[],generalTasks=[],workLoaded=false,generalLoaded=false,workLoading=null,generalLoading=null,workError='',ktTeamTask=null;
let polls=[],pollLoaded=false,pollLoading=null,pollError='',activePoll=null,activePollId='';
const MW=window.HVA_MyWork,identity=()=>id,noticeSameSession=x=>x.username===id.username&&x.token===id.token;
const counts=[],detail={hidden:false,dataset:{current:'work'},innerHTML:'',querySelector:()=>null};
window.NVS_setQuickCounts=x=>counts.push(x);
const esc=s=>String(s??'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
function overdueNoticeCount(){return 10}function renderPollWork(){return 'POLL SEPARATE'};
`+ownerCode+countCode+loadCode+renderCode,harness);
const run=s=>vm.runInContext(s,harness);
test('actual dashboard render names the one task and badge excludes 10 notices',()=>{
 run("workSession();generalLoaded=workLoaded=true;generalTasks=[{view:'mine',recordId:'1',status:'Chưa tiếp nhận',title:'Việc thực tế'}];myTasks=[];renderWork();updateWorkCount()");
 assert.equal(run('counts.at(-1).work'),1);assert.match(run('detail.innerHTML'),/Việc thực tế/);assert.match(run('detail.innerHTML'),/10 thông báo chưa xem/);assert.match(run('detail.innerHTML'),/không cộng vào Việc của tôi/);
 run('generalTasks=[];updateWorkCount();renderWork()');assert.equal(run('counts.at(-1).work'),0);assert.match(run('detail.innerHTML'),/Không có công việc được giao cần xử lý/);
});
test('source failure hides stale number, switch clears previous account tasks and poll history',()=>{
 run("generalTasks=[{recordId:'1',status:'Chưa tiếp nhận'}];generalLoaded=false;updateWorkCount()");
 assert.equal(run('counts.at(-1).work'),null);
 run("polls=[{pollId:'old'}];ktTeamTask={status:'PENDING'};id={username:'gv-b',token:'token-b'};workSession();");
 assert.equal(run('generalTasks.length+myTasks.length+polls.length'),0);assert.equal(run('ktTeamTask'),null);assert.equal(run('counts.at(-1).work'),null);
});
test('list uses identical effective status; same scripts valid',()=>{
 assert.match(list,/HVA_MyWork_R1\.js/);assert.match(list,/MW\.rows\(rows,'general',username\)/);assert.match(list,/MW\?\.actionable\(r\)/);
 for(const h of [html,list])for(const m of h.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())new vm.Script(m[1]);
});
(async()=>{
 const p=run('loadWork(true)'),g=run('loadGeneralWork()');assert.equal(harness.responses.length,2);
 run("id={username:'gv-c',token:'token-c'};workSession()");
 const p2=run('loadWork(true)'),g2=run('loadGeneralWork()');assert.equal(harness.responses.length,4);
 harness.responses[2].resolve({ok:true,json:async()=>({ok:true,success:true,tasks:[]})});
 harness.responses[3].resolve({ok:true,json:async()=>({success:true,tasks:[{view:'mine',assignee:'gv-c',recordId:'new',status:'Chưa tiếp nhận',title:'Việc mới'}]})});
 await Promise.all([p2,g2]);assert.equal(run('counts.at(-1).work'),1);
 harness.responses[0].resolve({ok:true,json:async()=>({ok:true,success:true,tasks:[{id:'old',status:'ĐƯỢC GIAO'}]})});
 harness.responses[1].resolve({ok:true,json:async()=>({success:true,tasks:[{view:'mine',assignee:'gv-b',recordId:'old',status:'Chưa tiếp nhận'}]})});
 await Promise.all([p,g]);assert.equal(run('counts.at(-1).work'),1);assert.deepEqual(Array.from(run('generalTasks.map(x=>x.recordId)')),['new']);assert.equal(run('myTasks.length'),0);
 console.log('PASS late previous-account responses never populate or change new account badge');
})().catch(e=>{console.error(e);process.exit(1)});
