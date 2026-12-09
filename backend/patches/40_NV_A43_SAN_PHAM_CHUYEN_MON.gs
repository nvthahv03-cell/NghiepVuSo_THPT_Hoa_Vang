/**
 * HVA-EDOS V5 | A.4.3 - Nop san pham chuyen mon.
 * Router doPost BEFORE A22 default: if (['nvsA43Personnel','nvsA43Submit','nvsA43AdminList'].includes(action)) return hvaA43Route_(action,payload);
 * R2: A43-only recipient selection and single locked write/readback using A22 storage/validation.
 * No new sheet, no doPost replacement, no changes to existing A22 records or routes.
 * Deploy and validate in a test copy before school-wide release.
 */
function hvaA43Text_(v){return String(v==null?'':v).trim();}
function hvaA43Key_(v){return hvaA43Text_(v).toLowerCase();}
function hvaA43OneLine_(v){return hvaA43Text_(v).replace(/[\r\n\t|]+/g,' ').trim();}
function hvaA43People_(){
 var src=nvsGetPeople_();if(!Array.isArray(src))throw Error('Nguồn nhân sự EDOS không hợp lệ.');
 var map=new Map();
 src.forEach(function(p){
  var username=hvaA43Key_(p.username||p.tenDangNhap),name=hvaA43OneLine_(p.hoTen||p.name),team=hvaA43OneLine_(p.to||p.toBoPhan||p.tenTo);
  if(!username||!name||!team)return;
  if(map.has(username)){var old=map.get(username);if(old.name!==name||old.team!==team)throw Error('Danh mục nhân sự trùng định danh: '+username);return;}
  map.set(username,{username:username,name:name,team:team,roles:[p.chucVu,p.vaiTro,p.viTriViecLam].filter(Boolean).join(' ')});
 });
 if(!map.size)throw Error('Danh mục nhân sự EDOS rỗng.');return map;
}
function hvaA43Session_(p){
 var a=nvsActor_(p||{}),u=hvaA43Key_(a&&a.username);
 if(!u)throw Error('Phiên EDOS hết hạn hoặc chưa hợp lệ.');
 var people=hvaA43People_(),actor=people.get(u);
 if(!actor)throw Error('Không xác định được người nộp trong nguồn nhân sự.');
 return {actor:actor,people:people,authActor:a};
}
function hvaA43LinkKey_(raw){
 var m=/^https:\/\/(drive\.google\.com|docs\.google\.com)(\/[^\s#]*)?(?:#[^\s]*)?$/.exec(hvaA43Text_(raw));
 if(!m||!m[2]||/[\\\u0000-\u001f]/.test(raw))return '';
 var path=m[2],id=path.match(/\/(?:d|folders)\/([A-Za-z0-9_-]+)/)||path.match(/[?&]id=([A-Za-z0-9_-]+)/);
 return id?'id:'+id[1]:'url:'+m[1]+path.split('?')[0].replace(/\/$/,'');
}
function hvaA43Build_(p,ctx){
 var d=p.document||{},f=Object.assign({},d.form||{}),x=Object.assign({},d.extras||{});
 if(f.code!=='A.4.3')throw Error('Chỉ tiếp nhận hồ sơ A.4.3.');
 var req=hvaA43Text_(d.clientRequestId),title=hvaA43Text_(f.title),type=hvaA43Text_(x.loaiHoatDong);
 if(!req||req.length>180||!title||title.length>250)throw Error('Thiếu mã yêu cầu hoặc tên sản phẩm hợp lệ.');
 if(['Chuyên đề','Tham luận','Sinh hoạt chuyên môn','Sản phẩm chuyên môn khác'].indexOf(type)<0)throw Error('Loại sản phẩm không hợp lệ.');
 var result=hvaA43Text_(f.result);if(result.length>8000)throw Error('Dữ liệu tài liệu vượt giới hạn.');
 var authors=[],links=[],seen=new Set(),seenLinks=new Set(),other='';
 result.split(/\r?\n/).forEach(function(line){
  var a=/^Tác giả (\d+): (.*?) \| (.*?) \| (.+)$/.exec(line);
  if(a){var u=hvaA43Key_(a[4]),person=ctx.people.get(u);if(!person||seen.has(u)||Number(a[1])!==authors.length+1)throw Error('Tác giả không hợp lệ, trùng hoặc sai thứ tự.');seen.add(u);authors.push(person);return;}
  var l=/^Tài liệu (\d+) \[([^\]]+)\]: (https:\/\/\S+)$/.exec(line);
  if(l){var key=hvaA43LinkKey_(l[3]);if(!key||seenLinks.has(key)||Number(l[1])!==links.length+1||l[3].length>1500||['Word','PDF','PPT','Excel','Video','Học liệu số','Thư mục tài liệu','Khác'].indexOf(l[2])<0)throw Error('Liên kết tài liệu không hợp lệ, trùng hoặc sai thứ tự.');seenLinks.add(key);links.push({type:l[2],url:l[3]});return;}
  if(line.indexOf('Loại sản phẩm cụ thể: ')===0){other=hvaA43OneLine_(line.slice('Loại sản phẩm cụ thể: '.length));return;}
  if(line.indexOf('Hình thức tác giả: ')===0||!line.trim())return;
  throw Error('Cấu trúc tác giả/tài liệu không hợp lệ.');
 });
 if(!authors.length||authors.length>30||!links.length||links.length>10)throw Error('Cần 1–30 tác giả và 1–10 tài liệu.');
 if(type==='Sản phẩm chuyên môn khác'&&(!other||other.length>150))throw Error('Cần ghi rõ loại sản phẩm khác.');
 f.owner=ctx.actor.name;f.team=ctx.actor.team;f.title=title;f.evidence=links[0].url;
 f.result=[type==='Sản phẩm chuyên môn khác'?'Loại sản phẩm cụ thể: '+other:'','Hình thức tác giả: '+(authors.length>1?'Nhóm tác giả':'Cá nhân')]
  .concat(authors.map(function(a,i){return 'Tác giả '+(i+1)+': '+a.name+' | '+a.team+' | '+a.username;}))
  .concat(links.map(function(l,i){return 'Tài liệu '+(i+1)+' ['+l.type+']: '+l.url;})).filter(Boolean).join('\n');
 if(f.result.length>8000)throw Error('Danh sách tác giả và tài liệu vượt giới hạn.');
 x.tenChuyenDe=title;x.sanPhamUrl=f.evidence;
 return {payload:Object.assign({},p,{action:'nvsA22Submit',document:{clientRequestId:req,form:f,extras:x}}),authors:authors,links:links,result:f.result};
}
function hvaA43PublicPerson_(p){return {username:p.username,name:p.name,team:p.team};}
function hvaA43Roles_(v){return hvaA43Text_(v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/[^a-z0-9]+/g,' ').trim();}
function hvaA43Targets_(ctx,mode){
 if(['BGH','BOTH'].indexOf(mode)<0)throw Error('Vui lòng chọn nơi tiếp nhận.');
 var people=Array.from(ctx.people.values()),team=hvaA43Roles_(ctx.actor.team);
 var bgh=people.filter(function(p){return /(^| )(hieu truong|pho hieu truong|hieu pho|ban giam hieu|bgh|ht|pht)( |$)/.test(hvaA43Roles_(p.roles));}).map(function(p){return p.username;});
 var cc=people.filter(function(p){return hvaA43Roles_(p.team)===team&&/(^| )(to truong|to truong chuyen mon|ttcm)( |$)/.test(hvaA43Roles_(p.roles))&&bgh.indexOf(p.username)<0;}).map(function(p){return p.username;});
 if(!bgh.length)throw Error('Chưa xác định Ban giám hiệu từ danh mục nhân sự.');
 if(mode==='BOTH'&&!cc.length)throw Error('Tổ của người nộp chưa có TTCM được xác định; chọn Ban giám hiệu.');
 return {bgh:bgh,cc:mode==='BOTH'?cc:[],canCC:cc.length>0};
}
function hvaA43Write_(p,ctx,b,targets,started){
 if(typeof nvsA22Validate_!=='function'||typeof nvsA22Sheet_!=='function')throw Error('Thiếu hàm kiểm tra/kho A22 hiện hành.');
 var doc=nvsA22Validate_(b.payload.document,ctx.authActor),data=JSON.parse(doc.raw);
 if(doc.code!=='A.4.3'||data.result!==b.result||data.actorUsername!==ctx.actor.username)throw Error('Dữ liệu A22 chưa bảo toàn đầy đủ tác giả và tài liệu.');
 var lock=LockService.getScriptLock();lock.waitLock(18000);
 try{
  var sh=nvsA22Sheet_(),head=['RecordId','RequestId','Code','Title','Owner','OwnerName','Team','CreatedAt','Status','BGH','CC_TTCM','PayloadJson','UpdatedAt'];
  if(sh.getRange(1,1,1,head.length).getDisplayValues()[0].join('|')!==head.join('|'))throw Error('Sai cấu trúc kho A22.');
  var last=sh.getLastRow(),rows=last>1?sh.getRange(2,1,last-1,head.length).getDisplayValues():[],rowNo=0,old=null;
  for(var i=0;i<rows.length;i++){if(rows[i][1]===doc.requestId){if(old)throw Error('Trùng mã yêu cầu trong kho A22.');old=rows[i];rowNo=i+2;}}
  var mode=hvaA43Text_(p.document.recipientMode);
  var same=function(a,b){return String(a||'').split(',').filter(Boolean).sort().join(',')===b.slice().sort().join(',');};
  if(old){
   if(old[4]!==ctx.actor.username||old[2]!=='A.4.3')throw Error('Mã yêu cầu đã được dùng cho hồ sơ khác.');
   if(old[11]!==doc.raw||!same(old[9],targets.bgh)||!same(old[10],targets.cc))throw Error('Hồ sơ đã tiếp nhận với nội dung/nơi nhận khác; không ghi đè hoặc gửi trùng.');
  }else{
   var now=new Date().toISOString(),title=/^[\s]*[=+\-@]/.test(doc.title)?"'"+doc.title:doc.title;
   old=['A22-'+Utilities.getUuid(),doc.requestId,'A.4.3',title,ctx.actor.username,ctx.actor.name,ctx.actor.team,now,'Đã tiếp nhận – Chưa phê duyệt',targets.bgh.join(','),targets.cc.join(','),doc.raw,now];
   rowNo=last+1;sh.getRange(rowNo,1,1,head.length).setValues([old]);SpreadsheetApp.flush();
  }
  var read=sh.getRange(rowNo,1,1,head.length).getDisplayValues()[0];
  if(read[0]!==old[0]||read[1]!==doc.requestId||read[4]!==ctx.actor.username||read[11]!==doc.raw||!same(read[9],targets.bgh)||!same(read[10],targets.cc))throw Error('Chưa xác minh đủ dữ liệu đã ghi; thử lại cùng mã yêu cầu.');
  var receipt={ok:true,success:true,recordId:read[0],status:read[8],bghCount:targets.bgh.length,ccCount:targets.cc.length,recipientMode:mode,a43Verified:true,authorCount:b.authors.length,linkCount:b.links.length,ownerName:ctx.actor.name,productType:p.document.extras.loaiHoatDong,createdAt:read[7],durationMs:Date.now()-started,notificationStatus:'NOT_CONFIGURED'};
  // Only assert on-time when an explicit offset-aware school deadline exists.
  var deadline=typeof PropertiesService==='undefined'?'':hvaA43Text_(PropertiesService.getScriptProperties().getProperty('HVA_A43_DEADLINE'));
  if(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})$/.test(deadline)&&Number.isFinite(Date.parse(deadline))&&Number.isFinite(Date.parse(read[7])))receipt.onTime=Date.parse(read[7])<=Date.parse(deadline);
  return receipt;
 }finally{lock.releaseLock();}
}
// QT3.5: read-only projection of the existing A22 source. No parallel store.
function hvaA43AdminList_(ctx){
 var isBGH=/(^| )(hieu truong|pho hieu truong|hieu pho|ban giam hieu|bgh|ht|pht)( |$)/.test(hvaA43Roles_(ctx.actor.roles));
 if(!isBGH)throw Error('QT3.5 chỉ dành cho BGH; TTCM tra cứu tại hộp tiếp nhận theo quyền.');
 var sh=SpreadsheetApp.openById('1EfgyLEwFFthxT2VdgolnGOu7-xtTrsw9dA-B4f4vWvk').getSheetByName('NVS_HO_SO_A22');
 if(!sh)throw Error('Không tìm thấy kho A22. Không tự tạo sheet.');
 var header=['RecordId','RequestId','Code','Title','Owner','OwnerName','Team','CreatedAt','Status','BGH','CC_TTCM','PayloadJson','UpdatedAt'];
 if(sh.getRange(1,1,1,13).getDisplayValues()[0].join('|')!==header.join('|'))throw Error('Sai cấu trúc kho A22.');
 var rows=sh.getLastRow()>1?sh.getRange(2,1,sh.getLastRow()-1,13).getDisplayValues():[],u=ctx.actor.username,records=[],warnings=[];
 var has=function(v){return String(v||'').toLowerCase().split(',').map(function(x){return x.trim();}).includes(u);};
 rows.forEach(function(r){
  if(r[2]!=='A.4.3'||!(hvaA43Key_(r[4])===u||has(r[9])||has(r[10])))return;
  try{
   var f=JSON.parse(r[11]);if(f.code!=='A.4.3')throw Error('Sai mã nghiệp vụ');
   var authors=[],links=[],seen=new Set(),seenLinks=new Set(),other='';
   String(f.result||'').split(/\r?\n/).forEach(function(line){
    var a=/^Tác giả (\d+): (.*?) \| (.*?) \| (.+)$/.exec(line);
    if(a){var key=hvaA43Key_(a[4]);if(seen.has(key))throw Error('Trùng tác giả');seen.add(key);authors.push({order:Number(a[1]),name:a[2],team:a[3]});return;}
    var l=/^Tài liệu (\d+) \[([^\]]+)\]: (https:\/\/\S+)$/.exec(line);
    if(l){var k=hvaA43LinkKey_(l[3]);if(!k||seenLinks.has(k))throw Error('Liên kết không hợp lệ hoặc trùng');seenLinks.add(k);links.push({order:Number(l[1]),url:l[3]});return;}
    if(line.indexOf('Loại sản phẩm cụ thể: ')===0)other=line.slice('Loại sản phẩm cụ thể: '.length);
   });
   if(!links.length&&hvaA43LinkKey_(f.evidence))links.push({order:1,url:f.evidence});
   if(!authors.length)warnings.push({recordId:r[0],message:'Hồ sơ cũ chưa kê khai tác giả riêng; không suy đoán từ người nộp.'});
   if(!links.length)warnings.push({recordId:r[0],message:'Chưa có liên kết hợp lệ.'});
   records.push({recordId:r[0],title:f.title||r[3],owner:r[5],team:r[6],schoolYear:f.schoolYear||'',type:f.extras&&f.extras.loaiHoatDong||'',other:other,authors:authors.sort(function(a,b){return a.order-b.order;}),links:links.sort(function(a,b){return a.order-b.order;}),createdAt:r[7],status:r[8],recipientMode:r[10]?'BGH và đồng nhận':'BGH',note:f.content||''});
  }catch(e){warnings.push({recordId:r[0],message:String(e.message||e)});}
 });
 records.sort(function(a,b){return b.createdAt.localeCompare(a.createdAt);});
 return {ok:true,success:true,version:'A43-QT-1',viewer:ctx.actor.name,records:records,warnings:warnings,teams:Array.from(new Set(Array.from(ctx.people.values()).map(function(p){return p.team;}))).sort(function(a,b){return a.localeCompare(b,'vi');}),scope:'Chỉ hồ sơ có quyền đọc theo kho A22',readOnly:true};
}
function hvaA43Route_(action,p){
 var started=Date.now();
 try{
  var ctx=hvaA43Session_(p);
  if(action==='nvsA43AdminList')return nvsResp_(hvaA43AdminList_(ctx));
  if(action==='nvsA43Personnel'){
   if(typeof nvsA22Validate_!=='function'||typeof nvsA22Sheet_!=='function')throw Error('Thiếu hàm kiểm tra/kho A22 hiện hành.');
   var t=hvaA43Targets_(ctx,'BGH');
   return nvsResp_({ok:true,success:true,version:'A43-1',recipientSelection:true,canCC:t.canCC,actor:hvaA43PublicPerson_(ctx.actor),people:Array.from(ctx.people.values()).map(hvaA43PublicPerson_)});
  }
  if(action!=='nvsA43Submit')throw Error('Action A43 không hợp lệ.');
  var mode=hvaA43Text_(p&&p.document&&p.document.recipientMode),targets=hvaA43Targets_(ctx,mode),b=hvaA43Build_(p,ctx);
  return nvsResp_(hvaA43Write_(p,ctx,b,targets,started));
 }catch(e){return nvsResp_({ok:false,success:false,message:String(e&&e.message||e)});}
}
