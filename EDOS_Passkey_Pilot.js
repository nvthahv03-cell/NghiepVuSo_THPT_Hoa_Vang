/* HVA-EDOS | Passkey trial. No network requests or DOM changes in normal login.
   Server also enforces administrator-approved pilot accounts. */
(function(){
  'use strict';
  if(new URLSearchParams(location.search).get('passkey_pilot')!=='1')return;
  const $=id=>document.getElementById(id);
  const supported=window.isSecureContext&&typeof PublicKeyCredential==='function'&&navigator.credentials;
  const methods=[$('edosBiometricLoginBtn'),$('edosDeviceLoginBtn')];
  const status=[$('edosBiometricState'),$('edosDeviceState')];
  const userField=$('dthtLoginUser'),passField=$('dthtLoginPass'),msg=$('dthtAuthMsg');
  const setup=$('edosPasskeySetupChoice'),dialog=$('edosPasskeySetup'),setupMsg=$('edosPasskeySetupMsg'),setupPw=$('edosPasskeyPassword');
  if(!userField||!passField||!msg||!setup||!dialog||methods.some(x=>!x)||status.some(x=>!x))return;
  let enabledFor='',pendingCheck=0,pilotBusy=false;
  const userName=()=>String(userField.value||'').trim().toLowerCase();
  const currentName=()=>String(currentUser().username||currentUser().tenDangNhap||'').trim().toLowerCase();
  const b64ToBuf=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),x=>x.charCodeAt(0));
  const bufToB64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  function decode(options,registration){
    if(registration&&typeof PublicKeyCredential.parseCreationOptionsFromJSON==='function')return PublicKeyCredential.parseCreationOptionsFromJSON(options);
    if(!registration&&typeof PublicKeyCredential.parseRequestOptionsFromJSON==='function')return PublicKeyCredential.parseRequestOptionsFromJSON(options);
    const x={...options,challenge:b64ToBuf(options.challenge)};
    if(registration)x.user={...x.user,id:b64ToBuf(x.user.id)};
    for(const k of ['excludeCredentials','allowCredentials'])if(Array.isArray(x[k]))x[k]=x[k].map(c=>({...c,id:b64ToBuf(c.id)}));
    return x;
  }
  function encode(c,registration){
    if(!c)throw Error('Đã hủy xác thực thiết bị.');
    if(typeof c.toJSON==='function')return c.toJSON();
    const r={clientDataJSON:bufToB64(c.response.clientDataJSON)};
    if(registration){
      r.attestationObject=bufToB64(c.response.attestationObject);
      if(c.response.getTransports)r.transports=c.response.getTransports();
    }else{
      r.authenticatorData=bufToB64(c.response.authenticatorData);r.signature=bufToB64(c.response.signature);
      r.userHandle=c.response.userHandle?bufToB64(c.response.userHandle):null;
    }
    return {id:c.id,rawId:bufToB64(c.rawId),type:c.type,response:r,clientExtensionResults:c.getClientExtensionResults(),authenticatorAttachment:c.authenticatorAttachment};
  }
  async function api(action,params={},timeout=45000){
    const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),timeout);
    try{
      const r=await fetch(DTHT_STANDALONE_BACKEND,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action,...params}),cache:'no-store',signal:ctl.signal});
      const data=await r.json();if(!r.ok||!data||data.ok!==true)throw Error(data?.message||'Đăng nhập nhanh chưa sẵn sàng.');
      return data;
    }finally{clearTimeout(timer);}
  }
  function markMethods(on,text){
    methods.forEach(b=>b.disabled=!on);
    status.forEach(s=>s.textContent=text);
  }
  async function refreshLogin(){
    const u=userName();if(enabledFor===u&&u)return;const seq=++pendingCheck;enabledFor='';markMethods(false,'Sắp có');
    if(!supported||!u||authToken())return;
    try{
      const data=await api('passkeyStatus',{username:u},8000);
      if(seq!==pendingCheck||userName()!==u||pilotBusy)return;
      if(data.enabled===true){enabledFor=u;markMethods(true,'Thử nghiệm');}
    }catch(_){}
  }
  async function refreshSettings(){
    setup.hidden=true;const u=currentName();
    if(!supported||!authToken()||!u||currentUser().mustChangePassword===true)return;
    try{const d=await api('passkeyStatus',{username:u},8000);if(u===currentName()&&authToken()&&d.enabled===true)setup.hidden=false;}catch(_){}
  }
  const errMsg=e=>e?.name==='NotAllowedError'?'Đã hủy hoặc thiết bị chưa có Passkey. Hãy đăng nhập bằng tài khoản.':e?.name==='AbortError'?'Máy chủ chậm phản hồi. Hãy dùng đăng nhập bằng tài khoản.':String(e?.message||'Không xác thực được Passkey.');
  async function quickLogin(){
    if(pilotBusy||edosLoginSubmitting||enabledFor!==userName())return;
    const username=userName();pilotBusy=true;edosLoginSubmitting=true;markMethods(false,'Đang xác thực');
    $('dthtLoginBtn').disabled=true;$('edosForgotPassword').disabled=true;userField.readOnly=passField.readOnly=true;
    msg.style.color='#075cad';msg.textContent='Đang kết nối đăng nhập nhanh…';
    try{
      const d=await api('passkeyLoginBegin',{username});
      msg.textContent='Mở khóa thiết bị theo hướng dẫn của điện thoại hoặc máy tính…';
      const c=await navigator.credentials.get({publicKey:decode(d.options,false)});
      const result=await api('passkeyLoginFinish',{challenge:d.challenge,response:encode(c,false)});
      if(!result.nguoiDung||typeof result.sessionToken!=='string'||!result.sessionToken||!Number.isFinite(Number(result.hetHanLuc))||Number(result.hetHanLuc)<=Date.now())throw Error('Máy chủ chưa cấp phiên hợp lệ.');
      const resultName=String(result.nguoiDung.username||result.nguoiDung.tenDangNhap||'').trim().toLowerCase();
      if(resultName!==username)throw Error('Tài khoản xác thực không khớp.');
      NVS_localStore.setItem('user',JSON.stringify(result.nguoiDung));
      NVS_localStore.setItem('hvaSessionToken',result.sessionToken);
      NVS_localStore.setItem('hvaSessionExpiresAt',String(result.hetHanLuc));
      NVS_localStore.setItem('hvaLastUsername',username);
      passField.value='';if(passField.type==='text')dthtTogglePassword();
      msg.textContent='';$('dthtAuth').classList.add('hidden');
      initPortal();window.dispatchEvent(new Event('nvs:login-success'));
      window.NVS_refreshRoleQuickSlot?.();window.HVA_refreshDieuHanhGate?.();window.NVS_refreshNotifications?.();
    }catch(e){msg.style.color='#be123c';msg.textContent=errMsg(e);}
    finally{pilotBusy=false;edosLoginSubmitting=false;userField.readOnly=passField.readOnly=false;$('dthtLoginBtn').disabled=false;$('edosForgotPassword').disabled=false;markMethods(enabledFor===userName(),'Thử nghiệm');}
  }
  let setupBusy=false;
  function setupLock(on){setupBusy=on;$('edosPasskeyCreate').disabled=on;$('edosPasskeyRevoke').disabled=on;setupPw.readOnly=on;}
  setup.addEventListener('click',()=>{setupPw.value='';setupMsg.textContent='';dialog.showModal();setupPw.focus();});
  $('edosPasskeyClose').addEventListener('click',()=>{if(!setupBusy){setupPw.value='';dialog.close();}});
  dialog.addEventListener('cancel',e=>{if(setupBusy)e.preventDefault();else setupPw.value='';});
  async function setupAction(revoke){
    if(setupBusy||!authToken())return;let password=setupPw.value;setupPw.value='';
    if(!password){setupMsg.textContent='Nhập mật khẩu hiện tại để xác nhận.';return;}
    if(revoke&&!confirm('Thu hồi toàn bộ Passkey đã đăng ký cho tài khoản này?'))return;
    const sessionToken=authToken();setupLock(true);setupMsg.textContent='Đang xác thực…';
    try{
      if(revoke){const d=await api('passkeyRevokeAll',{sessionToken,password});setupMsg.textContent=d.message;}
      else{
        const d=await api('passkeyRegisterBegin',{sessionToken,password});password='';
        setupMsg.textContent='Xác nhận đăng ký bằng khóa màn hình thiết bị…';
        const c=await navigator.credentials.create({publicKey:decode(d.options,true)});
        const result=await api('passkeyRegisterFinish',{sessionToken,challenge:d.challenge,response:encode(c,true)});
        setupMsg.textContent=result.message;
      }
    }catch(e){setupMsg.textContent=errMsg(e);}
    finally{password='';setupLock(false);}
  }
  $('edosPasskeyCreate').addEventListener('click',()=>setupAction(false));
  $('edosPasskeyRevoke').addEventListener('click',()=>setupAction(true));
  methods.forEach(b=>b.addEventListener('click',quickLogin));
  userField.addEventListener('input',()=>{++pendingCheck;enabledFor='';markMethods(false,'Sắp có');});
  userField.addEventListener('blur',refreshLogin);
  window.addEventListener('nvs:login-success',refreshSettings);
  setTimeout(()=>{refreshLogin();refreshSettings();},500);
})();
