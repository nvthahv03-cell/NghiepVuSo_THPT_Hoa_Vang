/**
 * HVA–EDOS | KVR1 – quyền xem PDF kho đồng bộ sau khi phát hành.
 * doPost: if (['kvbReleasePrepare','kvbReleaseList','kvbReleasePdf'].includes(action))
 *   return kvbReleaseRoute_(action,payload);
 * No new ACL sheet. No Drive permission changes. No publish or notification writes.
 * Sources: actual DB_02_PhatHanh, DB_04_ThongBao and NVS_GIAO_VIEC.
 */
const KVB_REL_SOURCE_='1EfgyLEwFFthxT2VdgolnGOu7-xtTrsw9dA-B4f4vWvk';
const KVB_REL_PREFIX_='https://nvthahv03-cell.github.io/NghiepVuSo_THPT_Hoa_Vang/VanBan_QuyDinh.html?documentId=AUTO-';
const KVB_REL_PUB_HEAD_=['Mã phát hành','Thời gian phát hành','Module nguồn','Loại giao dịch','Mã đối tượng','Tiêu đề','Username người gửi','Người gửi','Chức vụ','Điểm đến','Workflow','Số người nhận','Trạng thái','Mã cha','Payload JSON'];
const KVB_REL_NOTICE_HEAD_=['Mã thông báo','Mã phát hành','Mã đối tượng','Username người nhận','Họ tên người nhận','Tiêu đề','Nội dung','Loại','Thời gian tạo','Đã đọc','Thời gian đọc','Điểm đến','Trạng thái','Username người gửi','Người gửi'];
const KVB_REL_TASK_HEAD_=['RecordId','TaskId','Title','Content','Deadline','Priority','Deliverable','SourceUrl','Assignee','AssigneeName','Assigner','AssignerName','Status','ResultUrl','Note','CreatedAt','UpdatedAt'];
const KVB_REL_SOURCE_HEAD_=['ID tệp Drive','Nhóm','Số hiệu VB','Loại VB','Trích yếu','Tên tệp','Ngày cập nhật Drive','Trạng thái thông tin','Lần đồng bộ','Người hiệu chỉnh','Ngày hiệu chỉnh','Trạng thái tệp','Ngày ban hành'];
function kvbRelUser_(a){return String(a&&a.username||'').trim().toLowerCase();}
function kvbRelNorm_(x){return String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').trim().toLowerCase().replace(/\s+/g,' ');}
function kvbRelBGH_(a){return !!kvbRelUser_(a)&&[a.chucVu,a.viTriViecLam,a.vaiTro,a.role].some(x=>['hieu truong','pho hieu truong','hieu pho','ban giam hieu','bgh'].includes(kvbRelNorm_(x)));}
function kvbRelId_(x){return /^[A-Za-z0-9_-]{10,150}$/.test(String(x||''));}
function kvbRelIds_(body){return [...new Set(String(body||'').split(/\r?\n/).map(x=>x.trim()).filter(x=>x.startsWith(KVB_REL_PREFIX_)).map(x=>x.slice(KVB_REL_PREFIX_.length)).filter(kvbRelId_))];}
function kvbRelCheck_(sh,head){
 if(!sh||sh.getLastColumn()<head.length||sh.getRange(1,1,1,head.length).getDisplayValues()[0].join('|')!==head.join('|'))throw Error('Chưa xác minh cấu trúc nguồn dữ liệu phát hành.');
 return sh;
}
function kvbRelRead_(sh,head,checked){
 if(!checked)kvbRelCheck_(sh,head);
 const last=sh.getLastRow();return last>1?sh.getRange(2,1,last-1,head.length).getDisplayValues():[];
}
function kvbRelAccessSources_(){
 return {pubs:kvbRelCheck_(CommonDb.getPublishSheet(),KVB_REL_PUB_HEAD_),notices:kvbRelCheck_(CommonDb.getNotificationSheet(),KVB_REL_NOTICE_HEAD_),tasks:kvbRelCheck_(SpreadsheetApp.openById(KVB_REL_SOURCE_).getSheetByName('NVS_GIAO_VIEC'),KVB_REL_TASK_HEAD_),roster:kvbRelRoster_};
}
function kvbRelSource_(){
 const rows=kvbRelRead_(SpreadsheetApp.openById(KVB_REL_SOURCE_).getSheetByName('NVS_KHO_VAN_BAN'),KVB_REL_SOURCE_HEAD_),map=new Map();
 for(const r of rows){if(!['NOIBO','DEN','DI'].includes(r[1])||r[11]!=='ĐANG CÓ'||!kvbRelId_(r[0]))continue;if(map.has(r[0]))throw Error('Kho có mã tệp trùng.');map.set(r[0],r);}
 return map;
}
function kvbRelRoster_(){
 const map=new Map();for(const p of nvsGetPeople_()){const u=kvbRelUser_(p);if(!u)continue;if(map.has(u))throw Error('Nguồn nhân sự trùng tài khoản.');map.set(u,p);}return map;
}
function kvbRelRecipients_(xs){return [...new Set(xs.map(x=>String(x||'').trim().toLowerCase()).filter(Boolean))].sort();}
function kvbRelPermissions_(pubs,notices,tasks,roster,actor){
 const user=kvbRelUser_(actor),admin=kvbRelBGH_(actor),out=new Set(),pubMap=new Map(),byPub=new Map(),taskGroups=new Map();
 if(!user)return out;
 for(const p of pubs){if(!p[0])continue;if(pubMap.has(p[0]))pubMap.set(p[0],null);else pubMap.set(p[0],p);}
 for(const n of notices){if(!byPub.has(n[1]))byPub.set(n[1],[]);byPub.get(n[1]).push(n);}
 for(const p of pubMap.values()){
  if(!p||p[2]!=='ThongBao'||p[12]!=='ĐÃ PHÁT HÀNH'||!p[4])continue;
  const sender=String(p[6]).trim().toLowerCase();
  if(!kvbRelBGH_({username:sender,chucVu:p[8]}))continue;
  let j;try{j=JSON.parse(p[14]);}catch(_){continue;}
  if(j.publishId!==p[0]||j.moduleSource!=='ThongBao'||j.document?.docId!==p[4]||kvbRelUser_(j.sender)!==sender||!Array.isArray(j.recipients))continue;
  const users=kvbRelRecipients_(j.recipients.map(x=>x.username));
  if(!users.length||users.length!==Number(p[11])||(!admin&&!users.includes(user)))continue;
  const ids=kvbRelIds_(j.document?.data?.noiDung);if(!ids.length)continue;
  const ns=byPub.get(p[0])||[],actual=kvbRelRecipients_(ns.map(x=>x[3]));
  if(ns.length!==users.length||JSON.stringify(actual)!==JSON.stringify(users)||!ns.every(x=>x[0]&&x[2]===p[4]&&String(x[13]).trim().toLowerCase()===sender&&x[7]==='THÔNG BÁO'&&x[11]==='ThongBao'&&['MỚI','ĐÃ ĐỌC','ĐÃ XEM','ĐÃ XÁC NHẬN'].includes(x[12])))continue;
  for(const id of ids){if(ns.every(x=>kvbRelIds_(x[6]).includes(id)))out.add(id);}
 }
 for(const r of tasks){if(!String(r[3]||'').startsWith('PHÂN CÔNG – ĐIỀU PHỐI: ')||!r[1])continue;if(!taskGroups.has(r[1]))taskGroups.set(r[1],[]);taskGroups.get(r[1]).push(r);}
 for(const g of taskGroups.values()){
  const a=g[0],sender=String(a[10]).trim().toLowerCase(),ids=kvbRelIds_(a[3]);if(!ids.length||(!admin&&!g.some(r=>String(r[8]).trim().toLowerCase()===user)))continue;
  if(typeof roster==='function')roster=roster();if(!kvbRelBGH_(roster.get(sender)))continue;
  if(g.some(r=>!r[0]||!r[8]||r[3]!==a[3]||r[10]!==a[10])||new Set(g.map(r=>String(r[8]).toLowerCase())).size!==g.length)continue;
  const active=g.filter(r=>['Chưa tiếp nhận','Đang thực hiện','Chờ xác nhận','Đã hoàn thành','Yêu cầu bổ sung'].includes(r[12]));
  if(active.length&&(admin||active.some(r=>String(r[8]).trim().toLowerCase()===user)))ids.forEach(id=>out.add(id));
 }
 return out;
}
function kvbRelDate_(v){let s=String(v||'').trim();const m=s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/);if(m)s=m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return '';const d=new Date(s+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s?s:'';}
function kvbRelDoc_(id,r){return {id:'AUTO-'+id,fileId:id,group:r[1],soHieu:r[2]||r[5],loai:r[3]||'',trichYeu:r[4]||r[5],ngayBanHanh:kvbRelDate_(r[12]),coQuan:'',url:'https://drive.google.com/file/d/'+id+'/view',autoReleased:true,attachments:[]};}
function kvbRelFile_(id){const f=DriveApp.getFileById(id);if(f.isTrashed()||f.getMimeType()!=='application/pdf'||f.getSize()<=0||f.getSize()>8*1024*1024)throw Error('PDF không khả dụng hoặc vượt 8 MB.');return f;}
function kvbReleaseRoute_(action,p){
 try{
  const a=nvsActor_(p||{});if(!kvbRelUser_(a))throw Error('Phiên đăng nhập không hợp lệ.');
  if(action==='kvbReleasePrepare'){
   if(!kvbRelBGH_(a))throw Error('Chỉ BGH được chuẩn bị phát hành.');
   const source=kvbRelSource_(),ids=p.fileIds;if(!Array.isArray(ids)||!ids.length||ids.length>10||new Set(ids).size!==ids.length||ids.some(x=>!kvbRelId_(x)||!source.has(x)))throw Error('Có văn bản chưa được xác minh trong kho.');
   kvbRelAccessSources_().roster();ids.forEach(kvbRelFile_);return hvaJSON_({success:true,policy:'KVR1',fileIds:ids});
  }
  if(!['kvbReleaseList','kvbReleasePdf'].includes(action))throw Error('Action không hợp lệ.');
  const s=kvbRelAccessSources_(),pubs=kvbRelRead_(s.pubs,KVB_REL_PUB_HEAD_,true),notices=kvbRelRead_(s.notices,KVB_REL_NOTICE_HEAD_,true),tasks=kvbRelRead_(s.tasks,KVB_REL_TASK_HEAD_,true),ids=kvbRelPermissions_(pubs,notices,tasks,s.roster,a);
  if(action==='kvbReleaseList'&&!ids.size)return hvaJSON_({success:true,policy:'KVR1',documents:[]});
  if(action==='kvbReleasePdf'&&(p.documentId!=='AUTO-'+String(p.fileId||'')||!ids.has(String(p.fileId||''))))throw Error('Không có quyền xem văn bản.');
  const source=kvbRelSource_();
  if(action==='kvbReleaseList')return hvaJSON_({success:true,policy:'KVR1',documents:[...ids].filter(id=>source.has(id)).map(id=>kvbRelDoc_(id,source.get(id)))});
  const id=String(p.fileId||'');if(p.documentId!=='AUTO-'+id||!ids.has(id)||!source.has(id))throw Error('Không có quyền xem văn bản.');
  const f=kvbRelFile_(id),bytes=f.getBlob().getBytes();if(bytes.length<5||String.fromCharCode(...bytes.slice(0,5))!=='%PDF-')throw Error('Tệp PDF không hợp lệ.');
  return hvaJSON_({success:true,policy:'KVR1',documentId:p.documentId,fileId:id,pdf:{name:f.getName(),base64:Utilities.base64Encode(bytes)}});
 }catch(e){return hvaJSON_({success:false,message:String(e.message||e).slice(0,250)});}
}
function KVB_RELEASE_TEST_R1(){
 const id='FileTest12345',link=KVB_REL_PREFIX_+id,actor={username:'pht',chucVu:'Phó Hiệu trưởng'},roster=new Map([['pht',actor]]);
 const body='Nội dung\n'+link,j={publishId:'PH1',moduleSource:'ThongBao',document:{docId:'TB1',data:{noiDung:body}},sender:{username:'pht'},recipients:[{username:'gv'}]};
 const p=['PH1','','ThongBao','THÔNG BÁO','TB1','','pht','','Phó Hiệu trưởng','','','1','ĐÃ PHÁT HÀNH','',JSON.stringify(j)];
 const n=['N1','PH1','TB1','gv','GV','',body,'THÔNG BÁO','','','','ThongBao','MỚI','pht','PHT'];
 const t=['R1','T1','Dự họp','PHÂN CÔNG – ĐIỀU PHỐI: Hoạt động khác\n'+link,'','','',link,'gv2','','pht','','Chưa tiếp nhận'];
 const allowed=(u,ps=[p],ns=[n],ts=[])=>kvbRelPermissions_(ps,ns,ts,roster,{username:u}).has(id),ck=(name,ok)=>{if(!ok)throw Error('FAIL '+name);Logger.log('PASS '+name);};
 ck('recipient allowed',allowed('gv'));ck('other denied',!allowed('other'));ck('no publish denied',!allowed('gv',[],[n]));ck('no notice denied',!allowed('gv',[p],[]));ck('wrong URL denied',!allowed('gv',[p],[n.map((x,i)=>i===6?'wrong':x)]));ck('withdrawn denied',!allowed('gv',[p.map((x,i)=>i===12?'THU HỒI':x)]));ck('duplicate log denied',!allowed('gv',[p,p]));ck('untrusted sender denied',!allowed('gv',[p.map((x,i)=>i===8?'Giáo viên':x)]));ck('task assignee allowed',allowed('gv2',[],[],[t]));ck('other task denied',!allowed('gv',[],[],[t]));ck('cancelled task denied',!allowed('gv2',[],[],[t.map((x,i)=>i===12?'Đã hủy':x)]));ck('BGH audit',kvbRelPermissions_([p],[n],[],roster,actor).has(id));ck('exact line',kvbRelIds_('prefix '+link).length===0);ck('missing metadata still list',kvbRelDoc_(id,[id,'NOIBO','6971','','','x.pdf','','','','','','ĐANG CÓ','2026-12-11']).trichYeu==='x.pdf');
 ck('wrong notice kind denied',!allowed('gv',[p],[n.map((x,i)=>i===7?'KHÁC':x)]));ck('date VN',kvbRelDate_('11/12/2026')==='2026-12-11');ck('invalid date',!kvbRelDate_('31/02/2026'));let reads=0;const lazy=()=>{reads++;return roster;};ck('no roster for unrelated task',!kvbRelPermissions_([],[],[t],lazy,{username:'other'}).has(id)&&reads===0);ck('roster loaded once for authorized task',kvbRelPermissions_([],[],[t,t.map((x,i)=>i===1?'T2':i===0?'R2':x)],lazy,{username:'gv2'}).has(id)&&reads===1);
 Logger.log('19 PASS; no writes; no external requests.');
}
