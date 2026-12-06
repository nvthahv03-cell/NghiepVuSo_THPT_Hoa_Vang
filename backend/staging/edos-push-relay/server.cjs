'use strict';
const http=require('node:http'),crypto=require('node:crypto'),webpush=require('web-push');
const {EDOS_RELAY_SECRET,VAPID_SUBJECT,VAPID_PUBLIC_KEY,VAPID_PRIVATE_KEY}=process.env;
if(!EDOS_RELAY_SECRET||EDOS_RELAY_SECRET.length<32||!VAPID_SUBJECT||!VAPID_PUBLIC_KEY||!VAPID_PRIVATE_KEY)throw Error('Missing EDOS relay configuration');
webpush.setVapidDetails(VAPID_SUBJECT,VAPID_PUBLIC_KEY,VAPID_PRIVATE_KEY);
function authorized(req){
 const a=Buffer.from(req.headers.authorization||''),b=Buffer.from('Bearer '+EDOS_RELAY_SECRET);
 return a.length===b.length&&crypto.timingSafeEqual(a,b);
}
function safeSubscription(s){
 if(!s||typeof s.endpoint!=='string'||s.endpoint.length>2048||!s.keys)return false;
 let u;try{u=new URL(s.endpoint)}catch(_){return false}
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash)return false;
 const host=u.hostname;
 if(!['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','push.services.mozilla.com'].includes(host)&&!host.endsWith('.push.apple.com'))return false;
 return /^[A-Za-z0-9_-]{87}$/.test(s.keys.p256dh||'')&&/^[A-Za-z0-9_-]{22}$/.test(s.keys.auth||'');
}
function reply(res,code,data){res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
async function read(req){let n=0,parts=[];for await(const chunk of req){n+=chunk.length;if(n>16384)throw Error('Too large');parts.push(chunk)}return JSON.parse(Buffer.concat(parts).toString('utf8'))}
const server=http.createServer(async(req,res)=>{
 if(req.method!=='POST'||req.url!=='/send')return reply(res,404,{ok:false});
 if(!authorized(req))return reply(res,403,{ok:false});
 try{
 const p=await read(req);
 if(!safeSubscription(p.subscription)||typeof p.id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(p.id))return reply(res,400,{ok:false});
 try{
 const result=await webpush.sendNotification(p.subscription,JSON.stringify({kind:'EDOS_PUSH_V1',id:p.id}),{TTL:300,urgency:'normal',timeout:10000});
 return reply(res,200,{ok:true,status:result.statusCode});
 }catch(e){return reply(res,200,{ok:false,status:Number(e.statusCode)||0,gone:[404,410].includes(e.statusCode)});}
 }catch(_){return reply(res,400,{ok:false});}
});
server.requestTimeout=15000;server.headersTimeout=10000;server.listen(Number(process.env.PORT)||8080,'0.0.0.0');
