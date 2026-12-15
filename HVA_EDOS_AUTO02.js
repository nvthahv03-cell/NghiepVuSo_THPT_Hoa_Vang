/* AUTO02: chỉ kiểm tra căn cứ nguyên văn, không ghi dữ liệu, không xác nhận ngữ nghĩa. */
(function(){'use strict';
function auto02Canon(s){return String(s||'').normalize('NFC').replace(/\s+/g,' ').trim();}
function auto02Plan(raw,text){
 const types=['NHIEM_VU','DOI_TUONG','THOI_HAN','SAN_PHAM','DIEU_KIEN'];
 if(!raw||!Array.isArray(raw.items)||raw.items.length>20)throw Error('Cấu trúc phương án không hợp lệ.');
 const pages=new Map();
 const chunks=String(text||'').split(/^\[Trang (\d+)\][ \t]*\r?\n/m);
 for(let i=1;i<chunks.length;i+=2){const n=Number(chunks[i]);if(pages.has(n)||!auto02Canon(chunks[i+1]))throw Error('Trang PDF không hợp lệ.');pages.set(n,auto02Canon(chunks[i+1]));}
 if(!pages.size)throw Error('Chưa có nội dung PDF theo trang.');
 const seen=new Set(),items=raw.items.map(x=>{
  if(!x||!types.includes(x.kind)||!Number.isSafeInteger(x.page)||!pages.has(x.page)||typeof x.quote!=='string')throw Error('Căn cứ không đúng cấu trúc.');
  const q=auto02Canon(x.quote);if(q.length<8||q.length>600||!pages.get(x.page).includes(q))throw Error('Không tìm thấy trích đoạn tại trang '+x.page+'.');
  const key=x.kind+'|'+x.page+'|'+q;if(seen.has(key))throw Error('Trùng trích đoạn.');seen.add(key);return {kind:x.kind,page:x.page,quote:q};
 });
 return {items,missing:types.filter(k=>!items.some(x=>x.kind===k))};
}
window.HVA_EDOS_AUTO02=Object.freeze({validate:auto02Plan});
})();
