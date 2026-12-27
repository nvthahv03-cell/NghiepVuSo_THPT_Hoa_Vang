// EDOS V5. Add after session recovery and maintenance checks in doPost:
// if (action === "pccmHKII26") return pccmHKII26_(payload);
// Script property PCCM_HKI_ID points to the read-only HKI workbook.
// Run pccmInitII_ once as owner. Keep the created spreadsheet private.
function pccmInitII_(){
 const guard=LockService.getScriptLock();
 guard.waitLock(10000);
 try { pccmCreateLedgerII_(); } finally { guard.releaseLock(); }
}
function pccmCreateLedgerII_(){
 const props=PropertiesService.getScriptProperties();
 if(props.getProperty('PCCM_HKII_ID'))throw Error('Đã có sổ HKII');
 const rows=pccmSourceII_();
 pccmValidateII_(rows);
 if(!rows.length)throw Error('Thiếu dữ liệu HKI');
 const db=SpreadsheetApp.create('EDOS PCCM HKII 2026-2027');
 db.getSheets()[0].setName('Versions').appendRow(['Time','Team','Revision','Actor','Status','Source','PlanIDs','Action']);
 props.setProperty('PCCM_HKII_ID',db.getId());
}
function pccmSourceII_(){
 const id=PropertiesService.getScriptProperties().getProperty('PCCM_HKI_ID');
 const sh=SpreadsheetApp.openById(id).getSheetByName('05_DB_PhanCong');
 const rows=sh.getRange(1,1,sh.getLastRow(),8).getDisplayValues();
 if(rows.shift().join('|')!=='NamHoc|MaDinhDanh|HoTen|ToCM|LoaiPhanCong|MonHoc|TenLop|SoTiet')throw Error('Sai cấu trúc');
 return rows.filter(r=>r[0]==='2026-2027');
}
function pccmValidateII_(rows){
 const seen=new Set(), owners=new Map();
 if(!rows.length)throw Error('Thiếu HKI');
 for(const r of rows){
   if(!r[1]||!r[2]||!r[3]||!r[5]||!r[6]||/^[=+@-]/.test(r[3]))throw Error('Thiếu thông tin');
   if(owners.has(r[1])&&owners.get(r[1])!==r[2])throw Error('Mã GV không nhất quán');
   owners.set(r[1],r[2]);
   if(r[4]!=='DAY_LOP')continue;
   const key=JSON.stringify([r[5],r[6]].map(v=>v.trim().toLowerCase()));
   if(seen.has(key))throw Error('Trùng môn và lớp');
   seen.add(key);
 }
}
function pccmHKII26_(p){
 let lock;
 try{
 if(typeof p.sessionToken!=='string'||!p.sessionToken.trim())throw Error();
 const actor=nvsActor_({sessionToken:p.sessionToken});
 if(!actor||!actor.username)throw Error();
 const x=hvaTraCuuNhanSuTheoUser_(actor.username);
 if(!x||(x.username||x.tenDangNhap)!==actor.username)throw Error();
 const roles=[x.viTriViecLam,x.chucVu,x.vaiTro].join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const bgh=/\b(bgh|hieu truong|ban giam hieu|pht|ht)\b/.test(roles);
 if(!bgh&&!/\b(ttcm|to truong)\b/.test(roles))throw Error();
 lock=LockService.getScriptLock();lock.waitLock(10000);
 const source=pccmSourceII_(),teams=Array.from(new Set(source.map(r=>r[3]))).sort(),team=p.team||(bgh?teams[0]:x.toBoPhan);
 if(!team||!teams.includes(team)||(!bgh&&(team!==x.toBoPhan||team==='Ban giám hiệu')))throw Error();
 try{pccmValidateII_(source)}catch(e){return hvaJSON_({module:'pccmHKII26',ok:false,message:'Nguồn HKI thiếu dữ liệu hoặc trùng môn và lớp. BGH cần kiểm tra.'})}
 const src=source.filter(r=>r[3]===team),ids=new Map(),names=new Map();
 const rows=src.map(r=>{
 const h=Number(r[7].replace(',','.'));
 if(!r[1]||!r[2]||!Number.isFinite(h)||h<=0||!['DAY_LOP','HDTN','GDDP','BD_HSG'].includes(r[4])||(ids.has(r[2])&&ids.get(r[2])!==r[1])||(names.has(r[1])&&names.get(r[1])!==r[2]))throw Error();
 ids.set(r[2],r[1]);names.set(r[1],r[2]);return [r[4],r[5],r[6],h,r[2]]});
 const hash=Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify(src),Utilities.Charset.UTF_8));
 const sh=SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('PCCM_HKII_ID')).getSheetByName('Versions');
 const last=sh.getDataRange().getValues().filter(r=>r[1]===team).pop();
 let rev=last?Number(last[2]):0,status=last?last[4]:'draft',plan=last?JSON.parse(last[6]).map(id=>id?names.get(id):''):rows.map(r=>r[4]);
 const fail=message=>hvaJSON_({module:'pccmHKII26',ok:false,message});
 if(last&&last[5]!==hash)return fail('Nguồn HKI đã thay đổi. BGH cần đối chiếu phiên bản.');
 if(!Number.isInteger(rev)||rev<0||!['draft','sent','approved'].includes(status)||plan.length!==rows.length||plan.some(n=>!ids.has(n)&&!(status==='draft'&&n==='')))return fail('Dữ liệu phiên bản không hợp lệ. Yêu cầu BGH kiểm tra.');
 if(p.op!=='read'){
 if(p.source!==hash||rev!==p.rev)return fail('Phiên bản đã thay đổi. Mở lại trang trước khi tiếp tục.');
 if(status==='draft'&&['save','submit'].includes(p.op)){
 if(!Array.isArray(p.plan)||p.plan.length!==rows.length||p.plan.some(n=>!ids.has(n)&&!(n===''&&p.op==='save')))throw Error();
 plan=p.plan;status=p.op==='submit'?'sent':'draft';
 }else if(bgh&&status==='sent'&&['approve','reopen'].includes(p.op)){
 status=p.op==='approve'?'approved':'draft';
 }else throw Error();
 if(/^[=+@-]/.test(actor.username))throw Error();
 sh.appendRow([new Date(),team,++rev,actor.username,status,hash,JSON.stringify(plan.map(n=>ids.get(n)||'')),p.op]);SpreadsheetApp.flush();
 }
 return hvaJSON_({module:'pccmHKII26',ok:true,data:{rows,plan,source:hash,rev,status,team,teams:bgh?teams:[team],bgh}});
 }catch(e){return hvaJSON_({module:'pccmHKII26',ok:false,message:'Chưa xác thực được quyền, trạng thái hoặc nguồn PCCM. Liên hệ BGH.'})}
 finally{if(lock&&lock.hasLock())lock.releaseLock()}
}
