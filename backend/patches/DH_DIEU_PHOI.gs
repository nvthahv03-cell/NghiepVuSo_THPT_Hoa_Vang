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
function hvaDPRoute_(action,p){
 try{
  const a=nvsActor_(p||{});if(!hvaDPAllowed_(a))throw Error('Chỉ BGH được phát hành và truy xuất điều phối.');
  hvaDPSheets_();
  if(action==='dpCapabilities')return nvsResp_({success:true,version:'DH_DP_R1',actor:{bgh:true},storageReady:true});
  if(action==='dpAdminOverview'){const d=hvaDPSync_('');return nvsResp_({success:true,version:'DH_DP_R1',actor:{bgh:true},items:d.items,warnings:d.warnings,readAt:new Date().toISOString()});}
  if(action!=='dpPublish')throw Error('Action điều phối không hợp lệ.');
  const t=p.task;if(!t||!String(t.content||'').startsWith(HVA_DP_PREFIX_)||!/^DP_[a-f0-9]{64}$/.test(String(t.clientRequestId||''))||!Array.isArray(t.assignees)||!t.assignees.length)throw Error('Dữ liệu phân công không hợp lệ.');
  // Existing handler is responsible for recipient validation, authorization and create idempotency.
  const response=nvsTaskRoute_('nvsTaskCreate',p);
  let d;try{d=JSON.parse(response.getContent());}catch(_){return response;}
  if(!(d.success===true||d.ok===true)||!d.taskId)return response;
  // Never call create again because archive failed. BGH refresh can reconcile from source.
  try{const z=hvaDPSync_(String(d.taskId)),x=z.items[0];const expected=new Set(t.assignees.map(v=>String(v).trim().toLowerCase())),actual=new Set(x.people.map(v=>String(v.username).trim().toLowerCase()));if(expected.size!==actual.size||[...expected].some(v=>!actual.has(v)))throw Error('Số người nhận chưa khớp yêu cầu.');d.dpArchive={success:true,count:x.people.length,taskId:d.taskId};}
  catch(e){d.dpArchive={success:false,message:String(e.message||e).slice(0,200)};}
  return nvsResp_(d);
 }catch(e){return nvsResp_({success:false,message:String(e.message||e).slice(0,250)});}
}
