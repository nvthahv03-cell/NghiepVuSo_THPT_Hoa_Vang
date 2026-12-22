import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import {
  generateRegistrationOptions, generateAuthenticationOptions,
  verifyRegistrationResponse, verifyAuthenticationResponse
} from '@simplewebauthn/server';

export const RP_ID = 'nvthahv03-cell.github.io';
export const ORIGIN = 'https://' + RP_ID;
const VERSION = 'edos-passkey-staging-1';
const b64 = (s, min = 1, max = 4096) => {
  if (typeof s !== 'string' || s.length < min || s.length > max || !/^[A-Za-z0-9_-]+$/.test(s)) throw Error('invalid');
  const bytes = Buffer.from(s, 'base64url');
  if (bytes.toString('base64url') !== s) throw Error('invalid');
  return bytes;
};
const idList = (ids) => {
  if (!Array.isArray(ids) || ids.length > 16) throw Error('invalid');
  return ids.map(id => { b64(id); return { id }; });
};
const validCounter = n => Number.isSafeInteger(n) && n >= 0 && n <= 0xffffffff;
function requireClientData(response, type) {
  if (!response || response.type !== 'public-key' || response.id !== response.rawId) throw Error('invalid');
  b64(response.id);
  const data = JSON.parse(b64(response.response?.clientDataJSON, 10, 8192).toString('utf8'));
  if (data.type !== type || data.origin !== ORIGIN || data.crossOrigin === true || data.topOrigin) throw Error('invalid');
}
export async function bridge(p) {
  switch (p.op) {
    case 'registrationOptions': {
      const userID = b64(p.handle, 22, 86);
      if (userID.length > 64) throw Error('invalid');
      const options = await generateRegistrationOptions({
        rpName: 'HVA-EDOS', rpID: RP_ID, userID,
        userName: p.handle, userDisplayName: 'HVA-EDOS',
        timeout: 120000, attestationType: 'none',
        excludeCredentials: idList(p.ids),
        authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', userVerification: 'required' },
        supportedAlgorithmIDs: [-7, -257],
      });
      return { ok: true, options };
    }
    case 'authenticationOptions': {
      const options = await generateAuthenticationOptions({
        rpID: RP_ID, timeout: 120000, userVerification: 'required',
        allowCredentials: idList(p.ids)
      });
      if (!options.allowCredentials?.length) throw Error('invalid');
      return { ok: true, options };
    }
    case 'verifyRegistration': {
      b64(p.challenge, 32, 128);
      requireClientData(p.response, 'webauthn.create');
      const { verified, registrationInfo } = await verifyRegistrationResponse({
        response: p.response, expectedChallenge: p.challenge, expectedOrigin: ORIGIN,
        expectedRPID: RP_ID, requireUserVerification: true, supportedAlgorithmIDs: [-7,-257],
      });
      if (!verified || !registrationInfo || !registrationInfo.userVerified) throw Error('not verified');
      const c = registrationInfo.credential;
      return { ok: true, credential: { id: c.id, publicKey: Buffer.from(c.publicKey).toString('base64url'), counter: c.counter } };
    }
    case 'verifyAuthentication': {
      b64(p.challenge, 32, 128);
      const c = p.credential;
      if (!c || !validCounter(c.counter) || c.id !== p.response?.id) throw Error('invalid');
      requireClientData(p.response, 'webauthn.get');
      // Some non-discoverable authenticators omit userHandle. When returned it must match.
      const handle = p.response.response.userHandle;
      if (handle != null && handle !== p.handle) throw Error('invalid');
      const { verified, authenticationInfo } = await verifyAuthenticationResponse({
        response: p.response, expectedChallenge: p.challenge, expectedOrigin: ORIGIN,
        expectedRPID: RP_ID, requireUserVerification: true,
        credential: { id: c.id, publicKey: b64(c.publicKey, 20, 8192), counter: c.counter }
      });
      if (!verified || !authenticationInfo.userVerified || !validCounter(authenticationInfo.newCounter)) throw Error('not verified');
      return { ok:true, counter: authenticationInfo.newCounter };
    }
    case 'ping': return { ok:true, version:VERSION };
    default: throw Error('invalid');
  }
}
function respond(res, status, data) {
  res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  res.end(JSON.stringify(data));
}
export function makeServer(secret = process.env.EDOS_BRIDGE_SECRET || '') {
  const expected = Buffer.from('Bearer '+secret);
  const ready = /^[A-Za-z0-9_-]{43,128}$/.test(secret);
  return createServer({ requestTimeout: 15000, headersTimeout: 10000, maxHeaderSize: 8192 }, async (req,res) => {
    if (req.method === 'GET' && req.url === '/healthz') return respond(res,200,{ok:true,version:VERSION,configured:ready});
    if (req.method !== 'POST' || req.url !== '/v1/bridge') return respond(res,404,{ok:false});
    const auth=Buffer.from(req.headers.authorization || '');
    if (!ready || auth.length !== expected.length || !timingSafeEqual(auth,expected)) return respond(res,401,{ok:false});
    if (!String(req.headers['content-type'] || '').startsWith('application/json')) return respond(res,415,{ok:false});
    try {
      let n=0; const parts=[];
      for await (const chunk of req) {
        n+=chunk.length;
        if (n>65536) { respond(res,413,{ok:false}); return; }
        parts.push(chunk);
      }
      const p=JSON.parse(Buffer.concat(parts).toString('utf8'));
      if (!p || typeof p!=='object'||Array.isArray(p)) throw Error('invalid');
      const result=await bridge(p);
      return respond(res,200,result);
    } catch (_) {
      // Never log clientData, credentials, request body, or the bridge secret.
      if (!res.headersSent) respond(res,400,{ok:false,message:'Verification failed'});
    }
  });
}
if(process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const app=makeServer();
  app.listen(Number(process.env.PORT||10000),'0.0.0.0',()=>console.log('EDOS verifier listening'));
}
