import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes, createHash, generateKeyPairSync, sign} from 'node:crypto';
import {encodeCBOR} from '@levischuck/tiny-cbor';
import {bridge, makeServer, RP_ID, ORIGIN} from './server.mjs';

const b64=x=>Buffer.from(x).toString('base64url');
const digest=x=>createHash('sha256').update(x).digest();
const {privateKey,publicKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
const jwk=publicKey.export({format:'jwk'});
const cose=encodeCBOR(new Map([[1,2],[3,-7],[-1,1],[-2,Buffer.from(jwk.x,'base64url')],[-3,Buffer.from(jwk.y,'base64url')]]));
const handle=b64(randomBytes(32)), idBytes=randomBytes(32), id=b64(idBytes);
const rpHash=digest(RP_ID);
function authData(flags,counter){
 const n=Buffer.alloc(4);n.writeUInt32BE(counter);
 return Buffer.concat([rpHash,Buffer.from([flags]),n]);
}
function client(type,challenge,origin=ORIGIN,extra={}){
 return Buffer.from(JSON.stringify({type,challenge,origin,crossOrigin:false,...extra}));
}
function registration(challenge,flags=0x45,origin=ORIGIN){
 const l=Buffer.alloc(2);l.writeUInt16BE(idBytes.length);
 const a=Buffer.concat([authData(flags,0),Buffer.alloc(16),l,idBytes,cose]);
 const att=encodeCBOR(new Map([['fmt','none'],['attStmt',new Map()],['authData',a]]));
 return {id,rawId:id,type:'public-key',response:{clientDataJSON:b64(client('webauthn.create',challenge,origin)),attestationObject:b64(att)},clientExtensionResults:{}};
}
function authentication(challenge,counter=1,flags=0x05,origin=ORIGIN,clientExtra={}){
 const data=client('webauthn.get',challenge,origin,clientExtra),a=authData(flags,counter);
 const signature=sign('sha256',Buffer.concat([a,digest(data)]),privateKey);
 return {id,rawId:id,type:'public-key',response:{clientDataJSON:b64(data),authenticatorData:b64(a),signature:b64(signature),userHandle:handle},clientExtensionResults:{}};
}
test('real P-256 registration and authentication, negative verification cases',async()=>{
 const r=await bridge({op:'registrationOptions',handle,ids:[]});
 assert.equal(r.options.authenticatorSelection.userVerification,'required');
 assert.equal(r.options.rp.id,RP_ID);
 const challenge=r.options.challenge;
 const verified=await bridge({op:'verifyRegistration',challenge,response:registration(challenge)});
 assert.equal(verified.credential.id,id);
 assert.equal(verified.credential.counter,0);
 await assert.rejects(bridge({op:'verifyRegistration',challenge,response:registration(challenge,0x41)})); // no UV
 await assert.rejects(bridge({op:'verifyRegistration',challenge,response:registration(challenge,0x45,'https://other.example')}));
 await assert.rejects(bridge({op:'verifyRegistration',challenge:b64(randomBytes(32)),response:registration(challenge)}));
 const a=await bridge({op:'authenticationOptions',ids:[id]});
 assert.equal(a.options.userVerification,'required');
 const opts={op:'verifyAuthentication',handle,challenge:a.options.challenge,credential:verified.credential};
 const result=await bridge({...opts,response:authentication(a.options.challenge)});
 assert.equal(result.counter,1);
 await assert.rejects(bridge({...opts,response:authentication(a.options.challenge,1,0x01)}));
 await assert.rejects(bridge({...opts,response:authentication(a.options.challenge,1,0x05,'https://other.example')}));
 await assert.rejects(bridge({...opts,response:authentication(a.options.challenge,1,0x05,ORIGIN,{crossOrigin:true})}));
 await assert.rejects(bridge({...opts,response:authentication(b64(randomBytes(32)))}));
 await assert.rejects(bridge({...opts,handle:b64(randomBytes(32)),response:authentication(a.options.challenge)}));
 await assert.rejects(bridge({...opts,credential:{...verified.credential,counter:1},response:authentication(a.options.challenge)}));
 const bad=authentication(a.options.challenge);bad.response.signature=b64(randomBytes(64));
 await assert.rejects(bridge({...opts,response:bad}));
 const wrong=authentication(a.options.challenge);wrong.id=wrong.rawId=b64(randomBytes(32));
 await assert.rejects(bridge({...opts,response:wrong}));
});
test('bridge access control and health',async(t)=>{
 const secret=b64(randomBytes(32)); const server=makeServer(secret);
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>server.close());const url='http://127.0.0.1:'+server.address().port;
 assert.equal((await (await fetch(url+'/healthz')).json()).configured,true);
 const call=(auth,data)=>fetch(url+'/v1/bridge',{method:'POST',headers:{'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+auth}:{})},body:JSON.stringify(data)});
 assert.equal((await call('',{op:'ping'})).status,401);
 assert.equal((await call(b64(randomBytes(32)),{op:'ping'})).status,401);
 const r=await call(secret,{op:'ping'});assert.equal(r.status,200);assert.equal((await r.json()).ok,true);
 assert.equal((await call(secret,{op:'unknown'})).status,400);
});
