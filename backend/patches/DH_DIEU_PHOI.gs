/**
 * HVA–EDOS V5 | Phân công – Điều phối R1
 * Router doPost (after maintenance and session guards, before generic extra):
 * if (['dpCapabilities','dpPublish','dpAdminOverview'].includes(action)) {
 *   if (typeof hvaDPRoute_ !== 'function') return hvaJSON_({ok:false,success:false,message:'Chưa cài module DH_DIEU_PHOI.'});
 *   return hvaDPRoute_(action,payload);
 * }
 * Existing nvsTaskCreate/List/Update untouched. No doGet/doPost here.
 */
const HVA_DP_DB_='1RU3RgDunFVTw316Bl1sYCk0JwHXH3sbMwzwN9-86VlA';
const HVA_DP_SOURCE_='1EfgyLEwFFthxT2VdgolnGOu7-xtTrsw9dA-B4f4vWvk';
const HVA_DP_HEAD_=['Mã nhiệm vụ EDOS','Tên hoạt động','Loại hoạt động','Căn cứ / nguồn','Thời gian tham dự','Địa điểm','Liên kết tham dự','Nội dung phân công','Hạn hoàn thành','Yêu cầu kết quả','Người phát hành','Thời điểm phát hành','Số người được cử','Số đã tiếp nhận','Số chờ xác nhận','Số hoàn thành','Cập nhật lúc'];
const HVA_DP_TASK_=['RecordId','TaskId','Title','Content','Deadline','Priority','Deliverable','SourceUrl','Assignee','AssigneeName','Assigner','AssignerName','Status','ResultUrl','Note','CreatedAt','UpdatedAt'];
const HVA_DP_PREFIX_='PHÂN CÔNG – ĐIỀU PHỐI: ';
function hvaDPAllowed_(a){
 const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().trim().replace(/\s+/g,' ');
 return !!(a&&nvsTaskUser_(a)&&[a.chucVu,a.viTriViecLam,a.vaiTro].some(v=>['hieu truong','pho hieu truong','hieu pho','ban giam hieu','bgh'].includes(norm(v))));
}
function hvaDPCheck_(sh,head){
 if(!sh||sh.getLastColumn()<head.length||sh.getRange(1,1,1,head.length).getDisplayValues()[0].join('|')!==head.join('|'))throw Error('Chưa đúng cấu trúc Sheet Phân công – Điều phối: '+(sh?sh.getName():'không tìm thấy'));
 return sh;
}
function hvaDPRead_(sh,head){hvaDPCheck_(sh,head);return sh.getLastRow()>1?sh.getRange(2,1,sh.getLastRow()-1,head.length).getDisplayValues():[];}
function hvaDPSheets_(){
 return {source:hvaDPCheck_(SpreadsheetApp.openById(HVA_DP_SOURCE_).getSheetByName('NVS_GIAO_VIEC'),HVA_DP_TASK_),archive:hvaDPCheck_(SpreadsheetApp.openById(HVA_DP_DB_).getSheetByName('DH_DIEU_PHOI'),HVA_DP_HEAD_)};
}
function hvaDPBuild_(tasks){
 const groups=new Map(),ids=new Set();
 for(const r of tasks){if(!String(r[3]||'').startsWith(HVA_DP_PREFIX_))continue;if(!r[0]||!r[1]||!r[8]||ids.has(r[0]))throw Error('Bản ghi điều phối thiếu hoặc trùng mã.');ids.add(r[0]);if(!groups.has(r[1]))groups.set(r[1],[]);groups.get(r[1]).push(r);}
 const items=[];
 for(const [id,g] of groups){
  const f=g[0],members=new Set();
  for(const r of g){const u=String(r[8]).toLowerCase();if(members.has(u)||[2,3,4,6,7,10].some(i=>r[i]!==f[i]))throw Error('Nhóm điều phối không nhất quán: '+id);members.add(u);}
  const lines=String(f[3]).split(/\r?\n/),get=p=>{const v=lines.find(s=>s.startsWith(p));return v?v.slice(p.length):'';};
  const accepted=g.filter(r=>['Đang thực hiện','Chờ xác nhận','Đã hoàn thành','Yêu cầu bổ sung'].includes(r[12])).length;
  const first=g.map(r=>r[15]).filter(Boolean).sort()[0]||'',last=g.map(r=>r[16]).filter(Boolean).sort().pop()||first;
  const row=[id,f[2],get(HVA_DP_PREFIX_),get('Căn cứ: ')||get('Nguồn: '),get('Thời gian: '),get('Địa điểm: '),f[7]||get('Liên kết tham dự: '),f[3],f[4],f[6],f[11]||f[10],first,String(g.length),String(accepted),String(g.filter(r=>r[12]==='Chờ xác nhận').length),String(g.filter(r=>r[12]==='Đã hoàn thành').length),last];
  items.push({row,people:g.map(r=>({recordId:r[0],username:r[8],name:r[9],status:r[12],resultUrl:r[13],note:r[14],updatedAt:r[16]}))});
 }
 return items;
}
function hvaDPStore_(sh,old,items){
 const map=new Map();old.forEach((r,i)=>{if(!r[0])return;if(map.has(r[0]))throw Error('Kho điều phối trùng mã nhiệm vụ.');map.set(r[0],{row:i+2,value:r});});
 const safe=v=>/^[=+\-@]/.test(String(v))?"'"+String(v):String(v??'');
 let added=0,updated=0;
 for(const item of items){const r=item.row,p=map.get(r[0]);if(p){if(JSON.stringify(p.value)!==JSON.stringify(r)){sh.getRange(p.row,1,1,r.length).setValues([r.map(safe)]);updated++;}}else{sh.appendRow(r.map(safe));added++;}}
 SpreadsheetApp.flush();
 const verify=new Map(hvaDPRead_(sh,HVA_DP_HEAD_).filter(r=>r[0]).map(r=>[r[0],r]));
 if(items.some(x=>!verify.has(x.row[0])||JSON.stringify(verify.get(x.row[0]))!==JSON.stringify(x.row)))throw Error('Chưa đối chiếu được dữ liệu đã lưu.');
 return {added,updated};
}
function hvaDPSync_(taskId){
 const lock=LockService.getScriptLock();if(!lock.tryLock(12000))throw Error('Đang đồng bộ điều phối, vui lòng tải lại.');
 try{const s=hvaDPSheets_(),all=hvaDPBuild_(hvaDPRead_(s.source,HVA_DP_TASK_)),items=taskId?all.filter(x=>x.row[0]===taskId):all;
  if(taskId&&items.length!==1)throw Error('Chưa tìm thấy mã nhiệm vụ điều phối trong nguồn Giao việc.');
  const old=hvaDPRead_(s.archive,HVA_DP_HEAD_),stored=hvaDPStore_(s.archive,old,items);
  const ids=new Set(all.map(x=>x.row[0])),warnings=old.filter(r=>r[0]&&!ids.has(r[0])).map(r=>'Hồ sơ lưu không còn đối chiếu được: '+r[0]);
  return {items,stored,warnings};
 }finally{lock.releaseLock();}
}

/* CC R4 – TTCM / TTVP and BGH from the authoritative roster, never a task. */
function hvaDPCCPlan_(roster,assignees,actor){
 const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().trim().replace(/\s*[-–—]\s*/g,' ').replace(/\s+/g,' ');
 const uid=p=>String(p.username||'').trim().toLowerCase(),roles=p=>[p.chucVu,p.vaiTro,p.role,p.viTriViecLam].map(norm),has=(p,re)=>roles(p).some(v=>re.test(v)),team=p=>{const t=norm(p.to||p.tenTo||p.toBoPhan);return /^(to )?(van phong|vp)$/.test(t)?'van phong':t;},by=new Map();
 for(const p of roster){const u=uid(p);if(u){if(by.has(u))throw Error('Trùng tài khoản trong nguồn nhân sự.');by.set(u,p);}}
 const assigned=new Set(assignees.map(x=>String(x).trim().toLowerCase())),cc=new Map(),warnings=[],sender=actor?uid(actor):'';
 const add=l=>{const id=uid(l);if(id&&id!==sender&&!assigned.has(id))cc.set(id,{username:id,hoTen:String(l.hoTen||id),chucVu:String(l.chucVu||l.vaiTro||''),to:String(l.to||l.tenTo||l.toBoPhan||'')});};
 const bgh=/^(bgh|ht|pht|hieu truong|pho hieu truong|hieu pho|ban giam hieu)$/;
 const officeChief=/^(ttvp|to truong van phong)$/;
 const academicChief=/^(ttcm|to truong|to truong chuyen mon)$/;
 const academicMember=/^(gv|giao vien|tpcm|to pho|to pho chuyen mon)$/;
 const officeLeaders=roster.filter(p=>uid(p)&&team(p)==='van phong'&&(has(p,officeChief)||has(p,/^to truong$/))&&!has(p,bgh));
 const leaders=roster.filter(p=>uid(p)&&team(p)&&team(p)!=='van phong'&&has(p,academicChief)&&!has(p,bgh));
 for(const u of assigned){const p=by.get(u);if(!p)throw Error('Không xác minh được người được cử.');
  if(has(p,bgh))continue;
  const t=team(p),office=t==='van phong';
  if(office?(has(p,officeChief)||has(p,/^to truong$/)):(!has(p,academicMember)||has(p,academicChief)))continue;
  const matches=office?officeLeaders:(t?leaders.filter(x=>team(x)===t):[]);
  if(matches.length!==1){warnings.push('Chưa xác định duy nhất '+(office?'TTVP':'TTCM')+' của '+String(p.to||p.tenTo||p.toBoPhan||p.hoTen));continue;}
  add(matches[0]);
 }
 if(actor){if(!sender||!by.has(sender)||!has(by.get(sender),bgh))throw Error('Chưa xác minh người phát hành trong nguồn BGH.');const managers=roster.filter(p=>uid(p)&&has(p,bgh));if(managers.length<2)warnings.push('Chưa xác minh đủ thành viên BGH trong danh mục.');for(const p of managers)add(p);}
 return {recipients:[...cc.values()].sort((a,b)=>a.username.localeCompare(b.username)),warnings:[...new Set(warnings)]};
}
function DH_DP_CC_TEST_R3(){
 const roster=[{username:'nv',chucVu:'Văn thư',to:'Tổ Văn phòng'},{username:'nv2',vaiTro:'NV',to:'VP'},{username:'vp',chucVu:'Tổ trưởng Văn phòng',to:'Văn phòng'},{username:'gv',chucVu:'Giáo viên',to:'Toán – Tin'},{username:'tt',chucVu:'TTCM',to:'Toán-Tin'},{username:'pht',chucVu:'Phó Hiệu trưởng',to:'Văn phòng'},{username:'tp',chucVu:'Giáo viên',vaiTro:'TPCM',to:'Toán Tin'}];
 let count=0;const ck=(n,b)=>{if(!b)throw Error('FAIL '+n);count++;Logger.log('PASS '+n);},ids=(u,r=roster)=>hvaDPCCPlan_(r,u).recipients.map(p=>p.username).join(',');
 ck('office staff',ids(['nv'])==='vp');ck('office alias',ids(['nv2'])==='vp');ck('teacher',ids(['gv'])==='tt');ck('deputy',ids(['tp'])==='tt');ck('mixed recipients',ids(['nv','gv','pht'])==='tt,vp');ck('office dedup',ids(['nv','nv2'])==='vp');ck('chief already assigned',ids(['nv','vp'])==='');ck('office chief alone',ids(['vp'])==='');ck('academic chief alone',ids(['tt'])==='');ck('BGH excluded',ids(['pht'])==='');ck('missing office chief warning',hvaDPCCPlan_(roster.filter(p=>p.username!=='vp'),['nv']).warnings.length===1);ck('ambiguous office chief warning',hvaDPCCPlan_([...roster,{username:'vp2',vaiTro:'TTVP',to:'VP'}],['nv']).warnings.length===1);ck('role fallback',ids(['nv'],roster.map(p=>p.username==='vp'?{...p,chucVu:'Nhân viên',vaiTro:'TTVP'}:p))==='vp');ck('no cross-team CC',ids(['gv'],roster.filter(p=>p.username!=='tt'))==='');Logger.log(count+' PASS; no writes; no external requests.');
}
function hvaDPCCVerify_(taskId,actor,recipients,publishId){
 const norm=v=>String(v||'').trim().toLowerCase(),sender=nvsTaskUser_(actor),expected=new Set(recipients.map(x=>norm(x.username)));
 const sh=CommonDb.getPublishSheet(),ns=CommonDb.getNotificationSheet(),id='CC-'+taskId;
 const rows=sh.getLastRow()>1?sh.getRange(2,1,sh.getLastRow()-1,15).getDisplayValues():[];
 const pubs=rows.filter(r=>r[2]==='ThongBao'&&r[4]===id);
 if(pubs.length!==1||pubs[0][0]!==publishId||norm(pubs[0][6])!==sender||Number(pubs[0][11])!==expected.size||pubs[0][12]!=='ĐÃ PHÁT HÀNH')throw Error('Chưa đối chiếu được nhật ký CC.');
 const notices=ns.getLastRow()>1?ns.getRange(2,1,ns.getLastRow()-1,15).getDisplayValues():[];
 const got=notices.filter(n=>n[1]===publishId);
 if(got.length!==expected.size||new Set(got.map(n=>norm(n[3]))).size!==expected.size||!got.every(n=>n[0]&&n[2]===id&&expected.has(norm(n[3]))&&norm(n[13])===sender&&n[7]==='THÔNG BÁO'&&String(n[11]).trim()==='ThongBao'))throw Error('Chưa đối chiếu đủ thông báo CC.');
 return {success:true,publishId,recipients,count:expected.size};
}
function hvaDPCCSend_(taskId,actor,t,plan){
 if(plan.warnings.length)return {success:false,recipients:plan.recipients,warnings:plan.warnings,message:'Chưa xác định đầy đủ người nhận CC; không gửi CC thiếu.'};
 if(!plan.recipients.length)return {success:true,count:0,recipients:[]};
 const assigned=new Set(t.assignees.map(x=>String(x).trim().toLowerCase())),names=nvsGetPeople_().filter(x=>assigned.has(String(x.username).trim().toLowerCase())).map(x=>x.hoTen);
 const content='CC – ĐỂ BIẾT VÀ PHỐI HỢP (không phải nhiệm vụ được giao cho người nhận CC)\nNgười được cử: '+names.join(', ')+'\nMã nhiệm vụ: '+taskId+'\n\n'+String(t.content||'');
 const p=nvsPublishGeneralV19_({moduleSource:'ThongBao',document:{docId:'CC-'+taskId,title:('CC – '+String(t.title||'')).slice(0,250),data:{noiDung:content,ccForTaskId:taskId}},recipients:plan.recipients,destinations:[{id:'ThongBao'}]},actor,'publishDocument');
 if(!p||!p.success||!p.publishId)return {success:false,recipients:plan.recipients,message:'CC chưa hoàn tất; đối soát nhật ký trước khi gửi lại.'};
 return hvaDPCCVerify_(taskId,actor,plan.recipients,p.publishId);
}

function hvaDPRoute_(action,p){
 try{
  const a=nvsActor_(p||{});if(!hvaDPAllowed_(a))throw Error('Chỉ BGH được phát hành và truy xuất điều phối.');
  hvaDPSheets_();
  if(action==='dpCapabilities'){const base={success:true,version:'DH_DP_R1',actor:{bgh:true},storageReady:true,ccVersion:'DP_CC_R4'};if(Array.isArray(p.ccAssignees))base.ccPlan=hvaDPCCPlan_(nvsGetPeople_(),p.ccAssignees,a);return nvsResp_(base);}
  if(action==='dpAdminOverview'){const d=hvaDPSync_('');return nvsResp_({success:true,version:'DH_DP_R1',actor:{bgh:true},items:d.items,warnings:d.warnings,readAt:new Date().toISOString()});}
  if(action!=='dpPublish')throw Error('Action điều phối không hợp lệ.');
  const t=p.task;if(!t||!String(t.content||'').startsWith(HVA_DP_PREFIX_)||!/^DP_[a-f0-9]{64}$/.test(String(t.clientRequestId||''))||!Array.isArray(t.assignees)||!t.assignees.length)throw Error('Dữ liệu phân công không hợp lệ.');
  const ccPlan=t.ccEnabled===true?hvaDPCCPlan_(nvsGetPeople_(),t.assignees,a):{recipients:[],warnings:[]};
  if(ccPlan.warnings.length)throw Error(ccPlan.warnings.join('; '));
  if(t.ccEnabled===true&&(!Array.isArray(t.ccExpected)||JSON.stringify(t.ccExpected.slice().sort())!==JSON.stringify(ccPlan.recipients.map(x=>x.username).sort())))throw Error('Danh sách người nhận CC đã thay đổi; kiểm tra lại trước khi gửi.');
  // Existing handler is responsible for recipient validation, authorization and create idempotency.
  const response=nvsTaskRoute_('nvsTaskCreate',p);
  let d;try{d=JSON.parse(response.getContent());}catch(_){return response;}
  if(!(d.success===true||d.ok===true)||!d.taskId)return response;
  // Never call create again because archive failed. BGH refresh can reconcile from source.
  try{const z=hvaDPSync_(String(d.taskId)),x=z.items[0];const expected=new Set(t.assignees.map(v=>String(v).trim().toLowerCase())),actual=new Set(x.people.map(v=>String(v.username).trim().toLowerCase()));if(expected.size!==actual.size||[...expected].some(v=>!actual.has(v)))throw Error('Số người nhận chưa khớp yêu cầu.');d.dpArchive={success:true,count:x.people.length,taskId:d.taskId};}
  catch(e){d.dpArchive={success:false,message:String(e.message||e).slice(0,200)};}
  if(d.dpArchive?.success===true){try{if(t.ccEnabled===true){const actual=hvaDPRead_(hvaDPSheets_().source,HVA_DP_TASK_).filter(r=>r[1]===d.taskId);if(!actual.length||!actual.every(r=>String(r[10]).trim().toLowerCase()===nvsTaskUser_(a)&&r[2]===String(t.title).trim()&&r[3]===String(t.content).trim()))throw Error('Nhiệm vụ không khớp người gửi/nội dung.');d.dpCC=hvaDPCCSend_(d.taskId,a,t,ccPlan);}else d.dpCC={success:true,count:0,recipients:[],skipped:true};}catch(e){d.dpCC={success:false,recipients:ccPlan.recipients,message:String(e.message||e).slice(0,200)};}}else d.dpCC={success:false,recipients:ccPlan.recipients,message:'Chưa xác minh nhiệm vụ chính; chưa gửi CC.'};
  return nvsResp_(d);
 }catch(e){return nvsResp_({success:false,message:String(e.message||e).slice(0,250)});}
}

function DH_DP_CC_TEST_R4(){DH_DP_CC_TEST_R3();const r=[{username:'pht',chucVu:'Phó Hiệu trưởng'},{username:'ht',chucVu:'Hiệu trưởng'},{username:'pht2',vaiTro:'BGH'},{username:'nv',chucVu:'Văn thư',to:'Tổ Văn phòng'},{username:'vp',vaiTro:'TTVP',to:'VP'},{username:'gv',chucVu:'GV',to:'Toán'},{username:'tt',vaiTro:'TTCM',to:'Toán'}];let n=0;const ck=(s,b)=>{if(!b)throw Error('FAIL '+s);n++;Logger.log('PASS '+s);},ids=(us,a=r[0])=>hvaDPCCPlan_(r,us,a).recipients.map(x=>x.username).join(',');ck('BGH and office CC',ids(['nv'])==='ht,pht2,vp');ck('mixed office and academic',ids(['nv','gv'])==='ht,pht2,tt,vp');ck('exclude sender and assigned',ids(['pht','ht','nv'])==='pht2,vp');ck('all BGH already assigned',ids(['pht','pht2','ht','nv'])==='vp');ck('HT sends',ids(['nv'],r[1])==='pht,pht2,vp');ck('no duplicate chief',ids(['vp','nv'])==='ht,pht2');let denied=false;try{hvaDPCCPlan_(r,['nv'],r[3]);}catch(_){denied=true;}ck('non BGH sender denied',denied);ck('missing BGH roster warning',hvaDPCCPlan_(r.filter(x=>!['ht','pht2'].includes(x.username)),['nv'],r[0]).warnings.length===1);Logger.log((14+n)+' PASS total; no writes; no external requests.');}
