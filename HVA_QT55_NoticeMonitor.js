(function(){'use strict';
const $=id=>document.getElementById(id),root=$('qt55Monitor');if(!root)return;
const API='https://script.google.com/macros/s/AKfycbzZBemNxnkqhIT2iz0CdtdFJqhlOu8LgZMzmnNjMxSGZRrz-ULuvEZb7MbKoufelWNY/exec';
let items=[],detail=null,filter='ALL',epoch=0,controller=null;
function fold(v){return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').toLowerCase().trim()}
function auth(){return window.HVAPersonnel?.ensureAuth?.();}
function token(){try{const a=auth();if(!a?.getSessionState?.().validLocal)return '';return String(a.withAuthBody({}).sessionToken||'')}catch(_){return ''}}
function connection(state,label){const node=$('qt55Connection');if(!node)return;node.dataset.state=state;$('qt55ConnectionLabel').textContent=label;node.title=state==='online'?'QT55 đã phản hồi hợp lệ từ máy chủ':label;}
function el(tag,value){const n=document.createElement(tag);if(value!=null)n.textContent=String(value);return n}
function clear(){detail=null;$('qt55Detail').hidden=true;$('qt55People').replaceChildren();$('qt55Remind').disabled=true;}
function status(msg){$('qt55Status').textContent=msg}
function begin(){if(controller)controller.abort();controller=new AbortController();return {seq:++epoch,ctl:controller}}
async function api(action,props,signal){
 if(navigator.onLine===false){connection('offline','Ngoại tuyến');throw Error('Thiết bị đang mất kết nối mạng.');}
 const sessionToken=token(),a=auth();if(!window.HVA_QUANTRI_ACCESS?.viewer()||!sessionToken||!a?.postJson){connection('offline','Chưa xác thực');throw Error('Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại EDOS.');}
 connection('checking','Đang kết nối');
 try{
  const r=await a.postJson(API,{action,...props},{signal,cache:'no-store'});
  if(!r.ok)throw Error('Máy chủ trả HTTP '+r.status+'.');
  const d=await r.json();
  if(token()!==sessionToken||!window.HVA_QUANTRI_ACCESS?.viewer())throw Error('Phiên đã thay đổi.');
  if(d?.success!==true||d.version!=='QT55-R1')throw Error(String(d?.message||'Backend chưa trả đúng phiên bản QT55-R1.'));
  return d;
 }catch(e){if(!signal.aborted)connection('offline','Chưa kết nối');throw e;}
}
function valid(v){return v&&typeof v.id==='string'&&[v.total,v.read,v.unread,v.unknown].every(n=>Number.isInteger(n)&&n>=0)&&v.total===v.read+v.unread+v.unknown}
function selectOptions(){const prior=$('qt55Publish').value,q=fold($('qt55Search').value),matched=items.filter(x=>fold([x.title,x.publishedAt,x.id].join(' ')).includes(q));const sel=$('qt55Publish');sel.replaceChildren();const first=el('option','Chọn văn bản / thông báo ('+matched.length+')');first.value='';sel.append(first);for(const x of matched){const o=el('option',x.title+' · '+x.publishedAt+' · '+x.read+'/'+x.total+' đã xem');o.value=x.id;sel.append(o)}if(matched.some(x=>x.id===prior))sel.value=prior;else{if(controller)controller.abort();epoch++;clear()} }
async function load(){const {seq,ctl}=begin();clear();items=[];$('qt55Workspace').hidden=true;$('qt55Load').disabled=true;status('Đang xác thực và tải dữ liệu...');const timeout=setTimeout(()=>ctl.abort(),30000);try{const d=await api('qt55NoticeList',{},ctl.signal);if(seq!==epoch||ctl.signal.aborted)return;if(!Array.isArray(d.items)||!d.items.every(valid))throw Error('Dữ liệu phản hồi không hợp lệ.');connection('online','Trực tuyến');items=d.items;$('qt55Search').value='';selectOptions();$('qt55Workspace').hidden=false;status('Đã tải '+items.length+' đợt triển khai. Chọn văn bản cần theo dõi.');if($('qt55Publish').value)loadDetail();}catch(e){if(seq===epoch){connection('offline',navigator.onLine===false?'Ngoại tuyến':'Chưa kết nối');status('Chưa tải được: '+(ctl.signal.aborted?'Hết thời gian chờ.':e.message));}}finally{clearTimeout(timeout);$('qt55Load').disabled=false}}
function people(){if(!detail)return;const team=$('qt55Team').value,q=fold($('qt55Person').value);const shown=detail.recipients.filter(x=>(!team||team===x.team)&&(!q||fold(x.name).includes(q))&&(filter==='ALL'||filter===x.state));$('qt55Shown').textContent='Hiển thị '+shown.length+'/'+detail.total+' người nhận';const box=$('qt55People');box.replaceChildren();for(const x of shown){const row=el('div');row.className='qt55-person';row.dataset.state=x.state;row.append(el('strong',x.name),el('span',x.team),el('span',x.state==='READ'?'Đã xem · '+x.readAt:x.state==='UNREAD'?'Chưa xem':'Cần đối soát'));box.append(row)}if(!shown.length)box.append(el('p','Không có người nhận phù hợp.'))}
function canRemind(d){return !!(d&&d.confirm===true&&d.discrepancy===false&&Number.isInteger(d.unread)&&d.unread>0&&typeof d.id==='string'&&d.id.length<=150&&d.id);}
function show(d){detail=d;$('qt55Remind').disabled=!canRemind(d);$('qt55Title').textContent=d.title;$('qt55Meta').textContent=[d.publishedAt,d.sender,'Mã: '+d.id].filter(Boolean).join(' · ');for(const [k,v] of [['Total',d.total],['Read',d.read],['Unread',d.unread],['Unknown',d.unknown]])$('qt55'+k).textContent=v;
const hasRate=typeof d.rate==='number'&&Number.isFinite(d.rate)&&d.rate>=0&&d.rate<=100&&!d.discrepancy;$('qt55Bar').hidden=!hasRate;$('qt55Fill').style.width=hasRate?d.rate+'%':'0';$('qt55Rate').textContent=hasRate?'Tỷ lệ đã xem: '+d.rate.toLocaleString('vi-VN')+'%':'Chưa đủ căn cứ tính tỷ lệ.';
$('qt55Warn').hidden=!d.discrepancy&&d.confirm;$('qt55Warn').textContent=[d.discrepancy?'Cần đối soát: số người nhận khi phát hành '+(d.expected??'chưa xác định')+'; số ghi nhận '+d.total+'; dòng trùng '+d.duplicates+'; dòng thiếu định danh '+d.invalid+'.':'',!d.confirm?'Phát hành không yêu cầu xác nhận đọc.':''].filter(Boolean).join(' ');
const sel=$('qt55Team');sel.replaceChildren();const all=el('option','Tất cả tổ / bộ phận');all.value='';sel.append(all);for(const t of [...new Set(d.recipients.map(x=>x.team))].sort((a,b)=>a.localeCompare(b,'vi'))){const o=el('option',t);o.value=t;sel.append(o)}$('qt55Person').value='';filter='ALL';root.querySelectorAll('[data-qt55]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.qt55==='ALL')));$('qt55Detail').hidden=false;people()}
async function loadDetail(){const id=$('qt55Publish').value,{seq,ctl}=begin();clear();if(!id)return;status('Đang tải danh sách người nhận...');const timeout=setTimeout(()=>ctl.abort(),30000);try{const d=await api('qt55NoticeDetail',{publishId:id},ctl.signal);if(seq!==epoch||ctl.signal.aborted)return;const x=d.item;if(!valid(x)||x.id!==id||!Array.isArray(x.recipients)||x.recipients.length!==x.total||!x.recipients.every(y=>['READ','UNREAD','UNKNOWN'].includes(y.state)&&typeof y.name==='string'&&typeof y.team==='string'))throw Error('Dữ liệu chi tiết không hợp lệ.');show(x);connection('online','Trực tuyến');status('Đã đối chiếu dữ liệu người nhận.');}catch(e){if(seq===epoch){connection('offline',navigator.onLine===false?'Ngoại tuyến':'Chưa kết nối');status('Chưa tải được chi tiết: '+(ctl.signal.aborted?'Hết thời gian chờ.':e.message));}}finally{clearTimeout(timeout)}}
$('qt55Remind').onclick=()=>{if(!window.HVA_QUANTRI_ACCESS?.viewer()||!canRemind(detail)||$('qt55Publish').value!==detail.id)return;window.location.href='./NhacNho.html?qt55PublishId='+encodeURIComponent(detail.id);};
$('qt55Load').onclick=load;$('qt55Search').oninput=selectOptions;$('qt55Publish').onchange=loadDetail;$('qt55Team').onchange=people;$('qt55Person').oninput=people;root.querySelectorAll('[data-qt55]').forEach(b=>b.onclick=()=>{filter=b.dataset.qt55;root.querySelectorAll('[data-qt55]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));people()});
function start(){if(document.documentElement.classList.contains('qt55-focus')&&window.HVA_QUANTRI_ACCESS?.viewer())load();else connection(navigator.onLine===false?'offline':'checking',navigator.onLine===false?'Ngoại tuyến':'Chưa kiểm tra');}
window.addEventListener('offline',()=>{if(controller)controller.abort();epoch++;clear();items=[];$('qt55Workspace').hidden=true;$('qt55Load').disabled=false;connection('offline','Ngoại tuyến');status('Thiết bị mất kết nối mạng. Tải lại khi kết nối được.');});
window.addEventListener('online',()=>{if(document.documentElement.classList.contains('qt55-focus')&&!$('qt55Load').disabled)start();else connection('checking','Chưa kiểm tra');});
window.addEventListener('pagehide',()=>{if(controller)controller.abort();epoch++;clear();items=[];$('qt55Workspace').hidden=true;connection('checking','Chưa kiểm tra');status('Tải lại dữ liệu khi cần tra cứu.');});
window.addEventListener('pageshow',e=>{if(e.persisted)start()});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();