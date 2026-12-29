/* Read-only BD monitoring; official delivery continues through Trung tâm Phát hành. */
(function(){
 'use strict';const root=document.getElementById('bdRemindPanel');if(!root)return;
 const API='https://script.google.com/macros/s/AKfycbzZBemNxnkqhIT2iz0CdtdFJqhlOu8LgZMzmnNjMxSGZRrz-ULuvEZb7MbKoufelWNY/exec';
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let course,people=[],actor;
 async function call(op,data={}){const auth=HVAPersonnel.ensureAuth();const res=await auth.postJson(API,{action:'bdHocVuSoR1',op,...data},{signal:AbortSignal.timeout(30000),cache:'no-store'});const x=await res.json();if(x.module!=='bdHocVuSoR1'||!x.ok)throw Error(x.message||'BD chưa kết nối');return x.data}
 function status(msg){root.querySelector('[data-status]').textContent=msg}
 async function load(courseId){status('Đang tải…');root.querySelector('[data-list]').innerHTML='';try{const x=await call('reminders',{courseId});course=x.course;people=x.people.filter(p=>p.declared<p.total&&p.username);const waiting=x.people.filter(p=>p.declared===p.total&&p.verified<p.total).length;root.querySelector('[data-list]').innerHTML='<p><b>'+people.length+' người chưa khai đủ · '+waiting+' người khai đủ, chờ xác nhận</b></p>'+people.map(p=>'<label style="display:flex;gap:8px;align-items:center;margin:5px 0"><input type="checkbox" data-user="'+esc(p.username)+'" style="width:18px;height:18px"> <span>'+esc(p.name)+' · '+esc(p.team)+' · '+p.declared+'/'+p.total+'</span></label>').join('');status('Chỉ dữ liệu chưa khai đủ được chọn nhắc; khai đủ chờ xác nhận không bị coi là chưa học.');}catch(e){status(e.message)}}
 root.querySelector('[data-load]').onclick=async()=>{try{const x=await call('bootstrap');if(!x.actor.bgh)throw Error('Chỉ BGH.');actor=x.actor;const o=root.querySelector('select');o.innerHTML=x.courses.filter(c=>c.active&&c.group==='STAFF').map(c=>'<option value="'+esc(c.id)+'">'+esc(c.id+' · '+c.title)+'</option>').join('');const id=new URLSearchParams(location.search).get('bdCourse');if(id&&[...o.options].some(x=>x.value===id))o.value=id;await load(o.value)}catch(e){status(e.message)}};
 root.querySelector('select').onchange=e=>load(e.target.value);
 root.querySelector('[data-draft]').onclick=()=>{
  const keys=new Set([...root.querySelectorAll('[data-user]:checked')].map(x=>x.dataset.user)),recipients=people.filter(p=>keys.has(p.username));if(!actor?.bgh||!course||!recipients.length)return status('Chọn người cần nhắc.');
  if(!confirm('Chuyển dự thảo nhắc nhở '+recipients.length+' người tới Trung tâm Phát hành? Chưa gửi chính thức.'))return;
  const id='NN-BD-'+crypto.randomUUID(),deadline=course.deadline,content='Đề nghị Thầy/Cô rà soát kết quả '+course.id+' trên nền tảng Bình dân học vụ số và cập nhật các chuyên đề đã hoàn thành vào HVA-EDOS. '+(deadline?'Hạn hoàn thành theo kế hoạch: '+deadline.split('-').reverse().join('/')+'.':'');
  const doc={moduleSource:'NhacNhoCongVu',docId:id,title:'Nhắc cập nhật Bình dân học vụ số – '+course.id,type:'NHẮC NHỞ CÔNG VỤ',version:'v1',author:actor.name,createdAt:new Date().toISOString(),data:{noiDung:content,scenarioCode:'BD_PROGRESS',scenarioCodes:['BD_PROGRESS'],level:'normal',deadline:deadline||'',requestId:id},recipients:recipients.map(p=>({username:p.username,hoTen:p.name,to:p.team,chucVu:p.job,deliveryRole:'TO'})),workflow:[{id:'CONFIRM_READ'}]};
  try{localStorage.setItem('TTDHS_CURRENT_DOC',JSON.stringify(doc));const saved=JSON.parse(localStorage.getItem('TTDHS_CURRENT_DOC')||'null');if(saved?.docId!==id||saved.recipients.length!==recipients.length)throw Error('Không lưu được dự thảo');location.href='./TTPhatHanh.html'}catch(e){status(e.message)}
 };
 if(new URLSearchParams(location.search).has('bdCourse'))root.querySelector('[data-load]').click();
})();
