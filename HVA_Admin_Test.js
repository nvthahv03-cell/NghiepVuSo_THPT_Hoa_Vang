/* Shared BGH Admin entry. No role switching and no write actions. */
(()=>{'use strict';
const API='https://script.google.com/macros/s/AKfycbzZBemNxnkqhIT2iz0CdtdFJqhlOu8LgZMzmnNjMxSGZRrz-ULuvEZb7MbKoufelWNY/exec';
if(window.HVAAdminTestEntry)return;window.HVAAdminTestEntry=true;
const path=location.pathname.split('/').pop()||'index.html';
const make=(tag,text)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;return el;};
let button,dialog,verified='',seq=0,loading=false;
function auth(){return window.HVAPersonnel?.ensureAuth?.();}
function token(){try{const a=auth();return a?.getSessionState?.().validLocal?String(a.withAuthBody({}).sessionToken||''):''}catch(_){return '';}}
function close(){if(dialog?.open)dialog.close();}
function hide(){verified='';if(button)button.hidden=true;close();}
async function check(){
 const t=token();if(!t){hide();return;}if(verified===t||loading)return;hide();loading=true;const epoch=++seq;
 try{const c=new AbortController(),timer=setTimeout(()=>c.abort(),15000);let r;try{r=await auth().postJson(API,{action:'a13HopCapabilities'},{signal:c.signal});}finally{clearTimeout(timer);}
 const d=await r.json();if(epoch===seq&&t===token()&&r.ok&&d.success===true&&d.version==='A13_HOP_R2'&&d.canReadAll===true){verified=t;button.hidden=false;}}
 catch(_){}finally{loading=false;if(t!==token()&&token())void check();}
}
function init(){
 if(document.getElementById('hva-admin-test-entry'))return;
 const style=make('style','#hva-admin-test-entry[hidden]{display:none!important}#hva-admin-test-entry{background:#ff9b25;color:#17334f;border:1px solid #ffe2ba;font:700 13px/1.2 "Segoe UI",Arial,sans-serif;border-radius:8px;padding:8px 13px;min-height:36px;cursor:pointer;white-space:nowrap;flex:none}#hva-admin-test-dialog{width:min(480px,92vw);border:1px solid #c9d9ee;border-radius:14px;padding:20px;color:#17334f;background:#fff;font:15px/1.5 "Segoe UI",Arial,sans-serif}#hva-admin-test-dialog::backdrop{background:#102b5366}#hva-admin-test-dialog a{display:block;color:#1c6bff;font-weight:700;text-decoration:none;border:1px solid #c6dcff;padding:12px;border-radius:8px;margin:10px 0}#hva-admin-test-dialog button{cursor:pointer;border:1px solid #c6d8ee;border-radius:8px;background:white;color:#1556cb;padding:8px 16px;font-weight:700}');
 document.head.append(style);button=make('button','Admin');button.id='hva-admin-test-entry';button.type='button';button.hidden=true;button.title='Admin – Kiểm thử nghiệp vụ';button.setAttribute('aria-haspopup','dialog');
 const menuHost=document.querySelector('#nvsMenuPanel[data-admin-entry="menu"]');
 const host=menuHost||document.querySelector('.hva-pro-tools,.edos-ub-actions,.headright,.head-row')||document.querySelector('#hva-spaces')||document.querySelector('main')||document.body;
 if(menuHost){button.textContent='Quản trị – Kiểm thử';button.title='Mở công cụ kiểm thử dành cho BGH';}
 if(host.id==='hva-spaces'||host.tagName==='MAIN'||host===document.body){button.style.cssText='position:fixed;right:14px;bottom:18px;z-index:950';document.body.append(button);}else host.append(button);
 dialog=make('dialog');dialog.id='hva-admin-test-dialog';dialog.setAttribute('aria-label','Admin – Kiểm thử');const title=make('h2','ADMIN – KIỂM THỬ');title.style.cssText='font-size:18px;color:#1c6bff;margin:0 0 8px';
 const desc=make('p','Chỉ BGH được xác thực. Không thay đổi vai trò hoặc quyền tài khoản; không ghi dữ liệu chính thức.');
 const link=make('a','Kiểm thử TTCM · A.1.3 Biên bản họp tổ chuyên môn');link.href='./NVS_A13_SoHoatDongTo.html?type=hop&test=1&rev=20261211-meeting-r5';link.addEventListener('click',e=>{if(!verified||verified!==token()){e.preventDefault();hide();}});
 const note=make('p','Các tác vụ khác: chưa có bộ kiểm thử riêng. Không mở quyền ghi thật từ Admin.');note.style.color='#526a80';
 const exit=make('button','Đóng');exit.type='button';exit.onclick=close;dialog.append(title,desc,link,note,exit);document.body.append(dialog);
 button.onclick=()=>{if(!verified||verified!==token()){hide();void check();return;}if(menuHost){menuHost.hidden=true;document.getElementById('nvsMenuToggle')?.setAttribute('aria-expanded','false');}dialog.showModal();};
 window.addEventListener('focus',()=>{if(verified!==token())hide();void check();});
 window.addEventListener('storage',()=>{if(verified!==token()){seq++;hide();void check();}});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(verified!==token())hide();void check();}});
 // Detect local login/logout without sending repeated authenticated requests.
 let observed=token();setInterval(()=>{const t=token();if(t!==observed){observed=t;if(verified!==t){seq++;hide();void check();}}},1200);
 void check();
}
function boot(){if(window.HVAPersonnel?.ensureAuth){init();return;}const existing=[...document.scripts].find(x=>/\/HVA_Personnel\.js(?:\?|$)/.test(x.src));if(existing){existing.addEventListener('load',init,{once:true});if(window.HVAPersonnel?.ensureAuth)init();return;}const script=make('script');script.src='./HVA_Personnel.js?v=20261211-admin';script.onload=init;document.head.append(script);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
