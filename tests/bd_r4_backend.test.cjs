const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),crypto=require('crypto'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'../backend/staging/BD_HOC_VU_SO_R4.gs'),'utf8');
class Sheet{
 constructor(name,rows=[]){this.name=name;this.rows=rows.map(r=>r.map(String))}
 getLastRow(){return this.rows.length}
 getLastColumn(){return Math.max(0,...this.rows.map(r=>r.length))}
 setFrozenRows(){}
 getRange(row,col,n,m){const s=this;return{getDisplayValues(){return Array.from({length:n},(_,i)=>Array.from({length:m},(_,j)=>s.rows[row+i-1]?.[col+j-1]??''))},setNumberFormat(){return this},setValues(a){a.forEach((r,i)=>{while(s.rows.length<row+i)s.rows.push([]);r.forEach((v,j)=>s.rows[row+i-1][col+j-1]=String(v))});return this}}}
}
class DB{constructor(tabs){this.m=new Map(Object.entries(tabs).map(([k,v])=>[k,new Sheet(k,v)]))}getSheetByName(n){return this.m.get(n)||null}insertSheet(n){const sh=new Sheet(n);this.m.set(n,sh);return sh}}
const staffHead=['Mã định danh Bộ GD&ĐT','Họ tên','Trạng thái','Vị trí việc làm','Tổ/Bộ phận','Tên đăng nhập','Vai trò','GVCN'];
const staffRows=[['1','BGH','Đang làm việc','Phó Hiệu trưởng','Ban giám hiệu','bgh','USER',''],['2','Tổ trưởng','Đang làm việc','TTCM','Toán - Tin','tt','TTCM',''],['3','Giáo viên A','Đang làm việc','Giáo viên','Toán - Tin','a','GV','10/1'],['4','Giáo viên B','Đang làm việc','Giáo viên','Ngữ văn','b','GV','10/1'],['5','Tổ VP','Đang làm việc','TTVP','Văn phòng','vp','TTVP',''],['6','Nhân viên','Đang làm việc','Nhân viên','Văn phòng','nv','NV',''],['7','Nghỉ','Nghỉ không hưởng lương','Giáo viên','Ngữ văn','off','GV','']];
const cn=[['1','BGH',''],['2','Tổ trưởng',''],['3','Giáo viên A','10/1'],['4','Giáo viên B','10/2'],['5','Tổ VP',''],['6','Nhân viên',''],['7','Nghỉ','']];
const db=new DB({}),dStaff=new DB({NHAN_SU:[[],[],[],[],[],staffHead,...staffRows]}),dCn=new DB({Du_lieu_NhanSu_HVA:[[],[],[],[],[],['Mã định danh Bộ GD&ĐT','Họ tên','GVCN'],...cn]}),dHs=new DB({DS_HOC_SINH:[['MaDinhDanh','HoTen','Lop','NamHoc','TrangThaiNguon'],['S1','HS A','10/1','2026-2027','Có trong danh sách nguồn'],['S2','HS B','10/2','2026-2027','Có trong danh sách nguồn']]});
const props=new Map([['EDOS_BD_DB_ID','bd'],['EDOS_BD_STAFF_ID','staff'],['EDOS_BD_GVCN_ID','cn'],['EDOS_BD_STUDENT_ID','hs']]);
const ctx=vm.createContext({console,PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v)})},SpreadsheetApp:{openById:i=>({bd:db,staff:dStaff,cn:dCn,hs:dHs}[i]),flush(){}},Utilities:{getUuid:()=>crypto.randomUUID(),computeHmacSha256Signature:(x,p)=>crypto.createHmac('sha256',p).update(x).digest(),base64EncodeWebSafe:x=>Buffer.from(x).toString('base64url')},LockService:{getScriptLock:()=>({waitLock(){},hasLock(){return true},releaseLock(){}})},nvsActor_:p=>['bgh','tt','a','b','vp','nv','off'].includes(p.sessionToken)?{username:p.sessionToken}:null,hvaJSON_:x=>x});vm.runInContext(src,ctx);
const run=s=>vm.runInContext(s,ctx),call=(u,op,d={})=>JSON.parse(JSON.stringify(run('bdHocVuSoR1_('+JSON.stringify({sessionToken:u,op,...d})+')'))),ok=(u,op,d={})=>{let x=call(u,op,d);assert.equal(x.ok,true,x.message);return x.data},no=(u,op,d={})=>assert.equal(call(u,op,d).ok,false);
let n=0;function t(name,f){f();n++;console.log('PASS',name)}
t('idempotent init, exact 8 + 3 + 26 topics and dates',()=>{run('bdInitR1_()');run('bdInitR1_()');const x=ok('bgh','bootstrap');assert.deepEqual(x.courses.map(c=>c.topics.length),[8,3,26]);assert.equal(db.getSheetByName('BD_COURSES').getLastRow(),4);assert.equal(x.courses[0].deadline,'2026-12-29')});
t('invalid and inactive sessions denied',()=>{no('fake','bootstrap');no('off','bootstrap');no('','bootstrap')});
const a=ok('a','bootstrap').actor, b=ok('b','bootstrap').actor, tt=ok('tt','bootstrap').actor;
const topic='CBCC_CD1';let aRev=0;
t('authoritative GVCN source corrected duplicate stale EDOS class',()=>{assert.equal(a.cl,'10/1');assert.equal(b.cl,'10/2');assert.ok(ok('bgh','bootstrap').warnings.length)});
t('staff only own; TTCM own team; TTVP only VP; BGH all active',()=>{assert.equal(ok('a','list',{courseId:'BD01'}).people.length,1);assert.equal(ok('tt','list',{courseId:'BD01'}).people.length,2);assert.equal(ok('vp','list',{courseId:'BD01'}).people.length,2);assert.equal(ok('bgh','list',{courseId:'BD01'}).people.length,6);no('b','detail',{courseId:'BD01',learnerKey:a.key});});
const req={courseId:'BD01',learnerKey:a.key,rev:0,mode:'declare',changes:[{id:topic,done:true}],requestId:'req-12345678'};
t('declare, exact-once retry, unique current row',()=>{const x=ok('a','update',req);assert.equal(x.learner.declared,1);aRev=x.learner.rev;const r=ok('a','update',req);assert.equal(r.idempotent,true);assert.equal(db.getSheetByName('BD_RESULTS').getLastRow(),2);assert.equal(db.getSheetByName('BD_AUDIT').getLastRow(),2)});
t('reject stale revision, foreign mutation, duplicate topics, forged role and unauthorized confirmation',()=>{no('a','update',{...req,requestId:'req-stale-123'});no('b','update',{...req,rev:aRev,requestId:'req-foreign-123'});no('a','update',{...req,rev:aRev,changes:[{id:topic,done:true},{id:topic,done:true}],requestId:'req-duplicate-123'});no('a','update',{...req,rev:aRev,mode:'verify',changes:[{id:topic,state:'VERIFIED'}],requestId:'req-verify-123',role:'BGH'});});
t('TTCM verifies team member; locked topic cannot be edited by learner',()=>{const x=ok('tt','update',{...req,rev:aRev,mode:'verify',changes:[{id:topic,state:'VERIFIED'}],requestId:'req-verify-ok'});assert.equal(x.learner.verified,1);aRev=x.learner.rev;no('a','update',{...req,rev:aRev,requestId:'req-locked-123',changes:[{id:topic,done:false}]})});
t('BGH returns verified result with reason; learner redeclares; row not duplicated',()=>{const x=ok('bgh','update',{...req,rev:aRev,mode:'verify',changes:[{id:topic,state:'RETURNED',reason:'Kiểm tra lại minh chứng'}],requestId:'req-return-ok'});assert.equal(x.learner.verified,0);aRev=x.learner.rev;const y=ok('a','update',{...req,rev:aRev,requestId:'req-redeclare-ok'});aRev=y.learner.rev;assert.equal(y.learner.declared,1);assert.equal(db.getSheetByName('BD_RESULTS').getLastRow(),2)});
t('GVCN sees and updates only own class; BGH sees both; no student ID exposed',()=>{const mine=ok('a','list',{courseId:'BD02'}).people;const others=ok('b','list',{courseId:'BD02'}).people;assert.equal(mine.length,1);assert.equal(mine[0].cl,'10/1');assert.equal(others[0].cl,'10/2');assert.equal(ok('bgh','list',{courseId:'BD02'}).people.length,2);no('a','detail',{courseId:'BD02',learnerKey:others[0].key});ok('a','update',{courseId:'BD02',learnerKey:mine[0].key,rev:0,mode:'declare',changes:[{id:'HSSV_CD1',done:true}],requestId:'req-student-123'});assert.equal(ok('tt','list',{courseId:'BD02'}).people.length,0)});
t('feature toggle BGH only and stale revision denied',()=>{const x=ok('bgh','bootstrap');no('a','quick',{rev:x.quick.rev,enabled:false});const y=ok('bgh','quick',{rev:x.quick.rev,enabled:false});assert.equal(ok('a','home').enabled,false);no('bgh','quick',{rev:x.quick.rev,enabled:true});ok('bgh','quick',{rev:y.rev,enabled:true});assert.equal(ok('a','home').enabled,true)});
t('dynamic course setup validates unique topic IDs, no topic deletion, no unauthorized config',()=>{const c={id:'BD04',title:'Khóa mở rộng',group:'STAFF',ref:'',deadline:'2027-04-01',reportDeadline:'2027-04-03',reportUrl:'',active:true,topics:[{id:'A',title:'A'},{id:'B',title:'B'}]};no('tt','course',{course:c,rev:0});ok('bgh','course',{course:c,rev:0});assert.equal(ok('a','bootstrap').courses.length,4);no('bgh','course',{course:{...c,topics:[{id:'A',title:'A'}]},rev:1});no('bgh','course',{course:{...c,id:'BAD',topics:[{id:'A',title:'A'},{id:'A',title:'B'}]},rev:0})});
t('unique per-person stats, safe reminders only BGH',()=>{const r=ok('bgh','list',{courseId:'BD01'});assert.equal(r.stats.people,6);assert.equal(r.stats.declared,0);assert.equal(ok('bgh','reminders',{courseId:'BD01'}).people.length,6);no('tt','reminders',{courseId:'BD01'});no('bgh','reminders',{courseId:'BD02'});});
t('duplicate results fail closed',()=>{const sh=db.getSheetByName('BD_RESULTS');sh.rows.push([...sh.rows[1]]);no('bgh','list',{courseId:'BD01'});sh.rows.pop()});
console.log(n+' backend regression tests passed (Apps Script/Sheets test doubles, no production writes)');
let sent=0,voted=0,failPoll=false;
ctx.nvsIntegratedPost_=(action,p)=>{assert.equal(action,'publishDocument');assert.equal(p.sessionToken,'bgh');assert.equal(p.destinations.length,1);sent++;return {getContent:()=>JSON.stringify({success:true,publishId:'PUB-'+sent})}};
ctx.qt02PollPublish_=p=>{assert.equal(p.sessionToken,'bgh');assert.ok(p.fields.han.endsWith('+07:00'));voted++;if(failPoll)throw Error('timeout');return {ok:true,success:true,pollId:'POLL-'+voted}};
const future=new Date(Date.now()+86400000*30).toISOString().slice(0,10);
const base=(id,recipients=['a'])=>({notice:{document:{docId:'TB-test-deployment-'+id,title:'Khóa thử '+id,moduleSource:'ThongBao',data:{noiDung:'Nội dung thử',han:'',link:'',xacNhan:false}},recipients:recipients.map(username=>({username}))}});
const course=(id,group='STAFF')=>({mode:'new',id,group,deadline:future,learningUrl:'https://example.com/learn',topics:[{id:'CD01',title:'Chuyên đề thử'}]});
const poll={question:'Đã hoàn thành?',options:['Có','Chưa'],deadline:future+'T20:00',anonymous:false};
t('R2 requires authenticated BGH and validates before publication',()=>{no('a','deployR2',{...base('bad1'),course:course('BD10')});no('bgh','deployR2',{...base('bad2',['off']),course:course('BD10')});no('bgh','deployR2',{...base('bad3'),course:course('BD01')});assert.equal(sent,0)});
const ready={...base('staff'),course:course('BD10'),poll};
t('one notice, one new course, one poll and same-source replay',()=>{const x=ok('bgh','deployR2',ready);assert.equal(x.completed,true);assert.equal(x.courseId,'BD10');assert.equal(x.publishId,'PUB-1');assert.equal(x.pollId,'POLL-1');assert.equal(ok('bgh','deployR2',ready).completed,true);assert.equal(sent,1);assert.equal(voted,1);assert.equal(ok('bgh','deployStatusR2',{docId:ready.notice.document.docId}).record.completed,true);no('bgh','deployR2',{...ready,poll:{...poll,question:'changed'}});});
t('course visible only within scope, linked content visible only to actual recipient',()=>{const aa=ok('a','list',{courseId:'BD10'});assert.equal(aa.people.length,1);assert.equal(aa.announcements.length,1);assert.equal(aa.announcements[0].pollId,'POLL-1');assert.equal(aa.course.staffKeys,undefined);no('b','list',{courseId:'BD10'});assert.equal(ok('tt','list',{courseId:'BD10'}).announcements.length,0);assert.equal(ok('bgh','list',{courseId:'BD10'}).stats.people,1);assert.equal(ok('b','home').pending.some(x=>x.id==='BD10'),false);});
t('attach existing course without changing its original scope and progress',()=>{const x=ok('bgh','deployR2',{...base('existing'),course:{mode:'link',id:'BD01',learningUrl:''}});assert.equal(x.completed,true);assert.equal(ok('a','list',{courseId:'BD01'}).announcements.length,1);assert.equal(ok('b','list',{courseId:'BD01'}).announcements.length,0);assert.equal(ok('bgh','list',{courseId:'BD01'}).stats.people,6);});
t('student scope uses server GVCN roster; no all-school spill',()=>{const x=ok('bgh','deployR2',{...base('class'),course:course('BD11','STUDENT')});assert.equal(x.completed,true);assert.equal(ok('a','list',{courseId:'BD11'}).people.length,1);no('b','list',{courseId:'BD11'});no('bgh','deployR2',{...base('badclass',['tt']),course:course('BD12','STUDENT')});});
t('poll-only and unknown poll result never resends notice or poll',()=>{failPoll=true;const req={...base('poll-only'),poll};const x=ok('bgh','deployR2',req);assert.equal(x.noticeStatus,'DONE');assert.equal(x.pollStatus,'IN_FLIGHT');assert.equal(x.completed,false);const before=[sent,voted];const y=ok('bgh','deployR2',req);assert.deepEqual([sent,voted],before);assert.equal(y.pollStatus,'IN_FLIGHT');assert.equal(ok('bgh','deployStatusR2',{docId:req.notice.document.docId}).record.publishId,x.publishId);failPoll=false});
t('linked course card URL applies only to intended recipient or BGH',()=>{const existing={...base('card-link'),course:{mode:'link',id:'BD01',learningUrl:'https://example.com/bd01'}};ok('bgh','deployR2',existing);const get=(u)=>ok(u,'bootstrap').courses.find(c=>c.id==='BD01').learningUrl;assert.equal(get('a'),'https://example.com/bd01');assert.equal(get('b'),'');assert.equal(get('tt'),'');assert.equal(get('bgh'),'https://example.com/bd01');});
console.log(n+' TOTAL backend tests passed');
t('BD R3 private help: valid auth, no fake admin, no duplicate, no other-user data',()=>{
 assert.deepEqual(ok('a','supportList',{mode:'personal'}).tickets,[]);
 no('fake','supportList');no('a','supportList',{mode:'admin'});no('tt','supportList',{mode:'admin'});
 const req={requestId:'bd-help-123456789',kind:'HELP',courseId:'BD01',message:'Tôi cần hỗ trợ đăng nhập.'};
 const one=ok('a','supportSend',req).ticket;assert.ok(one.id.startsWith('BDH-'));assert.equal(one.message,req.message);assert.equal(one.owner,undefined);assert.equal(one.name,undefined);
 assert.equal(ok('a','supportSend',req).ticket.id,one.id);assert.equal(db.getSheetByName('BD_SUPPORT').getLastRow(),2);
 no('a','supportSend',{...req,message:'Nội dung khác'});no('a','supportSend',{...req,requestId:'bd-help-123456790',courseId:'NOTEXIST'});
 assert.equal(ok('b','supportList',{mode:'personal'}).tickets.length,0);
 assert.equal(ok('bgh','supportList',{mode:'personal'}).tickets.length,0);
 const inbox=ok('bgh','supportList',{mode:'admin'}).tickets;assert.equal(inbox.length,1);assert.equal(inbox[0].name,'Giáo viên A');assert.equal(inbox[0].owner,undefined);
 no('b','supportReply',{ticketId:one.id,message:'Không được phép'});no('tt','supportReply',{ticketId:one.id,message:'Không được phép'});
 const reply={ticketId:one.id,message:'Thử đăng nhập lại.'};assert.equal(ok('bgh','supportReply',reply).ticket.reply,reply.message);
 assert.equal(ok('bgh','supportReply',reply).ticket.reply,reply.message);no('bgh','supportReply',{...reply,message:'Nội dung khác'});
 assert.equal(ok('a','supportList',{mode:'personal'}).tickets[0].reply,reply.message);assert.equal(ok('b','supportList',{mode:'personal'}).tickets.length,0);
 const two=ok('b','supportSend',{...req,kind:'FEEDBACK',courseId:'',message:'Góp ý giao diện.'}).ticket;assert.notEqual(one.id,two.id);
 assert.equal(ok('bgh','supportList',{mode:'admin'}).tickets[0].id,two.id);
});
console.log(n+' TOTAL including private support');
const files=new Map(),folders=new Map(),access={PRIVATE:'PRIVATE',ANYONE:'ANYONE'};
function driveFile(blob){const id=crypto.randomUUID();return {id,blob,sharing:access.PRIVATE,getId(){return id},getSize(){return this.blob.bytes.length},getMimeType(){return this.blob.mime},getSharingAccess(){return this.sharing},getBlob(){return {getBytes:()=>this.blob.bytes}},isTrashed(){return false}}}
function driveFolder(){const id=crypto.randomUUID(),items=[];const folder={id,items,sharing:access.PRIVATE,getId(){return id},getSharingAccess(){return this.sharing},createFile(blob){const f=driveFile(blob);files.set(f.id,f);items.push(f);return f},getFilesByName(name){const found=items.filter(f=>f.blob.name===name);return {hasNext:()=>found.length>0,next:()=>found.shift()}}};folders.set(id,folder);return folder}
ctx.DriveApp={Access:access,createFolder:driveFolder,getFolderById:id=>folders.get(id),getFileById:id=>files.get(id)};
ctx.Utilities.base64Decode=x=>Array.from(Buffer.from(x,'base64'));ctx.Utilities.base64Encode=x=>Buffer.from(x).toString('base64');ctx.Utilities.newBlob=(bytes,mime,name)=>({bytes,mime,name});
const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jD1sAAAAASUVORK5CYII=';
const img={name:'Ảnh màn hình.png',mime:'image/png',data:png};
const imReq={requestId:'bd-image-123456789',kind:'FEEDBACK',courseId:'BD01',message:'',attachments:[img]};
let imgTicket,ticketParams;
t('R4 image-only request and private Drive folder; list returns metadata only',()=>{
 assert.equal(ok('a','supportList',{mode:'personal'}).imagesEnabled,true);
 imgTicket=ok('a','supportSendWithImagesR4',imReq).ticket;
 assert.equal(imgTicket.message,'');assert.equal(imgTicket.attachments.length,1);assert.equal(imgTicket.attachments[0].name,img.name);assert.equal(imgTicket.attachments[0].mime,img.mime);
 assert.equal(imgTicket.attachments[0].fileId,undefined);assert.equal(imgTicket.attachments[0].data,undefined);assert.equal(imgTicket.attachments[0].digest,undefined);
 assert.equal(folders.size,1);assert.equal(files.size,1);
 ticketParams={ticketId:imgTicket.id,imageId:imgTicket.attachments[0].id};
 const inbox=ok('bgh','supportList',{mode:'admin'}).tickets.find(t=>t.id===imgTicket.id);
 assert.deepEqual(inbox.attachments,imgTicket.attachments);assert.equal(JSON.stringify(inbox).includes(png),false);
});
t('only ticket owner and BGH can obtain bytes; no cross-ticket or forged role',()=>{
 assert.equal(ok('a','supportImageR4',ticketParams).image.data,png);
 assert.equal(ok('bgh','supportImageR4',ticketParams).image.data,png);
 no('b','supportImageR4',{...ticketParams,role:'BGH'});no('tt','supportImageR4',ticketParams);no('fake','supportImageR4',ticketParams);
 no('a','supportImageR4',{...ticketParams,imageId:'forged'});no('a','supportImageR4',{...ticketParams,ticketId:'forged'});
});
t('image retry same ticket and file, changed payload blocked; R3 text endpoint refuses attachments',()=>{
 assert.equal(ok('a','supportSendWithImagesR4',imReq).ticket.id,imgTicket.id);assert.equal(files.size,1);
 no('a','supportSendWithImagesR4',{...imReq,attachments:[{...img,name:'khac.png'}]});
 no('a','supportSend',{...imReq,message:'Có ảnh đính kèm'});
});
t('wrong format, oversized, invalid base64, too many images and invalid course never writes',()=>{
 const before=files.size;const q={...imReq,requestId:'bd-invalid-image-1234'};
 for(const attachments of [[],Array(4).fill(img),[{...img,mime:'image/svg+xml'}],[{...img,data:'AAAA'}],[{...img,data:'x'.repeat(1400004)}],[{...img,data:png+'!'}],[{...img,mime:'image/jpeg'}]])no('a','supportSendWithImagesR4',{...q,attachments});
 no('a','supportSendWithImagesR4',{...q,courseId:'NOTEXIST'});assert.equal(files.size,before);
});
t('Drive access changed or content tampered: read fails closed',()=>{
 const folder=[...folders.values()][0],file=[...files.values()][0];
 folder.sharing=access.ANYONE;no('a','supportImageR4',ticketParams);folder.sharing=access.PRIVATE;
 file.sharing=access.ANYONE;no('bgh','supportImageR4',ticketParams);file.sharing=access.PRIVATE;
 const original=file.blob.bytes.slice();file.blob.bytes[20]^=1;no('a','supportImageR4',ticketParams);file.blob.bytes=original;
 assert.equal(ok('a','supportImageR4',ticketParams).image.data,png);
});
t('lost sheet response before save: retry reuses file without duplicate',()=>{
 const sh=db.getSheetByName('BD_SUPPORT'),range=sh.getRange.bind(sh);let fail=true;
 sh.getRange=(r,...args)=>{const x=range(r,...args);if(fail&&r===sh.getLastRow()+1)x.setValues=()=>{fail=false;throw Error('simulated write fail')};return x};
 const retry={...imReq,requestId:'bd-retry-image-123456'};
 const before=files.size;no('a','supportSendWithImagesR4',retry);assert.equal(files.size,before+1);
 const t=ok('a','supportSendWithImagesR4',retry).ticket;assert.ok(t.id);assert.equal(files.size,before+1);sh.getRange=range;
});
console.log(n+' TOTAL R4 backend tests passed');
