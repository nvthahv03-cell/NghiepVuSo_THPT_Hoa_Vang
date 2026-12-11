/**
 * POST bridge for existing getNVSMeetingPersonnel. Read-only.
 * Router doPost: after existing authentication/recovery guards, add:
 * if (action === 'getNVSMeetingPersonnelPost') return hvaMeetingPersonnelPost_(payload);
 * Keep the current GET route and original nvsMeetingPersonnelJsonp_ untouched.
 */
function hvaMeetingPersonnelPost_(p){
 const reply=o=>hvaJSON_(Object.assign({ok:o.success===true},o));
 try{
  if(!p||p.action!=='getNVSMeetingPersonnelPost')return reply({success:false,code:'INVALID_ACTION',message:'Yêu cầu không hợp lệ.'});
  const actor=nvsActor_(p);
  if(!actor||!actor.username)return reply({success:false,code:'SESSION_INVALID',message:'Phiên EDOS không hợp lệ hoặc hết hạn.'});
  if(typeof nvsMeetingPersonnelJsonp_!=='function')return reply({success:false,code:'PERSONNEL_NOT_CONFIGURED',message:'Chưa cài nguồn nhân sự Cuộc họp.'});
  const cb='hvaPersonnelPostBridgeR1';
  // Reuse the current authorization, grouping, and source logic. Never execute JSONP.
  const raw=String(nvsMeetingPersonnelJsonp_({sessionToken:p.sessionToken,callback:cb}).getContent()||'').trim();
  const prefix=cb+'(';
  if(!raw.startsWith(prefix)||!raw.endsWith(');'))return reply({success:false,code:'PERSONNEL_FORMAT',message:'Nguồn nhân sự không trả đúng định dạng.'});
  const d=JSON.parse(raw.slice(prefix.length,-2));
  if(d.success!==true)return reply({success:false,code:'PERSONNEL_SOURCE',message:'Nguồn nhân sự Cuộc họp từ chối hoặc gặp lỗi. Kiểm tra nhật ký Apps Script.'});
  if(!Array.isArray(d.groups)||!d.groups.length)return reply({success:false,code:'PERSONNEL_EMPTY',message:'Nguồn nhân sự không có nhóm hợp lệ. Kiểm tra Sheet và cấu trúc cột.'});
  const str=x=>String(x==null?'':x).trim();
  const groups=d.groups.filter(g=>g&&!/^cccd$/i.test(str(g.tenTo))&&!/^workgroup:cccd$/i.test(str(g.groupKey))).map(g=>({
   groupKey:str(g.groupKey),tenTo:str(g.tenTo),kind:str(g.kind),
   members:(Array.isArray(g.members)?g.members:[]).map(m=>({username:str(m.username),hoTen:str(m.hoTen),chucVu:str(m.chucVu),tenTo:str(m.tenTo||m.to),to:str(m.to||m.tenTo),lopChuNhiem:str(m.lopChuNhiem)})).filter(m=>m.username&&m.hoTen)
  })).filter(g=>g.groupKey&&g.tenTo&&g.members.length);
  const count=new Set(groups.flatMap(g=>g.members.map(m=>m.username.toLowerCase()))).size;
  if(!count)return reply({success:false,code:'PERSONNEL_EMPTY',message:'Không có nhân sự đang làm việc hợp lệ.'});
  return reply({success:true,version:'PERSONNEL_POST_R1',count,groups});
 }catch(e){return reply({success:false,code:'PERSONNEL_SERVER',message:'Lỗi xử lý nhân sự tại Backend. Kiểm tra Executions.'});}
}
