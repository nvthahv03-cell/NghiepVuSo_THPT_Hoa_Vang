(()=>{
'use strict';
const $=id=>document.getElementById(id);
const endpoint='https://script.google.com/macros/s/AKfycbzZBemNxnkqhIT2iz0CdtdFJqhlOu8LgZMzmnNjMxSGZRrz-ULuvEZb7MbKoufelWNY/exec';
const add=(host,tag,content='',cls='')=>{const n=document.createElement(tag);n.textContent=content;n.className=cls;host.append(n);return n};
const box=(host,tag='div',cls='')=>add(host,tag,'',cls);
const para=(host,t,c)=>add(host,'p',t,c||'');
const button=(h,t,fn,c='')=>{const b=add(h,'button',t,c);b.type='button';b.onclick=fn;return b};
const states={OPEN:'Chưa báo cáo',MOVE_WAIT:'Chờ duyệt đổi ca',DIFF_WAIT:'Chờ xác nhận thực tế',ABSENT:'Cần đề nghị kiểm tra bù',MAKEUP_WAIT:'Chờ duyệt kiểm tra bù',MAKEUP_OK:'Đã duyệt bù • Chờ kết quả',DONE:'Đã hoàn thành',DRAFT:'Bản nháp',SENT:'Đã gửi',RETURNED:'Yêu cầu bổ sung'};
const day=v=>v?.slice(0,10).split('-').reverse().join('/')||'';
const when=v=>day(v)+' '+v.slice(11,16);
const time=t=>day(t.date)+' • '+t.session+' • Tiết '+t.start+'–'+t.end+(t.fromTime?' • '+t.fromTime+'–'+t.toTime:'')+(t.room?' • '+t.room:'');
const ca=i=>'Ca '+String(i).padStart(2,'0');
const slotName=o=>[o.className,o.subject,time(o)].join(' • ');
const status=(t,c='')=>{$('status').textContent=t;$('status').className=c};
const work=$('work');
let ctx=null,auth='',tab='class',busy=false,dirty=false,selected='',shift=1,last='',request='',ack='',filter='all';
function session(){
 for(const key of ['localStorage','sessionStorage'])try{
  const st=window[key],v=st.getItem('hvaSessionExpiresAt'),n=Number(v),exp=n?(n<1e12?n*1000:n):Date.parse(v);
  if(exp>Date.now()&&st.getItem('hvaSessionToken'))return st.getItem('hvaSessionToken');
 }catch{}
 return '';
}
function discard(){if(busy||dirty&&!confirm('Nội dung chưa lưu sẽ mất. Tiếp tục?'))return false;dirty=false;return true}
function reset(){ctx=null;auth='';dirty=false;work.replaceChildren();$('config').replaceChildren();$('event').replaceChildren();$('event').disabled=true}
async function api(body,t){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),50000);
 try{
  const r=await fetch(endpoint,{method:'POST',credentials:'omit',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({...body,sessionToken:t}),signal:ctrl.signal});
  if(!r.ok)throw Error();
  const v=await r.json();
  if(session()!==t)throw Error();
  if(v.version!=='A33-1'||v.success!==true)throw Object.assign(Error(),{notice:v.message});
  return v;
 }finally{clearTimeout(timer)}
}
function wait(on){busy=on;document.querySelector('main').inert=on}
function explain(){
 para(work,tab==='class'?'Chọn ca KT01 đã được BGH duyệt. Đề nghị đổi ca trước khi thực hiện. Nếu đã kiểm tra khác lịch, báo đúng thời gian thực tế để BGH xác nhận.':'Thư ký được BGH phân công theo đợt lập báo cáo riêng cho từng ca. Các ca chưa báo cáo không được tính là không có vi phạm.','info')
}
async function load(event=''){
 wait(true);reset();status('Đang lấy dữ liệu…');
 const t=session();
 try{
  if(!t)throw Object.assign(Error(),{notice:'Đăng nhập EDOS để xem dữ liệu theo phân quyền.'});
  const d=await api({action:'nvsA33Read',event},t);
  if(!Array.isArray(d.slots)||!Array.isArray(d.events))throw Error();
  ctx=d;auth=t;
  for(const e of d.events)$('event').add(new Option(e.name,e.id));
  $('event').value=d.event;$('event').disabled=!d.events.length;
  status((ack?ack+' • ':'')+d.name+(d.cfg?' • Hạn báo cáo '+when(d.cfg.due)+(d.now>d.cfg.due?' • Đã quá hạn, hệ thống ghi nhận thời điểm thực tế.':''):' • Chưa có đợt báo cáo.'),d.cfg&&d.now>d.cfg.due?'warn':'ok');
  ack='';render();
 }catch(e){reset();status((ack?ack+' • ':'')+(e.notice||'Chưa kết nối được phân hệ A.3.3. Kiểm tra phiên EDOS và bản triển khai máy chủ.'),'warn');explain()}
 finally{wait(false)}
}
async function write(op,data,extra={},title='Xác nhận gửi',host=work){
 if(busy||!ctx)return;
 if(auth!==session()){reset();status('Phiên đã thay đổi. Đăng nhập và tải lại.','warn');return}
 if(!confirm(title+'?'))return;
 const msg=para(host,'Đang ghi nhận…','info');
 const body={action:'nvsA33Write',event:ctx.event,configRev:ctx.cfg?.rev||'',op,data,...extra};
 const fingerprint=JSON.stringify(body);
 if(last!==fingerprint){last=fingerprint;request='A33-'+crypto.randomUUID()}
 wait(true);
 try{
  const r=await api({...body,request},auth);
  if(!r.rev)throw Error();
  last='';dirty=false;ack='Đã ghi nhận • '+r.rev;
  await load(r.event);$('status').scrollIntoView({block:'center'});
 }catch(e){
  msg.textContent=e.notice||'Chưa xác nhận máy chủ đã lưu. Giữ nội dung để thử lại cùng mã hoặc tải lại để kiểm tra.';msg.className='warn';
  if(session()!==auth){reset();status('Phiên đã thay đổi, vui lòng đăng nhập lại.','warn')}
 }finally{wait(false)}
}
function form(host){
 const f=box(host,'form'),g=box(f,'div','grid'),buttons=box(f,'div','actions'),fields={};
 f.oninput=()=>{dirty=true};
 function field(key,label,type='text',v='',required=true){
  const l=add(g,'label',label,type==='textarea'||type==='url'?'wide':'');if(required)add(l,'b',' *');
  const input=box(l,Array.isArray(type)?'select':type==='textarea'?'textarea':'input');
  input.name=key;input.required=required;
  if(Array.isArray(type)){input.add(new Option('Chọn…',''));for(const o of type)input.add(new Option(...(Array.isArray(o)?o:[o,o])))}
  else if(type!=='textarea')input.type=type;
  if(type==='number'){input.min='0';input.step='1';input.max='10000'}
  if(type==='url')input.placeholder='Liên kết Drive giới hạn quyền xem';
  input.value=v??'';fields[key]=input;return input;
 }
 function read(){return Object.fromEntries(Object.entries(fields).map(([k,x])=>[k,x.type==='number'?x.valueAsNumber:x.value.trim()]))}
 function submit(label,fn){const b=add(buttons,'button',label,'primary');b.type='submit';f.onsubmit=e=>{e.preventDefault();fn(read(),f)}}
 return {f,g,field,submit,read,buttons};
}
function setup(){
 const host=$('config');host.replaceChildren();if(!ctx.boss)return;
 const d=box(host,'details');d.open=!ctx.cfg;add(d,'summary','BGH · Thiết lập đợt, thời hạn và thư ký');
 const c=ctx.cfg||{},f=form(d);
 f.field('name','Tên đợt kiểm tra','text',c.name);
 const from=f.field('from','Lịch KT01 từ ngày','date',c.from),to=f.field('to','Đến ngày','date',c.to);
 from.readOnly=to.readOnly=!!ctx.cfg;
 f.field('due','Hạn chốt theo giờ Việt Nam','datetime-local',c.due);
 f.field('secretary','Thư ký Ban coi kiểm tra',ctx.people.map(a=>[a.name+' · '+a.username,a.username]),c.secretary,false);
 f.submit(ctx.cfg?'Cập nhật đợt':'Mở đợt',(data,h)=>write(ctx.cfg?'CONFIG':'CREATE',data,{rev:c.rev||''},'Lưu thời hạn và quyền thư ký của đợt này',h));
 if(ctx.cfg)button(f.buttons,'Tạo đợt mới',()=>{if(discard()){ctx.cfg=null;work.replaceChildren();setup();para(work,'Đang tạo đợt mới. Chọn Tải lại để quay về đợt hiện tại.','info')}});
 para(d,'Chỉ tài khoản thư ký được chọn và BGH xem báo cáo tập trung. Để trống nếu chưa phân công. Khoảng ngày lấy từ lịch KT01, không phải hạn nộp đề.','muted')
}
function slotFields(f,t){
 f.field('date','Ngày kiểm tra','date',t.date);
 f.field('session','Buổi',['Sáng','Chiều'],t.session);
 f.field('start','Từ tiết','number',t.start).max='5';
 f.field('end','Đến tiết','number',t.end).max='5';
 f.field('fromTime','Giờ bắt đầu nếu đã xác định','time',t.fromTime||'',false);
 f.field('toTime','Giờ kết thúc','time',t.toTime||'',false);
 f.field('room','Phòng / địa điểm','text',t.room||'',false);
}
function details(h,t){const d=box(h,'details');add(d,'summary',t);return d}
function proposed(h,t){
 para(h,[time(t),t.reason,t.ids?.length?'Học sinh • '+t.ids.join(', '):'',t.format?'Hình thức • '+t.format:'',t.paper?'Phương án đề • '+t.paper:''].filter(Boolean).join('\n'),'info')
}
function report(slot,h){
 const o=slot.origin,s=slot.record||{status:'OPEN',rounds:[],moves:[]},t=s.moved||o,mine=o.username===ctx.username;
 const args={id:o.id,origin:o,rev:s.rev||''};
 const send=(op,data,title,host)=>write(op,data,args,title,host);
 add(h,'h3',o.teacher+' • '+o.className+' • '+o.subject);
 para(h,'Lịch KT01 gốc • '+time(o)+' • '+(o.assessment||'')+'\n'+(slot.closed?'Đã chốt':states[s.status])+(s.late?' • Ghi nhận muộn':''),'info');
 if(slot.changed){para(h,'Lịch KT01 đã thay đổi. BGH cần đối chiếu trước khi chốt.','warn');return}
 for(const m of s.moves)para(h,'Đổi ca đã duyệt • '+time(m)+' • '+m.reason,'ok');
 if(s.comment)para(h,'Ý kiến BGH • '+s.comment,'warn');
 if(s.report){
  const a=s.report;
  para(h,'Thực tế • '+time(a.actual)+'\nCó mặt '+(a.total-a.absent)+'/'+a.total+' • Vắng '+a.absent+'\n'+[a.reason,a.note].filter(Boolean).join('\n'));
  if(s.remaining.length)para(h,'Còn chờ kiểm tra bù • '+s.remaining.join(', '),'warn');
 }
 for(const [j,r] of s.rounds.entries()){
  const d=details(h,'Lần bù '+(j+1)+' • '+r.done.length+' học sinh đã kiểm tra');
  proposed(d,r.plan);para(d,r.done.join(', ')+'\n'+r.note);
  if(r.evidence){const a=add(d,'a','Mở đề đã sử dụng');a.href=r.evidence;a.target='_blank';a.rel='noopener noreferrer'}
 }
 if(slot.closed){para(h,'Chốt lúc '+new Date(slot.closedAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})+(slot.late?' • Sau hạn':' • Đúng hạn'),slot.late?'warn':'ok');return}
 if(s.status.endsWith('_WAIT')){
  if(s.status!=='DIFF_WAIT')proposed(h,s.plan);
  if(ctx.boss&&!mine){
   const f=form(h);f.field('comment','Ý kiến BGH (bắt buộc khi trả lại)','textarea','',false);
   const title=s.status==='DIFF_WAIT'?'Xác nhận báo cáo thực tế':'Duyệt đề nghị';
   f.submit(title,(data,d)=>send('APPROVE',data,title,d));
   button(f.buttons,'Trả lại bổ sung',()=>send('RETURN',f.read(),'Trả lại giáo viên bổ sung',f.f));
  }
  return;
 }
 if(s.status==='MAKEUP_OK')proposed(h,s.plan);
 if(!mine)return;
 if(s.status==='OPEN'){
  const d=details(h,'Báo cáo thực hiện tại lớp');d.open=true;
  para(d,'Chỉ nhập mã học sinh hoặc số báo danh. Nếu có học sinh vắng, sau khi gửi báo cáo thầy cô sẽ thấy mục đề nghị lịch bù.','muted');
  const f=form(d);
  const kind=f.field('kind','Tình hình thực hiện',[['Đúng lịch đã duyệt','REPORT'],['Đã kiểm tra khác lịch','DIFF']],'REPORT');
  f.field('total','Sĩ số dự kiến','number');f.field('absent','Số học sinh vắng','number',0);
  f.field('missing','Mã HS hoặc SBD vắng, mỗi dòng một mã','textarea','',false);
  f.field('note','Sự việc, xử lý và ghi chú','textarea','',false);
  slotFields(f,t);f.field('reason','Lý do khác lịch','textarea');
  const sync=()=>{for(const k of ['date','session','start','end','fromTime','toTime','room','reason']){const el=f.f.elements[k];el.disabled=el.parentElement.hidden=kind.value!=='DIFF'}};
  kind.onchange=sync;sync();
  f.submit('Gửi báo cáo',(v,d)=>send(v.kind,v,'Gửi báo cáo thực tế của ca này',d));
  if(t.date>=ctx.now.slice(0,10)){
   const a=details(h,'Xin đổi ca chưa thực hiện'),g=form(a);slotFields(g,t);g.field('reason','Lý do xin đổi','textarea');
   g.submit('Gửi BGH duyệt đổi ca',(v,d)=>send('MOVE',v,'Đề nghị BGH đổi ca, giữ nguyên lịch KT01 gốc',d))
  }
 }else if(s.status==='ABSENT'){
  add(h,'h3','Đề nghị kiểm tra bù cho học sinh còn vắng');
  const f=form(h);slotFields(f,{room:t.room});
  f.field('format','Hình thức kiểm tra','text',o.assessment);
  f.field('paper','Phương án đề, mã đề hoặc nguồn đề');
  f.field('reason','Lý do và đề nghị tổ chức','textarea');
  f.submit('Gửi BGH duyệt lịch bù',(v,d)=>send('MAKEUP',v,'Gửi lịch bù cho BGH duyệt',d))
 }else if(s.status==='MAKEUP_OK'){
  add(h,'h3','Kết quả kiểm tra bù • Đánh dấu học sinh đã tham dự');
  const f=form(h),checks=s.remaining.map(id=>{const l=box(f.g,'label'),c=box(l,'input');c.type='checkbox';l.append(' '+id);return [c,id]});
  f.field('evidence','Liên kết đề đã dùng (bắt buộc nếu có HS dự)','url','',false);
  f.field('note','Ghi chú, lý do còn vắng nếu có','textarea','',false);
  f.submit('Nộp kết quả và đề kiểm tra bù',(v,d)=>send('RESULT',{...v,done:checks.filter(([c])=>c.checked).map(([,id])=>id)},'Ghi nhận kết quả kiểm tra bù',d))
 }
}
function classes(){
 const all=ctx.slots,own=all.filter(x=>x.origin.username===ctx.username),pending=all.filter(x=>x.record?.status.endsWith('_WAIT'));
 const h=box(work,'section');add(h,'h2',ctx.boss?'BGH · Theo dõi và duyệt báo cáo':'Các ca kiểm tra của tôi');
 para(h,all.length+' ca KT01 đã duyệt • '+pending.length+' chờ BGH • '+all.filter(x=>x.closed).length+' đã chốt');
 if(!all.length){para(h,'Không có lịch KT01 đã duyệt thuộc phạm vi của tài khoản trong đợt này.');return}
 if(ctx.boss){
  const roll=details(h,'Tiến độ chốt của giáo viên theo lịch KT01');
  const teachers=new Map();
  for(const r of all){
   const id=r.origin.username;
   if(!teachers.has(id))teachers.set(id,[]);
   teachers.get(id).push(r);
  }
  const sheet=box(box(roll,'div','scroll'),'table'),hdr=box(sheet,'tr');
  for(const v of ['Giáo viên','Hoàn thành','Chờ bù (lượt)','Chốt cá nhân'])add(hdr,'th',v);
  for(const list of teachers.values()){
   const tr=box(sheet,'tr');
   for(const v of [list[0].origin.teacher,list.filter(x=>!x.changed&&x.record?.status==='DONE').length+'/'+list.length,list.reduce((n,x)=>n+(x.record?.remaining?.length||0),0),list.every(x=>x.closed)?(list.some(x=>x.late)?'Sau hạn':'Đúng hạn'):'Chưa chốt'])add(tr,'td',v);
  }
  const tools=box(h,'div','actions');
  for(const [k,l] of [['all','Tất cả'],['pending','Chờ duyệt'],['unfinished','Chưa chốt'],['own','Của tôi']])button(tools,l,()=>{if(discard()){filter=k;selected='';render()}},filter===k?'primary':'');
 }
 const rows=filter==='pending'?pending:filter==='unfinished'?all.filter(x=>!x.closed):filter==='own'?own:all;
 if(rows.length){
  const label=add(h,'label','Chọn ca kiểm tra'),s=box(label,'select');
  for(const r of rows)s.add(new Option((r.closed?'Đã chốt':states[r.record?.status||'OPEN'])+' • '+slotName(r.origin)+(ctx.boss?' • '+r.origin.teacher:''),r.origin.id));
  if(rows.some(x=>x.origin.id===selected))s.value=selected;selected=s.value;
  s.onchange=()=>{if(!discard()){s.value=selected;return}selected=s.value;render()};
  report(rows.find(x=>x.origin.id===selected),box(work,'section'));
 }else para(h,'Không có ca phù hợp bộ lọc.');
 if(own.length){
  const f=box(work,'section');add(f,'h3','Chốt công tác kiểm tra tại lớp của cá nhân');
  para(f,ctx.closed?'Đã chốt toàn bộ ca của thầy/cô.':own.filter(x=>x.record?.status==='DONE'&&!x.changed).length+'/'+own.length+' ca đã hoàn thành. Chỉ chốt khi hết việc chờ duyệt và không còn học sinh chờ bù.');
  if(!ctx.closed)button(f,'Chốt '+own.length+' ca của tôi',()=>write('FINISH',{ids:own.map(x=>x.record.rev)},{rev:ctx.finalRev},'Chốt toàn bộ ca của cá nhân trong đợt này',f),'primary').disabled=!ctx.canFinish;
 }
}
function central(){
 if(!ctx.boss&&!ctx.secretary){para(work,'Chỉ thư ký được phân công trong đợt này và BGH được xem báo cáo tập trung.','info');return}
 const h=box(work,'section'),sent=ctx.sessions.filter(x=>x?.status==='SENT'),sum=k=>sent.reduce((a,x)=>a+x[k],0);
 add(h,'h2','Ban coi kiểm tra • '+sent.length+'/6 ca đã gửi');
 para(h,'Tổng theo lượt của các ca đã gửi • Vắng '+sum('absent')+' • HS vi phạm '+sum('student')+' • GV vi phạm '+sum('staff'));
 const cards=box(h,'div','cards');
 ctx.sessions.forEach((x,j)=>{
  const b=button(cards,ca(j+1),()=>{if(discard()){shift=j+1;render()}});
  add(b,'small',x?states[x.status]:'Chưa báo cáo');b.setAttribute('aria-pressed',shift===j+1);
 });
 const tbl=box(box(h,'div','scroll'),'table'),tr=box(tbl,'tr');
 for(const l of ['Ca','Môn / khối','Dự kiến','Có mặt','Vắng','HS vi phạm','GV vi phạm'])add(tr,'th',l);
 ctx.sessions.forEach((r,i)=>{const row=box(tbl,'tr');for(const v of [ca(i+1),...(r?.status==='SENT'?[r.subject,r.total,r.total-r.absent,r.absent,r.student,r.staff]:['—','—','—','—','—','—'])])add(row,'td',v)});
 button(box(h,'div','actions'),'In tổng hợp và ca đang chọn',()=>window.print());
 const d=box(work,'section'),r=ctx.sessions[shift-1]||{},extra={ca:shift,rev:r.rev||''};
 add(d,'h2',ca(shift)+' • '+(states[r.status]||'Chưa báo cáo'));
 if(r.rev)para(d,'Người cập nhật • '+r.by+' • '+new Date(r.at).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})+(r.late?' • Sau hạn':''),'muted');
 if(r.comment)para(d,r.comment,'warn');
 if(r.status==='SENT'||!ctx.secretary){
  if(!r.rev){para(d,'Thư ký chưa lập báo cáo cho ca này.');return}
  para(d,day(r.date)+' • '+r.time+' • '+r.subject);
  for(const [k,t] of [['missing','HS vắng'],['studentNote','HS vi phạm'],['staffNote','GV vi phạm'],['handling','Xử lý, sự việc khác']])para(d,t+' • '+(r[k]||'Không ghi nhận'));
  if(r.minutes){const a=add(d,'a','Mở biên bản');a.href=r.minutes;a.target='_blank';a.rel='noopener noreferrer'}
  if(ctx.boss&&r.status==='SENT'){
   const f=form(details(d,'Trả lại để bổ sung'));f.field('comment','Nội dung cần bổ sung','textarea');
   f.submit('Trả lại thư ký',(v,h)=>write('REOPEN_CA',v,extra,'Trả lại báo cáo '+ca(shift),h))
  }
  return;
 }
 para(d,'Ghi số 0 nếu không phát sinh. Chỉ ghi mã HS, SBD, mã giáo viên, phòng và sự việc cần thiết. Giới hạn quyền xem biên bản.','info');
 const f=form(d);
 for(const [k,label,type,required] of [['date','Ngày kiểm tra','date',true],['time','Giờ bắt đầu','time',true],['subject','Môn / khối','text',true],['total','Số HS dự kiến','number',true],['absent','Số HS vắng','number',true],['student','Số HS vi phạm','number',true],['staff','Số GV vi phạm','number',true],['missing','Mã HS vắng, phòng và lý do','textarea'],['studentNote','Vi phạm của HS và biên bản','textarea'],['staffNote','Vi phạm của GV và biên bản','textarea'],['handling','Hướng xử lý và sự việc khác','textarea'],['minutes','Liên kết biên bản','url']])f.field(k,label,type,r[k]??'',!!required);
 const sync=()=>{for(const [k,qty] of [['missing','absent'],['studentNote','student'],['staffNote','staff']])f.f.elements[k].required=+f.f.elements[qty].value>0;f.f.elements.handling.required=+f.f.elements.staff.value>0||+f.f.elements.student.value>0};
 f.f.addEventListener('input',sync);sync();
 f.submit('Gửi báo cáo '+ca(shift),(v,h)=>write('SESSION',v,extra,'Gửi báo cáo '+ca(shift)+' cho BGH',h));
 button(f.buttons,'Lưu nháp ca',()=>{if(f.f.reportValidity())write('SESSION',{...f.read(),draft:true},extra,'Lưu bản nháp của thư ký',f.f)});
}
function render(){
 work.replaceChildren();$('classTab').setAttribute('aria-pressed',tab==='class');$('centralTab').setAttribute('aria-pressed',tab==='central');
 if(!ctx){explain();return}
 setup();if(!ctx.cfg){para(work,'BGH cần thiết lập đợt và hạn báo cáo để mở dữ liệu.','info');return}
 add(work,'h2',ctx.cfg.name+' • '+day(ctx.cfg.from)+' – '+day(ctx.cfg.to));
 if(tab==='class')classes();else central();
}
$('event').onchange=()=>{if(!discard()){$('event').value=ctx.event;return}selected='';filter='all';shift=1;void load($('event').value)};
$('reload').onclick=()=>{if(discard())void load(ctx?.event)};
for(const k of ['class','central'])$(k+'Tab').onclick=()=>{if(discard()){tab=k;render()}};
window.addEventListener('beforeunload',e=>{if(dirty||busy){e.preventDefault();e.returnValue=''}});
window.addEventListener('pageshow',e=>{if(e.persisted)void load()});
window.addEventListener('storage',()=>{if(ctx&&session()!==auth){reset();status('Phiên đã thay đổi. Vui lòng tải lại.','warn')}});
void load();
})();
