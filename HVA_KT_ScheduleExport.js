/* HVA–EDOS | Shared A.3.1 / KT04 export R1. Read-only; no third-party scripts. */
(function(g){
'use strict';
const labels={DRAFT:'Bản nháp đã lưu',WAIT_TTCM:'Chờ TTCM',WAIT_BGH:'Chờ BGH',APPROVED:'Đã phê duyệt'};
const views={date:'Theo thời gian',className:'Theo lớp',teacher:'Theo giáo viên',team:'Theo tổ',room:'Theo phòng'};
const str=x=>String(x??''),norm=x=>str(x).normalize('NFC').trim().toLocaleLowerCase('vi'),cmp=(a,b)=>str(a).localeCompare(str(b),'vi',{numeric:true});
const date=x=>/^\d{4}-\d{2}-\d{2}$/.test(str(x))?x.split('-').reverse().join('/'):str(x);
const time=x=>x.toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});
const header=['STT','Ngày','Buổi','Tiết','Lớp','Môn','Giáo viên','Tổ CM','Phòng','Hình thức','Trạng thái'];
function scope(d,kind){
 if(!d?.ok||!d.success||!d.actor?.username||!d.actor?.name||!Array.isArray(d.items))throw Error('Máy chủ chưa xác nhận dữ liệu lịch.');
 const a=d.actor,k=kind==='personal'?'personal':a.bgh===true?'school':a.chief===true?'team':'';
 if(!k||k==='team'&&!str(a.team).trim())throw Error('Tài khoản không có quyền xuất lịch quản lý.');
 return {actor:a,kind:k,rows:d.items.filter(r=>r&&r.id&&Object.hasOwn(labels,r.status)&&(k==='personal'?r.username===a.username:k==='team'?norm(r.team)===norm(a.team)&&r.status!=='DRAFT':r.status!=='DRAFT')),pccm:k==='team'?d.pccm:null};
}
function sorted(rows,v){return rows.slice().sort((a,b)=>(v!=='date'?cmp(a[v],b[v]):0)||cmp(a.date,b.date)||((a.session==='Sáng'?0:1)-(b.session==='Sáng'?0:1))||Number(a.start)-Number(b.start)||cmp(a.className,b.className)||cmp(a.subject,b.subject));}
function grid(rows,v){return [header,...sorted(rows,v).map((r,i)=>[i+1,date(r.date),r.session,Number(r.start)===Number(r.end)?str(r.start):r.start+'–'+r.end,r.className,r.subject,r.teacher,r.team,r.room,r.assessment,labels[r.status]])];}
function matrix(rows){
 const groups=new Map();
 for(const r of sorted(rows,'date')){
  const k=r.date+'|'+r.session;if(!groups.has(k))groups.set(k,[date(r.date),r.session,[],[],[],[],[]]);
  const a=groups.get(k);
  for(let p=Math.max(1,Number(r.start));p<=Math.min(5,Number(r.end));p++)a[p+1].push(r.className+' · '+r.subject+' · '+r.teacher+' · '+r.room+' · '+labels[r.status]);
 }
 return [['Ngày','Buổi','Tiết 1','Tiết 2','Tiết 3','Tiết 4','Tiết 5'],...Array.from(groups.values()).map(a=>a.map((v,i)=>i<2?v:v.join('\n')))];
}
function report(s,o={}){
 const rows=s.rows.filter(r=>(!o.status||r.status===o.status)&&(!o.query||[r.className,r.subject,r.teacher,r.team,r.room,r.date,date(r.date)].some(x=>norm(x).includes(norm(o.query)))));
 const v=Object.hasOwn(views,o.view)?o.view:'date',title=s.kind==='personal'?'LỊCH KIỂM TRA CÁ NHÂN':s.kind==='team'?'LỊCH KIỂM TRA CỦA TỔ':'LỊCH KIỂM TRA TOÀN TRƯỜNG';
 const meta=['HVA–EDOS | TRƯỜNG THPT HÒA VANG',title+' – KIỂM TRA TẠI LỚP','Cuối học kỳ I – Năm học 2026–2027 | KH 400 | 14/12/2026–05/01/2027; GDTC, GDQP–AN đến 09/01/2027','Người xuất: '+s.actor.name+' | '+(s.kind==='school'?'BGH':s.actor.team||'Giáo viên')+' | '+time(new Date()),'Ảnh chụp dữ liệu thời điểm xuất – R1 | '+(o.status?labels[o.status]:'Các trạng thái đang xử lý / đã duyệt')+' | '+views[v]+(o.query?' | Tìm: '+o.query:''),'Số ca: '+rows.length+' | '+(rows.length&&rows.every(r=>r.status==='APPROVED')?'Các ca đã được phê duyệt; không thay thế văn bản phát hành lịch.':'LỊCH THAM KHẢO – có thể chưa được phê duyệt.')];
 const sheets=[{name:'01_LICH_KIEM_TRA',rows:grid(rows,v),meta}];
 if(s.kind!=='personal'){
  sheets.push({name:'02_THEO_GIAO_VIEN',rows:grid(rows,'teacher'),meta});
  if(s.kind==='school')for(const [name,key] of [['03_THEO_LOP','className'],['04_THEO_TO','team'],['05_THEO_PHONG','room']])sheets.push({name,rows:grid(rows,key),meta});
  if(s.kind==='school')sheets.push({name:'06_MA_TRAN',rows:matrix(rows),meta});
  const stats=[['Trạng thái','Số ca trong phạm vi lọc'],...Object.keys(labels).filter(k=>k!=='DRAFT').map(k=>[labels[k],rows.filter(r=>r.status===k).length])];
  if(s.kind==='team'&&s.pccm)stats.push([],['Đối chiếu PCCM hiện tại (chỉ số chờ TTCM)',''],['Tổng lớp–môn bắt buộc',s.pccm.total??'Chưa xác minh'],['Đang chờ TTCM',s.pccm.submitted??'Chưa xác minh'],['Lưu ý','Không suy ra thiếu đăng ký sau khi tổ đã trình BGH.']);
  sheets.push({name:'THONG_KE_TRANG_THAI',rows:stats,meta});
 }
 return {title,meta,sheets,count:rows.length};
}
const xml=x=>str(x).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const col=n=>String.fromCharCode(65+n);
const crcTable=Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=(i&1)?0xedb88320^(i>>>1):i>>>1;return i>>>0;});
function crc(b){let c=0xffffffff;for(const n of b)c=crcTable[(c^n)&255]^(c>>>8);return(c^0xffffffff)>>>0;}
function zip(files){
 const enc=new TextEncoder(),parts=[],central=[];let off=0,cs=0;
 for(const [name,content] of Object.entries(files)){
  const n=enc.encode(name),b=enc.encode(content),c=crc(b),h=new Uint8Array(30),v=new DataView(h.buffer);
  v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,2048,true);v.setUint16(12,33,true);v.setUint32(14,c,true);v.setUint32(18,b.length,true);v.setUint32(22,b.length,true);v.setUint16(26,n.length,true);
  const d=new Uint8Array(46),w=new DataView(d.buffer);w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint16(8,2048,true);w.setUint16(14,33,true);w.setUint32(16,c,true);w.setUint32(20,b.length,true);w.setUint32(24,b.length,true);w.setUint16(28,n.length,true);w.setUint32(42,off,true);
  parts.push(h,n,b);central.push(d,n);off+=h.length+n.length+b.length;cs+=d.length+n.length;
 }
 const e=new Uint8Array(22),v=new DataView(e.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,Object.keys(files).length,true);v.setUint16(10,Object.keys(files).length,true);v.setUint32(12,cs,true);v.setUint32(16,off,true);return new Blob([...parts,...central,e],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
function workbook(r){
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/package/2006/relationships',rn='http://schemas.openxmlformats.org/officeDocument/2006/relationships',d='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',f={};
 f['[Content_Types].xml']=d+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+r.sheets.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>';
 f['_rels/.rels']=d+'<Relationships xmlns="'+rel+'"><Relationship Id="rId1" Type="'+rn+'/officeDocument" Target="xl/workbook.xml"/></Relationships>';
 f['xl/workbook.xml']=d+'<workbook xmlns="'+ns+'" xmlns:r="'+rn+'"><sheets>'+r.sheets.map((s,i)=>'<sheet name="'+xml(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>';
 f['xl/_rels/workbook.xml.rels']=d+'<Relationships xmlns="'+rel+'">'+r.sheets.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rn+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rIdStyles" Type="'+rn+'/styles" Target="styles.xml"/></Relationships>';
 f['xl/styles.xml']=d+'<styleSheet xmlns="'+ns+'"><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FF1C6BFF"/><sz val="13"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1C6BFF"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
 r.sheets.forEach((s,i)=>{
  const rows=[...s.meta.map(x=>[x]),[],...s.rows],h=s.meta.length+2,n=Math.max(...s.rows.map(x=>x.length),2),last=col(n-1),widths=n===11?[7,15,10,10,10,24,28,27,17,23,24]:n===7?[15,10,48,48,48,48,48]:[65,65];
  const data=rows.map((row,k)=>'<row r="'+(k+1)+'"'+(n===7&&k+1>h?' ht="'+Math.min(409,Math.max(35,...row.map(x=>str(x).split('\n').reduce((a,l)=>a+Math.max(1,Math.ceil(l.length/42)),0)*16+6)))+'" customHeight="1"':'')+'>'+row.map((x,j)=>{const p=col(j)+(k+1),st=k+1===h?1:k<2?2:n===7&&k+1>h?3:0;return typeof x==='number'&&Number.isFinite(x)?'<c r="'+p+'" s="'+st+'"><v>'+x+'</v></c>':'<c r="'+p+'" s="'+st+'" t="inlineStr"><is><t xml:space="preserve">'+xml(x)+'</t></is></c>';}).join('')+'</row>').join('');
  f['xl/worksheets/sheet'+(i+1)+'.xml']=d+'<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="'+h+'" topLeftCell="A'+(h+1)+'" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+widths.map((w,j)=>'<col min="'+(j+1)+'" max="'+(j+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+data+'</sheetData>'+(n===11?'<autoFilter ref="A'+h+':'+last+rows.length+'"/>':'')+'<mergeCells count="'+s.meta.length+'">'+s.meta.map((_,j)=>'<mergeCell ref="A'+(j+1)+':'+last+(j+1)+'"/>').join('')+'</mergeCells></worksheet>';
 });return f;
}
function xlsx(r){return zip(workbook(r));}
/* Direct PDF: render Vietnamese text with the browser's font engine, then pack
   JPEG pages into a valid A4 landscape PDF. Print remains available for text PDF. */
function pdfPack(pages,w,h){
 const e=new TextEncoder(),chunks=[],offset=[0];let size=0;
 const put=x=>{const b=typeof x==='string'?e.encode(x):x;chunks.push(b);size+=b.length;};
 const obj=(id,parts)=>{offset[id]=size;put(id+' 0 obj\n');parts.forEach(put);put('\nendobj\n');};
 put('%PDF-1.4\n');
 obj(1,['<< /Type /Catalog /Pages 2 0 R >>']);
 obj(2,['<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+3*i)+' 0 R').join(' ')+'] >>']);
 pages.forEach((jpg,i)=>{
  const p=3+i*3,im=p+1,c=p+2,commands='q\n841.89 0 0 595.28 0 0 cm\n/Im0 Do\nQ\n';
  obj(p,['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 841.89 595.28] /Resources << /XObject << /Im0 '+im+' 0 R >> >> /Contents '+c+' 0 R >>']);
  obj(im,['<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpg.length+' >>\nstream\n',jpg,'\nendstream']);
  obj(c,['<< /Length '+e.encode(commands).length+' >>\nstream\n',commands,'endstream']);
 });
 const x=size,n=3+pages.length*3;
 put('xref\n0 '+n+'\n0000000000 65535 f \n');for(let i=1;i<n;i++)put(String(offset[i]).padStart(10,'0')+' 00000 n \n');
 put('trailer\n<< /Size '+n+' /Root 1 0 R >>\nstartxref\n'+x+'\n%%EOF\n');
 return new Blob(chunks,{type:'application/pdf'});
}
async function pdfBlob(r){
 const c=document.createElement('canvas');c.width=1684;c.height=1190;
 const ctx=c.getContext('2d');if(!ctx)throw Error('Trình duyệt không hỗ trợ tạo PDF.');
 const widths=[65,144,90,83,90,175,225,210,132,160,214],margin=Math.round(c.width*30/297),right=Math.round(c.width*15/297),top=Math.round(c.height*20/210),limit=c.height-top,lh=25,rows=r.sheets[0].rows,images=[];
 const total=widths.reduce((a,b)=>a+b,0);
 // Normalize widths to fit inside the page.
 const ws=widths.map(x=>x*(c.width-margin-right)/total);
 function wrap(value,max){
  const lines=[];for(const line of str(value).split('\n')){let cur='';for(const word of line.split(/\s+/)){
   const next=cur?cur+' '+word:word;
   if(ctx.measureText(next).width<=max){cur=next;continue;}
   if(cur){lines.push(cur);cur='';}
   for(const ch of word){if(cur&&ctx.measureText(cur+ch).width>max){lines.push(cur);cur='';}cur+=ch;}
  }lines.push(cur);}return lines;
 }
 let y=0,page=0;
 function drawRow(row,head=false,shade=false){
  ctx.font=(head?'bold ':'')+'21px "Times New Roman", serif';const blocks=row.map((x,i)=>wrap(x,ws[i]-16));const height=Math.max(38,...blocks.map(a=>a.length*lh+14));
  if(!head&&y+height>limit)return false;
  let x=margin;
  blocks.forEach((lines,i)=>{const w=ws[i];ctx.fillStyle='#ffffff';ctx.fillRect(x,y,w,height);ctx.strokeStyle='#333333';ctx.strokeRect(x,y,w,height);ctx.fillStyle='#111111';lines.forEach((l,j)=>ctx.fillText(l,x+8,y+7+j*lh));x+=w;});y+=height;return true;
 }
 function start(){
  page++;ctx.fillStyle='#ffffff';ctx.fillRect(0,0,c.width,c.height);ctx.textBaseline='top';ctx.fillStyle='#111111';y=top;
  if(page>1){ctx.font='26px "Times New Roman", serif';ctx.textAlign='center';ctx.fillText(String(page),c.width/2,40);ctx.textAlign='left';}
  if(page===1){
   const w=c.width-margin-right,leftX=margin+w*.22,rightX=margin+w*.72;
   const center=(text,x,yy,bold=false,size=24)=>{ctx.font=(bold?'bold ':'')+size+'px "Times New Roman", serif';ctx.textAlign='center';ctx.fillText(text,x,yy);ctx.textAlign='left';};
   center('SỞ GIÁO DỤC VÀ ĐÀO TẠO',leftX,y);center('THÀNH PHỐ ĐÀ NẴNG',leftX,y+27);center('TRƯỜNG THPT HÒA VANG',leftX,y+54,true);
   center('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM',rightX,y,true);center('Độc lập - Tự do - Hạnh phúc',rightX,y+29,true);
   // NĐ 30/2020: tên cơ quan 1/3–1/2 dòng chữ; tiêu ngữ bằng đúng dòng chữ.
   ctx.font='bold 24px "Times New Roman", serif';ctx.strokeStyle='#111';ctx.lineWidth=1.5;
   const schoolWidth=ctx.measureText('TRƯỜNG THPT HÒA VANG').width;
   const mottoWidth=ctx.measureText('Độc lập - Tự do - Hạnh phúc').width;
   for(const [x,yy,width] of [[leftX,y+83,schoolWidth*0.5],[rightX,y+58,mottoWidth]]){ctx.beginPath();ctx.moveTo(x-width/2,yy);ctx.lineTo(x+width/2,yy);ctx.stroke();}
   ctx.lineWidth=1;
   y+=102;center(r.meta[1],margin+w/2,y,true,28);y+=38;
   for(const line of r.meta.slice(2)){ctx.font='24px "Times New Roman", serif';for(const l of wrap(line,w)){ctx.fillText(l,margin,y);y+=29;}}
   y+=12;
  }
  drawRow(rows[0],true);
 }
 async function finish(){
  const blob=await new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('Không tạo được trang PDF.')),'image/jpeg',0.9));
  images.push(new Uint8Array(await blob.arrayBuffer()));
 }
 start();for(let i=1;i<rows.length;i++){if(!drawRow(rows[i],false,i%2===0)){await finish();start();if(!drawRow(rows[i],false,i%2===0))throw Error('Một dòng lịch quá dài; dùng Excel hoặc In / Lưu PDF.');}}
 await finish();return {blob:pdfPack(images,c.width,c.height),images};
}
function download(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);}
function previewPdf(r,win,p,filename){
 const d=win.document;d.title=r.title;d.body.replaceChildren();d.body.style.cssText='margin:0;background:#e8edf3;color:#173650;font:15px Arial,sans-serif';const top=d.createElement('div');top.style.cssText='position:sticky;top:0;z-index:2;background:white;padding:12px;box-shadow:0 1px 5px #0002;display:flex;gap:12px;align-items:center;flex-wrap:wrap';
 const label=d.createElement('strong');label.textContent='Xem trước '+p.images.length+' trang A4 ngang – cuộn dọc để xem';const link=d.createElement('a');link.textContent='TẢI PDF';link.href=URL.createObjectURL(p.blob);link.download=filename+'.pdf';link.style.cssText='padding:10px 16px;background:#1c6bff;color:white;border-radius:8px;font-weight:bold;text-decoration:none';top.append(label,link);d.body.append(top);
 for(const bytes of p.images){const img=d.createElement('img');img.src=URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'}));img.alt='Trang lịch kiểm tra';img.style.cssText='display:block;width:min(1123px,calc(100% - 24px));height:auto;margin:12px auto;background:white;box-shadow:0 1px 6px #0003';d.body.append(img);}win.focus();
}
function printReport(r,win){
 const d=win.document;d.title=r.title;const style=d.createElement('style');style.textContent='@page{size:A4 landscape;margin:12mm}body{font:11px Arial;color:#14243b}h1{font-size:18px;color:#1c6bff}p{margin:5px 0}table{border-collapse:collapse;width:100%;margin:12px 0}th,td{border:1px solid #afbdcc;padding:5px;vertical-align:top;overflow-wrap:anywhere}th{background:#e4efff;color:#123b75}thead{display:table-header-group}tr{break-inside:avoid}button{padding:10px;margin:8px 0}@media print{button{display:none}}';d.head.append(style);
 const add=(tag,txt,parent=d.body)=>{const e=d.createElement(tag);e.textContent=str(txt);parent.append(e);return e;};d.body.replaceChildren();add('h1',r.meta[0]);r.meta.slice(1).forEach(x=>add('p',x));add('button','In / Lưu dưới dạng PDF').onclick=()=>win.print();
 const t=add('table',''),th=add('thead','',t),tr=add('tr','',th);r.sheets[0].rows[0].forEach(x=>add('th',x,tr));const body=add('tbody','',t);r.sheets[0].rows.slice(1).forEach(row=>{const tr=add('tr','',body);row.forEach(x=>add('td',x,tr));});win.focus();
}
function mount(parent,{kind,load}){
 if(!parent||parent.querySelector('[data-hva-kt-export]'))return;
 const root=document.createElement('section');root.dataset.hvaKtExport='1';root.style.cssText='margin:14px 0;padding:14px;border:1px solid #bdd5f4;border-radius:12px;background:#fff;color:#173b69';
 root.innerHTML='<strong style="font-size:16px;color:#1c6bff">'+(kind==='personal'?'XUẤT LỊCH CÁ NHÂN':'XUẤT LỊCH TỔ / TOÀN TRƯỜNG')+'</strong><div style="display:flex;flex-wrap:wrap;gap:8px;margin:10px 0;align-items:end"><label>Trạng thái<br><select data-status><option value="">Tất cả lịch đang xử lý / đã duyệt</option><option value="WAIT_TTCM">Chờ TTCM</option><option value="WAIT_BGH">Chờ BGH</option><option value="APPROVED">Đã phê duyệt</option></select></label><label>Trình bày<br><select data-view></select></label><label>Tìm lớp, môn, GV, phòng<br><input data-query type="search" maxlength="100"></label></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" data-excel style="background:#08754f;color:white;border:0;border-radius:8px;padding:10px 14px;font-weight:700">TẢI EXCEL (.xlsx)</button><button type="button" data-print style="background:#1c6bff;color:white;border:0;border-radius:8px;padding:10px 14px;font-weight:700">XEM TRƯỚC PDF</button><button type="button" data-pdf style="background:#1c6bff;color:white;border:0;border-radius:8px;padding:10px 14px;font-weight:700">TẢI PDF</button></div><p data-msg role="status" aria-live="polite" style="font-size:13px;margin:8px 0 0">Xuất theo quyền tài khoản; không thay đổi lịch.</p>';
 const q=s=>root.querySelector(s),state=q('[data-status]'),view=q('[data-view]'),msg=q('[data-msg]'),buttons=[q('[data-excel]'),q('[data-print]'),q('[data-pdf]')],inputs=[state,view,q('[data-query]')];
 inputs.forEach(e=>e.style.cssText='min-height:38px;border:1px solid #93b8e8;border-radius:7px;padding:6px;max-width:100%;font-size:14px');
 if(kind==='personal')state.add(new Option(labels.DRAFT,'DRAFT'));
 Object.entries(views).filter(([k])=>kind!=='personal'||!['teacher','team'].includes(k)).forEach(([k,v])=>view.add(new Option(v,k)));
 const run=async mode=>{
  [...buttons,...inputs].forEach(b=>b.disabled=true);msg.style.color='#b3262e';msg.textContent='Đang tải dữ liệu – Thầy/cô vui lòng không thao tác!';
  const opts={status:state.value,view:view.value,query:q('[data-query]').value.trim()};let w=null;
  try{if(mode==='print'){w=window.open('','_blank');if(!w)throw Error('Trình duyệt chặn cửa sổ in. Cho phép mở cửa sổ rồi thử lại.');w.document.body.textContent='Đang tải lịch đã xác thực…';}
   const s=scope(await load(),kind),r=report(s,opts);if(!r.count)throw Error('Không có lịch phù hợp để xuất.');
   const filename='HVA_EDOS_LICH_KT_'+s.kind.toUpperCase()+'_'+new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'});if(mode==='excel')download(xlsx(r),filename+'.xlsx');else if(mode==='pdf'){const p=await pdfBlob(r);download(p.blob,filename+'.pdf');}else {const p=await pdfBlob(r);previewPdf(r,w,p,filename);}
   msg.style.color='#08754f';msg.textContent='Đã tạo '+r.count+' ca từ dữ liệu máy chủ. '+(mode==='print'?'Cuộn xem từng trang, chọn Tải PDF ở cửa sổ mới.':'Kiểm tra thư mục tải xuống.');
  }catch(e){if(w)w.close();msg.textContent='Chưa xuất được: '+e.message;}
  finally{[...buttons,...inputs].forEach(b=>b.disabled=false);}
 };
 buttons[0].onclick=()=>void run('excel');buttons[1].onclick=()=>void run('print');buttons[2].onclick=()=>void run('pdf');parent.append(root);
}
g.HVAKTExport=Object.freeze({mount,scope,report,workbook,xlsx,pdfPack});
})(typeof window==='undefined'?globalThis:window);
