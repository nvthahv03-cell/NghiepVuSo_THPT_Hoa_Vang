/* HVA-EDOS | Passkey trial. No network requests or DOM changes in normal login.
   Server also enforces administrator-approved pilot accounts. */
(function(){
  'use strict';
  const explicit=window.EDOS_PASSKEY_PILOT_EXPLICIT===true||new URLSearchParams(location.search).get('passkey_pilot')==='1';
  if(!explicit&&window.EDOS_PASSKEY_PILOT_REQUESTED!==true)return;
  const eligible=u=>explicit||u==='thanv';
  const $=id=>document.getElementById(id);
  const supported=window.isSecureContext&&typeof PublicKeyCredential==='function'&&navigator.credentials;
  const methods=[$('edosBiometricLoginBtn'),$('edosDeviceLoginBtn')];
  const status=[$('edosBiometricState'),$('edosDeviceState')];
  const userField=$('dthtLoginUser'),passField=$('dthtLoginPass'),msg=$('dthtAuthMsg');
  const setup=$('edosPasskeySetupChoice'),dialog=$('edosPasskeySetup'),setupMsg=$('edosPasskeySetupMsg'),setupPw=$('edosPasskeyPassword');
  if(!userField||!passField||!msg||!setup||!dialog||methods.some(x=>!x)||status.some(x=>!x))return;
  let pendingCheck=0,checkingFor='',prepared=null,pilotBusy=false,settingsCheck=null,settingsReady=null;
  // The challenge is public, short-lived, held only in memory and used once.
  // The server still verifies account, current credential, challenge, origin and user verification.
  const PREPARED_LIFETIME=25000;
  const fresh=u=>prepared&&prepared.user===u&&Date.now()-prepared.receivedAt<PREPARED_LIFETIME;
  const canRetry=u=>u==='thanv';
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
    const u=userName();
    if(pilotBusy||checkingFor===u&&u||fresh(u))return;
    const seq=++pendingCheck;prepared=null;checkingFor='';markMethods(false,'Sắp có');
    if(!supported||!u||!eligible(u)||authToken())return;
    checkingFor=u;markMethods(false,'Đang chuẩn bị');
    try{
      // Begin already performs the backend's pilot/credential checks: no extra status call.
      const data=await api('passkeyLoginBegin',{username:u},65000);
      if(seq!==pendingCheck||userName()!==u||pilotBusy||authToken())return;
      if(!data.challenge||!data.options)throw Error('Chưa nhận được yêu cầu xác thực.');
      prepared={user:u,data,receivedAt:Date.now()};markMethods(true,'Sẵn sàng');
    }catch(_){
      if(seq===pendingCheck&&userName()===u&&!authToken())markMethods(canRetry(u),canRetry(u)?'Thử lại':'Sắp có');
    }finally{if(seq===pendingCheck)checkingFor='';}
  }
  const setupHint=setup.querySelector?.('small');
  function paintSetup(shown,on,hint){
    setup.hidden=!shown;setup.disabled=!on;if(setupHint)setupHint.textContent=hint;
  }
  async function refreshSettings(){
    const u=currentName(),token=authToken(),key={u,token};
    const same=k=>k&&k.u===u&&k.token===token;
    if(!token||!u||!eligible(u)||currentUser().mustChangePassword===true){
      settingsReady=null;settingsCheck=null;paintSetup(false,false,'');return;
    }
    if(same(settingsReady))return;
    if(same(settingsCheck))return;
    settingsReady=null;settingsCheck=key;paintSetup(true,false,'Đang kiểm tra quyền thử nghiệm…');
    try{
      const d=await api('passkeyStatus',{username:u},30000);
      if(settingsCheck!==key||currentName()!==u||authToken()!==token)return;
      if(d.enabled===true){
        settingsReady=key;
        paintSetup(true,!!supported,supported?'Đăng ký hoặc thu hồi Passkey (thử nghiệm)':'Trình duyệt này chưa hỗ trợ Passkey');
      }else paintSetup(false,false,'');
    }catch(_){
      if(settingsCheck===key&&currentName()===u&&authToken()===token)paintSetup(true,false,'Chưa kiểm tra được. Mở lại Cá nhân để thử lại.');
    }finally{if(settingsCheck===key)settingsCheck=null;}
  }
  const errMsg=e=>e?.name==='InvalidStateError'?'Passkey đã được đăng ký trên thiết bị này. Hãy đóng và thử đăng nhập nhanh.':e?.name==='NotAllowedError'?'Đã hủy hoặc thiết bị chưa có Passkey. Hãy đăng nhập bằng tài khoản.':e?.name==='AbortError'?'Máy chủ chậm phản hồi. Hãy dùng đăng nhập bằng tài khoản.':String(e?.message||'Không xác thực được Passkey.');
  async function quickLogin(){
    const username=userName();
    if(pilotBusy||edosLoginSubmitting||authToken()||!supported||!eligible(username)||!username)return;
    // Slow/expired preparation never disables ordinary password login. Another tap
    // after preparation preserves the browser's user gesture for the native prompt.
    if(!fresh(username)){await refreshLogin();return;}
    const d=prepared.data;prepared=null;pilotBusy=true;edosLoginSubmitting=true;markMethods(false,'Đang xác thực');
    $('dthtLoginBtn').disabled=true;$('edosForgotPassword').disabled=true;userField.readOnly=passField.readOnly=true;
    msg.style.color='#075cad';msg.textContent='Xác thực bằng khóa màn hình của thiết bị…';
    let phase='device';
    try{
      const c=await navigator.credentials.get({publicKey:decode(d.options,false)});
      phase='server';msg.textContent='Thiết bị đã phản hồi. Đang hoàn tất đăng nhập…';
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
    }catch(e){msg.style.color='#be123c';msg.textContent=phase==='server'?'Chưa hoàn tất xác thực với máy chủ. Thử lại hoặc dùng tài khoản.':errMsg(e);}
    finally{
      pilotBusy=false;edosLoginSubmitting=false;userField.readOnly=passField.readOnly=false;
      $('dthtLoginBtn').disabled=false;$('edosForgotPassword').disabled=false;
      if(!authToken()&&userName()===username&&eligible(username)){markMethods(true,'Thử lại');refreshLogin();}
      else markMethods(false,'Sắp có');
    }
  }
  let setupBusy=false;
  function setupLock(on){setupBusy=on;$('edosPasskeyCreate').disabled=on;$('edosPasskeyRevoke').disabled=on;setupPw.readOnly=on;}
  setup.addEventListener('click',()=>{if(setup.disabled||!authToken())return;setupPw.value='';setupMsg.textContent='';dialog.showModal();setupPw.focus();});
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
  userField.addEventListener('input',()=>{++pendingCheck;prepared=null;checkingFor='';markMethods(false,'Sắp có');if(eligible(userName()))refreshLogin();});
  userField.addEventListener('blur',refreshLogin);
  userField.addEventListener('focus',refreshLogin);
  window.addEventListener('nvs:login-success',()=>{++pendingCheck;prepared=null;checkingFor='';refreshSettings();});
  $('nvsPasswordAccountButton')?.addEventListener('click',refreshSettings);
  refreshLogin();refreshSettings();
})();
