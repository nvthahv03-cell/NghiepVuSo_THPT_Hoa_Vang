/* Explicit, read-only connectivity check. Uses existing EDOS auth; never sends a demo record or stores a response. */
(function(root){
 'use strict';
 const API='https://script.google.com/macros/s/AKfycbzZBemNxnkqhIT2iz0CdtdFJqhlOu8LgZMzmnNjMxSGZRrz-ULuvEZb7MbKoufelWNY/exec';
 async function checkSource(){
   const auth=root.HVAPersonnel?.ensureAuth?.();
   if(!auth?.getSessionState?.().validLocal)return {kind:'auth',message:'Đăng nhập lại EDOS để kiểm tra nguồn.'};
   const controller=new AbortController();
   const t=setTimeout(()=>controller.abort(),20000);
   try{
     const response=await auth.postJson(API,{action:'sdbV2',op:'list'},{signal:controller.signal,redirect:'follow',cache:'no-store'});
     if(!response.ok)return {kind:'error',message:'Không kết nối được máy chủ SĐB V2 (HTTP '+response.status+').'};
     const raw=await response.text();if(raw.length>3000000)return {kind:'error',message:'Phản hồi nguồn quá lớn; cần kiểm tra cấu hình.'};
     let data;try{data=JSON.parse(raw)}catch(_){return {kind:'error',message:'Máy chủ chưa trả phản hồi SĐB V2 hợp lệ.'}}
     if(data.ok===true&&data.pilot===true&&Array.isArray(data.lessons)&&typeof data.actor?.id==='string'){
       return {kind:'ready',message:'Nguồn thử đã phản hồi '+data.lessons.length+' tiết trong phạm vi tài khoản. Chưa mở ghi sổ chính thức.'};
     }
     if(['AUTH','FORBIDDEN'].includes(data.code))return {kind:'auth',message:'Phiên hoặc quyền truy cập nguồn SĐB V2 chưa hợp lệ.'};
     return {kind:'pending',message:'SĐB V2 chưa sẵn sàng: cần xác nhận triển khai Router, nguồn TKB/PCCM/PPCT và cấu hình.'};
   }catch(e){return {kind:'error',message:e?.name==='AbortError'?'Quá thời gian kết nối nguồn SĐB V2.':'Chưa kết nối được nguồn SĐB V2.'};}
   finally{clearTimeout(t);}
 }
 const button=root.document?.getElementById('sdbV2CheckSource'), status=root.document?.getElementById('sdbV2SourceStatus');
 if(!button||!status)return;
 button.addEventListener('click',async()=>{if(button.disabled)return;button.disabled=true;status.textContent='Đang kiểm tra nguồn EDOS…';try{status.textContent=(await checkSource()).message;}catch(_){status.textContent='Chưa kết nối được nguồn SĐB V2.';}finally{button.disabled=false;}});
})(typeof window==='undefined'?globalThis:window);
