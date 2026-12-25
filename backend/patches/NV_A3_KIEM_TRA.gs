/**
 * EDOS V5. Install alongside the existing A22 module.
 * In doPost after existing guards, before generic A22 routing. See EDOS_A3_CAI_DAT.md.
 * POST only. Signed files remain on Drive. Never accept credentials or images as signatures.
 */
function hvaExamRoute_(action,p){
 try{
  if(!p||!p.sessionToken||!['nvsExamContext','nvsExamSubmit'].includes(action))throw Error();
  const actor=nvsActor_(p),user=nvsA22User_(actor);
  if(!user)throw Error();
  const r=nvsA22Recipients_(actor);
  if(!r||r.owner!==user||!r.ownerName||!r.team||!r.bgh.length||!r.cc.length)throw Error();
  const meta={success:true,version:'EDOS-EXAM-1',bghCount:r.bgh.length,ccCount:r.cc.length};
  if(action==='nvsExamContext'){
   const history=nvsA22List_(actor,true).records.filter(x=>/^A\.2\.[1-4]$/.test(x.code));
   return nvsResp_(Object.assign(meta,{actor:{username:user,name:r.ownerName,team:r.team},history:history}));
  }
  const doc=hvaExamValidate_(p.document,user);
  const lock=LockService.getScriptLock();
  lock.waitLock(18000);
  try{
   const sh=nvsA22Sheet_();
   const head=['RecordId','RequestId','Code','Title','Owner','OwnerName','Team','CreatedAt','Status','BGH','CC_TTCM','PayloadJson','UpdatedAt'];
   if(sh.getRange(1,1,1,13).getDisplayValues()[0].join('|')!==head.join('|'))throw Error();
   const n=sh.getLastRow(),rows=n>1?sh.getRange(2,1,n-1,13).getDisplayValues():[];
   const old=rows.filter(row=>row[1]===doc.requestId);
   if(old.length){
    const row=old[0];
    if(old.length!==1||row[4]!==user||row[2]!==doc.code||row[11]!==doc.raw||!row[0]||!row[9]||!row[10])throw Error();
    return nvsResp_(Object.assign(meta,{duplicate:true,recordId:row[0],status:row[8],bghCount:row[9].split(',').length,ccCount:row[10].split(',').length}));
   }
   const now=new Date().toISOString(),recordId='A22-'+Utilities.getUuid(),status='Đã tiếp nhận – Chưa phê duyệt';
   const cell=v=>/^[\s]*[=+@-]/.test(v)?"'"+v:v;
   sh.appendRow([recordId,doc.requestId,doc.code,doc.title,user,r.ownerName,r.team,now,status,r.bgh.join(','),r.cc.join(','),doc.raw,now].map(cell));
   SpreadsheetApp.flush();
   const saved=sh.getRange(n+1,1,1,13).getDisplayValues()[0];
   if(saved[0]!==recordId||saved[11]!==doc.raw||saved[4]!==user)throw Error();
   return nvsResp_(Object.assign(meta,{recordId:recordId,status:status}));
  }finally{lock.releaseLock()}
 }catch(e){
  return nvsResp_({success:false,message:action==='nvsExamSubmit'?'Chưa xác nhận tiếp nhận. Tra cứu hồ sơ trước khi gửi lại.':'Không xác nhận được tài khoản hoặc nơi nhận. Kiểm tra phiên EDOS và cấu hình A.3.'});
 }
}
function hvaExamValidate_(packet,user){
 const rules={
 "A.2.1": [
  [
   "dotKiemTra",
   "text",
   true,
   []
  ],
  [
   "monHoc",
   "text",
   true,
   []
  ],
  [
   "khoiLop",
   "select",
   true,
   [
    "10",
    "11",
    "12"
   ]
  ],
  [
   "nguonDe",
   "select",
   true,
   [
    "Nhà trường",
    "Tổ/nhóm chuyên môn",
    "Sở GD&ĐT",
    "Đơn vị khác theo kế hoạch"
   ]
  ],
  [
   "loaiHoSo",
   "select",
   true,
   [
    "Ma trận – đặc tả – đề – đáp án/hướng dẫn chấm",
    "Hướng dẫn và tiêu chí đánh giá",
    "Hồ sơ khác theo nhiệm vụ"
   ]
  ],
  [
   "ghiChuBaoMat",
   "textarea",
   false,
   []
  ]
 ],
 "A.2.2": [
  [
   "loaiKiemTra",
   "select",
   true,
   [
    "Kiểm tra, đánh giá bù",
    "Kiểm tra, đánh giá lại"
   ]
  ],
  [
   "dotKiemTra",
   "text",
   true,
   []
  ],
  [
   "monHoc",
   "text",
   true,
   []
  ],
  [
   "khoiLop",
   "select",
   true,
   [
    "10",
    "11",
    "12"
   ]
  ],
  [
   "ngayDuKien",
   "date",
   false,
   []
  ],
  [
   "ghiChu",
   "textarea",
   false,
   []
  ]
 ],
 "A.2.3": [
  [
   "phamVi",
   "select",
   true,
   [
    "Đánh giá thường xuyên",
    "Đánh giá định kỳ",
    "Cả hai hình thức"
   ]
  ],
  [
   "dotKiemTra",
   "text",
   true,
   []
  ],
  [
   "monLop",
   "text",
   true,
   []
  ],
  [
   "loaiBaoCao",
   "select",
   true,
   [
    "Tình hình thực hiện đánh giá",
    "Học sinh vắng/chưa tham gia",
    "Tình huống bất thường",
    "Đề nghị kiểm tra, đánh giá bù",
    "Khó khăn/kiến nghị khác"
   ]
  ],
  [
   "thongTin",
   "textarea",
   true,
   []
  ],
  [
   "kienNghi",
   "textarea",
   false,
   []
  ]
 ],
 "A.2.4": [
  [
   "dotKiemTra",
   "text",
   true,
   []
  ],
  [
   "monLop",
   "text",
   true,
   []
  ],
  [
   "trangThai",
   "select",
   true,
   [
    "Hoàn thành chấm bài",
    "Hoàn thành nhập điểm",
    "Đối soát, điều chỉnh sai sót",
    "Báo cáo phân tích chất lượng",
    "Kiến nghị xử lý sau kiểm tra"
   ]
  ],
  [
   "soBai",
   "number",
   false,
   []
  ],
  [
   "noiDung",
   "textarea",
   true,
   []
  ],
  [
   "deXuat",
   "textarea",
   false,
   []
  ]
 ]
};
 const text=(v,n,required)=>{
  if(typeof v!=='string'||v.length>n||(required&&!v.trim()))throw Error();
  return v.trim();
 };
 const code=packet.code,requestId=packet.clientRequestId;
 if(typeof code!=='string'||!Object.prototype.hasOwnProperty.call(rules,code)||typeof requestId!=='string'||!/^EXAM-[A-Za-z0-9_-]{12,80}$/.test(requestId)||packet.owner!==user)throw Error();
 const rule=rules[code],extras={};
 const date=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
 for(const [k,type,required,options] of rule){
  const v=text(packet.extras[k],type==='textarea'?8000:350,required);
  if(v&&((type==='select'&&!options.includes(v))||(type==='number'&&(!/^\d+$/.test(v)||+v>1000000))||(type==='date'&&!date(v))))throw Error();
  extras[k]=v;
 }
 const evidence=text(packet.evidence,1500,true),method=packet.method;
 if(!/^https:\/\/(drive|docs)\.google\.com\/[^\s\\]+$/i.test(evidence)||extras.nguonDe==='Sở GD&ĐT')throw Error();
 if(['A.2.1','A.2.2'].includes(code)?!['PAPER','ELECTRONIC'].includes(method):method!=='REPORT')throw Error();
 const title=text(packet.title,300,true),schoolYear=text(packet.schoolYear,20,true);
 if(!date(text(packet.date,10,true))||!/^\d{4}[-–]\d{4}$/.test(schoolYear)||+schoolYear.slice(5)!==+schoolYear.slice(0,4)+1)throw Error();
 const data={schema:'HVA-A22-SUBMITTED-1',code,schoolYear,title,date:packet.date,subject:text(packet.subject,250,false),content:text(packet.content,12000,false),result:text(packet.result,8000,false),evidence,extras,actorUsername:user,examCode:code.replace('A.2.','A.3.'),declaredMethod:method,signatureVerified:false};
 const raw=JSON.stringify(data);
 if(raw.length>30000)throw Error();
 return {code,requestId,title,raw};
}
