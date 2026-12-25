const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const defs=require('../NVS_A22_Definitions.js');
const rows=[['RecordId','RequestId','Code','Title','Owner','OwnerName','Team','CreatedAt','Status','BGH','CC_TTCM','PayloadJson','UpdatedAt']];
let locks=0;
const sheet={getLastRow:()=>rows.length,getRange:(i,j,n)=>({getDisplayValues:()=>rows.slice(i-1,i-1+n)}),appendRow:r=>rows.push(r)};
const context={
 nvsResp_:r=>r,nvsActor_:p=>({username:p.sessionToken==='test'?'gv':''}),nvsA22User_:a=>a.username,
 nvsA22Recipients_:()=>({owner:'gv',ownerName:'GV',team:'Tổ',cc:['tt'],bgh:['ht']}),
 nvsA22Sheet_:()=>sheet,nvsA22List_:(a,own)=>{assert(own);return {records:[{code:'A.2.1'},{code:'A.4.3'}]}},
 LockService:{getScriptLock:()=>({waitLock:()=>locks++,releaseLock:()=>locks--})},
 Utilities:{getUuid:()=>String(rows.length)},SpreadsheetApp:{flush(){}}
};
vm.runInNewContext(fs.readFileSync('backend/patches/NV_A3_KIEM_TRA.gs','utf8'),context);
const route=context.hvaExamRoute_;
assert.equal(route('nvsExamContext',{sessionToken:'bad'}).success,false);
assert.equal(route('nvsExamContext',{sessionToken:'test'}).history.length,1);
let docs=[];
for(let i=1;i<=4;i++){
 const code='A.2.'+i,fields=defs[code].fields;
 const extras=Object.fromEntries(fields.map(f=>[f.key,f.options[0]||({date:'2026-12-25',number:'25'}[f.type]||'Test')]));
 const doc={code,owner:'gv',method:['','PAPER','ELECTRONIC','REPORT','REPORT'][i],title:'=1',schoolYear:'2026–2027',date:'2026-12-25',extras,evidence:'https://drive.google.com/file/d/example',content:'',subject:'',result:'',clientRequestId:'EXAM-1234567890abc'+i};
 docs.push(doc);
 const submit=changes=>route('nvsExamSubmit',{sessionToken:'test',document:{...doc,...changes}});
 for(const bad of [{owner:'other'},{date:'2026-02-29'},{method:''},{extras:{}},{evidence:'https://drive.google.com.example.org/a'}])assert.equal(submit(bad).success,false);
 if(i===1)assert.equal(submit({extras:{...extras,nguonDe:'Sở GD&ĐT'}}).success,false);
 if(i===4)assert.equal(submit({extras:{...extras,soBai:'2.5'}}).success,false);
 const ack=submit();assert(ack.success);assert.equal(submit().recordId,ack.recordId);assert.equal(submit({title:'B'}).success,false);
 assert.equal(rows.length,i+1);assert.equal(rows[i][3],"'=1");assert.equal(rows[i][4],'gv');assert.equal(rows[i][9],'ht');assert.equal(rows[i][10],'tt');
 assert.equal(JSON.parse(rows[i][11]).signatureVerified,false);assert.equal(locks,0);
}
if(process.argv[2]==='--fixtures')console.log(JSON.stringify(docs));else console.log('PASS A.3 • 4 forms, actor, recipients, validation, receipts, duplicate and conflict');
