(function(){'use strict';
const $=id=>document.getElementById(id),root=$('qt55Monitor');if(!root)return;
const API='https://script.google.com/macros/s/AKfycbzZBemNxnkqhIT2iz0CdtdFJqhlOu8LgZMzmnNjMxSGZRrz-ULuvEZb7MbKoufelWNY/exec';
let items=[],detail=null,filter='ALL',epoch=0,controller=null,detailToken='',snapshotAt='',busy=false;
function fold(v){return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').toLowerCase().trim()}
function auth(){return window.HVAPersonnel?.ensureAuth?.();}
function token(){try{const a=auth();if(!a?.getSessionState?.().validLocal)return '';return String(a.withAuthBody({}).sessionToken||'')}catch(_){return ''}}
function connection(state,label){const node=$('qt55Connection');if(!node)return;node.dataset.state=state;$('qt55ConnectionLabel').textContent=label;node.title=state==='online'?'QT55 đã phản hồi hợp lệ từ máy chủ':label;}
function el(tag,value){const n=document.createElement(tag);if(value!=null)n.textContent=String(value);return n}
function clear(){detail=null;detailToken='';snapshotAt='';$('qt55Detail').hidden=true;$('qt55People').replaceChildren();$('qt55Remind').disabled=true;root.querySelectorAll('[data-qt55-export]').forEach(b=>b.disabled=true);$('qt55ExportStatus').textContent='';}
function status(msg,kind='info'){const n=$('qt55Status');n.textContent=msg;n.dataset.kind=kind;}
function setBusy(value){busy=!!value;root.setAttribute('aria-busy',String(busy));root.classList.toggle('qt55-busy',busy);const banner=$('qt55LoadingBanner');if(banner)banner.hidden=!busy;$('qt55Load').disabled=busy;const work=$('qt55Workspace');work.inert=busy;const actions=root.querySelector('.qt55-source-actions');if(actions)actions.inert=busy;if(busy)window.HVA_VoiceSearch?.stop?.();}
function finish(seq){if(seq===epoch)setBusy(false);}
function begin(){if(controller)controller.abort();controller=new AbortController();const seq=++epoch;setBusy(true);return {seq,ctl:controller}}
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

let catalogMode='ALL',catalogRows=[],catalogReady=false,catalogSeq=0;
const catalogPanel=el('div');catalogPanel.id='qt55CatalogPanel';
const catalogTitle=el('h4','Tra cứu văn bản trong Kho'),catalogFilters=el('div'),catalogStatus=el('p'),catalogList=el('div');
catalogFilters.className='qt55-filters';catalogStatus.setAttribute('role','status');
catalogPanel.append(catalogTitle,catalogFilters,catalogStatus,catalogList);
$('qt55Workspace').insertBefore(catalogPanel,$('qt55Detail'));
const catalogButtons=[['ALL','Tất cả'],['PENDING','Chưa triển khai'],['SENT','Đã triển khai']].map(([key,label])=>{const b=el('button',label);b.type='button';b.setAttribute('aria-pressed',String(key===catalogMode));b.onclick=()=>{if(busy)return;catalogMode=key;renderCatalog()};catalogFilters.append(b);return {key,label,b}});
function renderCatalog(){
 catalogList.replaceChildren();
 const q=fold($('qt55Search').value);
 const authorized=!!token()&&!!window.HVA_QUANTRI_ACCESS?.viewer();
 const matches=catalogReady&&authorized?catalogRows.filter(x=>fold([x.soHieu,x.trichYeu,x.ngayBanHanh,x.coQuan].join(' ')).includes(q)):[];
 for(const {key,label,b} of catalogButtons){b.disabled=!catalogReady||!authorized;b.setAttribute('aria-pressed',String(key===catalogMode));b.textContent=label+(catalogReady&&authorized?' ('+catalogRows.filter(x=>key==='ALL'||x.state===key).length+')':'');}
 if(!catalogReady||!authorized)return;
 const rows=matches.filter(x=>catalogMode==='ALL'||x.state===catalogMode);
 catalogStatus.textContent='Hiển thị '+rows.length+' văn bản thuộc danh mục Kho có trạng thái được máy chủ xác nhận.';
 if(!rows.length){catalogList.append(el('p','Không tìm thấy văn bản phù hợp trong danh mục đang tra cứu. Kiểm tra Kho và lịch sử phát hành; không suy ra trạng thái ngoài phạm vi dữ liệu.'));return;}
 for(const x of rows){
  const row=el('details');row.style.cssText='border:1px solid #d0dff5;border-radius:8px;padding:10px;margin:6px 0;background:#fff;overflow-wrap:anywhere';
  const summary=el('summary',x.soHieu+' · '+x.trichYeu+' — '+(x.state==='SENT'?'Đã triển khai':'Chưa triển khai'));summary.style.cursor='pointer';
  row.append(summary,el('p',[x.ngayBanHanh,x.coQuan].filter(Boolean).join(' · ')));
  const link=el('a','Xem văn bản gốc');link.href=x.url;link.target='_blank';link.rel='noopener noreferrer';row.append(link);
  const related=items.filter(p=>(Array.isArray(p.documentCodes)&&p.documentCodes.some(code=>fold(code)===fold(x.soHieu)))||(x.soHieu.trim().length>4&&fold(p.title).includes(fold(x.soHieu))));
  if(x.state==='SENT'){row.append(el('p','Đối chiếu đợt thông báo theo số ký hiệu (không thay thế liên kết định danh).'));for(const p of related){const b=el('button',p.publishedAt+' · '+p.title);b.type='button';b.onclick=()=>{if(busy)return;$('qt55Search').value='';selectOptions();$('qt55Publish').value=p.id;loadDetail()};row.append(b)}if(!related.length)row.append(el('p','Chưa tìm thấy đợt thông báo theo số ký hiệu; có thể triển khai qua nghiệp vụ khác.'))}
  catalogList.append(row);
 }
}
async function loadCatalog(){
 const seq=++catalogSeq,t=token();catalogReady=false;catalogRows=[];renderCatalog();catalogStatus.textContent='Đang đối chiếu danh mục Kho…';
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),25000);
 try{
  const a=auth();if(!t||!a?.postJson||!window.HVA_QUANTRI_ACCESS?.viewer())throw Error('Chưa xác thực BGH.');
  const read=async extra=>{const r=await a.postJson(API,{action:'vtKhoDevList',group:'ALL',...extra},{signal:ctrl.signal,cache:'no-store'});const d=await r.json();if(!r.ok||d.success!==true||d.visibilityPolicy!=='VT_DEPLOYMENT_1'||d.linkPolicy!=='VT_EDOS_LINK_1'||!Array.isArray(d.documents))throw Error('Danh mục chưa được máy chủ xác nhận.');const valid=x=>x&&/^VT-[A-Za-z0-9-]{1,100}$/.test(x.id)&&['DEN','DI'].includes(x.group)&&typeof x.soHieu==='string'&&x.soHieu.trim()&&typeof x.trichYeu==='string'&&/^https:\/\/drive\.google\.com\/file\/d\/[A-Za-z0-9_-]+\/view$/.test(x.url);if(!d.documents.every(valid)||new Set(d.documents.map(x=>x.id)).size!==d.documents.length)throw Error('Danh mục không hợp lệ.');return d};
  const done=await read({}),pending=await read({purpose:'NOTICE_PICK',pendingOnly:true});
  if(pending.pendingPolicy!=='VT_PENDING_1'||pending.pendingCount!==pending.documents.length||done.pendingCount!==pending.documents.length||pending.documents.some(p=>done.documents.some(x=>x.id===p.id)))throw Error('Danh mục thay đổi hoặc chưa đối soát được.');
  if(seq!==catalogSeq||t!==token()||!window.HVA_QUANTRI_ACCESS?.viewer())return;
  const verifiedCodes=new Set(items.flatMap(p=>Array.isArray(p.documentCodes)?p.documentCodes.map(fold):[]));
  catalogRows=[...pending.documents.map(x=>({...x,state:verifiedCodes.has(fold(x.soHieu))?'SENT':'PENDING'})),...done.documents.map(x=>({...x,state:'SENT'}))];catalogReady=true;renderCatalog();
 }catch(e){if(seq===catalogSeq){catalogReady=false;catalogRows=[];renderCatalog();catalogStatus.textContent='Chưa xác minh được danh mục Kho: '+e.message;}}
 finally{clearTimeout(timer)}
}

function selectOptions(){const prior=$('qt55Publish').value,q=fold($('qt55Search').value),matched=items.filter(x=>fold([x.title,x.publishedAt,x.id].join(' ')).includes(q));const sel=$('qt55Publish');sel.replaceChildren();const first=el('option','Chọn văn bản / thông báo ('+matched.length+')');first.value='';sel.append(first);for(const x of matched){const o=el('option',x.title+' · '+x.publishedAt+' · '+x.read+'/'+x.total+' đã xem');o.value=x.id;sel.append(o)}if(matched.some(x=>x.id===prior))sel.value=prior;else{clear()} }
async function load(){
 if(busy)return;
 const {seq,ctl}=begin();clear();items=[];$('qt55Workspace').hidden=true;status('Đang xác thực và tải dữ liệu...','loading');const timeout=setTimeout(()=>ctl.abort(),30000);
 try{
 const d=await api('qt55NoticeList',{},ctl.signal);if(seq!==epoch||ctl.signal.aborted)return;
 if(!Array.isArray(d.items)||!d.items.every(valid))throw Error('Dữ liệu phản hồi không hợp lệ.');
 connection('online','Trực tuyến');items=d.items;$('qt55Search').value='';selectOptions();$('qt55Workspace').hidden=false;loadCatalog();
 if($('qt55Publish').value){clearTimeout(timeout);await loadDetail(true);}
 else status('Đã tải '+items.length+' đợt triển khai. Chọn văn bản cần theo dõi.','success');
 }catch(e){if(seq===epoch){connection('offline',navigator.onLine===false?'Ngoại tuyến':'Chưa kết nối');status('Chưa tải được: '+(ctl.signal.aborted?'Hết thời gian chờ.':e.message),'error');}}
 finally{clearTimeout(timeout);finish(seq)}
}
function stateLabel(v){return v==='READ'?'Đã xem':v==='UNREAD'?'Chưa xem':'Cần đối soát'}
function readTime(x){if(x.state!=='READ')return '—';const v=String(x.readAt||'').trim();return /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(v)?v+' (chưa hiển thị giờ, phút)':v||'Chưa có thời gian'}
function pct(d,n){return d&&!d.discrepancy&&d.total>0&&Number.isInteger(n)&&n>=0&&n<=d.total?(n*100/d.total).toLocaleString('vi-VN',{minimumFractionDigits:1,maximumFractionDigits:1})+'%':'—'}
function nowVN(){return new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date())}
function people(){if(!detail)return;const team=$('qt55Team').value,q=fold($('qt55Person').value);const shown=detail.recipients.filter(x=>(!team||team===x.team)&&(!q||fold(x.name).includes(q))&&(filter==='ALL'||filter===x.state));$('qt55Shown').textContent='Hiển thị '+shown.length+'/'+detail.total+' người nhận';const box=$('qt55People');box.replaceChildren();shown.forEach((x,i)=>{const row=el('div');row.className='qt55-person';row.dataset.state=x.state;const st=el('span',stateLabel(x.state));st.className='qt55-person-state';const tm=el('span',readTime(x));tm.className='qt55-time';row.append(el('span',i+1),el('strong',x.name),el('span',x.team),st,tm);box.append(row)});if(!shown.length)box.append(el('p','Không có người nhận phù hợp.'))}
function exportRows(d,state,captured,exported){
 if(!['READ','UNREAD'].includes(state))throw Error('Trạng thái xuất không hợp lệ.');
 const recipients=d.recipients.filter(x=>x.state===state);
 if(recipients.length!== (state==='READ'?d.read:d.unread))throw Error('Số người nhận không khớp, cần tải lại.');
 const label=stateLabel(state).toUpperCase(),warning=d.discrepancy?'Số liệu chưa khớp với nguồn; cần đối soát.':'Bản trích xuất tình trạng xác nhận; không kết luận người nhận đã thực sự đọc văn bản.';
 const meta=[['TRƯỜNG THPT HÒA VANG – HVA-EDOS'],['DANH SÁCH '+label],['Văn bản / thông báo',d.title],['Mã phát hành',d.id],['Thời gian triển khai',d.publishedAt],['Dữ liệu ghi nhận lúc',captured],['Thời gian xuất',exported],['Tổng người nhận',d.total],['Đã xem',d.read,pct(d,d.read)],['Chưa xem',d.unread,pct(d,d.unread)],['Cần đối soát',d.unknown],['Số người trong danh sách',recipients.length],['Ghi chú',warning]];
 const columns=['STT','Họ và tên','Tổ / bộ phận','Trạng thái','Thời gian xác nhận'];
 const rows=recipients.map((x,i)=>[i+1,x.name,x.team,stateLabel(x.state),x.state==='READ'?readTime(x):'']);
 return {meta,columns,rows,label};
}
function exportName(d,state){return 'HVA_EDOS_'+(state==='READ'?'DA_XEM':'CHUA_XEM')+'_'+String(d.title||d.id).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').replace(/[^A-Za-z0-9]+/g,'_').slice(0,96)}
function saveExcel(report,name){
 const build=window.HVA_ADMIN_LOOKUP_EXPORT?.buildXlsx;if(typeof build!=='function')throw Error('Chưa tải được bộ xuất Excel. Vui lòng tải lại trang.');
 const bytes=build([...report.meta,[],report.columns,...report.rows]),url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})),a=el('a');
 a.href=url;a.download=name+'.xlsx';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
function printPDF(report,name){
 const w=window.open('','_blank');if(!w)throw Error('Trình duyệt đang chặn cửa sổ in. Hãy cho phép cửa sổ bật lên.');
 try{
  w.opener=null;const doc=w.document;doc.title=name;doc.documentElement.lang='vi';
  const mk=(tag,value)=>{const x=doc.createElement(tag);if(value!=null)x.textContent=String(value);return x};
  const css=mk('style','@page{size:A4 portrait;margin:14mm}body{font:12pt/1.4 "Times New Roman",serif;color:#111;margin:0}h1,h2{text-align:center;margin:0 0 8pt}h1{font-size:12pt}h2{font-size:15pt}p{margin:4pt 0;overflow-wrap:anywhere}table{border-collapse:collapse;width:100%;table-layout:fixed;margin-top:10pt;font-size:10.5pt}th,td{border:1px solid #444;padding:5pt;vertical-align:top;overflow-wrap:anywhere}th{background:#eaf2ff;color:#153a73;text-align:left}th:first-child{width:8%}th:nth-child(2){width:29%}th:nth-child(3){width:24%}th:nth-child(4){width:16%}thead{display:table-header-group}tr{break-inside:avoid}button{margin:12px 0;padding:10px 16px}@media screen{body{max-width:780px;margin:20px auto;padding:12px}}@media print{button{display:none}}');
  doc.head.append(css);const box=doc.body;box.replaceChildren();
  const print=mk('button','In / Lưu PDF');print.addEventListener('click',()=>w.print());box.append(print,mk('h1',report.meta[0][0]),mk('h2',report.meta[1][0]));
  for(const row of report.meta.slice(2)){const p=mk('p');p.append(mk('b',row[0]+': '),doc.createTextNode(row.slice(1).join(' · ')));box.append(p)}
  const table=mk('table'),thead=mk('thead'),head=mk('tr');report.columns.forEach(x=>head.append(mk('th',x)));thead.append(head);table.append(thead);const tb=mk('tbody');for(const row of report.rows){const tr=mk('tr');row.forEach(x=>tr.append(mk('td',x)));tb.append(tr)}table.append(tb);box.append(table);if(!report.rows.length)box.append(mk('p','Không có người nhận thuộc danh sách này.'));
  w.focus();w.print();
 }catch(e){w.close();throw e}
}
function exportList(state,format){
 const msg=$('qt55ExportStatus');
 try{
  if(busy||!detail||!detailToken||token()!==detailToken||!window.HVA_QUANTRI_ACCESS?.viewer()||$('qt55Publish').value!==detail.id)throw Error('Phiên hoặc dữ liệu đã thay đổi. Hãy tải lại.');
  const report=exportRows(detail,state,snapshotAt,nowVN()),name=exportName(detail,state);
  if(format==='xlsx'){saveExcel(report,name);msg.textContent='Đã yêu cầu tải Excel: '+report.rows.length+' người.';}
  else if(format==='pdf'){printPDF(report,name);msg.textContent='Đã mở bản in: '+report.rows.length+' người. Chọn Lưu dưới dạng PDF.';}
  else throw Error('Định dạng không hợp lệ.');
 }catch(e){msg.textContent='Chưa xuất được: '+e.message;}
}
function canRemind(d){return !!(d&&d.confirm===true&&d.discrepancy===false&&Number.isInteger(d.unread)&&d.unread>0&&typeof d.id==='string'&&d.id.length<=150&&d.id);}
function show(d){detail=d;detailToken=token();snapshotAt=nowVN();$('qt55ExportStatus').textContent='';root.querySelectorAll('[data-qt55-export]').forEach(b=>b.disabled=!detailToken);$('qt55ReadPct').textContent=pct(d,d.read);$('qt55UnreadPct').textContent=pct(d,d.unread);$('qt55Remind').disabled=!canRemind(d);$('qt55Title').textContent=d.title;$('qt55Meta').textContent=[d.publishedAt,d.sender,'Mã: '+d.id].filter(Boolean).join(' · ');for(const [k,v] of [['Total',d.total],['Read',d.read],['Unread',d.unread],['Unknown',d.unknown]])$('qt55'+k).textContent=v;
const hasRate=typeof d.rate==='number'&&Number.isFinite(d.rate)&&d.rate>=0&&d.rate<=100&&!d.discrepancy;$('qt55Bar').hidden=!hasRate;$('qt55Fill').style.width=hasRate?d.rate+'%':'0';$('qt55Rate').textContent=hasRate?'Đã xem: '+pct(d,d.read)+' · Chưa xem: '+pct(d,d.unread):'Chưa đủ căn cứ tính tỷ lệ.';
$('qt55Warn').hidden=!d.discrepancy&&d.confirm;$('qt55Warn').textContent=[d.discrepancy?'Cần đối soát: số người nhận khi phát hành '+(d.expected??'chưa xác định')+'; số ghi nhận '+d.total+'; dòng trùng '+d.duplicates+'; dòng thiếu định danh '+d.invalid+'.':'',!d.confirm?'Phát hành không yêu cầu xác nhận đọc.':''].filter(Boolean).join(' ');
const sel=$('qt55Team');sel.replaceChildren();const all=el('option','Tất cả tổ / bộ phận');all.value='';sel.append(all);for(const t of [...new Set(d.recipients.map(x=>x.team))].sort((a,b)=>a.localeCompare(b,'vi'))){const o=el('option',t);o.value=t;sel.append(o)}$('qt55Person').value='';filter='ALL';root.querySelectorAll('[data-qt55]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.qt55==='ALL')));$('qt55Detail').hidden=false;people()}
async function loadDetail(internal=false){if(busy&&internal!==true)return;const id=$('qt55Publish').value;if(!id){clear();return;}const {seq,ctl}=begin();clear();status('Đang tải danh sách người nhận...','loading');const timeout=setTimeout(()=>ctl.abort(),30000);try{const d=await api('qt55NoticeDetail',{publishId:id},ctl.signal);if(seq!==epoch||ctl.signal.aborted)return;const x=d.item;if(!valid(x)||x.id!==id||!Array.isArray(x.recipients)||x.recipients.length!==x.total||!x.recipients.every(y=>['READ','UNREAD','UNKNOWN'].includes(y.state)&&typeof y.name==='string'&&typeof y.team==='string'))throw Error('Dữ liệu chi tiết không hợp lệ.');show(x);connection('online','Trực tuyến');status('Đã tải và đối chiếu dữ liệu người nhận.','success');}catch(e){if(seq===epoch){connection('offline',navigator.onLine===false?'Ngoại tuyến':'Chưa kết nối');status('Chưa tải được chi tiết: '+(ctl.signal.aborted?'Hết thời gian chờ.':e.message),'error');}}finally{clearTimeout(timeout);finish(seq)}}
$('qt55Remind').onclick=()=>{if(busy||!window.HVA_QUANTRI_ACCESS?.viewer()||!canRemind(detail)||$('qt55Publish').value!==detail.id)return;window.location.href='./NhacNho.html?qt55PublishId='+encodeURIComponent(detail.id);};
root.querySelectorAll('[data-qt55-export]').forEach(b=>b.onclick=()=>{const [state,format]=b.dataset.qt55Export.split(':');exportList(state,format)});
$('qt55Load').onclick=load;
function bindSearch(inputId,buttonId,apply){
 const input=$(inputId),button=$(buttonId);
 const run=()=>{if(!busy)apply()};
 input.oninput=run;
 input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();run()}});
 if(button)button.onclick=run;
}
bindSearch('qt55Search','qt55SearchBtn',()=>{selectOptions();renderCatalog()});
bindSearch('qt55Person','qt55PersonBtn',people);
$('qt55Publish').onchange=()=>loadDetail();$('qt55Team').onchange=()=>{if(!busy)people()};
root.querySelectorAll('[data-qt55]').forEach(b=>b.onclick=()=>{if(busy)return;filter=b.dataset.qt55;root.querySelectorAll('[data-qt55]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));people()});
root.addEventListener('click',e=>{if(busy){e.preventDefault();e.stopImmediatePropagation()}},true);
function start(){if(document.documentElement.classList.contains('qt55-focus')&&window.HVA_QUANTRI_ACCESS?.viewer())load();else connection(navigator.onLine===false?'offline':'checking',navigator.onLine===false?'Ngoại tuyến':'Chưa kiểm tra');}
window.addEventListener('offline',()=>{if(controller)controller.abort();epoch++;catalogSeq++;catalogReady=false;catalogRows=[];renderCatalog();clear();items=[];$('qt55Workspace').hidden=true;setBusy(false);connection('offline','Ngoại tuyến');status('Thiết bị mất kết nối mạng. Tải lại khi kết nối được.','error');});
window.addEventListener('online',()=>{if(document.documentElement.classList.contains('qt55-focus')&&!$('qt55Load').disabled)start();else connection('checking','Chưa kiểm tra');});
window.addEventListener('pagehide',()=>{if(controller)controller.abort();epoch++;catalogSeq++;catalogReady=false;catalogRows=[];renderCatalog();clear();items=[];$('qt55Workspace').hidden=true;setBusy(false);connection('checking','Chưa kiểm tra');status('Tải lại dữ liệu khi cần tra cứu.');});
window.addEventListener('pageshow',e=>{if(e.persisted)start()});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();