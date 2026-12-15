/* AUTO01 R2: phân biệt văn bản đến/đi, không tự chọn khi trùng. */
(function(){'use strict';
function norm(v){return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toUpperCase().trim().replace(/\s+/g,' ');}
function command(v){const s=norm(v).replace(/[.!?,]+$/,'').trim();const m=s.match(/^TRIEN KHAI(?: CHO THAY| CHO CO| GIUP THAY| GIUP CO)? (?:VAN BAN|VB|CONG VAN|CV)(?: (DI|DEN))?(?: SO)? (\d{1,8}(?:\s*\/\s*[A-Z0-9]+(?:[-&.][A-Z0-9]+)*)?)(?: (?:VAN BAN |VB )?(DI|DEN))?$/);if(!m||m[1]&&m[3]&&m[1]!==m[3])return null;return {code:m[2].replace(/\s+/g,''),group:m[1]||m[3]||'ALL'};}
function parse(v){return command(v)?.code||null;}
function resolve(v,docs){const c=command(v);if(!c)return {state:'UNRECOGNIZED',matches:[]};const matches=(Array.isArray(docs)?docs:[]).filter(d=>d&&['DEN','DI'].includes(d.group)&&(c.group==='ALL'||d.group===c.group)&&typeof d.id==='string'&&d.id&&typeof d.soHieu==='string').filter(d=>{const n=norm(d.soHieu).replace(/\s+/g,'');return c.code.includes('/')?n===c.code:n===c.code||n.startsWith(c.code+'/');});return {state:matches.length===1?'UNIQUE':matches.length?'AMBIGUOUS':'NOT_FOUND',code:c.code,group:c.group,matches};}
window.HVA_EDOS_AUTO01=Object.freeze({parse,resolve,command});
})();
