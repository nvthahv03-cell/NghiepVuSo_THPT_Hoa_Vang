/**
 * HVA–EDOS V5 | A.5.2 – rà soát nhân sự dạy thay phía máy chủ.
 * STAGING 20261204. Không khai báo doGet/doPost, không ghi hồ sơ.
 * Gọi bên trong nvA52Route_ sau xác thực, khóa và đọc dữ liệu:
 * if (action === 'nvA52SubstitutePreview') {
 *   return nvsResp_(nvA52SubstitutePreview_(p,a,people,rows));
 * }
 * Router POST cần ánh xạ đúng action vào nvA52Route_ sau xác thực.
 * Không thay thế module A52 hiện hành bằng tệp này.
 */
function nvA52SubKey_(v) {
  return String(v == null ? '' : v).normalize('NFC').trim().replace(/\s+/g,' ').toLowerCase();
}
function nvA52SubAssert_(value,message) {
  if(!value) throw new Error(message);
}
function nvA52SubScope_(a,team) {
  // Chỉ xem xét trong tổ đối với TTCM; TPCM không được tham mưu ở tuyến này.
  const role=String(a.role||'').trim().toUpperCase();
  return ['HT','PHT','BGH'].includes(role) || (role==='TTCM' && nvA52SubKey_(a.team)===nvA52SubKey_(team));
}
function nvA52SubReviewCore_(a,people,rows,record,tkb) {
  const need=nvA52SubAssert_,key=nvA52SubKey_;
  need(record && record[1]==='DAYTHAY','Không tìm thấy hồ sơ dạy thay.');
  need(nvA52SubScope_(a,record[3]),'Không có quyền tham mưu hồ sơ này.');
  need(record[4]==='CHO_TTCM','Hồ sơ không ở trạng thái chờ TTCM.');
  const data=JSON.parse(record[5]),orig=data.original||{},lesson=orig.lesson||{};
  const date=String(orig.date||''),d=new Date(date+'T00:00:00Z'),thu=d.getUTCDay()+1,tiet=Number(lesson.tiet);
  need(/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(+d)&&d.toISOString().slice(0,10)===date&&thu>=2&&thu<=7&&Number.isInteger(tiet)&&tiet>=1&&tiet<=10,'Ngày hoặc tiết gốc không hợp lệ.');
  need(tkb&&tkb[4]==='DA_CONG_BO'&&String(tkb[1])<=date&&orig.tkbId&&String(orig.tkbId)===String(tkb[0]),'TKB đã thay đổi hoặc chưa có bản công bố phù hợp.');
  const entries=JSON.parse(tkb[5]);need(Array.isArray(entries)&&entries.length,'TKB thiếu dữ liệu.');
  need(entries.every(x=>x&&key(x.giaoVien)&&key(x.mon)&&key(x.lop)&&Number.isInteger(Number(x.thu))&&Number(x.thu)>=2&&Number(x.thu)<=7&&Number.isInteger(Number(x.tiet))&&Number(x.tiet)>=1&&Number(x.tiet)<=10),'TKB có bản ghi không hợp lệ.');
  const owner=people.filter(x=>key(x.username)===key(record[2]));
  need(owner.length===1&&key(owner[0].team)===key(record[3])&&key(owner[0].hoTen)===key(lesson.giaoVien),'Không đối chiếu được nhân sự gốc.');
  need(people.filter(x=>key(x.hoTen)===key(lesson.giaoVien)).length===1,'Trùng họ tên giáo viên gốc; cần TKB có mã định danh.');
  const slot=entries.filter(x=>Number(x.thu)===thu&&Number(x.tiet)===tiet);
  need(slot.filter(x=>key(x.giaoVien)===key(lesson.giaoVien)&&key(x.lop)===key(lesson.lop)&&key(x.mon)===key(lesson.mon)).length===1&&slot.filter(x=>key(x.giaoVien)===key(lesson.giaoVien)).length===1&&slot.filter(x=>key(x.lop)===key(lesson.lop)).length===1,'Không đối chiếu được duy nhất tiết gốc.');
  const busy=new Set(slot.map(x=>key(x.giaoVien)));
  const sameSubject=new Set(entries.filter(x=>key(x.mon)===key(lesson.mon)).map(x=>key(x.giaoVien)));
  // Chỉ loại trừ xung đột đã nhận diện được từ A52; không suy ra lịch trống hoàn toàn.
  const affected=new Set();
  for(const h of rows){
    if(h[0]===record[0]||h[1]!=='DAYTHAY'||['TRA_CHINH_SUA','DA_HUY','TU_CHOI'].includes(h[4]))continue;
    const v=JSON.parse(h[5]),o=v.original||{};
    if(o.date===date&&Number(o.lesson&&o.lesson.tiet)===tiet){
      affected.add(key(h[2]));
      if(v.relatedUsername)affected.add(key(v.relatedUsername));
      if(v.assignedUsername)affected.add(key(v.assignedUsername));
    }
  }
  const candidates=[],excluded=[];
  for(const name of sameSubject){
    if(name===key(lesson.giaoVien))continue;
    const matches=people.filter(x=>key(x.hoTen)===name);
    if(matches.length!==1){excluded.push({reason:matches.length?'TRUNG_HO_TEN':'KHONG_DOI_CHIEU_NHAN_SU'});continue;}
    const x=matches[0],u=key(x.username);
    if(!u||people.filter(y=>key(y.username)===u).length!==1){excluded.push({reason:'MA_NHAN_SU_KHONG_DUY_NHAT'});continue;}
    // TTCM chỉ nhận dữ liệu trong tổ; BGH có thể xem các tổ khác để phối hợp.
    if(!nvA52SubScope_(a,x.team))continue;
    const reason=busy.has(name)?'TRUNG_TKB':affected.has(u)?'XUNG_DOT_A52':'CAN_XAC_MINH_BO_SUNG';
    candidates.push({username:x.username,hoTen:x.hoTen,team:x.team,role:x.role,status:reason});
  }
  candidates.sort((x,y)=>x.hoTen.localeCompare(y.hoTen,'vi'));
  return {success:true,staging:true,assignmentEnabled:false,id:record[0],tkbId:String(tkb[0]),effectiveDate:String(tkb[1]),candidates,excluded,requires:['PCCM','LichCongTac','DonXinNghi','LichDayBu','LichMuonDoiTiet','XacMinhNhanSuHoatDong','ThamQuyenPHTCM']};
}
function nvA52SubstitutePreview_(p,a,people,rows) {
  const id=String(p.id||'').trim();
  nvA52SubAssert_(id&&id.length<=100,'Thiếu mã hồ sơ.');
  const matches=rows.filter(h=>h[0]===id&&h[1]==='DAYTHAY');
  nvA52SubAssert_(matches.length===1,'Không tìm thấy hồ sơ duy nhất.');
  const h=matches[0];
  nvA52SubAssert_(nvA52SubScope_(a,h[3]),'Không có quyền tham mưu hồ sơ này.');
  const date=String((JSON.parse(h[5]).original||{}).date||'');
  nvA52SubAssert_(/^\d{4}-\d{2}-\d{2}$/.test(date),'Ngày gốc không hợp lệ.');
  const tkb=hvaTkbRows_(hvaTkbSheet_()).filter(r=>r[4]==='DA_CONG_BO'&&String(r[1])<=date).sort((x,y)=>String(y[1]).localeCompare(String(x[1]))||+new Date(y[14])-+new Date(x[14]))[0];
  return nvA52SubReviewCore_(a,people,rows,h,tkb);
}
