/**
 * VT_DEPLOYMENT_TASK_RECONCILE_R1 — supplement the EXISTING server-side
 * deployment index in vtKhoDevList. Does not publish, send, change permissions,
 * mutate publication logs, or alter the "DA_PHAT_HANH" catalog state.
 * Historical associations are exact verified pairs, not fuzzy matching.
 * Call inside the existing index builder after loading current catalog rows,
 * DB_02_PhatHanh and DB_04_ThongBao. Merge into the deployed-ID Set before
 * ALL list/pending/PDF/withdraw decisions, preserving existing scope checks.
 */
function vtTaskDeploymentPairs_(){
 return [
  {id:'VT-59c25c26-a3e7-46a5-ab68-b4e8b0b01f4d',code:'6805/SGDĐT-TCCB',publishId:'PH-NVS-5a1bb11c-6771-4a62-aec6-6fc1865f28cc',taskId:'NV-KS3_cc06164aba4b7310fbb496db18b4803e3cb4c7f833cdf1d0b321c4746d3153ee',sender:'thanv',count:11},
  {id:'VT-0130ac25-ffbc-40da-a35c-d3e93bdcbc61',code:'6846/SGDĐT-GDTrH&HSSV',publishId:'PH-NVS-7d713ce0-284e-4d77-b6d2-0187ec1371a4',taskId:'NV-DP_cf0bd44fedd20165da4cce833487318047e86b9cbac9873d927796da6bea56e0',sender:'thanv',count:1}
 ];
}
function vtTaskDeploymentVerified_(catalog,pubs,notices){
 const result=new Set(), norm=x=>String(x??'').normalize('NFC').trim(), esc=x=>x.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&');
 for(const pair of vtTaskDeploymentPairs_()){
  const c=catalog.filter(r=>norm(r[0])===pair.id);
  if(c.length!==1||norm(c[0][2])!==pair.code||norm(c[0][18])!=='DA_PHAT_HANH'||norm(c[0][13])!=='TOAN_TRUONG')continue;
  const p=pubs.filter(r=>norm(r[0])===pair.publishId);
  if(p.length!==1)continue;const r=p[0];
  if(norm(r[2])!=='GiaoViec'||norm(r[3])!=='GIAO VIỆC'||norm(r[4])!==pair.taskId||norm(r[6])!==pair.sender||Number(r[11])!==pair.count||norm(r[12])!=='ĐÃ PHÁT HÀNH')continue;
  let payload;try{payload=JSON.parse(String(r[14]||''));}catch(_){continue;}
  if(payload.publishId!==pair.publishId||payload.moduleSource!=='GiaoViec'||payload.document?.docId!==pair.taskId)continue;
  const body=norm(payload.document?.data?.noiDung);
  if(!new RegExp('(^|[^\\p{L}\\p{N}/])'+esc(pair.code)+'(?![\\p{L}\\p{N}/&-])','u').test(body))continue;
  const actual=notices.filter(n=>norm(n[1])===pair.publishId);
  if(actual.length!==pair.count||new Set(actual.map(n=>norm(n[0]))).size!==pair.count||new Set(actual.map(n=>norm(n[3]))).size!==pair.count)continue;
  if(!actual.every(n=>norm(n[0])&&norm(n[3])&&norm(n[2])===pair.taskId&&norm(n[6])===body&&norm(n[7])==='GIAO VIỆC'&&['MỚI','ĐÃ ĐỌC'].includes(norm(n[12]))))continue;
  result.add(pair.id);
 }
 return result;
}
function vtTaskDeploymentMerge_(existingIds,catalog,pubs,notices){
 if(!(existingIds instanceof Set))throw Error('Chưa xác minh được tập ID triển khai hiện hành.');
 return new Set([...existingIds,...vtTaskDeploymentVerified_(catalog,pubs,notices)]);
}
function vtTaskDeploymentReadVerified_(){
 const props=PropertiesService.getScriptProperties(),id=props.getProperty('NVS_VT_DEV_DB_ID');
 if(!id)throw Error('Chưa cấu hình CSDL Kho phát triển.');
 const sh=SpreadsheetApp.openById(id).getSheetByName('VT_KHO_PHAT_TRIEN');
 if(!sh)throw Error('Không có danh mục Kho phát triển.');
 const ps=CommonDb.getPublishSheet(),ns=CommonDb.getNotificationSheet();
 function read(s,head,max){
  if(!s||s.getLastRow()<1||s.getLastRow()>max||JSON.stringify(s.getRange(1,1,1,head.length).getDisplayValues()[0])!==JSON.stringify(head))throw Error('Chưa xác minh được cấu trúc nhật ký triển khai.');
  return s.getLastRow()>1?s.getRange(2,1,s.getLastRow()-1,head.length).getDisplayValues():[];
 }
 const c=read(sh,['ID văn bản','Nhóm','Số hiệu VB','Ngày ban hành','Loại VB','Cơ quan ban hành','Trích yếu','Người ký','Mã HSCV','ID PDF','Phụ lục JSON','Người phát hành','Ngày phát hành','Phạm vi','SHA256 PDF','Số đến HSCV','Ngày đến HSCV','Mức độ khẩn','Trạng thái','Nguồn','Xác nhận đối chiếu','Họ tên người phát hành'],10000);
 const p=read(ps,['Mã phát hành','Thời gian phát hành','Module nguồn','Loại giao dịch','Mã đối tượng','Tiêu đề','Username người gửi','Người gửi','Chức vụ','Điểm đến','Workflow','Số người nhận','Trạng thái','Mã cha','Payload JSON'],30000);
 const n=read(ns,['Mã thông báo','Mã phát hành','Mã đối tượng','Username người nhận','Họ tên người nhận','Tiêu đề','Nội dung','Loại','Thời gian tạo','Đã đọc','Thời gian đọc','Điểm đến','Trạng thái'],50000);
 return vtTaskDeploymentVerified_(c,p,n);
}
