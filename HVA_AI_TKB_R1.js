/* EDOS AI TKB R1: exact read-only lookup, base schedule only. */
(function(){'use strict';
function fold(v){return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().trim().replace(/\s+/g,' ');}
const dayMap={"2":"Hai","3":"Ba","4":"Tư","5":"Năm","6":"Sáu","7":"Bảy","hai":"Hai","ba":"Ba","tu":"Tư","nam":"Năm","sau":"Sáu","bay":"Bảy"},subjects={"dia":"dia li","dia ly":"dia li","dia li":"dia li","toan":"toan","van":"ngu van","ngu van":"ngu van","anh":"tieng anh","tieng anh":"tieng anh","ly":"vat li","li":"vat li","vat ly":"vat li","vat li":"vat li","hoa":"hoa hoc","hoa hoc":"hoa hoc","sinh":"sinh hoc","sinh hoc":"sinh hoc","su":"lich su","lich su":"lich su","tin":"tin hoc","tin hoc":"tin hoc","cong nghe":"cong nghe"};
function parse(q){
 const s=fold(q).replace(/[?!.,;]+/g,' ').replace(/\s+/g,' ').trim();
 const m=s.match(/^(hom nay|thu (?:hai|ba|tu|nam|sau|bay|[2-7]))\s+(?:(sang|chieu)\s+)?(?:co|thay)\s+(.+?)\s+(?:co day(?: khong)?|day(?: lop nao| lop may| mon gi| bao nhieu tiet| tiet nao)?)(?:\s+(?:lop may|lop nao|bao nhieu tiet|tiet nao|mon gi))*$/);
 if(!m)return null;
 let name=m[3],subject='';for(const k of Object.keys(subjects).sort((a,b)=>b.length-a.length)){if(name.endsWith(' '+k)){name=name.slice(0,-k.length-1);subject=subjects[k];break;}}
 if(!name||/^(?:nao|gi|khong)$/.test(name))return null;
 return {today:m[1]==='hom nay',day:dayMap[m[1].slice(4)]||'',session:m[2]||'',name,subject};
}
function vnDay(date){const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);const get=t=>parts.find(x=>x.type===t)?.value;const iso=get('year')+'-'+get('month')+'-'+get('day');const day=['Chủ nhật','Hai','Ba','Tư','Năm','Sáu','Bảy'][new Date(iso+'T00:00:00Z').getUTCDay()];return {iso,day};}
function resolve(q,db,date){
 const p=parse(q);if(!p)return {state:'UNRECOGNIZED'};
 if(!Array.isArray(db?.teachers)||db.teachers.some(x=>!x||typeof x.name!=='string'||!Array.isArray(x.lessons)||x.lessons.some(r=>!Array.isArray(r)||r.length<4||!Number.isInteger(Number(r[1]))||Number(r[1])<1||Number(r[1])>10)))return {state:'INVALID_SOURCE'};
 const now=vnDay(date),day=p.today?now.day:p.day;
 const candidates=db.teachers.filter(t=>{const n=fold(t.name);return n===p.name||n.endsWith(' '+p.name);});
 if(!candidates.length)return {state:'NOT_FOUND'};
 const matched=p.subject?candidates.filter(t=>t.lessons.some(r=>(subjects[fold(r[3])]||fold(r[3]))===p.subject)):candidates;
 if(!matched.length)return {state:'SUBJECT_UNVERIFIED',names:candidates.map(t=>t.name)};
 if(matched.length!==1)return {state:'AMBIGUOUS',names:matched.map(t=>t.name)};
 const t=matched[0],rows=t.lessons.filter(r=>r[0]===day&&(!p.session||(p.session==='sang'?Number(r[1])<=5:Number(r[1])>5))).sort((a,b)=>Number(a[1])-Number(b[1]));
 return {state:'FOUND',name:t.name,day,date:p.today?now.iso:'',rows:rows.map(r=>({period:Number(r[1])>5?Number(r[1])-5:Number(r[1]),session:Number(r[1])>5?'Chiều':'Sáng',className:String(r[2]),subject:String(r[3])})),scope:'BASE_ONLY'};
}
window.HVA_AI_TKB_R1=Object.freeze({parse,resolve});
})();
