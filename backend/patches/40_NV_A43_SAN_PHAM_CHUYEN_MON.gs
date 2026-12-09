/**
 * HVA-EDOS V5 | A.4.3 - Nop san pham chuyen mon.
 * Router doPost BEFORE A22 default: if (['nvsA43Personnel','nvsA43Submit'].includes(action)) return hvaA43Route_(action,payload);
 * Uses existing nvsActor_, nvsGetPeople_, nvsA22Route_. No new sheet, no doPost replacement.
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
  map.set(username,{username:username,name:name,team:team});
 });
 if(!map.size)throw Error('Danh mục nhân sự EDOS rỗng.');return map;
}
function hvaA43Session_(p){
 var a=nvsActor_(p||{}),u=hvaA43Key_(a&&a.username);
 if(!u)throw Error('Phiên EDOS hết hạn hoặc chưa hợp lệ.');
 var people=hvaA43People_(),actor=people.get(u);
 if(!actor)throw Error('Không xác định được người nộp trong nguồn nhân sự.');
 return {actor:actor,people:people};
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
function hvaA43JsonData_(x){return x&&typeof x.getContent==='function'?JSON.parse(x.getContent()):typeof x==='string'?JSON.parse(x):x;}
function hvaA43Route_(action,p){
 try{
  var ctx=hvaA43Session_(p);
  if(action==='nvsA43Personnel')return nvsResp_({ok:true,success:true,version:'A43-1',actor:ctx.actor,people:Array.from(ctx.people.values())});
  if(action!=='nvsA43Submit')throw Error('Action A43 không hợp lệ.');
  var b=hvaA43Build_(p,ctx),raw=nvsA22Route_('nvsA22Submit',b.payload),r=hvaA43JsonData_(raw);
  if(!r||!(r.ok===true||r.success===true)||!r.recordId||!r.bghCount||!r.ccCount)return raw;
  // A22 is the only writer and the owner of idempotence, recipients and notices.
  // Verify the accepted record through the same authenticated read route.
  var detail=hvaA43JsonData_(nvsA22Route_('nvsA22Get',Object.assign({},p,{action:'nvsA22Get',recordId:r.recordId})));
  if(!detail||!(detail.ok===true||detail.success===true)||detail.code!=='A.4.3'||!detail.form||hvaA43Text_(detail.form.result)!==b.result){
   return nvsResp_({ok:false,success:false,recordId:r.recordId,message:'A22 đã trả mã hồ sơ nhưng chưa đối chiếu đủ tác giả và tài liệu. Kiểm tra hồ sơ, không tạo yêu cầu mới.'});
  }
  r.a43Verified=true;r.authorCount=b.authors.length;r.linkCount=b.links.length;return nvsResp_(r);
 }catch(e){return nvsResp_({ok:false,success:false,message:String(e&&e.message||e)});}
}
