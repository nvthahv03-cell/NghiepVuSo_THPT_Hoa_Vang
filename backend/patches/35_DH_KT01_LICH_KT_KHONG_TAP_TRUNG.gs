/**
 * HVA EDOS V5 — KT01 Lich kiem tra khong tap trung, KH 400/KH-THPTHV.
 * Additive module only. Router wiring described separately. NO doGet/doPost.
 * One shared EDOS_DH_DB spreadsheet; tabs DH_KT01_LICH_KTTT,
 * DH_KT01_LICH_DUYET_TO, DH_KT01_LICH_LOG.
 */
var HVA_KTL_HEADERS_=['ID','Username','Ho ten','To CM','Mon','Lop','Ngay','Buoi','Tiet dau','Tiet cuoi','Hinh thuc','Trang thai','Ma dot','Lan cap nhat','JSON'];
var HVA_KTL_BATCH_HEADERS_=['ID','To CM','Trang thai','TTCM','Ngay gui BGH','BGH','Ngay duyet','Ghi chu','Phien ban','JSON'];
function hvaKTLSh_(){return CommonDb.ensureSheet('DH_KT01_LICH_KTTT',HVA_KTL_HEADERS_);}
function hvaKTLBatchSh_(){return CommonDb.ensureSheet('DH_KT01_LICH_DUYET_TO',HVA_KTL_BATCH_HEADERS_);}

/* KT01 isolated notifications, same EDOS DB; no new Router */
// Single configured registration window for KH400; all dates are server checked.
var HVA_KTL_WINDOW_KEY_='HVA_KT01_KH400_WINDOW_R1';
function hvaKTLWindow_(){
 var raw=PropertiesService.getScriptProperties().getProperty(HVA_KTL_WINDOW_KEY_);
 if(!raw)return {version:'KT01_WINDOW_R1',revision:0,status:'UNCONFIGURED',allowEdit:false,opensAt:'',closesAt:'',serverNow:new Date().toISOString()};
 var x=JSON.parse(raw),now=Date.now();
 return Object.assign({},x,{status:x.closed?'CLOSED':now<Date.parse(x.opensAt)?'SCHEDULED':now>=Date.parse(x.closesAt)?'EXPIRED':'OPEN',serverNow:new Date(now).toISOString()});
}
function hvaKTLWindowPublic_(x){var out=Object.assign({},x);delete out.targets;return out;}
function hvaKTLWindowDate_(value){
 var s=String(value||'');if(!/^202[67]-\d\d-\d\dT\d\d:\d\d\+07:00$/.test(s))throw Error('Thời hạn phải theo giờ Việt Nam.');
 var d=new Date(s);if(!isFinite(d.getTime())||Utilities.formatDate(d,'Asia/Ho_Chi_Minh',"yyyy-MM-dd'T'HH:mm")!==s.slice(0,16))throw Error('Ngày giờ không hợp lệ.');return d.toISOString();
}
function hvaKTLWindowGate_(w,edit){
 if(w.status!=='OPEN')throw Error(w.status==='UNCONFIGURED'?'BGH chưa thiết lập thời hạn đăng ký.':w.status==='SCHEDULED'?'Chưa đến thời gian mở đăng ký.':'Đã hết thời hạn hoặc BGH đã đóng đăng ký.');
 if(edit&&!w.allowEdit)throw Error('BGH không cho phép điều chỉnh trong đợt này.');
}
function hvaKTLWindowSave_(actor,p){
 if(!actor.bgh)throw Error('Chỉ BGH thiết lập đợt đăng ký.');
 var old=hvaKTLWindow_(),v=p.window||{};
 if(Number(v.expectedRevision)!==old.revision)throw Error('Thiết lập đã thay đổi. Tải lại trước khi lưu.');
 var start=hvaKTLWindowDate_(v.opensAt),end=hvaKTLWindowDate_(v.closesAt);
 if(Date.parse(end)<=Date.parse(start))throw Error('Hạn cuối phải sau giờ mở đăng ký.');
 if(Date.parse(end)>Date.parse('2027-01-06T00:00:00+07:00'))throw Error('Hạn đăng ký không được vượt quá đợt kiểm tra KH400.');
 var x={version:'KT01_WINDOW_R1',revision:old.revision+1,opensAt:start,closesAt:end,closed:v.closed===true,allowEdit:v.allowEdit===true,updatedAt:new Date().toISOString(),updatedBy:actor.username};
 // Target only authenticated personnel matched to eligible TKB, never the whole staff.
 if(v.publish===true){
  if(x.closed||Date.parse(end)<=Date.now())throw Error('Không phát hành thông báo cho đợt đã đóng/hết hạn.');
  var roster=hvaKTLTestRoster_(hvaKTLTkbGrid_());if(!roster.length)throw Error('Chưa có danh mục GV hợp lệ.');
  var targets=roster.map(function(t){return t.username;});
  var fmt=function(s){return Utilities.formatDate(new Date(s),'Asia/Ho_Chi_Minh','HH:mm dd/MM/yyyy');};
  var body='Đăng ký lịch kiểm tra không tập trung cuối học kỳ I. Mở: '+fmt(start)+'; hết hạn: '+fmt(end)+'. '+(x.allowEdit?'Được đề nghị điều chỉnh trong thời hạn.':'Không cho phép sửa lịch đã lưu.')+' Mở A.3.1 để đăng ký.';
  x.publishedAt=x.updatedAt;x.targets=targets;
  // Persist only after target list was validated; versioned notice deduplicates publication.
 }
 PropertiesService.getScriptProperties().setProperty(HVA_KTL_WINDOW_KEY_,JSON.stringify(x));
 hvaKTLLog_('WINDOW_CONFIG',actor,'KH400',JSON.stringify({previous:hvaKTLWindowPublic_(old),next:hvaKTLWindowPublic_(x)}));
 if(x.targets)hvaKTLNotice_('WINDOW_PUBLISH',actor,String(x.revision),body,x.targets);
 return {ok:true,success:true,window:hvaKTLWindowPublic_(hvaKTLWindow_()),recipients:x.targets?x.targets.length:0,message:x.targets?'Đã lưu thiết lập và phát thông báo KT01.':'Đã lưu thiết lập thời hạn.'};
}
function hvaKTLRequestId_(p){var id=String(p.requestId||'');if(id&&!/^[a-zA-Z0-9_-]{16,90}$/.test(id))throw Error('Mã giao dịch không hợp lệ.');return id;}
function hvaKTLReceipt_(items,actor,requestId,payload){
 if(!requestId)return null;
 var rows=items.map(function(x){return x.data;}).filter(function(d){return d.username===actor.username&&d.createRequestId===requestId;});
 if(!rows.length)return null;
 var hash=hvaKTLHash_(JSON.stringify(payload));
 if(rows.some(function(d){return d.createRequestHash!==hash;}))throw Error('Mã giao dịch đã dùng cho nội dung khác.');
 return rows;
}
function hvaKTLNoticeSh_(){return CommonDb.ensureSheet('DH_KT01_THONG_BAO',['ID','Loai','To CM','Nguoi gui','Noi dung','Thoi diem','Nguoi da doc','JSON']);}
function hvaKTLPccmSh_(){return CommonDb.ensureSheet('DH_KT01_PCCM_DOT',['To CM','Username GV','Lop','Mon','Bat buoc 1/0']);}
function hvaKTLNoticeRows_(){return hvaKTLRead_(hvaKTLNoticeSh_(),8);}
function hvaKTLNotice_(kind,actor,id,body,targets){
 var key='KT01:'+kind+':'+id,sh=hvaKTLNoticeSh_();
 if(hvaKTLNoticeRows_().some(function(x){return x.data.id===key;}))return;
 var n={id:key,kind:kind,team:actor.team,actor:actor.username,
 title:kind==='WINDOW_PUBLISH'?'KT01 – Thông báo thời hạn đăng ký':kind==='EDIT_REQUEST'?'KT01 – GV đề nghị sửa lịch':kind==='EDIT_GRANTED'?'KT01 – Được phép sửa lịch':kind==='SEND_TTCM'?'KT01 – Đăng ký kiểm tra mới':kind==='TEAM_READY'?'KT01 – Tổ đã hoàn thành đăng ký':'KT01 – Hồ sơ tổ chờ BGH',
 content:body,createdAt:new Date().toISOString(),readBy:[],targets:Array.isArray(targets)?targets:[]};
 sh.appendRow([key,kind,actor.team,actor.username,body,n.createdAt,'',JSON.stringify(n)]);
}
function hvaKTLNoticeAllowed_(n,a){
 return (['WINDOW_PUBLISH','EDIT_GRANTED'].indexOf(n.kind)>=0&&(n.targets||[]).some(function(u){return hvaKTLNorm_(u)===hvaKTLNorm_(a.username);}))|| (n.kind==='SEND_TTCM'||n.kind==='TEAM_READY'||n.kind==='EDIT_REQUEST')&&a.chief&&hvaKTLNorm_(n.team)===hvaKTLNorm_(a.team)||
 n.kind==='TEAM_SUBMIT'&&a.bgh;
}
function hvaKTLInbox_(a){
 return hvaKTLNoticeRows_().filter(function(x){return hvaKTLNoticeAllowed_(x.data,a);})
 .map(function(x){var n=x.data;return {id:n.id,title:n.title,content:n.content,createdAt:n.createdAt,
 read:(n.readBy||[]).some(function(u){return hvaKTLNorm_(u)===hvaKTLNorm_(a.username);}),
 link:n.kind==='TEAM_SUBMIT'?'./QuanTri.html?view=kt01-approval':['TEAM_READY','EDIT_REQUEST'].indexOf(n.kind)>=0?'./KT04_ToChucKiemTraVaThi.html?view=approval':['WINDOW_PUBLISH','EDIT_GRANTED'].indexOf(n.kind)>=0?'./NVS_BieuMau_NghiepVu.html?code=A.2.1':'./KT04_ToChucKiemTraVaThi.html'};})
 .sort(function(a,b){return String(b.createdAt).localeCompare(String(a.createdAt));});
}
function hvaKTLMarkNotice_(a,id){
 var x=hvaKTLNoticeRows_().find(function(y){return y.data.id===id;});
 if(!x||!hvaKTLNoticeAllowed_(x.data,a))throw Error('Thông báo không tồn tại hoặc không được phép.');
 var n=x.data;if(!Array.isArray(n.readBy))n.readBy=[];
 if(!n.readBy.some(function(u){return hvaKTLNorm_(u)===hvaKTLNorm_(a.username);}))n.readBy.push(a.username);
 hvaKTLNoticeSh_().getRange(x.row,1,1,8).setValues([[n.id,n.kind,n.team,n.actor,n.content,n.createdAt,n.readBy.join(','),JSON.stringify(n)]]);
 return {ok:true,success:true,message:'Đã đọc.'};
}
// PCCM source authorized by BGH 09/12/2026. Read only. Never infer a teacher by given name.
var HVA_KTL_PCCM_SOURCE_='1OZYeUBh5Neex2mD49Vw5GL9K8gaulve852hZlzmErgI';
var HVA_KTL_PERSONNEL_SOURCE_='17IlljRPaCelw53lgM_71FSvLe_r19Uw5u_DA9LeV1PY';
function hvaKTLPccmKey_(cls,subject){return String(cls||'').trim()+'|'+hvaKTLSubjectKey_(subject);}
function hvaKTLPccmBuild_(raw,ids,roles){
 var people=Object.create(null),users=Object.create(null),teams=Object.create(null),pairs=[],errors=[];
 function issue(team,message){errors.push({team:hvaKTLNorm_(team),message:message});}
 ids.forEach(function(x,i){
  var id=String(x[0]||'').trim(),name=String(x[1]||'').trim(),r=roles[i]||[],team=String(r[0]||'').trim(),username=String(r[2]||'').trim();
  if(!id||!name||!username||!team)return;
  if(people[id]){issue('','Mã định danh nhân sự bị trùng.');return;}
  var u=hvaKTLNameKey_(username);if(users[u])issue('','Tên đăng nhập nhân sự bị trùng.');
  users[u]=true;people[id]={name:name,team:team,username:username};
 });
 var seen=Object.create(null),central=['ngu van','toan','tieng anh','lich su'];
 raw.forEach(function(x){
  if(String(x[0]).trim()!=='2026-2027')return;
  var type=String(x[4]||'').trim(),team=String(x[3]||'').trim(),cls=String(x[6]||'').trim(),subject=hvaKTLSubjectDisplay_(x[5]),p=people[String(x[1]||'').trim()];
  if(['DAY_LOP','HDTN','GDDP'].indexOf(type)<0)return;
  var tk=hvaKTLNorm_(team);if(team)teams[tk]=team;
  if(!team||!subject||!/^(10|11|12)\/[1-9]\d*$/.test(cls)||!p||hvaKTLNameKey_(p.name)!==hvaKTLNameKey_(x[2])||hvaKTLNorm_(p.team)!==tk){
   issue(team,'PCCM chưa khớp nhân sự hoặc môn/lớp: '+String(x[2]||'')+' – '+cls+' – '+String(x[5]||''));return;
  }
  if(type==='DAY_LOP'&&central.indexOf(hvaKTLSubjectKey_(subject))>=0)return;
  var required=type==='DAY_LOP',k=hvaKTLPccmKey_(cls,subject);
  if(seen[k]){
   var prev=seen[k];if(prev.username!==p.username||prev.required!==required){issue(team,'PCCM trùng lớp – môn, khác phân công: '+cls+' – '+subject);issue(prev.team,'PCCM trùng lớp – môn, khác phân công: '+cls+' – '+subject);}return;
  }
  var row={key:k,team:team,username:p.username,name:p.name,className:cls,subject:subject,required:required};seen[k]=row;pairs.push(row);
 });
 if(!pairs.some(function(x){return x.required;}))issue('','PCCM không có danh mục môn chính cần kiểm tra tại lớp.');
 return {pairs:pairs,teams:teams,errors:errors};
}
// HKI CSDL ngành export provided by BGH 09/12/2026. No changes to either source.
function hvaKTLPccmCSDLBuild_(rows,ids,roles){
 ids=ids.map(function(x){return x.slice();});
 var errors=[],warnings=[],index=Object.create(null),raw=[],seenTeacher=Object.create(null);
 function issue(team,message){errors.push({team:hvaKTLNorm_(team),message:message});}
 // The CSDL ID of this exact person is present in the new export, but empty in EDOS personnel.
 // Temporary strictly scoped bridge: exact EDOS username, name, subject and source ID, no writeback.
 var hoang=ids.map(function(x,i){return {x:x,i:i,r:roles[i]||[]};}).filter(function(z){return hvaKTLNameKey_(z.x[1])===hvaKTLNameKey_('Trương Quang Hoàng')&&String(z.r[2]||'').trim().toLowerCase()==='hoangtq'&&hvaKTLSubjectKey_(z.r[1])==='giao duc quoc phong va an ninh';});
 if(hoang.length===1&&!String(hoang[0].x[0]||'').trim()&&rows.some(function(x){return String(x[1])==='48107005508'&&hvaKTLNameKey_(x[2])===hvaKTLNameKey_('Trương Quang Hoàng');})&&!ids.some(function(x){return String(x[0])==='48107005508';})){
  ids[hoang[0].i][0]='48107005508';warnings.push('Trương Quang Hoàng: mã định danh 48107005508 từ CSDL ngành; EDOS đang trống, ánh xạ tạm đúng tài khoản hoangtq. BGH cần bổ sung mã ở danh mục nhân sự.');
 }
 ids.forEach(function(x,i){var id=String(x[0]||'').trim(),r=roles[i]||[];if(!id)return;if(index[id])issue('','Mã định danh trùng trong EDOS.');else index[id]={name:String(x[1]||''),team:String(r[0]||''),username:String(r[2]||'')};});
 rows.forEach(function(x,i){
  if(!/^\d+$/.test(String(x[0]||'').trim()))return;
  var id=String(x[1]||'').trim(),name=String(x[2]||'').trim(),p=index[id],content=[x[4],x[5]].map(function(v){return String(v||'').trim();}).filter(Boolean).join('\n');
  if(!content)return;
  if(!p||!p.username||!p.team||hvaKTLNameKey_(p.name)!==hvaKTLNameKey_(name)){issue(p&&p.team||'','CSDL dòng '+(i+7)+': không khớp định danh '+name);return;}
  if(seenTeacher[id]){issue(p.team,'CSDL trùng dòng GV '+name);return;}seenTeacher[id]=true;
  content.split(/\r?\n/).forEach(function(line){
   line=line.trim();if(!line)return;var m=line.match(/^([^:]+):\s*(.+)$/),subject=m&&hvaKTLSubjectDisplay_(m[1].trim());
   if(!m||!subject){issue(p.team,'CSDL không đọc được môn–lớp của '+name+': '+line);return;}
   var key=hvaKTLSubjectKey_(subject),type=key==='noi dung giao duc cua dia phuong'?'GDDP':key==='hoat dong trai nghiem, huong nghiep'?'HDTN':'DAY_LOP';
   m[2].split(',').forEach(function(v){var cls=v.trim();try{hvaKTLClassSession_(cls);}catch(e){issue(p.team,'CSDL lớp không hợp lệ: '+name+' – '+cls);return;}raw.push(['2026-2027',id,name,p.team,type,subject,cls,1]);});
  });
 });
 // Do not select the first teacher when the export assigns the same class-subject twice.
 var grouped=Object.create(null);raw.forEach(function(x){var k=hvaKTLPccmKey_(x[6],x[5]);(grouped[k]||(grouped[k]=[])).push(x);});
 var quarantined=Object.create(null);
 Object.keys(grouped).forEach(function(k){var list=grouped[k];if(new Set(list.map(function(x){return x[1];})).size<=1)return;
  quarantined[k]=true;list.forEach(function(x){issue(x[3],'CSDL trùng phân công '+x[6]+' – '+x[5]+' ('+list.map(function(y){return y[2];}).join('; ')+'). Chưa xác nhận GV phụ trách.');});
 });
 var src=hvaKTLPccmBuild_(raw.filter(function(x){return !quarantined[hvaKTLPccmKey_(x[6],x[5])];}),ids,roles);
 src.errors=src.errors.concat(errors);src.warnings=warnings;src.source='CSDL ngành HKI – 09/12/2026';src.rawAssignments=raw.length;src.quarantined=Object.keys(quarantined);
 // All 30 classes must have their two optional activities accounted for in the source.
 ['Hoạt động trải nghiệm, hướng nghiệp','Nội dung giáo dục của địa phương'].forEach(function(subject){
  for(var g=10;g<=12;g++)for(var n=1;n<=(g===12?12:9);n++){var cls=g+'/'+n;if(!grouped[hvaKTLPccmKey_(cls,subject)])src.warnings.push('CSDL chưa có '+cls+' – '+subject+'. Cần xác minh, không tự bổ sung.');}
 });
 var mandatory=src.pairs.filter(function(x){return x.required;}).length;
 if(mandatory!==180)src.errors.push({team:'',message:'Mẫu số môn chính KH400 hiện '+mandatory+'/180; cần xác minh nguồn.'});
 // All assigned activities now required; retain source classification for audits.
 src.teams=Object.create(null);src.pairs.forEach(function(p){p.originalRequired=p.required;p.team=hvaKTLReviewTeam_(p.username,p.team);p.required=true;src.teams[hvaKTLNorm_(p.team)]=p.team;});
 return src;
}
function hvaKTLPccmSource_(){
 var sh=SpreadsheetApp.openById(HVA_KTL_PCCM_SOURCE_).getSheetByName('Sheet1');
 var ns=SpreadsheetApp.openById(HVA_KTL_PERSONNEL_SOURCE_).getSheetByName('Du_lieu_NhanSu_HVA');
 if(!sh||!ns||sh.getLastRow()<7||ns.getLastRow()<7||sh.getLastRow()>1000||ns.getLastRow()>1000)throw Error('Nguồn PCCM/nhân sự chưa sẵn sàng.');
 var title=sh.getRange(3,1,2,1).getDisplayValues().map(function(x){return x[0];}).join('|');
 if(title.indexOf('BẢNG PHÂN CÔNG CHUYÊN MÔN HỌC KỲ I')<0||title.indexOf('2026-2027')<0)throw Error('Sai học kỳ/năm học PCCM CSDL ngành.');
 var header=sh.getRange(6,1,1,6).getDisplayValues()[0].map(function(x){return String(x).trim();}).join('|');
 if(header!=='STT|Mã định danh Bộ GD&ĐT|Họ tên giáo viên|Ngày sinh|Môn dạy|Môn dạy lớp lựa chọn, tự chọn, chuyên đề')throw Error('Cấu trúc PCCM CSDL ngành đã thay đổi.');
 var h=ns.getRange(6,12,1,3).getDisplayValues()[0].join('|');
 if(h!=='Tổ/Bộ phận|Môn dạy|Tên đăng nhập'||ns.getRange(6,2,1,2).getDisplayValues()[0].join('|')!=='Mã định danh Bộ GD&ĐT|Họ tên')throw Error('Cấu trúc nhân sự đã thay đổi.');
 var n=ns.getLastRow()-6;
 return hvaKTLPccmCSDLBuild_(sh.getRange(7,1,sh.getLastRow()-6,6).getDisplayValues(),ns.getRange(7,2,n,2).getDisplayValues(),ns.getRange(7,12,n,3).getDisplayValues());
}

function hvaKTLPccmReview_(team,items,source,overview){
 try{source=source||hvaKTLPccmSource_();}catch(e){return {ready:false,total:0,submitted:0,teacherTotal:0,teacherDone:0,missing:[],errors:['Chưa đọc được PCCM chính thức: '+String(e.message||e)]};}
 var tk=hvaKTLNorm_(team),expected=source.pairs.filter(function(x){return hvaKTLNorm_(x.team)===tk;}),required=expected.filter(function(x){return x.required;}),allowed=Object.create(null),got=Object.create(null),byUser=Object.create(null);
 var errors=source.errors.filter(function(e){return !e.team||e.team===tk;}).map(function(e){return e.message;});
 expected.forEach(function(x){allowed[x.key]=x;});
 var active=items.map(function(x){return x.data;}).filter(function(x){return hvaKTLNorm_(x.team)===tk&&['DRAFT','WAIT_TTCM','WAIT_BGH','APPROVED'].indexOf(x.status)>=0;});
 var states=['WAIT_TTCM','WAIT_BGH','APPROVED'];
 active.forEach(function(x){
  var key=hvaKTLPccmKey_(x.className,x.subject),p=allowed[key];
  if(!p||hvaKTLNameKey_(p.username)!==hvaKTLNameKey_(x.username)){errors.push('Lịch không khớp PCCM: '+x.teacher+' – '+x.className+' – '+x.subject);return;}
  if(x.status==='DRAFT'){errors.push('Còn bản nháp: '+x.className+' – '+x.subject);return;}
  if(x.editRequest&&x.editRequest.status==='PENDING')errors.push('Còn đề nghị sửa: '+x.className+' – '+x.subject);
  if(states.indexOf(x.status)<0)return;
  if(got[key]){errors.push('Trùng lịch đã gửi: '+x.className+' – '+x.subject);return;}
  try{hvaKTLTime_(x);}catch(e){errors.push(x.className+' – '+x.subject+': '+String(e.message||e));return;}
  got[key]=x;
 });
 var missing=required.filter(function(x){return !got[x.key];});
 required.forEach(function(x){var k=hvaKTLNameKey_(x.username);if(!byUser[k])byUser[k]={name:x.name,total:0,done:0};byUser[k].total++;if(got[x.key])byUser[k].done++;});
 var teachers=Object.keys(byUser).map(function(k){return byUser[k];});
 // Keep the main-subject denominator unchanged; report assigned HĐTN/GDĐP separately.
 var supplemental=expected.filter(function(x){return !x.required;}),suppMissing=supplemental.filter(function(x){return !got[x.key];}),suppUsers=Object.create(null);
 supplemental.forEach(function(x){var k=hvaKTLNameKey_(x.username);if(!suppUsers[k])suppUsers[k]={total:0,done:0};suppUsers[k].total++;if(got[x.key])suppUsers[k].done++;});
 var suppTeachers=Object.keys(suppUsers).map(function(k){return suppUsers[k];});
 var label=function(x){return x.className+' – '+x.subject+' ('+x.name+')';};
 // Do not change existing team submission policy in this reporting patch.
 return {ready:required.length>0&&!missing.length&&!errors.length,total:required.length,submitted:required.length-missing.length,
 teacherTotal:teachers.length,teacherDone:teachers.filter(function(x){return x.done===x.total;}).length,teachers:teachers,
 missing:missing.map(label),errors:errors,supplemental:{total:supplemental.length,submitted:supplemental.length-suppMissing.length,teacherTotal:suppTeachers.length,teacherDone:suppTeachers.filter(function(x){return x.done===x.total;}).length,missing:suppMissing.map(label),drafts:active.filter(function(x){var p=allowed[hvaKTLPccmKey_(x.className,x.subject)];return p&&!p.required&&x.status==='DRAFT'&&hvaKTLNameKey_(p.username)===hvaKTLNameKey_(x.username);}).length}};
}

// Under the existing script lock: notify once per exact completed set, never auto-submit.
function hvaKTLTeamReady_(actor,items){
 try{
  var review=hvaKTLPccmReview_(actor.team,items);
  if(!review.ready)return {status:'NOT_READY',submitted:review.submitted,total:review.total};
  var teamRows=items.filter(function(x){return hvaKTLNorm_(x.data.team)===hvaKTLNorm_(actor.team)&&x.data.status==='WAIT_TTCM';});
  var grid=hvaKTLTkbGrid_(),cache=Object.create(null);
  teamRows.forEach(function(x){var checked=hvaKTLTime_(x.data);hvaKTLCheckRecordTkb_(Object.assign({},checked,{username:x.data.username}),grid,cache);hvaKTLClash_(x.data,items,x.data.id);});
  var snapshot=JSON.stringify([hvaKTLNorm_(actor.team),teamRows.map(function(x){return [x.data.id,x.data.updatedAt];}).sort(function(a,b){return String(a[0]).localeCompare(String(b[0]));})]);
  var version=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,snapshot,Utilities.Charset.UTF_8).map(function(b){return ('0'+((b+256)%256).toString(16)).slice(-2);}).join('');
  hvaKTLNotice_('TEAM_READY',actor,version,'Tổ '+actor.team+' đã gửi đủ '+review.total+'/'+review.total+' lớp – môn theo danh mục PCCM. Đề nghị TTCM mở Việc của tôi – Hồ sơ xác nhận lịch kiểm tra của tổ, rà soát, ký xác nhận và trình BGH phê duyệt.');
  return {status:'READY_NOTICE',submitted:review.submitted,total:review.total};
 }catch(e){return {status:'CHECK_PENDING',message:'Lịch đã ghi nhận; chưa xác nhận được thông báo hoàn thành của tổ.'};}
}
function hvaKTLLog_(action,actor,id,detail){
 CommonDb.ensureSheet('DH_KT01_LICH_LOG',['Ngay gio','Hanh dong','Nguoi thuc hien','ID','Chi tiet'])
 .appendRow([new Date().toISOString(),action,actor.username,id,String(detail||'').slice(0,1000)]);
}
function hvaKTLNorm_(v){return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').trim().toLowerCase();}
function hvaKTLRoomKey_(v){
 var s=hvaKTLNorm_(v).replace(/\s+/g,' ').trim();
 // Tránh tách P. 01 / P01 / Phòng 01 thành nhiều phòng.
 var m=s.match(/^(?:p\.?|phong|room)\s*0*(\d{1,2})(?:\s*[-–].*)?$/);
 if(m&&Number(m[1])>=1&&Number(m[1])<=17)
  return 'P'+String(Number(m[1])).padStart(2,'0');
 return s.replace(/[.\s_-]/g,'');
}
function hvaKTLRoomDisplay_(v){
 var key=hvaKTLRoomKey_(v);
 return /^P(?:0[1-9]|1[0-7])$/.test(key)?'P. '+key.slice(1):String(v||'').trim();
}
// KT01 review routing only; never change the canonical personnel record or signed batches.
function hvaKTLReviewTeam_(username,team){
 if(hvaKTLNorm_(team)!=='ban giam hieu')return team;
 var u=hvaKTLNorm_(username);
 return u==='thanhhtt'?'Ngữ văn':u==='ngoctt'?'Ngoại Ngữ':team;
}
function hvaKTLRouteRecord_(d){
 if(!d||d.batchId||['DRAFT','WAIT_TTCM'].indexOf(d.status)<0)return d;
 var team=hvaKTLReviewTeam_(d.username,d.team);
 return team===d.team?d:Object.assign({},d,{personnelTeam:d.team,team:team});
}
function hvaKTLActor_(p){
 var a=nvsActor_(p||{});
 if(!a||!a.username)throw Error('Phiên EDOS hết hạn hoặc chưa hợp lệ.');
 // Canonical personnel lookup from the V5 backend supplied by the school.
 // Do not use the old PCDK personnel workbook or trust actor roles supplied by client.
 if(typeof hvaTraCuuNhanSuTheoUser_!=='function')throw Error('Backend chưa có tuyến nhân sự chuẩn V5.');
 var x=hvaTraCuuNhanSuTheoUser_(String(a.username||''));
 if(!x||hvaKTLNorm_(x.username||x.tenDangNhap)!==hvaKTLNorm_(a.username))
  throw Error('Không xác định được nhân sự của phiên trên nguồn chuẩn.');
 var role=hvaKTLNorm_([x.viTriViecLam,x.chucVu,x.vaiTro].join(' '));
 return {username:String(x.username),name:String(x.hoTen||''),team:hvaKTLReviewTeam_(x.username,String(x.toBoPhan||'')),personnelTeam:String(x.toBoPhan||''),
  chief:/(^| )(to truong|to truong chuyen mon|ttcm)( |$)/.test(role),
  bgh:/(^| )(pho hieu truong|hieu truong|hieu pho|ban giam hieu|bgh|pht|ht)( |$)/.test(role),
  testAllowed:/(^| )(pho hieu truong|hieu truong|hieu pho|ban giam hieu|bgh|pht|ht|admin|quan tri he thong)( |$)/.test(role)};
}
function hvaKTLRead_(sheet,n){var last=sheet.getLastRow();if(last<=1)return [];
 return sheet.getRange(2,1,last-1,n).getValues().map(function(v,i){try{return {row:i+2,data:hvaKTLRouteRecord_(JSON.parse(v[n-1]))};}catch(_){return null;}}).filter(Boolean);}
function hvaKTLRow_(d){return [d.id,d.username,d.teacher,d.team,d.subject,d.className,d.date,d.session,
 d.start,d.end,d.assessment,d.status,d.batchId||'',d.updatedAt,JSON.stringify(d)];}
function hvaKTLBatchRow_(d){return [d.id,d.team,d.status,d.chief||'',d.submittedAt||'',
 d.approver||'',d.decidedAt||'',d.comment||'',d.version||1,JSON.stringify(d)];}
function hvaKTLFind_(items,id){return items.find(function(x){return x.data.id===id;})||null;}
// Buổi học chính khóa theo hai bảng TKB lớp, áp dụng từ 02/11/2026.
// Không chuyển tiết trái buổi sang buổi chính khóa nếu chưa xác minh TKB.
function hvaKTLClassSession_(className){
 var m=String(className||'').trim().match(/^(10|11|12)\/([1-9]\d*)$/);
 if(!m)throw Error('Lớp không thuộc danh mục 30 lớp chính thức.');
 var g=Number(m[1]),n=Number(m[2]);
 if(n>(g===12?12:9))throw Error('Lớp không thuộc danh mục 30 lớp chính thức.');
 return g===10||g===11&&n<=6?'Sáng':'Chiều';
}
function hvaKTLExtraSubject_(subject){return ['giao duc the chat','giao duc quoc phong va an ninh'].indexOf(hvaKTLSubjectKey_(subject))>=0;}
function hvaKTLSubjectSession_(className,subject){var s=hvaKTLClassSession_(className);return hvaKTLExtraSubject_(subject)?(s==='Sáng'?'Chiều':'Sáng'):s;}
// BGH 11/12/2026: HĐTN–HN khối 12 sáng thứ Bảy, chỉ tiết thực có trong TKB.
function hvaKTLSessionAllowed_(className,subject,session,day){
 var expected=hvaKTLSubjectSession_(className,subject);
 return session===expected||(/^12\//.test(String(className))&&hvaKTLSubjectKey_(subject)==='hoat dong trai nghiem, huong nghiep'&&session==='Sáng'&&Number(day)===6);
}
function hvaKTLCheckClassSession_(className,session,subject,day){
 var expected=hvaKTLSubjectSession_(className,subject);
 if(!hvaKTLSessionAllowed_(className,subject,session,day))throw Error('Lớp '+className+' – '+subject+' chỉ được kiểm tra buổi '+expected.toLowerCase()+' theo TKB '+(hvaKTLExtraSubject_(subject)?'trái buổi.':'chính khóa.'));
}
// BGH approved 11/12/2026: GDTC and GDQP–AN may take exams through 09/01/2027.
function hvaKTLExamEnd_(subject){return hvaKTLExtraSubject_(subject)?'2027-01-09':'2027-01-05';}
function hvaKTLTime_(r){
 var d=String(r.date||''),className=String(r.className||'').trim(),
  sub=String(r.subject||'').trim(),ses=String(r.session||'').trim();
 var a=Number(r.start),b=Number(r.end);
 if(!/^20\d\d-\d\d-\d\d$/.test(d)||d<'2026-12-14'||d>hvaKTLExamEnd_(sub))throw Error('Ngày ngoài khoảng kiểm tra của môn: 14/12/2026–'+(hvaKTLExamEnd_(sub)==='2027-01-09'?'09':'05')+'/01/2027.');
 var dt=new Date(d+'T00:00:00Z');if(isNaN(dt.getTime())||dt.toISOString().slice(0,10)!==d)throw Error('Ngày kiểm tra không hợp lệ.');
 if(['2026-12-24','2026-12-25'].indexOf(d)>=0)throw Error('Không tổ chức kiểm tra ngày 24–25/12/2026.');
 if(!/^(10|11|12)\/(?:[1-9]|[1-9][0-9])$/.test(className))throw Error('Lớp phải đúng dạng 10/3, 11/5 hoặc 12/9.');
 if(['Sáng','Chiều'].indexOf(ses)<0||!Number.isInteger(a)||!Number.isInteger(b)||a<1||b>5||a>b)throw Error('Buổi/tiết không hợp lệ.');
 hvaKTLCheckClassSession_(className,ses,sub,dt.getUTCDay());
 if(!sub||sub.length>120||!r.assessment||String(r.assessment).length>120)throw Error('Thiếu môn hoặc hình thức kiểm tra.');
 var roomType=String(r.roomType||'CLASSROOM').trim();
 var room=hvaKTLRoomDisplay_(String(r.room||'').trim().replace(/\s+/g,' '));
 if(['CLASSROOM','COMPUTER','LAB','FUNCTION','OUTDOOR'].indexOf(roomType)<0)
  throw Error('Loại địa điểm kiểm tra không hợp lệ.');
 if(!room||room.length>90)throw Error('Bắt buộc nhập phòng/khu vực kiểm tra (tối đa 90 ký tự), kể cả kiểm tra tại lớp.');

 
 if(['ngu van','toan','tieng anh','lich su'].indexOf(hvaKTLSubjectKey_(sub))>=0)
  throw Error('Kế hoạch 400: môn này kiểm tra tập trung cuối kỳ I; không đăng ký lịch không tập trung trong đợt này.');
 var fixed={'2026-12-21':{'Sáng':'12','Chiều':'11'},'2026-12-22':{'Sáng':'10','Chiều':'12'},'2026-12-23':{'Sáng':'11','Chiều':'10'}};
 if(fixed[d]&&fixed[d][ses]===className.split('/')[0])throw Error('Buổi này khối đã kiểm tra tập trung theo Phụ lục III Kế hoạch 400.');
 return {date:d,className:className,subject:sub,session:ses,start:a,end:b,assessment:String(r.assessment).slice(0,120),roomType:roomType,room:room};
}

/* A.3.1: read-only TKB adapter for the version linked by TKB_TraCuu.html.
 * Periods 1–5 within a session; afternoon is 6–10 in the source workbook.
 * Missing/ambiguous matches are not evidence of free time.
 */
function hvaKTLSubjectKey_(v){
 var k=hvaKTLNorm_(v),aliases={'ngoai ngu':'tieng anh','ngoai ngu 1':'tieng anh','cong nghe cn':'cong nghe','cong nghe nn':'cong nghe','gdqp-an':'giao duc quoc phong va an ninh','gdqp&an':'giao duc quoc phong va an ninh','gdkt&pl':'giao duc kinh te va phap luat','cnnn':'cong nghe','hdtn':'hoat dong trai nghiem, huong nghiep','gddp':'noi dung giao duc cua dia phuong','gdtc':'giao duc the chat','gdqpan':'giao duc quoc phong va an ninh'};
 return aliases[k]||k;
}
function hvaKTLSubjectDisplay_(s){
 return ['Ngữ văn','Toán','Tiếng Anh','Lịch sử','Địa lí','Giáo dục kinh tế và pháp luật','Vật lí','Hóa học','Sinh học','Tin học','Công nghệ','Giáo dục thể chất','Giáo dục quốc phòng và an ninh','Hoạt động trải nghiệm, hướng nghiệp','Nội dung giáo dục của địa phương'].find(function(x){return hvaKTLSubjectKey_(x)===hvaKTLSubjectKey_(s);})||'';
}
function hvaKTLNameKey_(s){return String(s||'').normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('vi');}
function hvaKTLParseTkb_(grid,name,includeAll){
 var hits=[],key=hvaKTLNameKey_(name),days={'thu hai':1,'thu ba':2,'thu tu':3,'thu nam':4,'thu sau':5,'thu bay':6};
 if(!key)throw Error('Thiếu họ tên từ nhân sự chuẩn.');
 for(var i=0;i<grid.length-5;i++)for(var j=0;j<grid[i].length;j++){
  if(String(grid[i][j]||'').indexOf('TKB GIÁO VIÊN')<0||hvaKTLNameKey_((grid[i+1]||[])[j])!==key)continue;
  if(hvaKTLNorm_((grid[i+4]||[])[j])!=='thu'||hvaKTLNorm_((grid[i+4]||[])[j+1])!=='buoi')throw Error('Cấu trúc TKB giáo viên đã thay đổi.');
  var slots=[];
  for(var row=i+5;row<Math.min(i+17,grid.length);row++){
   var a=grid[row],day=days[hvaKTLNorm_(a[j])],session=String(a[j+1]||'').trim();
   if(!day||['Sáng','Chiều'].indexOf(session)<0)continue;
   for(var p=1;p<=5;p++){
    var m=String(a[j+1+p]||'').trim().match(/^(10|11|12)\/([1-9]\d*)\s*\n\s*([^\n]+)$/);
    if(!m)continue;
    var subject=hvaKTLSubjectDisplay_(m[3].trim());
    if(Number(m[2])>{'10':9,'11':9,'12':12}[m[1]])continue;
    if(!includeAll&&(!subject||['ngu van','toan','tieng anh','lich su'].indexOf(hvaKTLSubjectKey_(subject))>=0))continue;
    slots.push({className:m[1]+'/'+m[2],subject:subject,day:day,session:session,period:p});
   }
  }
  hits.push(slots);
 }
 if(hits.length!==1)throw Error(hits.length?'Trùng họ tên trong nguồn TKB; cần đối chiếu nhân sự.':'Chưa tìm thấy đúng họ tên trong nguồn TKB.');
 return hits[0];
}
function hvaKTLTkbGrid_(){
 var ss=SpreadsheetApp.openById('176tICCCsDPOnffCH4GAKO1p9YEcyc2ODEEaOa39Gyg4');
 if(ss.getName()!=='TKB_Hoa_Vang_Lan_2_Ban_AD_02-11-2026')throw Error('Tên nguồn TKB khác phiên bản đã đối chiếu.');
 var sh=ss.getSheetByName('TKB GIÁO VIÊN');
 if(!sh||sh.getLastRow()<6||sh.getLastRow()>2000)throw Error('Nguồn TKB giáo viên chưa sẵn sàng.');
 return sh.getRange(1,1,sh.getLastRow(),16).getDisplayValues();
}
// Class groups determine teaching shifts, including subjects assessed centrally.
// Retain ordinary shifts; add the approved Saturday HĐTN–HN exception only if a matching real TKB slot exists.
function hvaKTLTeachingSessions_(slots){
 return ['Sáng','Chiều'].filter(function(session){return slots.some(function(s){return hvaKTLSubjectSession_(s.className,s.subject)===session||(s.session===session&&hvaKTLSessionAllowed_(s.className,s.subject,session,s.day));});});
}
// TKB GDTC/QPAN: source PDF HKI 2026–2027, pages 1–3; 62 double-period blocks.
 // Source snapshot: TKB_TraCuu.html, corrected omitted QPAN 10/3 odd and 10/4 even.
var HVA_KTL_EXTRA_TKB_=[{"day":"Hai","p":1,"cls":"12/11","teacher":"Trần Thị Tuyết Phương","subject":"GDTC","weeks":null},{"day":"Hai","p":3,"cls":"12/12","teacher":"Trần Thị Tuyết Phương","subject":"GDTC","weeks":null},{"day":"Hai","p":7,"cls":"10/1","teacher":"Nguyễn Thành Trung","subject":"GDTC","weeks":null},{"day":"Hai","p":7,"cls":"11/5","teacher":"Ngô Văn Nam Thịnh","subject":"GDTC","weeks":null},{"day":"Hai","p":9,"cls":"10/2","teacher":"Nguyễn Thành Trung","subject":"GDTC","weeks":null},{"day":"Hai","p":9,"cls":"11/6","teacher":"Ngô Văn Nam Thịnh","subject":"GDTC","weeks":null},{"day":"Ba","p":1,"cls":"12/1","teacher":"Ngô Văn Nam Thịnh","subject":"GDTC","weeks":null},{"day":"Ba","p":1,"cls":"12/9","teacher":"Phan Hùng Long","subject":"GDTC","weeks":null},{"day":"Ba","p":3,"cls":"12/4","teacher":"Ngô Văn Nam Thịnh","subject":"GDTC","weeks":null},{"day":"Ba","p":3,"cls":"11/7","teacher":"Phan Hùng Long","subject":"GDTC","weeks":null},{"day":"Ba","p":7,"cls":"10/3","teacher":"Nguyễn Thành Trung","subject":"GDTC","weeks":null},{"day":"Ba","p":7,"cls":"10/6","teacher":"Trần Thị Tuyết Phương","subject":"GDTC","weeks":null},{"day":"Ba","p":9,"cls":"10/4","teacher":"Nguyễn Thành Trung","subject":"GDTC","weeks":null},{"day":"Ba","p":9,"cls":"10/7","teacher":"Trần Thị Tuyết Phương","subject":"GDTC","weeks":null},{"day":"Tư","p":1,"cls":"12/2","teacher":"Trần Thị Tuyết Phương","subject":"GDTC","weeks":null},{"day":"Tư","p":1,"cls":"12/10","teacher":"Ngô Văn Nam Thịnh","subject":"GDTC","weeks":null},{"day":"Tư","p":3,"cls":"12/3","teacher":"Trần Thị Tuyết Phương","subject":"GDTC","weeks":null},{"day":"Tư","p":3,"cls":"11/9","teacher":"Ngô Văn Nam Thịnh","subject":"GDTC","weeks":null},{"day":"Tư","p":7,"cls":"11/1","teacher":"Phan Hùng Long","subject":"GDTC","weeks":null},{"day":"Tư","p":9,"cls":"11/2","teacher":"Phan Hùng Long","subject":"GDTC","weeks":null},{"day":"Năm","p":1,"cls":"12/5","teacher":"Nguyễn Thành Trung","subject":"GDTC","weeks":null},{"day":"Năm","p":3,"cls":"12/6","teacher":"Nguyễn Thành Trung","subject":"GDTC","weeks":null},{"day":"Năm","p":7,"cls":"10/8","teacher":"Trần Thị Tuyết Phương","subject":"GDTC","weeks":null},{"day":"Năm","p":7,"cls":"11/3","teacher":"Phan Hùng Long","subject":"GDTC","weeks":null},{"day":"Năm","p":9,"cls":"10/9","teacher":"Trần Thị Tuyết Phương","subject":"GDTC","weeks":null},{"day":"Năm","p":9,"cls":"11/4","teacher":"Phan Hùng Long","subject":"GDTC","weeks":null},{"day":"Sáu","p":1,"cls":"11/8","teacher":"Ngô Văn Nam Thịnh","subject":"GDTC","weeks":null},{"day":"Sáu","p":1,"cls":"12/7","teacher":"Phan Hùng Long","subject":"GDTC","weeks":null},{"day":"Sáu","p":3,"cls":"12/8","teacher":"Phan Hùng Long","subject":"GDTC","weeks":null},{"day":"Sáu","p":7,"cls":"10/5","teacher":"Nguyễn Thành Trung","subject":"GDTC","weeks":null},{"day":"Hai","p":1,"cls":"12/12","teacher":"Phan Minh Hưng","subject":"GDQP&AN","weeks":[1,3,5,7,9,11,13,15,17]},{"day":"Hai","p":3,"cls":"12/11","teacher":"Phan Minh Hưng","subject":"GDQP&AN","weeks":[1,3,5,7,9,11,13,15,17]},{"day":"Hai","p":7,"cls":"11/6","teacher":"Phan Minh Hưng","subject":"GDQP&AN","weeks":[1,3,5,7,9,11,13,15,17]},{"day":"Hai","p":7,"cls":"10/2","teacher":"Trương Quang Hoàng","subject":"GDQP&AN","weeks":[1,3,5,7,9,11,13,15,17]},{"day":"Hai","p":9,"cls":"11/5","teacher":"Phan Minh Hưng","subject":"GDQP&AN","weeks":[1,3,5,7,9,11,13,15,17]},{"day":"Hai","p":9,"cls":"10/1","teacher":"Trương Quang Hoàng","subject":"GDQP&AN","weeks":[1,3,5,7,9,11,13,15,17]},{"day":"Ba","p":1,"cls":"12/4","teacher":"Phan Minh Hưng","subject":"GDQP&AN","weeks":[1,3,5,7,9,11,13,15,17]},{"day":"Ba","p":1,"cls":"11/7","teacher":"Trương Quang Hoàng","subject":"GDQP&AN","weeks":[1,3,5,7,9,11,13,15,17]},{"day":"Ba","p":3,"cls":"12/1","teacher":"Phan Minh Hưng","subject":"GDQP&AN","weeks":[1,3,5,7,9,11,13,15,17]},{"day":"Ba","p":7,"cls":"10/4","teacher":"Hoàng Xuân Sỹ","subject":"GDQP&AN","weeks":[1,3,5,7,9,11,13,15,17]},{"day":"Tư","p":1,"cls":"11/9","teacher":"Trương Quang Hoàng","subject":"GDQP&AN","weeks":[1,3,5,7,9,11,13,15,17]},{"day":"Tư","p":3,"cls":"12/10","teacher":"Phan Minh Hưng","subject":"GDQP&AN","weeks":[1,3,5,7,9,11,13,15,17]},{"day":"Năm","p":7,"cls":"10/9","teacher":"Trương Quang Hoàng","subject":"GDQP&AN","weeks":[1,3,5,7,9,11,13,15,17]},{"day":"Năm","p":9,"cls":"10/8","teacher":"Trương Quang Hoàng","subject":"GDQP&AN","weeks":[1,3,5,7,9,11,13,15,17]},{"day":"Sáu","p":3,"cls":"11/8","teacher":"Trương Quang Hoàng","subject":"GDQP&AN","weeks":[1,3,5,7,9,11,13,15,17]},{"day":"Ba","p":3,"cls":"12/9","teacher":"Phan Minh Hưng","subject":"GDQP&AN","weeks":[2,4,6,8,10,12,14,16,18]},{"day":"Tư","p":1,"cls":"12/3","teacher":"Phan Minh Hưng","subject":"GDQP&AN","weeks":[2,4,6,8,10,12,14,16,18]},{"day":"Tư","p":3,"cls":"12/2","teacher":"Phan Minh Hưng","subject":"GDQP&AN","weeks":[2,4,6,8,10,12,14,16,18]},{"day":"Năm","p":1,"cls":"12/6","teacher":"Phan Minh Hưng","subject":"GDQP&AN","weeks":[2,4,6,8,10,12,14,16,18]},{"day":"Năm","p":3,"cls":"12/5","teacher":"Phan Minh Hưng","subject":"GDQP&AN","weeks":[2,4,6,8,10,12,14,16,18]},{"day":"Sáu","p":1,"cls":"12/8","teacher":"Phan Minh Hưng","subject":"GDQP&AN","weeks":[2,4,6,8,10,12,14,16,18]},{"day":"Sáu","p":3,"cls":"12/7","teacher":"Phan Minh Hưng","subject":"GDQP&AN","weeks":[2,4,6,8,10,12,14,16,18]},{"day":"Ba","p":7,"cls":"10/7","teacher":"Trương Quang Hoàng","subject":"GDQP&AN","weeks":[2,4,6,8,10,12,14,16,18]},{"day":"Ba","p":9,"cls":"10/3","teacher":"Hoàng Xuân Sỹ","subject":"GDQP&AN","weeks":[2,4,6,8,10,12,14,16,18]},{"day":"Ba","p":9,"cls":"10/6","teacher":"Trương Quang Hoàng","subject":"GDQP&AN","weeks":[2,4,6,8,10,12,14,16,18]},{"day":"Tư","p":7,"cls":"11/2","teacher":"Trương Quang Hoàng","subject":"GDQP&AN","weeks":[2,4,6,8,10,12,14,16,18]},{"day":"Tư","p":9,"cls":"11/1","teacher":"Trương Quang Hoàng","subject":"GDQP&AN","weeks":[2,4,6,8,10,12,14,16,18]},{"day":"Năm","p":7,"cls":"11/4","teacher":"Trương Quang Hoàng","subject":"GDQP&AN","weeks":[2,4,6,8,10,12,14,16,18]},{"day":"Năm","p":9,"cls":"11/3","teacher":"Trương Quang Hoàng","subject":"GDQP&AN","weeks":[2,4,6,8,10,12,14,16,18]},{"day":"Sáu","p":9,"cls":"10/5","teacher":"Trương Quang Hoàng","subject":"GDQP&AN","weeks":[2,4,6,8,10,12,14,16,18]},{"day":"Ba","p":9,"cls":"10/3","teacher":"Hoàng Xuân Sỹ","subject":"GDQP&AN","weeks":[1,3,5,7,9,11,13,15,17]},{"day":"Ba","p":7,"cls":"10/4","teacher":"Hoàng Xuân Sỹ","subject":"GDQP&AN","weeks":[2,4,6,8,10,12,14,16,18]}];
function hvaKTLExtraSlots_(name){
 var days={'Hai':1,'Ba':2,'Tư':3,'Năm':4,'Sáu':5},key=hvaKTLNameKey_(name),out=[];
 HVA_KTL_EXTRA_TKB_.forEach(function(x){
  if(hvaKTLNameKey_(x.teacher)!==key)return;
  var subject=hvaKTLSubjectDisplay_(x.subject),session=x.p>5?'Chiều':'Sáng',p=x.p>5?x.p-5:x.p;
  if(!subject||!days[x.day]||session!==hvaKTLSubjectSession_(x.cls,subject)||p<1||p+1>5)throw Error('Nguồn TKB trái buổi không hợp lệ.');
  [p,p+1].forEach(function(period){out.push({className:x.cls,subject:subject,day:days[x.day],session:session,period:period,weeks:x.weeks||null,source:'GDTC_QPAN_HKI'});});
 });return out;
}
// Week numbers follow school teaching week 1, Monday 07/09/2026.
// Can override after BGH verifies actual QPAN week numbering; no inference from ISO week.
function hvaKTLWeekNumber_(date,anchor){
 var start=anchor||'2026-09-07';
 if(!anchor&&typeof PropertiesService!=='undefined'){var configured=PropertiesService.getScriptProperties().getProperty('HVA_KTL_QPAN_WEEK1');if(configured)start=configured;}
 var a=new Date(start+'T00:00:00Z'),d=new Date(date+'T00:00:00Z');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||isNaN(a.getTime())||a.toISOString().slice(0,10)!==start||a.getUTCDay()!==1||isNaN(d.getTime()))throw Error('Mốc tuần QPAN chưa hợp lệ.');
 return Math.floor((d-a)/604800000)+1;
}
function hvaKTLSlotOnDate_(s,date){return !Array.isArray(s.weeks)||s.weeks.indexOf(hvaKTLWeekNumber_(date))>=0;}
// Verified EDOS identity -> exact TKB block; no fuzzy matching or surname-only fallback.
function hvaKTLTkbName_(actor){
 var u=String(actor.username||'').trim().toLowerCase(),n=hvaKTLNameKey_(actor.name);
 if(n===hvaKTLNameKey_('Nguyễn Thị Thu Hương')){
  if(u==='huongntt')return 'Nguyễn Thị Thu Hương (Ngoại ngữ)';
  if(u==='huongntt1')return 'Nguyễn Thị Thu Hương (Hóa học)';
  throw Error('Hai GV trùng họ tên Nguyễn Thị Thu Hương; cần đúng tài khoản EDOS.');
 }
 if(u==='hangntd'&&n===hvaKTLNameKey_('Nguyễn Thị Đông Hằng'))return 'Nguyễn Thị Đồng Hằng';
 return actor.name;
}
function hvaKTLRegistration_(actor,grid){
 var sourceGrid=grid||hvaKTLTkbGrid_(),extra=hvaKTLExtraSlots_(actor.name),all=[];
 try{all=hvaKTLParseTkb_(sourceGrid,hvaKTLTkbName_(actor),true);}catch(e){if(!extra.length||String(e.message||e)!=='Chưa tìm thấy đúng họ tên trong nguồn TKB.')throw e;}
 // Specialized TKB is authoritative for these two subjects, never duplicate main-grid cells.
 all=all.filter(function(s){return !hvaKTLExtraSubject_(s.subject);}).concat(extra);
 var central=['ngu van','toan','tieng anh','lich su'],slots=all.filter(function(s){return s.subject&&central.indexOf(hvaKTLSubjectKey_(s.subject))<0;});
 var eligibility=slots.length?'REQUIRED':all.length&&all.every(function(s){return central.indexOf(hvaKTLSubjectKey_(s.subject))>=0;})?'NOT_REQUIRED':'REVIEW_REQUIRED';
 return {version:'A31_TKB_R2',extraVersion:'GDTC_QPAN_HKI_R1',source:'TKB lần 2 – áp dụng từ 02/11/2026; bổ sung TKB GDTC/GDQP–AN HKI',slots:slots,eligibility:eligibility,teachingSessions:hvaKTLTeachingSessions_(all)};
}
function hvaKTLCheckRecordTkb_(r,grid,cache){
 var u=String(r.username||'').trim(),key=u.toLowerCase();
 if(!u)throw Error('Thiếu username của đăng ký.');
 if(!cache[key]){
  var x=hvaTraCuuNhanSuTheoUser_(u);
  if(!x||String(x.username||'').trim().toLowerCase()!==key||!x.hoTen)throw Error('Không xác minh được tài khoản đăng ký từ nguồn nhân sự.');
  cache[key]=hvaKTLRegistration_({name:x.hoTen,username:u},grid);
 }
 hvaKTLCheckTkb_(r,cache[key]);
}
function hvaKTLCheckTkb_(r,ctx){
 var day=new Date(r.date+'T00:00:00Z').getUTCDay();
 hvaKTLCheckClassSession_(r.className,r.session,r.subject,day);
 var mine=ctx.slots.filter(function(s){return s.className===r.className&&hvaKTLSubjectKey_(s.subject)===hvaKTLSubjectKey_(r.subject);});
 if(!mine.length)throw Error('Lớp/môn không có trong TKB của tài khoản. Nếu dữ liệu thiếu, báo TTCM/BGH xác minh.');
 for(var p=r.start;p<=r.end;p++){
  if(!mine.some(function(s){return s.day===day&&s.session===r.session&&s.period===p&&hvaKTLSlotOnDate_(s,r.date);}))
   throw Error('Không khớp TKB giáo viên tại tiết '+p+' ('+r.session+'). Chọn đúng tiết hoặc dùng Trợ lý đề xuất lịch.');
  if(ctx.slots.some(function(s){return s.day===day&&s.session===r.session&&s.period===p&&hvaKTLSlotOnDate_(s,r.date)&&(s.className!==r.className||hvaKTLSubjectKey_(s.subject)!==hvaKTLSubjectKey_(r.subject));}))
   throw Error('Nguồn TKB có nhiều lớp/môn tại cùng tiết '+p+'; cần xác minh.');
 }
}
function hvaKTLSuggest_(raw,ctx,items,user,except,today){
 var first=Number(raw.start),last=Number(raw.end),length=last-first+1;
 if(!Number.isInteger(first)||!Number.isInteger(last)||first<1||last>5||length<1||length>5||!raw.className||!raw.subject||!raw.room||!raw.assessment)throw Error('Chọn lớp, môn, số tiết, hình thức và phòng trước khi đề xuất.');
 if(!ctx.slots.some(function(s){return s.className===raw.className&&hvaKTLSubjectKey_(s.subject)===hvaKTLSubjectKey_(raw.subject);}))throw Error('Lớp/môn chưa có trong TKB.');
 var out=[],start=today>'2026-12-14'?today:'2026-12-14';
 for(var d=new Date(start+'T00:00:00Z');d.toISOString().slice(0,10)<=hvaKTLExamEnd_(raw.subject);d.setUTCDate(d.getUTCDate()+1)){
  var date=d.toISOString().slice(0,10),day=d.getUTCDay();
  ctx.slots.filter(function(s){return s.day===day&&s.className===raw.className&&hvaKTLSubjectKey_(s.subject)===hvaKTLSubjectKey_(raw.subject);}).forEach(function(s){
   try{
    var r=hvaKTLTime_(Object.assign({},raw,{date:date,session:s.session,start:s.period,end:s.period+length-1}));
    hvaKTLCheckTkb_(r,ctx);hvaKTLClash_(Object.assign({},r,{username:user}),items,except);
    if(!out.some(function(x){return x.date===r.date&&x.session===r.session&&x.start===r.start;}))out.push(r);
   }catch(_){}
  });
 }
 return out.sort(function(a,b){return a.date.localeCompare(b.date)||(a.session===b.session?0:a.session==='Sáng'?-1:1)||a.start-b.start;}).slice(0,5);
}


/* A.3.1 R3: one read-only weekly matrix; only own TKB and conflict reasons.
 * No mutation, no reservation. Save/send must recheck in the existing lock.
 */
function hvaKTLMatrix_(raw,ctx,items,user,except,week,length){
 var weeks=['2026-12-14','2026-12-21','2026-12-28','2027-01-04'];
 if(weeks.indexOf(week)<0)throw Error('Tuần kiểm tra không hợp lệ.');
 if(!Number.isInteger(length)||length<1||length>5)throw Error('Chọn số tiết liên tiếp từ 1 đến 5.');
 if(!raw.className||!raw.subject||!raw.room||!raw.assessment)throw Error('Chọn lớp, môn, hình thức và phòng trước khi mở ma trận.');
 if(!ctx.slots.some(function(s){return s.className===raw.className&&hvaKTLSubjectKey_(s.subject)===hvaKTLSubjectKey_(raw.subject);}))throw Error('Lớp/môn chưa có trong TKB của tài khoản.');
 var classSession=hvaKTLSubjectSession_(raw.className,raw.subject),cells=[],dates=[],d=new Date(week+'T00:00:00Z');
 for(var i=0;i<7;i++,d.setUTCDate(d.getUTCDate()+1)){
  var date=d.toISOString().slice(0,10),day=d.getUTCDay();dates.push(date);
  ['Sáng','Chiều'].forEach(function(session){
   var booked=hvaKTLActiveClassDay_(items,raw.className,date,session,except),count=new Set(booked.map(function(x){return hvaKTLSubjectKey_(x.subject);})).size,limit=hvaKTLSessionLimit_(session);
   for(var p=1;p<=5;p++){
    var own=ctx.slots.filter(function(s){return s.day===day&&s.session===session&&s.period===p&&hvaKTLSlotOnDate_(s,date);});
    var mine=own.filter(function(s){return s.className===raw.className&&hvaKTLSubjectKey_(s.subject)===hvaKTLSubjectKey_(raw.subject);});
    var cell={date:date,session:session,start:p,end:p+length-1,state:'NO_TKB',label:'—',reason:'Không có tiết trong nguồn TKB của tài khoản.'};
    cell.bookings=booked.filter(function(x){return Number(x.start)<=p&&p<=Number(x.end);}).map(function(x){return {teacher:String(x.teacher||'Chưa có họ tên'),subject:String(x.subject||''),room:String(x.room||''),start:Number(x.start),end:Number(x.end),status:String(x.status||'')};});
    cell.subjectCount=count;cell.subjectLimit=limit;
    if(date<'2026-12-14'||date>hvaKTLExamEnd_(raw.subject)||['2026-12-24','2026-12-25'].indexOf(date)>=0){
     cell.state='EXCLUDED';cell.reason=date>hvaKTLExamEnd_(raw.subject)?'Ngoài đợt kiểm tra.':'Ngày không tổ chức kiểm tra.';
    }else if(!hvaKTLSessionAllowed_(raw.className,raw.subject,session,day)){
     cell.state=mine.length?'BLOCKED':'EXCLUDED';cell.label=mine.length?raw.className:'—';cell.reason='Lớp '+raw.className+' – '+raw.subject+' kiểm tra buổi '+classSession.toLowerCase()+' theo TKB.';
    }else if(!mine.length&&own.length){
     cell.state='OTHER';cell.label=own.map(function(s){return s.className;}).filter(function(x,i,a){return a.indexOf(x)===i;}).join(', ');
     cell.reason='Tiết dạy lớp/môn khác.';
    }else if(mine.length){
     cell.label=raw.className;
     try{
      if(own.some(function(s){return s.className!==raw.className||hvaKTLSubjectKey_(s.subject)!==hvaKTLSubjectKey_(raw.subject);}))throw Error('Nguồn TKB có nhiều lớp/môn tại cùng tiết; cần xác minh.');
      var r=hvaKTLTime_(Object.assign({},raw,{date:date,session:session,start:p,end:p+length-1}));
      hvaKTLCheckTkb_(r,ctx);
      for(var q=r.start;q<=r.end;q++)if(ctx.slots.some(function(s){return s.day===day&&s.session===session&&s.period===q&&hvaKTLSlotOnDate_(s,date)&&(s.className!==r.className||hvaKTLSubjectKey_(s.subject)!==hvaKTLSubjectKey_(r.subject));}))throw Error('Nguồn TKB có nhiều lớp/môn tại cùng tiết; cần xác minh.');
      hvaKTLClash_(Object.assign({},r,{username:user}),items,except);
      cell.state='AVAILABLE';cell.reason='Phù hợp dữ liệu tại thời điểm kiểm tra; chưa giữ chỗ.';
     }catch(e){cell.state='BLOCKED';cell.reason=String(e.message||e);}
    }
    cells.push(cell);
   }
  });
 }
 return {version:'A31_MATRIX_R3',bookingOverlay:'A31_BOOKINGS_R1',week:week,length:length,dates:dates,cells:cells,teachingSessions:ctx.teachingSessions||hvaKTLTeachingSessions_(ctx.slots)};
}

function hvaKTLSessionLimit_(session){return session==='Sáng'?3:2;}
function hvaKTLActiveClassDay_(items,cls,date,session,except){
 return items.map(function(x){return x.data;}).filter(function(x){return x.id!==except&&['CANCELLED','RETURNED'].indexOf(x.status)<0&&x.className===cls&&x.date===date&&x.session===session;});
}
function hvaKTLClash_(r,items,except){
 if(!r.username)throw Error('Thiếu tài khoản giáo viên khi kiểm tra lịch.');
 var clash=items.map(function(x){return x.data;}).find(function(x){
  return x.id!==except&&['CANCELLED','RETURNED'].indexOf(x.status)<0&&String(x.username||'').trim().toLowerCase()===String(r.username).trim().toLowerCase()&&x.date===r.date&&x.session===r.session&&Number(r.start)<=Number(x.end)&&Number(x.start)<=Number(r.end);
 });
 if(clash)throw Error('Giáo viên đã có lịch kiểm tra lớp '+clash.className+' cùng buổi và trùng tiết. Chọn ca khác.');

 // Một lớp – một môn – một đợt KH400: duy nhất một đăng ký,
 // kể cả khi khác ngày/buổi và người đăng ký khác nhau.
 // Đợt này được định nghĩa bởi khung ngày trong hvaKTLTime_.
 // Chỉ bỏ qua chính ID khi sửa, hoặc bản ghi đã huỷ.
 var sameClassSubject=items.map(function(x){return x.data;}).find(function(x){
  return x.id!==except&&x.status!=='CANCELLED'&&x.status!=='RETURNED'
   &&x.className===r.className&&hvaKTLSubjectKey_(x.subject)===hvaKTLSubjectKey_(r.subject);
 });
 if(sameClassSubject)
  throw Error('Lớp '+r.className+' đã đăng ký môn '+r.subject+
   ' trong đợt kiểm tra này (ngày '+sameClassSubject.date+
   ', trạng thái '+sameClassSubject.status+'). Mỗi lớp/môn chỉ đăng ký 01 lần trong một đợt; hãy xem đăng ký đã có.');
 var peers=items.map(function(x){return x.data;}).filter(function(x){
 return x.id!==except&&x.status!=='CANCELLED'&&x.status!=='RETURNED'
 &&x.className===r.className&&x.date===r.date&&x.session===r.session;
 });
 if(peers.some(function(x){return hvaKTLSubjectKey_(x.subject)===hvaKTLSubjectKey_(r.subject);}))
  throw Error('Lớp đã có lịch cùng môn trong buổi này.');
 var limit=hvaKTLSessionLimit_(r.session);
 if((new Set(peers.map(function(x){return hvaKTLSubjectKey_(x.subject);}))).size>=limit)
  throw Error('Lớp '+r.className+' đã đủ '+limit+' môn kiểm tra trong buổi '+r.session.toLowerCase()+'. Không được đăng ký thêm.');
 if(peers.some(function(x){return Number(r.start)<=Number(x.end)&&Number(x.start)<=Number(r.end);}))
  throw Error('Trùng tiết với một môn kiểm tra khác của lớp trong cùng buổi.');
 // Đối chiếu TOÀN TRƯỜNG: một phòng/khu vực không được cấp cho hai lớp trùng tiết.
 var roomKey=hvaKTLRoomKey_(r.room);
 var roomPeers=items.map(function(x){return x.data;}).filter(function(x){
  return x.id!==except&&x.status!=='CANCELLED'&&x.status!=='RETURNED'
    &&x.date===r.date&&x.session===r.session&&x.className!==r.className
    &&hvaKTLRoomKey_(x.room||'')===roomKey
    &&Number(r.start)<=Number(x.end)&&Number(x.start)<=Number(r.end);
 });
 if(roomPeers.length)
  throw Error('Phòng '+r.room+' đã được đăng ký cho lớp '+roomPeers[0].className+
    ' trong cùng buổi và trùng tiết. Hãy chọn phòng hoặc tiết khác.');

}
// KT01 internal confirmation, reuse A1.1/DTHT verifier; never persist CCCD, token or signature image.
function hvaKTLHash_(value){return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(value)));}
function hvaKTLSnapshot_(rows){
 return hvaKTLHash_(JSON.stringify(rows.map(function(x){var d=x.data;return [d.id,d.username,d.teacher,d.team,d.className,d.subject,d.date,d.session,Number(d.start),Number(d.end),d.assessment,d.roomType,d.room];}).sort(function(a,b){return String(a[0]).localeCompare(String(b[0]));})));
}
function hvaKTLSigningProof_(p,actor,rows,stage,reference,now,note){
 var s=p.signing||{},snapshot=hvaKTLSnapshot_(rows);
 if(s.version!=='KT01_SIGN_R1'||s.confirmed!==true||s.snapshot!==snapshot)throw Error('Hồ sơ đã thay đổi hoặc chưa xác nhận nội dung; tải lại và ký lại.');
 if(['PAPER','ELECTRONIC'].indexOf(s.method)<0)throw Error('Chọn hình thức ký.');
 var proof={version:'KT01_SIGN_R1',stage:stage,reference:reference,username:actor.username,name:actor.name,at:now,method:s.method,snapshot:snapshot,contentHash:hvaKTLHash_(JSON.stringify([stage,reference,snapshot,String(note||'')])),status:'CHO_KY_TAY'};
 if(s.method==='ELECTRONIC'){
  if(typeof hvaA11VerifyElectronic_!=='function')throw Error('Backend chưa có bộ xác thực chữ ký điện tử A1.1; không thể ký.');
  var checked=hvaA11VerifyElectronic_(p,actor,{verificationToken:s.verificationToken,signerVerified:s.signerVerified,signed:s.signed,chuKyBase64:s.chuKyBase64});
  if(!checked||!checked.hash||!checked.verificationToken)throw Error('Chưa xác nhận được bằng chứng ký.');
  proof.status='XAC_NHAN_DIEN_TU_NOI_BO';proof.imageHash=checked.hash;
  CacheService.getScriptCache().remove('HVA_A11_SIGN_'+checked.verificationToken);
 }
 return proof;
}
function hvaKTLTeamTask_(actor,items,batches,review){
 if(!actor.chief||!review)return null;
 var key=hvaKTLNorm_(actor.team),active=batches.filter(function(x){return hvaKTLNorm_(x.data.team)===key&&['WAIT_BGH','APPROVED'].indexOf(x.data.status)>=0;});
 var pending=items.filter(function(x){return hvaKTLNorm_(x.data.team)===key&&x.data.status==='WAIT_TTCM';});
 if(!pending.length)return active.length?{id:'KT01_TEAM:'+key,team:actor.team,status:'DONE',count:active.reduce(function(n,x){return n+Number(x.data.count||0);},0)}:null;
 if(!review.ready)return null;
 try{var grid=hvaKTLTkbGrid_(),cache=Object.create(null);items.filter(function(x){return hvaKTLNorm_(x.data.team)===key&&x.data.status==='WAIT_TTCM';}).forEach(function(x){var checked=hvaKTLTime_(x.data);hvaKTLCheckRecordTkb_(Object.assign({},checked,{username:x.data.username}),grid,cache);hvaKTLClash_(x.data,items,x.data.id);});}catch(e){return null;}
 return {id:'KT01_TEAM:'+key,team:actor.team,status:'PENDING',count:pending.length};
}
function hvaKTLList_(action,p){
 var actor=hvaKTLActor_(p);
 if(action==='ktScheduleList'&&String(p.view||'')==='adminOverview'){
  if(!actor.bgh)throw Error('Chỉ BGH được truy xuất thống kê toàn trường.');
  var all=hvaKTLTestRead_().map(function(x){return x.data;});
  var progress=[],pccmError='';try{var src=hvaKTLPccmSource_();progress=Object.keys(src.teams).map(function(k){var team=src.teams[k];return Object.assign({team:team},hvaKTLPccmReview_(team,all.map(function(d){return {data:d};}),src,true));});}catch(e){pccmError=String(e.message||e);}
  return {ok:true,success:true,mode:'KT01_ADMIN_R1',pccmProgress:progress,pccmError:pccmError,items:all,actor:{username:actor.username,name:actor.name,team:actor.team,bgh:true}};
 }
 var items=hvaKTLRead_(hvaKTLSh_(),15);
 var batches=hvaKTLRead_(hvaKTLBatchSh_(),10);
 if(action==='ktScheduleList'){
  var registration=null;if(String(p.registrationContext)==='1'){try{registration=hvaKTLRegistration_(actor);}catch(e){registration={version:'A31_TKB_R2',error:String(e.message||e),slots:[]};}}
  var batchIndex={};batches.forEach(function(x){batchIndex[x.data.id]=x.data;});
  var mine=items.filter(function(x){
   return x.data.username===actor.username ||
    (x.data.status!=='DRAFT'&&(actor.bgh||actor.chief&&hvaKTLNorm_(x.data.team)===hvaKTLNorm_(actor.team)));
  });
  var review=actor.chief?hvaKTLPccmReview_(actor.team,items):null;
  var teamRows=actor.chief?items.filter(function(x){return hvaKTLNorm_(x.data.team)===hvaKTLNorm_(actor.team)&&x.data.status==='WAIT_TTCM';}):[];
  return {ok:true,success:true,signingVersion:'KT01_SIGN_R1',teamSnapshot:teamRows.length?hvaKTLSnapshot_(teamRows):'',teamTask:hvaKTLTeamTask_(actor,items,batches,review),items:mine.map(function(x){
   var d=Object.assign({},x.data),b=batchIndex[d.batchId];
   // Server-originated approver details, never trust client-submitted names.
   if(b){d.review={chief:b.chief||'',chiefName:b.chiefName||b.chief||'',
    confirmedAt:b.submittedAt||'',approver:b.approver||'',approverName:b.approverName||b.approver||'',
    approvedAt:b.decidedAt||'',comment:b.comment||'',batchStatus:b.status||''};}
   return d;
  }),registration:registration,window:hvaKTLWindowPublic_(hvaKTLWindow_()),inbox:hvaKTLInbox_(actor),pccm:review,actor:{username:actor.username,team:actor.team,name:actor.name,chief:actor.chief,bgh:actor.bgh,testAllowed:actor.testAllowed===true}};
 }
 if(!actor.bgh&&!actor.chief)throw Error('Chỉ TTCM/BGH xem được hồ sơ trình duyệt.');
 var bs=batches.filter(function(x){return actor.bgh||hvaKTLNorm_(x.data.team)===hvaKTLNorm_(actor.team);}).map(function(x){var d=Object.assign({},x.data);if(d.status==='WAIT_BGH')d.snapshot=hvaKTLSnapshot_(items.filter(function(y){return y.data.batchId===d.id;}));return d;});
 return {ok:true,success:true,signingVersion:'KT01_SIGN_R1',batches:bs,actor:{username:actor.username,team:actor.team,chief:actor.chief,bgh:actor.bgh}};
}

/* A.3.1 TEST R1: explicit read-only route, before CommonDb.ensureSheet and lock.
 * Actor remains the authenticated manager; target username is only a simulation parameter.
 * No mutation, no notifications, no impersonated sessions.
 */
function hvaKTLTestRoster_(grid){
 if(typeof nvsGetPeople_!=='function')throw Error('Chưa có danh mục nhân sự chuẩn V5.');
 var people=nvsGetPeople_(),out=[],counts=Object.create(null),users=Object.create(null);
 if(!Array.isArray(people))throw Error('Danh mục nhân sự không hợp lệ.');
 people.forEach(function(p){var n=hvaKTLNameKey_(p.hoTen),u=hvaKTLNameKey_(p.username);if(n)counts[n]=(counts[n]||0)+1;if(u)users[u]=(users[u]||0)+1;});
 people.forEach(function(p){
  var name=String(p.hoTen||'').trim(),username=String(p.username||'').trim(),team=String(p.to||p.toBoPhan||'').trim();
  if(!name||!username||!team||users[hvaKTLNameKey_(username)]!==1)return;
  var ctx;try{if(counts[hvaKTLNameKey_(name)]!==1&&hvaKTLTkbName_({name:name,username:username})===name)return;ctx=hvaKTLRegistration_({name:name,username:username},grid);}catch(e){return;}
  if(ctx.slots.length)out.push({username:username,name:name,team:team,slots:ctx.slots,teachingSessions:ctx.teachingSessions});
 });
 return out.sort(function(a,b){return a.team.localeCompare(b.team,'vi')||a.name.localeCompare(b.name,'vi');});
}
function hvaKTLTestRead_(){
 if(typeof hvaEdosDatabaseForSheet_!=='function')throw Error('Chưa xác định được CSDL Điều hành chuẩn.');
 var sh=SpreadsheetApp.openById(hvaEdosDatabaseForSheet_('DH_KT01_LICH_KTTT')).getSheetByName('DH_KT01_LICH_KTTT');
 if(!sh)throw Error('Chưa có bảng đăng ký thực; chế độ kiểm thử không tự tạo bảng.');
 var head=sh.getRange(1,1,1,15).getDisplayValues()[0];
 if(head.join('|')!==HVA_KTL_HEADERS_.join('|'))throw Error('Cấu trúc bảng lịch không khớp module 35.');
 var n=sh.getLastRow();if(n<=1)return [];
 return sh.getRange(2,1,n-1,15).getValues().map(function(v,i){
  if(!v.some(function(x){return x!==''&&x!==null;}))return null;
  var d;try{d=JSON.parse(v[14]);}catch(e){throw Error('Có đăng ký không đọc được tại dòng '+(i+2)+'. Không thể kiểm thử trên nguồn thiếu.');}
  if(!d||!d.id||!d.username||!d.status)throw Error('Đăng ký thiếu định danh tại dòng '+(i+2)+'.');
  return {row:i+2,data:hvaKTLRouteRecord_(d)};
 }).filter(Boolean);
}
function hvaKTLTestRoute_(actor,p){
 if(!actor||actor.testAllowed!==true)throw Error('Chỉ BGH hoặc Admin được kiểm thử A.3.1.');
 var view=String(p.view||'');
 if(view==='testCapability')return {ok:true,success:true,mode:'A31_TEST_R1',readOnly:true};
 if(['testCatalog','testMatrix','testSuggest','testCheck','testQuickMatrix','testQuickCheck'].indexOf(view)<0)throw Error('Tác vụ kiểm thử không hợp lệ.');
 var grid=hvaKTLTkbGrid_(),roster=hvaKTLTestRoster_(grid);
 if(view==='testCatalog')return {ok:true,success:true,mode:'A31_TEST_R1',readOnly:true,teachers:roster.map(function(t){return {username:t.username,name:t.name,team:t.team,teachingSessions:t.teachingSessions,classes:t.slots.reduce(function(a,s){if(!a.some(function(x){return x.className===s.className&&x.subject===s.subject;}))a.push({className:s.className,subject:s.subject});return a;},[])};})};
 var target=roster.find(function(t){return t.username===String(p.targetUsername||'');});
 if(!target)throw Error('Giáo viên mô phỏng không có trong danh mục TKB đã xác minh.');
 var ctx={slots:target.slots,teachingSessions:target.teachingSessions},items=hvaKTLTestRead_(),raw=Object.assign({},p.record||{});
 if(view==='testQuickMatrix'||view==='testQuickCheck')return {ok:true,success:true,mode:'A31_TEST_R1',readOnly:true,quick:view==='testQuickMatrix'?hvaKTLQuickMatrix_(p,ctx,items,target):null,checked:view==='testQuickCheck'?hvaKTLQuickValidate_(p.pending||[],ctx,items,target).length:null};
 // Ignore all client IDs/status/actor values. Never exclude real records.
 delete raw.id;delete raw.username;delete raw.status;
 var scenario=String(p.scenario||'REAL'),length=Number(p.length);
 if(['REAL','TEACHER','CLASS','LIMIT','ROOM'].indexOf(scenario)<0)throw Error('Kịch bản kiểm thử không hợp lệ.');
 // Optional synthetic collision on each candidate independently. In-memory only.
 function inject(r){
  var copy=items.slice(),base={id:'TEST_ONLY',username:'__TEST__',className:'12/999',subject:'__TEST__',date:r.date,session:r.session,start:r.start,end:r.end,room:'__TEST_ROOM__',status:'DRAFT'};
  if(scenario==='TEACHER')copy.push({data:Object.assign({},base,{username:target.username})});
  if(scenario==='CLASS')copy.push({data:Object.assign({},base,{className:r.className})});
  if(scenario==='ROOM')copy.push({data:Object.assign({},base,{room:r.room})});
  if(scenario==='LIMIT')for(var i=1;i<=hvaKTLSessionLimit_(r.session);i++)copy.push({data:Object.assign({},base,{id:'TEST_ONLY_'+i,className:r.className,subject:'__TEST_'+i+'__',start:i,end:i})});
  return copy;
 }
 var result={ok:true,success:true,mode:'A31_TEST_R1',readOnly:true,scenario:scenario,source:'TKB lần 2 – 02/11/2026',target:{name:target.name,team:target.team}};
 if(view==='testMatrix'){
  var m=hvaKTLMatrix_(raw,ctx,items,target.username,'',String(p.week||''),length);
  if(scenario!=='REAL')m.cells.forEach(function(cell){if(cell.state==='AVAILABLE'){var r=Object.assign({},raw,{date:cell.date,session:cell.session,start:cell.start,end:cell.end,username:target.username});try{hvaKTLClash_(r,inject(r),'');}catch(e){cell.state='BLOCKED';cell.reason='[Mô phỏng] '+String(e.message||e);}}});
  result.matrix=m;return result;
 }
 if(view==='testSuggest'){
  result.suggestions=scenario==='REAL'?hvaKTLSuggest_(raw,ctx,items,target.username,'',Utilities.formatDate(new Date(),'Asia/Ho_Chi_Minh','yyyy-MM-dd')):[];
  return result;
 }
 try{var checked=hvaKTLTime_(raw);hvaKTLCheckTkb_(checked,ctx);hvaKTLClash_(Object.assign({},checked,{username:target.username}),inject(checked),'');result.allowed=true;result.message='Ca phù hợp tại thời điểm kiểm tra. Không lưu dữ liệu.';}catch(e){result.allowed=false;result.message=String(e.message||e);}
 return result;
}


/* A31 QUICK R1: read-only merged matrix, explicit staged validation, one batch draft write under existing lock. */
function hvaKTLQuickValidate_(records,ctx,items,actor){
 if(!Array.isArray(records)||records.length>30)throw Error('Tối đa 30 ca mỗi lượt.');
 var staged=[],all=items.slice(),selectedClasses=Object.create(null);
 records.forEach(function(raw,i){
  try{
   var r=hvaKTLTime_(raw||{});hvaKTLCheckTkb_(r,ctx);
   if(selectedClasses[r.className])throw Error('Mỗi lớp chỉ chọn 01 ca trong một lượt đăng ký.');
   selectedClasses[r.className]=true;
   var d=Object.assign({},r,{id:'QUICK_PENDING_'+i,username:actor.username,teacher:actor.name,team:actor.team,status:'PENDING_SELECTION'});
   hvaKTLClash_(d,all,'');staged.push(d);all.push({data:d});
  }catch(e){throw Error('Ca '+(i+1)+' ('+String(raw&&raw.className||'?')+'): '+String(e.message||e));}
 });
 return staged;
}
function hvaKTLQuickMatrix_(p,ctx,items,actor){
 var pairs=p.pairs;if(!Array.isArray(pairs)||!pairs.length||pairs.length>30)throw Error('Chọn từ 1 đến 30 lớp/môn.');
 var pending=hvaKTLQuickValidate_(p.pending||[],ctx,items,actor);
 var keys=Object.create(null),matrices=[],week=String(p.week||'');
 pairs.forEach(function(raw){
  var k=String(raw.className)+'|'+hvaKTLSubjectKey_(raw.subject);
  if(keys[k])throw Error('Trùng lớp/môn trong danh sách chọn.');
  keys[k]=true;
  var n=Number(raw.length);if(!Number.isInteger(n)||n<1||n>5)throw Error('Số tiết không hợp lệ.');
  if(!ctx.slots.some(function(s){return s.className===raw.className&&hvaKTLSubjectKey_(s.subject)===hvaKTLSubjectKey_(raw.subject);}))throw Error('Lớp/môn ngoài TKB.');
  // A new candidate may replace the unsaved choice of its own class only. Never exclude saved records.
  var all=items.concat(pending.filter(function(d){return d.className!==String(raw.className);}).map(function(d){return {data:d};}));
  var m=hvaKTLMatrix_(raw,ctx,all,actor.username,'',week,n);
  matrices.push({raw:raw,m:m});
 });
 var first=matrices[0].m,selectedClasses=Object.create(null);
 pairs.forEach(function(r){selectedClasses[r.className]=true;});
 var cells=first.cells.map(function(base,i){
  var overlay=items.map(function(x){return x.data;}).filter(function(x){return selectedClasses[x.className]&&['CANCELLED','RETURNED'].indexOf(x.status)<0&&x.date===base.date&&x.session===base.session&&Number(x.start)<=base.start&&Number(x.end)>=base.start;}).map(function(x){return {className:String(x.className),teacher:String(x.teacher||'Chưa có họ tên'),subject:String(x.subject||''),room:String(x.room||''),start:Number(x.start),end:Number(x.end),status:String(x.status||'')};});
  var day=new Date(base.date+'T00:00:00Z').getUTCDay();
  var matching=matrices.filter(function(x){return ctx.slots.some(function(s){return s.className===x.raw.className&&hvaKTLSubjectKey_(s.subject)===hvaKTLSubjectKey_(x.raw.subject)&&s.day===day&&s.session===base.session&&s.period===base.start&&hvaKTLSlotOnDate_(s,base.date);});});
  var picked=pending.find(function(r){return r.date===base.date&&r.session===base.session&&r.start<=base.start&&r.end>=base.start;});
  if(picked){
   return Object.assign({},base,{state:'SELECTED',label:picked.className,subject:picked.subject,reason:'Ca đang chọn, chưa lưu.',candidate:picked,bookings:overlay,subjectCount:null,subjectLimit:null});
  }
  if(matching.length===1){
   var x=matching[0],cell=x.m.cells[i];
   return Object.assign({},cell,{bookings:overlay,subject:x.raw.subject,candidate:{className:x.raw.className,subject:x.raw.subject,assessment:x.raw.assessment,roomType:x.raw.roomType,room:x.raw.room,date:cell.date,session:cell.session,start:cell.start,end:cell.end}});
  }
  var own=ctx.slots.filter(function(s){return s.day===day&&s.session===base.session&&s.period===base.start&&hvaKTLSlotOnDate_(s,base.date);});
  return {date:base.date,session:base.session,start:base.start,end:base.start,state:matching.length>1?'BLOCKED':(['2026-12-24','2026-12-25'].indexOf(base.date)>=0||matrices.every(function(x){return base.date>hvaKTLExamEnd_(x.raw.subject);}))?'EXCLUDED':own.length?'OTHER':'NO_TKB',label:own.map(function(s){return s.className;}).filter(function(s,i,a){return a.indexOf(s)===i;}).join(', ')||'—',reason:matching.length>1?'TKB mâu thuẫn; cần xác minh.':'Không thuộc lớp/môn đã chọn.',bookings:overlay};
 });
 return {version:'A31_QUICK_R1',week:week,dates:first.dates,teachingSessions:first.teachingSessions,cells:cells};
}

function hvaKTLPost_(action,p){
 // Test requests exit before any write-capable sheet helper or lock.
 if(String(p&&p.view||'').indexOf('test')===0){
  try{
   if(action!=='ktScheduleSuggest')throw Error('Chế độ kiểm thử không cho phép lưu hoặc gửi.');
   return hvaKTLTestRoute_(hvaKTLActor_(p),p);
  }catch(e){return {ok:false,success:false,message:String(e.message||e)};}
 }
 var lock=LockService.getScriptLock();try{
 var actor=hvaKTLActor_(p),now=new Date().toISOString();
 lock.waitLock(20000);
 try{
  var sh=hvaKTLSh_(),items=hvaKTLRead_(sh,15);
  var bh=hvaKTLBatchSh_(),bs=hvaKTLRead_(bh,10);
  var teamKey=hvaKTLNorm_(actor.team);
  if(action==='ktScheduleSuggest'){
   if(p.view==='quickMatrix'||p.view==='quickCheck'){var context=hvaKTLRegistration_(actor);return {ok:true,success:true,quick:p.view==='quickMatrix'?hvaKTLQuickMatrix_(p,context,items,actor):null,checked:p.view==='quickCheck'?hvaKTLQuickValidate_(p.pending||[],context,items,actor).length:null};}
   var raw=p.record||{},id=String(raw.id||''),hit=id?hvaKTLFind_(items,id):null;
   if(id&&(!hit||hit.data.username!==actor.username||hit.data.status!=='DRAFT'))throw Error('Chỉ đề xuất cho đăng ký mới hoặc bản nháp của mình.');
   var context=hvaKTLRegistration_(actor);
   if(p.view==='matrix')return {ok:true,success:true,matrix:hvaKTLMatrix_(raw,context,items,actor.username,id,String(p.week||''),Number(p.length))};
   return {ok:true,success:true,suggestions:hvaKTLSuggest_(raw,context,items,actor.username,id,Utilities.formatDate(new Date(),'Asia/Ho_Chi_Minh','yyyy-MM-dd'))};
  }
  if(action==='ktScheduleSave'){
   if(p.notificationReadId)return hvaKTLMarkNotice_(actor,String(p.notificationReadId));
   if(p.view==='configureWindow')return hvaKTLWindowSave_(actor,p);
   var windowState=hvaKTLWindow_(),requestId=hvaKTLRequestId_(p);
   if(p.view==='requestEdit'||p.view==='grantEdit'){
    var editHit=hvaKTLFind_(items,String(p.recordId||''));if(!editHit||editHit.data.status!=='WAIT_TTCM')throw Error('Chỉ xử lý đề nghị sửa lịch đang chờ TTCM.');
    var er=editHit.data,reason=String(p.reason||'').trim();hvaKTLWindowGate_(windowState,true);
    if(er.batchId)throw Error('Lịch đã thuộc hồ sơ trình BGH; không được sửa trực tiếp.');
    if(p.view==='requestEdit'){
     if(er.username!==actor.username||reason.length<5||reason.length>500)throw Error('Chỉ GV sở hữu lịch được đề nghị sửa, cần nêu lý do.');
     if(er.editRequest&&er.editRequest.status==='PENDING')return {ok:true,success:true,item:er,message:'Đề nghị đang chờ TTCM.'};
     er.editRequest={status:'PENDING',reason:reason,at:now,by:actor.username};er.updatedAt=now;sh.getRange(editHit.row,1,1,15).setValues([hvaKTLRow_(er)]);hvaKTLLog_('REQUEST_EDIT',actor,er.id,reason);hvaKTLNotice_('EDIT_REQUEST',actor,er.id+':'+now,'GV '+actor.name+' đề nghị sửa lịch '+er.className+' – '+er.subject+'. Lý do: '+reason);return {ok:true,success:true,item:er,message:'Đã gửi đề nghị sửa cho TTCM.'};
    }
    if(!(actor.bgh||actor.chief&&hvaKTLNorm_(actor.team)===hvaKTLNorm_(er.team))||er.editRequest?.status!=='PENDING')throw Error('Không có quyền hoặc không có đề nghị đang chờ.');
    if(p.decision!=='GRANT'&&p.decision!=='DENY')throw Error('Quyết định không hợp lệ.');
    er.editRequest.status=p.decision==='GRANT'?'GRANTED':'DENIED';er.editRequest.decidedAt=now;er.editRequest.decider=actor.username;er.editRequest.decisionNote=reason;
    if(p.decision==='GRANT'){er.status='DRAFT';er.sentAt='';er.batchId='';}er.updatedAt=now;sh.getRange(editHit.row,1,1,15).setValues([hvaKTLRow_(er)]);hvaKTLLog_('EDIT_'+p.decision,actor,er.id,reason);
    if(p.decision==='GRANT')hvaKTLNotice_('EDIT_GRANTED',actor,er.id+':'+now,'Lịch '+er.className+' – '+er.subject+' được trả về bản nháp để sửa và gửi lại TTCM.',[er.username]);return {ok:true,success:true,item:er,message:p.decision==='GRANT'?'Đã cho phép GV sửa.':'Đã từ chối đề nghị.'};
   }
   if(!teamKey)throw Error('Tài khoản chưa có tổ chuyên môn chuẩn.');
   if(p.view==='quickBatch'){
    var replay=hvaKTLReceipt_(items,actor,requestId,p.records);if(replay)return {ok:true,success:true,items:replay,replayed:true,message:'Giao dịch đã được ghi nhận.'};
    hvaKTLWindowGate_(windowState,false);
    if(!Array.isArray(p.records)||!p.records.length)throw Error('Chưa có ca để lưu.');
    // New, distinct assignments may be submitted in a supplemental batch.
    var staged=hvaKTLQuickValidate_(p.records,hvaKTLRegistration_(actor),items,actor);
    var docs=staged.map(function(r){return Object.assign({},r,{id:'KTL-'+Utilities.getUuid(),status:'DRAFT',batchId:'',sentAt:'',updatedAt:now,createRequestId:requestId,createRequestHash:requestId?hvaKTLHash_(JSON.stringify(p.records)):''});});
    sh.getRange(sh.getLastRow()+1,1,docs.length,15).setValues(docs.map(hvaKTLRow_));
    docs.forEach(function(d){hvaKTLLog_('SAVE_DRAFT',actor,d.id,'Đăng ký nhanh');});
    return {ok:true,success:true,items:docs,message:'Đã lưu '+docs.length+' bản nháp; chưa gửi TTCM.'};
   }
   // Stay on the existing Router action; sendId is an explicit transition,
   // not a save that silently forwards a draft to TTCM.
   var sendId=String(p.sendId||'').trim();
   if(sendId){
    var draftHit=hvaKTLFind_(items,sendId);
    if(!draftHit||draftHit.data.username!==actor.username)throw Error('Không tìm thấy bản nháp thuộc tài khoản.');
    if(draftHit.data.status!=='DRAFT'){if(requestId&&draftHit.data.sendRequestId===requestId)return {ok:true,success:true,item:draftHit.data,replayed:true,completion:draftHit.data.status==='WAIT_TTCM'?hvaKTLTeamReady_(actor,items):null,message:'Đăng ký đã gửi trước đó.'};throw Error('Chỉ gửi được lịch đang ở trạng thái bản nháp.');}
    hvaKTLWindowGate_(windowState,false);
    if(String(p.expectedUpdatedAt||'')!==String(draftHit.data.updatedAt||''))throw Error('Bản nháp đã thay đổi; tải lại trước khi gửi.');
    if(draftHit.data.batchId)throw Error('Lịch đã thuộc hồ sơ trình BGH.');
    var checked=hvaKTLTime_(draftHit.data);hvaKTLCheckTkb_(checked,hvaKTLRegistration_(actor));hvaKTLClash_(Object.assign({},checked,{username:actor.username}),items,sendId);
    draftHit.data=Object.assign({},draftHit.data,checked,{status:'WAIT_TTCM',sentAt:now,updatedAt:now,sendRequestId:requestId});
    sh.getRange(draftHit.row,1,1,15).setValues([hvaKTLRow_(draftHit.data)]);
    hvaKTLLog_('SEND_TTCM',actor,sendId,'Giáo viên gửi lịch cho TTCM tổ '+actor.team);
    // Individual sends update shared records only; no per-schedule notification.
    var completion=hvaKTLTeamReady_(actor,items);
    return {ok:true,success:true,item:draftHit.data,completion:completion,message:'Đã gửi lịch cho TTCM '+actor.team+'; chờ TTCM xác nhận.'};
   }
   var raw=p.record||{},id=String(raw.id||'').trim();
   var hit=id?hvaKTLFind_(items,id):null;
   if(id&&!hit)throw Error('Không tìm thấy lịch cần sửa.');
   if(!id){var replay=hvaKTLReceipt_(items,actor,requestId,raw);if(replay)return {ok:true,success:true,item:replay[0],replayed:true,message:'Giao dịch đã được ghi nhận.'};}
   hvaKTLWindowGate_(windowState,!!hit);
   if(hit){if(hit.data.username!==actor.username)throw Error('Không có quyền sửa lịch này.');if(String(p.expectedUpdatedAt||'')!==String(hit.data.updatedAt||''))throw Error('Lịch đã thay đổi; tải lại trước khi sửa.');if(hit.data.className!==String(raw.className)||hvaKTLSubjectKey_(hit.data.subject)!==hvaKTLSubjectKey_(raw.subject))throw Error('Sửa lịch không được đổi lớp – môn đã đăng ký.');}
   // Backward compatibility: old WAIT_TTCM rows were sent by the old "Save" button.
   // They remain submitted. Only permit correction if a legacy row has no room.
   var legacyCorrection=!!(hit&&hit.data.status==='WAIT_TTCM'&&!String(hit.data.room||'').trim());
   if(hit&&(hit.data.username!==actor.username||(!legacyCorrection&&hit.data.status!=='DRAFT')))
    throw Error('Lịch đã gửi TTCM hoặc đã duyệt; không được sửa trực tiếp.');
   if(legacyCorrection){
    // Do not allow silent edits of a previously submitted schedule.
    // Only fill its missing room and the room type; other fields stay unchanged.
    var previous=hit.data;
    ['className','subject','date','session','assessment'].forEach(function(k){
     if(String(raw[k]||'').trim()!==String(previous[k]||'').trim())
      throw Error('Lịch này đã gửi TTCM. Chỉ được bổ sung phòng; không được thay đổi '+k+'.');
    });
    if(Number(raw.start)!==Number(previous.start)||Number(raw.end)!==Number(previous.end))
     throw Error('Lịch đã gửi TTCM, không được thay đổi tiết kiểm tra.');
   }
   var v=hvaKTLTime_(raw);hvaKTLCheckTkb_(v,hvaKTLRegistration_(actor));hvaKTLClash_(Object.assign({},v,{username:actor.username}),items,id);
   var d=Object.assign({},hit?hit.data:{createRequestId:requestId,createRequestHash:requestId?hvaKTLHash_(JSON.stringify(raw)):''},v,{id:id||'KTL-'+Utilities.getUuid(),username:actor.username,
    teacher:actor.name,team:actor.team,status:legacyCorrection?'WAIT_TTCM':'DRAFT',
    batchId:legacyCorrection?(hit.data.batchId||''):'',
    sentAt:legacyCorrection?(hit.data.sentAt||hit.data.updatedAt||now):'',updatedAt:now});
   if(hit&&hit.data.batchId)throw Error('Lịch đã thuộc hồ sơ trình BGH.');
   if(hit)sh.getRange(hit.row,1,1,15).setValues([hvaKTLRow_(d)]);else sh.appendRow(hvaKTLRow_(d));
   hvaKTLLog_(legacyCorrection?'CORRECT_LEGACY':hit?'EDIT_DRAFT':'SAVE_DRAFT',actor,d.id,hit?JSON.stringify({before:hvaKTLRow_(hit.data).slice(4,12),after:hvaKTLRow_(d).slice(4,12),beforeRoom:hit.data.room,afterRoom:d.room}):'');
   var completion=legacyCorrection?hvaKTLTeamReady_(actor,items.map(function(x){return x.data.id===d.id?{row:x.row,data:d}:x;})):null;
   return {ok:true,success:true,item:d,completion:completion,message:legacyCorrection?'Đã bổ sung phòng cho lịch cũ đang chờ TTCM.':'Đã lưu bản nháp trên EDOS. Chọn Gửi TTCM khi kiểm tra xong.'};
  }
  if(action==='ktScheduleTeamSubmit'){
   if(!actor.chief||!teamKey)throw Error('Chỉ TTCM được xác nhận lịch tổ.');
   var reason=String(p.completenessNote||'').trim();
   if(!p.confirmComplete||reason.length<10)throw Error('TTCM phải rà danh sách GV, lớp, môn và xác nhận đầy đủ; ghi căn cứ rà soát ít nhất 10 ký tự.');
   var teamRows=items.filter(function(x){return hvaKTLNorm_(x.data.team)===teamKey&&x.data.status==='WAIT_TTCM';});
   if(!teamRows.length)throw Error('Tổ chưa có lịch đăng ký chờ xác nhận.');
   if(teamRows.some(function(x){return x.data.editRequest&&x.data.editRequest.status==='PENDING';}))throw Error('Tổ còn đề nghị sửa chưa được xử lý.');
   var review=hvaKTLPccmReview_(actor.team,items);
   if(!review.ready)throw Error('Chưa đủ điều kiện gửi BGH. '+
    (review.missing.length?'Thiếu '+review.missing.length+'/'+review.total+': '+review.missing.slice(0,8).join('; ')+'. ':'')+
    review.errors.slice(0,8).join('; '));
   if(teamRows.some(function(x){return !!x.data.batchId;}))throw Error('Có lịch đã thuộc hồ sơ trình BGH; tải lại để đối chiếu.');
   // Recheck all global records before team submission, including provisional registrations.
   var tkbGrid=hvaKTLTkbGrid_(),tkbCache=Object.create(null);
   teamRows.forEach(function(x){
    // Re-validate persisted data as well, including pre-room-catalog records.
    // A schedule created before mandatory-room rollout must be corrected first.
    try{var checked=hvaKTLTime_(x.data);hvaKTLCheckRecordTkb_(Object.assign({},checked,{username:x.data.username}),tkbGrid,tkbCache);hvaKTLClash_(x.data,items,x.data.id);}
    catch(err){throw Error('Lịch '+x.data.className+' – '+x.data.subject+': '+String(err.message||err));}
   });
   var batch={id:'KTLTO-'+Utilities.getUuid(),team:actor.team,status:'WAIT_BGH',
    chief:actor.username,chiefName:actor.name,submittedAt:now,approver:'',approverName:'',decidedAt:'',comment:'',
    completenessNote:reason,count:teamRows.length,version:1};
   batch.chiefProof=hvaKTLSigningProof_(p,actor,teamRows,'TEAM_SUBMIT',batch.id,now,reason);
   teamRows.forEach(function(x){x.data.status='WAIT_BGH';x.data.batchId=batch.id;x.data.updatedAt=now;sh.getRange(x.row,1,1,15).setValues([hvaKTLRow_(x.data)]);});
   bh.appendRow(hvaKTLBatchRow_(batch));hvaKTLLog_('TEAM_SUBMIT',actor,batch.id,'TTCM: '+actor.name+' | '+reason);
   hvaKTLNotice_('TEAM_SUBMIT',actor,batch.id,'TTCM '+actor.name+' trình BGH '+teamRows.length+
    ' lịch thuộc tổ '+actor.team+'. Mở KT01 để phê duyệt.');
   return {ok:true,success:true,batch:batch,message:'TTCM đã xác nhận và chuyển lịch tổ đến BGH.'};
  }
  if(action==='ktScheduleDecide'){
   if(!actor.bgh)throw Error('Chỉ BGH được quyết định lịch tổ.');
   var bid=String(p.batchId||''),hit=hvaKTLFind_(bs,bid);
   if(!hit||hit.data.status!=='WAIT_BGH')throw Error('Gói lịch không đang chờ BGH.');
   var decision=String(p.decision||''),comment=String(p.comment||'').trim();
   if(['APPROVED','RETURNED'].indexOf(decision)<0)throw Error('Quyết định không hợp lệ.');
   if(decision==='RETURNED'&&comment.length<5)throw Error('BGH cần ghi lý do trả lại.');
   var selected=items.filter(function(x){return x.data.batchId===bid;});
   if(!selected.length)throw Error('Gói lịch không có bản đăng ký.');
   if(decision==='APPROVED'&&selected.some(function(x){return hvaKTLNorm_(x.data.username)===hvaKTLNorm_(actor.username);}))throw Error('Không tự phê duyệt hồ sơ có lịch của mình; chuyển BGH khác phê duyệt.');
   if(decision==='APPROVED'){var tkbGrid=hvaKTLTkbGrid_(),tkbCache=Object.create(null);selected.forEach(function(x){
    try{var checked=hvaKTLTime_(x.data);hvaKTLCheckRecordTkb_(Object.assign({},checked,{username:x.data.username}),tkbGrid,tkbCache);hvaKTLClash_(x.data,items,x.data.id);}
    catch(err){throw Error('Lịch '+x.data.className+' – '+x.data.subject+': '+String(err.message||err));}
   });}
   if(decision==='APPROVED')hit.data.approvalProof=hvaKTLSigningProof_(p,actor,selected,'BGH_APPROVE',bid,now,comment);
   hit.data.status=decision;hit.data.approver=actor.username;hit.data.approverName=actor.name;hit.data.decidedAt=now;hit.data.comment=comment;
   bh.getRange(hit.row,1,1,10).setValues([hvaKTLBatchRow_(hit.data)]);
   selected.forEach(function(x){x.data.status=decision==='APPROVED'?'APPROVED':'WAIT_TTCM';x.data.updatedAt=now;
     if(decision!=='APPROVED')x.data.batchId='';
     sh.getRange(x.row,1,1,15).setValues([hvaKTLRow_(x.data)]);
   });
   hvaKTLLog_('BGH_'+decision,actor,bid,'BGH: '+actor.name+' | '+comment);
   return {ok:true,success:true,batch:hit.data,message:decision==='APPROVED'?'BGH đã phê duyệt lịch tổ.':'BGH đã trả lại lịch cho TTCM điều chỉnh.'};
  }
  throw Error('Action KT01 không hợp lệ.');
 }finally{lock.releaseLock();}
 }catch(e){return {ok:false,success:false,message:String(e.message||e)};}
}
function hvaKTLGet_(action,p){
 var d;try{d=hvaKTLList_(action,p);}catch(e){d={ok:false,success:false,message:String(e.message||e)};}
 if(p&&p.callback){
  var cb=String(p.callback);if(!/^[A-Za-z_$][A-Za-z0-9_$]{0,100}$/.test(cb))return hvaJSON_({ok:false,success:false,message:'Callback không hợp lệ.'});
  return ContentService.createTextOutput(cb+'('+JSON.stringify(d).replace(/</g,'\\u003c')+');').setMimeType(ContentService.MimeType.JAVASCRIPT);
 }
 return hvaJSON_(d);
}
function hvaKTLPostDispatch_(action,p){return hvaJSON_(hvaKTLPost_(action,p));}


/**
 * KT01 full read-only diagnostic. Run manually from Apps Script editor.
 * No Router, no writes, no real submissions, no notices, no permissions changes.
 */
function HVA_KT01_FULL_AUDIT(){
 var started=Date.now(),report={version:'KT01_FULL_AUDIT_R1',at:new Date().toISOString(),readOnly:true,checks:[],issues:[],stats:{},manual:[]};
 var items=[],batches=[],notices=[],src=null,grid=null,windowState=null,cache=Object.create(null),badPairs=0,badRecords=0;
 function add(name,status,detail){report.checks.push({name:name,status:status,detail:detail||''});}
 function issue(scope,detail){report.issues.push({scope:scope,detail:String(detail||'').slice(0,500)});}
 function test(name,fn){try{var v=fn();if(v===false)throw Error('Điều kiện kiểm tra không đạt.');add(name,'PASS',typeof v==='string'?v:'');}catch(e){add(name,'FAIL',String(e.message||e));}}
 function readJsonSheet(name,headers){
  if(typeof hvaEdosDatabaseForSheet_!=='function')throw Error('Thiếu ánh xạ CSDL chuẩn.');
  var sh=SpreadsheetApp.openById(hvaEdosDatabaseForSheet_(name)).getSheetByName(name);
  if(!sh)throw Error('Không tìm thấy '+name);
  if(sh.getRange(1,1,1,headers.length).getDisplayValues()[0].join('|')!==headers.join('|'))throw Error('Sai cấu trúc '+name);
  if(sh.getLastRow()<2)return [];
  return sh.getRange(2,1,sh.getLastRow()-1,headers.length).getValues().map(function(v,i){
   if(!v.some(function(x){return x!==''&&x!==null;}))return null;
   var d;try{d=JSON.parse(v[headers.length-1]);}catch(e){throw Error('JSON không hợp lệ tại '+name+' dòng '+(i+2));}
   if(!d||!d.id||String(v[0])!==String(d.id))throw Error('ID không hợp lệ tại '+name+' dòng '+(i+2));
   return {row:i+2,data:d};
  }).filter(Boolean);
 }
 test('01. Hàm tích hợp Backend',function(){var missing=[];if(typeof nvsActor_!=='function')missing.push('nvsActor_');if(typeof hvaTraCuuNhanSuTheoUser_!=='function')missing.push('hvaTraCuuNhanSuTheoUser_');if(typeof nvsGetPeople_!=='function')missing.push('nvsGetPeople_');if(typeof hvaEdosDatabaseForSheet_!=='function')missing.push('hvaEdosDatabaseForSheet_');if(typeof hvaJSON_!=='function')missing.push('hvaJSON_');if(typeof CommonDb==='undefined')missing.push('CommonDb');if(missing.length)throw Error('Thiếu: '+missing.join(', '));return 'Các hàm phụ thuộc tồn tại; chưa kiểm tra Router HTTP.';});
 test('02. Đọc thiết lập đợt đăng ký',function(){windowState=hvaKTLWindow_();report.stats.window=hvaKTLWindowPublic_(windowState);delete report.stats.window.updatedBy;if(windowState.status==='UNCONFIGURED'||!isFinite(Date.parse(windowState.opensAt))||!(Date.parse(windowState.closesAt)>Date.parse(windowState.opensAt)))throw Error('Chưa cấu hình hoặc sai thời hạn.');return windowState.status+' | phiên bản '+windowState.revision;});
 if(windowState&&windowState.status==='OPEN')add('03. An toàn nghiệm thu','WARN','Đang mở đăng ký. Kết quả đọc có thể thay đổi trong lúc kiểm tra.');else add('03. An toàn nghiệm thu','INFO','Không thay đổi trạng thái đợt.');
 test('04. Đọc bảng lịch',function(){items=readJsonSheet('DH_KT01_LICH_KTTT',HVA_KTL_HEADERS_);report.stats.schedules=items.length;var seen=Object.create(null);items.forEach(function(x){if(seen[x.data.id])throw Error('Trùng ID dòng '+x.row);seen[x.data.id]=true;if(!x.data.username||!x.data.status)throw Error('Thiếu tài khoản/trạng thái dòng '+x.row);});return items.length+' bản ghi';});
 test('05. Đọc hồ sơ tổ',function(){batches=readJsonSheet('DH_KT01_LICH_DUYET_TO',HVA_KTL_BATCH_HEADERS_);report.stats.batches=batches.length;return batches.length+' hồ sơ';});
 test('06. Đọc thông báo',function(){notices=readJsonSheet('DH_KT01_THONG_BAO',['ID','Loai','To CM','Nguoi gui','Noi dung','Thoi diem','Nguoi da doc','JSON']);report.stats.notices=notices.reduce(function(o,x){var k=x.data.kind||'UNKNOWN';o[k]=(o[k]||0)+1;return o;},{});var seen=Object.create(null);notices.forEach(function(x){if(seen[x.data.id])throw Error('Trùng thông báo dòng '+x.row);seen[x.data.id]=true;if(x.data.kind==='WINDOW_PUBLISH'&&(!Array.isArray(x.data.targets)||!x.data.targets.length))issue('Thông báo dòng '+x.row,'Không có người nhận');});return notices.length+' thông báo; giữ nguyên người nhận và trạng thái đã đọc.';});
 if(!notices.some(function(x){return x.data.kind==='WINDOW_PUBLISH';}))add('07. Thông báo phát hành đợt','WARN','Chưa thấy bản WINDOW_PUBLISH trong nguồn KT01.');else add('07. Thông báo phát hành đợt','INFO','Có bản ghi; phải kiểm tra hiển thị và người nhận bằng phiên GV thật.');
 test('08. Nguồn PCCM chính thức',function(){src=hvaKTLPccmSource_();report.stats.pccm={total:src.pairs.length,required:src.pairs.filter(function(x){return x.required;}).length,optional:src.pairs.filter(function(x){return !x.required;}).length};report.stats.pccm.source=src.source;report.stats.pccm.rawAssignments=src.rawAssignments;report.stats.pccm.quarantined=src.quarantined||[];(src.warnings||[]).forEach(function(e){issue('PCCM cần xác minh',e);});src.errors.forEach(function(e){issue('PCCM '+e.team,e.message);});if(src.errors.length)throw Error(src.errors.length+' lỗi nguồn PCCM.');return report.stats.pccm.required+' lớp–môn bắt buộc; '+report.stats.pccm.optional+' bổ sung';});
 test('09. Nguồn TKB chính',function(){grid=hvaKTLTkbGrid_();return grid.length+' dòng nguồn TKB';});
 test('10. TKB trái buổi GDTC, GDQP–AN',function(){var a=HVA_KTL_EXTRA_TKB_,names=Array.from(new Set(a.map(function(x){return x.teacher;}))),slots=[];names.forEach(function(n){slots=slots.concat(hvaKTLExtraSlots_(n));});if(a.length!==62||slots.length!==124)throw Error('Sai số ca/tiết trong ảnh chụp nguồn hiện hành.');['GDTC','GDQP&AN'].forEach(function(sub){if(new Set(a.filter(function(x){return x.subject===sub;}).map(function(x){return x.cls;})).size!==30)throw Error('Thiếu lớp '+sub);});if(slots.some(function(x){return x.session!==hvaKTLSubjectSession_(x.className,x.subject);}))throw Error('Sai buổi GDTC/QPAN.');report.stats.extra={blocks:a.length,periods:slots.length,teachers:names.length};return '30 lớp GDTC; 30 lớp GDQP–AN; 62 ca 2 tiết.';});
 test('11. Tính tuần GDQP–AN',function(){var w=['2026-12-14','2026-12-21','2026-12-28','2027-01-04'].map(function(d){return {date:d,week:hvaKTLWeekNumber_(d)};});report.stats.qpanWeeks=w;if(!w.every(function(x,i){return i===0||x.week===w[i-1].week+1;}))throw Error('Mốc tuần không liên tục.');return w.map(function(x){return x.date+': tuần '+x.week;}).join('; ');});
 add('12. Xác nhận mốc tuần GDQP–AN','MANUAL','BGH đối chiếu mốc tuần 1 thực tế với HVA_KTL_QPAN_WEEK1 (mặc định 07/09/2026).');
 if(src&&grid){
  src.pairs.forEach(function(p){try{var k=hvaKTLNameKey_(p.username);if(!cache[k])cache[k]=hvaKTLRegistration_({name:p.name,username:p.username},grid);var c=cache[k],slots=c.slots.filter(function(s){return s.className===p.className&&hvaKTLSubjectKey_(s.subject)===hvaKTLSubjectKey_(p.subject)&&hvaKTLSessionAllowed_(p.className,p.subject,s.session,s.day);});if(!slots.length)throw Error('Không có lớp–môn đúng buổi trong TKB.');var eligible=false;for(var d=new Date('2026-12-14T00:00:00Z');d.toISOString().slice(0,10)<=hvaKTLExamEnd_(p.subject)&&!eligible;d.setUTCDate(d.getUTCDate()+1)){var date=d.toISOString().slice(0,10),day=d.getUTCDay();slots.some(function(s){if(s.day!==day||!hvaKTLSlotOnDate_(s,date))return false;try{hvaKTLTime_({date:date,className:p.className,subject:p.subject,session:s.session,start:s.period,end:s.period,assessment:'Kiểm tra viết',roomType:'CLASSROOM',room:'AUDIT_ONLY'});eligible=true;return true;}catch(_){return false;}});}if(!eligible)throw Error('Không có tiết hợp lệ trong đợt KH400.');}catch(e){badPairs++;issue('PCCM ↔ TKB'+(p.required?' (bắt buộc)':' (bổ sung)'),p.name+' – '+p.className+' – '+p.subject+': '+String(e.message||e));}});
  report.stats.pccmTkb={total:src.pairs.length,matched:src.pairs.length-badPairs,needsReview:badPairs};
  add('13. Đối chiếu toàn bộ PCCM–TKB',badPairs?'FAIL':'PASS',report.stats.pccmTkb.matched+'/'+src.pairs.length+' cặp khớp');
 }else add('13. Đối chiếu toàn bộ PCCM–TKB','BLOCKED','Thiếu nguồn PCCM/TKB.');
 if(grid){
  var statusCounts={};items.forEach(function(x){var d=x.data;statusCounts[d.status]=(statusCounts[d.status]||0)+1;if(['CANCELLED','RETURNED'].indexOf(d.status)>=0)return;try{if(['DRAFT','WAIT_TTCM','WAIT_BGH','APPROVED'].indexOf(d.status)<0)throw Error('Trạng thái không hợp lệ.');var checked=hvaKTLTime_(d);hvaKTLCheckRecordTkb_(Object.assign({},checked,{username:d.username}),grid,cache);hvaKTLClash_(d,items,d.id);if(src&&!src.pairs.some(function(p){return hvaKTLNameKey_(p.username)===hvaKTLNameKey_(d.username)&&hvaKTLNorm_(p.team)===hvaKTLNorm_(d.team)&&p.key===hvaKTLPccmKey_(d.className,d.subject);}))throw Error('Lịch không khớp PCCM hiện đọc.');}catch(e){badRecords++;issue('Lịch dòng '+x.row,d.teacher+' – '+d.className+' – '+d.subject+': '+String(e.message||e));}});
  report.stats.statusCounts=statusCounts;report.stats.invalidActiveRecords=badRecords;
  add('14. Kiểm tra từng lịch đã lưu',badRecords?'FAIL':'PASS',badRecords+' bản ghi cần xử lý; không sửa tự động.');
 }else add('14. Kiểm tra từng lịch đã lưu','BLOCKED','Thiếu TKB.');
 test('15. Liên kết hồ sơ tổ và trạng thái',function(){var bad=0;items.forEach(function(x){var d=x.data;if(['WAIT_BGH','APPROVED'].indexOf(d.status)<0)return;var b=batches.find(function(y){return y.data.id===d.batchId;});if(!b||b.data.status!==d.status||hvaKTLNorm_(b.data.team)!==hvaKTLNorm_(d.team)){bad++;issue('Hồ sơ tổ',d.className+' – '+d.subject+': thiếu hoặc sai liên kết gói lịch.');}});batches.forEach(function(x){var b=x.data;if(['WAIT_BGH','APPROVED'].indexOf(b.status)<0)return;var linked=items.filter(function(y){return y.data.batchId===b.id;});if(linked.length!==Number(b.count)){bad++;issue('Hồ sơ tổ '+b.team,'Số lịch không khớp gói hồ sơ.');}if(!b.chiefProof||!b.chiefProof.contentHash||(b.status==='APPROVED'&&(!b.approvalProof||!b.approvalProof.contentHash))){bad++;issue('Hồ sơ tổ '+b.team,'Thiếu bằng chứng xác nhận/phê duyệt; cần kiểm tra bản ký.');}});if(bad)throw Error(bad+' lỗi liên kết/hồ sơ.');return 'Không phát hiện sai liên kết trong dữ liệu đã đọc.';});
 if(src){report.stats.teamProgress=Object.keys(src.teams).map(function(k){var t=src.teams[k],p=hvaKTLPccmReview_(t,items,src,true);return {team:t,total:p.total,submitted:p.submitted,teacherTotal:p.teacherTotal,teacherDone:p.teacherDone,ready:p.ready,errors:p.errors.length};});add('16. Tiến độ từng tổ','INFO','Chỉ tính lớp–môn bắt buộc đúng người đã gửi; chưa hoàn thành không phải lỗi vận hành.');}
 test('17. Quy tắc số môn mỗi buổi',function(){if(hvaKTLSessionLimit_('Sáng')!==3||hvaKTLSessionLimit_('Chiều')!==2)throw Error('Chưa đúng quy tắc đã thống nhất: sáng tối đa 3, chiều tối đa 2.');return 'Sáng 3; chiều 2';});
 test('18. Mô phỏng khóa đợt',function(){var blocked=false;try{hvaKTLWindowGate_({status:'CLOSED',allowEdit:true},false);}catch(_){blocked=true;}if(!blocked)throw Error('Không chặn ghi khi đóng.');hvaKTLWindowGate_({status:'OPEN',allowEdit:true},true);return 'Chặn đóng, cho phép sửa khi mở và được cấp quyền.';});
 test('19. Mô phỏng phạm vi thông báo',function(){var a={username:'chief',team:'Tổ A',chief:true},b={username:'other',team:'Tổ B',chief:true},g={username:'gv',team:'Tổ A',chief:false},n={kind:'TEAM_READY',team:'Tổ A'};if(!hvaKTLNoticeAllowed_(n,a)||hvaKTLNoticeAllowed_(n,b)||hvaKTLNoticeAllowed_(n,g))throw Error('Thông báo hoàn thành sai phạm vi.');return 'Đúng tổ TTCM, không cấp sang tổ khác/GV.';});
 report.manual=['Router HTTP và phiên đăng nhập sau deploy: kiểm tra GV/TTCM/BGH/TPCM theo QT02.','Mở thông báo đã phát hành trên tài khoản GV thật; không phát hành lại tự động.','Ma trận trên trình duyệt; lưu/sửa/gửi TTCM chỉ trên bản sao test.','Việc của tôi; ký xác nhận TTCM; trình BGH; phê duyệt; xuất Excel/PDF trên bản sao test.','Xác minh mốc tuần GDQP–AN và dữ liệu sai lệch PCCM/TKB.'];
 report.summary=report.checks.reduce(function(o,x){o[x.status]=(o[x.status]||0)+1;return o;},{});
 report.result=report.summary.FAIL||report.summary.BLOCKED?'NOT_PASS':'REVIEW_REQUIRED';
 report.durationMs=Date.now()-started;
 Logger.log(JSON.stringify({version:report.version,result:report.result,readOnly:true,summary:report.summary,stats:report.stats,durationMs:report.durationMs}));
 report.checks.forEach(function(x){Logger.log('['+x.status+'] '+x.name+' | '+x.detail);});
 report.issues.forEach(function(x){Logger.log('[CHI TIẾT] '+x.scope+' | '+x.detail);});
 report.manual.forEach(function(x){Logger.log('[NGHIỆM THU THỰC TẾ] '+x);});
 return report;
}
