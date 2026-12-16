/* NVS: không cache dữ liệu người dùng hoặc API. EDOS PUSH V1. */
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
function edosPushOptions(id,test){
 const personal=id.startsWith('note-');
 return {body:personal?'Đến giờ nhắc việc. Mở Lịch của tôi để xem.':test?'Đây là thông báo kiểm thử trên thiết bị, không phải thông báo từ máy chủ.':'Thầy/cô có thông báo mới. Mở HVA-EDOS để xem nội dung.',
 icon:new URL('./android-chrome-192x192.png',self.registration.scope).href,
 tag:'edos-'+id,data:{kind:'EDOS_PUSH_V1',personal,test:!!test},renotify:false};
}
self.addEventListener('push',e=>{
 e.waitUntil((async()=>{
  let p;try{p=e.data?.json()}catch(_){return}
  if(p?.kind!=='EDOS_PUSH_V1'||typeof p.id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(p.id))return;
  await self.registration.showNotification('HVA-EDOS',edosPushOptions(p.id,false));
 })());
});
self.addEventListener('notificationclick',e=>{
 if(e.notification.data?.kind!=='EDOS_PUSH_V1')return;
 e.notification.close();
 e.waitUntil((async()=>{
  if(e.notification.data.personal){await self.clients.openWindow(new URL('./LichCongTac.html?view=personal&from=homecalendar',self.registration.scope).href);return;}
  const target=new URL('./index.html',self.registration.scope).href;
  const list=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const client=list.find(c=>c.url.split(/[?#]/)[0]===target);
  if(client){await client.focus();client.postMessage({kind:'EDOS_OPEN_NOTICE'});return}
  await self.clients.openWindow(target+'?edosNotice=1');
 })());
});
