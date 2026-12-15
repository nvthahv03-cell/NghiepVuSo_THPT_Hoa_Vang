/* AUTO03: gợi ý đối tượng và ngày từ căn cứ đã kiểm tra. Không chọn người nhận, không điền hạn, không ghi dữ liệu. */
(function(){'use strict';
function auto03Preview(items,groups){
 const norm=s=>String(s||'').normalize('NFC').toLocaleLowerCase('vi').replace(/\s+/g,' ').trim();
 const dates=[],targets=[];
 for(const x of items){
  if(x.kind==='THOI_HAN'){
   const text=norm(x.quote);
   const pattern=/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](20\d{2})\b|ngày\s+(\d{1,2})\s+tháng\s+(\d{1,2})\s+năm\s+(20\d{2})/gu;
   const matches=[...text.matchAll(pattern)];
   for(const m of matches){
    const iso=(m[3]||m[6])+'-'+(m[2]||m[5]).padStart(2,'0')+'-'+(m[1]||m[4]).padStart(2,'0'),d=new Date(iso+'T00:00:00Z');
    if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==iso)continue;
    dates.push({date:iso,page:x.page,quote:x.quote});
   }
  }
  if(x.kind==='DOI_TUONG'){
   const q=norm(x.quote);
   for(const g of groups){
    if(!['TEAM','GVCN','WORKGROUP'].includes(g.kind)&&g.groupKey!=='BGH')continue;
    const label=norm(g.tenTo);
    if(label.length<5)continue;
    const escaped=label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    if(!new RegExp('(?:^|[^\\p{L}\\p{N}])'+escaped+'(?:$|[^\\p{L}\\p{N}])','u').test(q))continue;
    const count=new Set((g.members||[]).map(p=>String(p.username||'').trim()).filter(Boolean)).size;
    if(count)targets.push({label:g.tenTo,count,page:x.page,quote:x.quote});
   }
  }
 }
 return {dates,targets,distinctDates:[...new Set(dates.map(x=>x.date))],requiresReview:true};
}
function council(groups){if(!Array.isArray(groups))throw Error('Danh mục nhân sự không hợp lệ.');const list=groups.filter(g=>g?.kind==='COUNCIL');if(list.length!==1||!Array.isArray(list[0].members)||!list[0].members.length)throw Error('Không xác minh được nhóm Hội đồng duy nhất.');const ids=new Set();for(const p of list[0].members){const id=String(p?.username||'').trim();if(!id||ids.has(id))throw Error('Danh sách Hội đồng thiếu hoặc trùng tài khoản.');ids.add(id);}return {group:list[0],ids:[...ids].sort()};}
window.HVA_EDOS_AUTO03=Object.freeze({preview:auto03Preview,council});
})();
