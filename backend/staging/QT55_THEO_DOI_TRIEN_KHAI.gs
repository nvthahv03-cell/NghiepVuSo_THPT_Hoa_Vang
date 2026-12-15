/** HVA-EDOS | QT5.5 – Theo dõi triển khai (chỉ đọc).
 * Router POST: qt55NoticeList, qt55NoticeDetail -> qt55NoticeRoute_(action,payload).
 * Không tạo sheet, không sửa dữ liệu phát hành, không gửi nhắc tự động.
 */
const QT55_P_HEADERS_=['Mã phát hành','Thời gian phát hành','Module nguồn','Loại giao dịch','Mã đối tượng','Tiêu đề','Username người gửi','Người gửi','Chức vụ','Điểm đến','Workflow','Số người nhận','Trạng thái','Mã cha','Payload JSON'];
const QT55_N_HEADERS_=['Mã thông báo','Mã phát hành','Mã đối tượng','Username người nhận','Họ tên người nhận','Tiêu đề','Nội dung','Loại','Thời gian tạo','Đã đọc','Thời gian đọc','Điểm đến','Trạng thái'];
function qt55Key_(v){return String(v==null?'':v).normalize('NFC').trim().toLowerCase();}
function qt55Fold_(v){return qt55Key_(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');}
function qt55Need_(v,msg){if(!v)throw Error(msg);}
function qt55Actor_(session,people){
 const matches=people.filter(x=>session&&qt55Key_(x.username)===qt55Key_(session.username)&&qt55Key_(x.username));
 qt55Need_(matches.length===1,'Phiên hoặc nhân sự không hợp lệ.');
 const a=matches[0],role=qt55Fold_(a.vaiTro||a.role),pos=qt55Fold_(a.chucVu||a.viTriViecLam);
 qt55Need_(['hieu truong','pho hieu truong','hieu pho','ban giam hieu'].includes(pos)||['bgh','ht','pht','hieu_truong','pho_hieu_truong'].includes(role),'Chỉ BGH được xác thực mới được theo dõi dữ liệu người nhận.');
 return a;
}
function qt55Rows_(ss,name,headers,gid){
 const sh=ss.getSheetByName(name);
 qt55Need_(sh&&sh.getSheetId()===gid,'Không xác minh được nguồn '+name+'.');
 qt55Need_(sh.getRange(1,1,1,headers.length).getDisplayValues()[0].every((x,i)=>x===headers[i]),'Sai cấu trúc '+name+'.');
 const n=sh.getLastRow()-1;
 qt55Need_(n<=20000,'Nguồn vượt giới hạn truy vấn; cần phân trang phía máy chủ.');
 if(n<=0)return [];
 const rows=sh.getRange(2,1,n,headers.length).getDisplayValues();
 // Lấy thời điểm gốc, không phụ thuộc định dạng chỉ hiện ngày của cột K.
 if(name==='DB_04_ThongBao'){
   const times=sh.getRange(2,11,n,1).getValues();
   for(let i=0;i<n;i++){const v=times[i][0];if(v instanceof Date&&!isNaN(v.getTime()))rows[i][10]=Utilities.formatDate(v,'Asia/Ho_Chi_Minh','dd/MM/yyyy HH:mm');}
 }
 return rows;
}
function qt55DocumentCodes_(pub,rows){
 // Only explicit reference lines or structured deployment titles; never fuzzy titles.
 const norm=v=>String(v||'').normalize('NFC').trim();
 if(pub[12]!=='ĐÃ PHÁT HÀNH'||!['ThongBao','GiaoViec'].includes(pub[2]))return [];
 let payload;try{payload=JSON.parse(pub[14]||'');}catch(e){return [];}
 if(payload.publishId!==pub[0]||payload.moduleSource!==pub[2]||payload.document?.docId!==pub[4])return [];
 const expected=Number(pub[11]),body=norm(payload.document?.data?.noiDung),flat=v=>norm(v).replace(/\s+/g,' ');
 if(!Number.isSafeInteger(expected)||expected<=0||rows.length!==expected||new Set(rows.map(n=>norm(n[3]))).size!==expected||!rows.every(n=>n[0]&&n[3]&&n[2]===pub[4]&&flat(n[6])===flat(body)&&['MỚI','ĐÃ ĐỌC'].includes(n[12])))return [];
 const refs=new Set(),re=/^(?:Căn cứ:\s*|THÔNG BÁO TRIỂN KHAI VĂN BẢN SỐ\s+)([0-9]+\/[\p{L}\p{N}&._/-]+)(?=\s|$)/iu;
 for(const line of [norm(pub[5]),...body.split(/\r?\n/)]){const m=refs.exec(line.trim());if(m)refs.add(m[1]);}
 return [...refs];
}

function qt55Core_(action,p,people,pubs,notices){
 const key=qt55Key_,need=qt55Need_;
 need(['qt55NoticeList','qt55NoticeDetail','qt55ReminderDraft'].includes(action),'Action không hợp lệ.');
 const published=pubs.filter(r=>r[0]&&['ThongBao','GiaoViec'].includes(r[2])&&r[12]==='ĐÃ PHÁT HÀNH');
 const seen=new Set();
 for(const r of published){need(!seen.has(r[0]),'Trùng mã phát hành; cần đối soát.');seen.add(r[0]);}
 const by=new Map();
 for(const r of notices){if(!seen.has(r[1]))continue;if(!by.has(r[1]))by.set(r[1],[]);by.get(r[1]).push(r);}
 const staff=new Map();
 for(const x of people){const k=key(x.username);if(!k)continue;if(!staff.has(k))staff.set(k,[]);staff.get(k).push(x);}
 function summarize(pub,details){
   const groups=new Map();let invalid=0,duplicates=0;
   for(const r of by.get(pub[0])||[]){
     const u=key(r[3]);if(!r[0]||!u){invalid++;continue;}
     if(!groups.has(u))groups.set(u,[]);groups.get(u).push(r);
   }
   const recipients=[];
   for(const [u,rows] of groups){
     if(rows.length>1)duplicates+=rows.length-1;
     const states=rows.map(r=>{const v=key(r[9]),st=key(r[12]);return v==='true'&&r[10]&&st==='đã đọc'?'READ':v==='false'&&!r[10]&&st==='mới'?'UNREAD':'UNKNOWN';});
     const state=rows.length===1?states[0]:'UNKNOWN',r=rows[0],matches=staff.get(u)||[];
     const team=matches.length===1?String(matches[0].to||matches[0].team||'').trim():'';
     recipients.push({name:r[4]||'(Chưa có họ tên)',team:team||'Chưa đối chiếu tổ/bộ phận',state,readAt:state==='READ'?r[10]:''});
   }
   const expected=/^\d+$/.test(String(pub[11]).trim())?Number(pub[11]):null;
   const total=recipients.length,read=recipients.filter(x=>x.state==='READ').length,unread=recipients.filter(x=>x.state==='UNREAD').length,unknown=total-read-unread;
   const confirm=String(pub[10]).split(/[^A-Z_]+/).includes('CONFIRM_READ');
   const discrepancy=expected===null||expected!==total||invalid>0||duplicates>0||unknown>0;
   const out={documentCodes:qt55DocumentCodes_(pub,by.get(pub[0])||[]),moduleSource:pub[2],id:pub[0],title:pub[5],publishedAt:pub[1],sender:pub[7],expected,total,read,unread,unknown,duplicates,invalid,confirm,discrepancy,rate:!discrepancy&&total?Math.round(read/total*1000)/10:null};
   if(details)out.recipients=recipients.sort((a,b)=>a.team.localeCompare(b.team,'vi')||a.name.localeCompare(b.name,'vi'));
   return out;
 }
 if(action==='qt55NoticeList')return {success:true,version:'QT55-R1',items:published.slice().reverse().map(x=>summarize(x,false))};
 const id=String(p.publishId||'').trim();need(id&&id.length<=150,'Thiếu mã phát hành.');
 const pub=published.find(x=>x[0]===id);need(pub,'Không tìm thấy phát hành thuộc Thông báo – triển khai.');
 if(action==='qt55ReminderDraft'){
   const d=summarize(pub,true);
   need(pub[2]==='ThongBao'&&d.confirm&&!d.discrepancy,'Đợt triển khai chưa đủ căn cứ để nhắc nhở.');
   const recipients=[];
   for(const r of by.get(pub[0])||[]){
     if(key(r[9])!=='false'||r[10]||key(r[12])!=='mới')continue;
     const matches=staff.get(key(r[3]))||[];
     need(matches.length===1&&matches[0].username,'Chưa đối chiếu được tài khoản người nhận; cần rà soát.');
     recipients.push(String(matches[0].username));
   }
   need(recipients.length===d.unread,'Danh sách chưa xem không khớp.');
   const title=String(pub[5]||'').trim();
   const match=/^THÔNG BÁO TRIỂN KHAI VĂN BẢN SỐ\s+([0-9]+\/[A-ZÀ-ỸĐ0-9&._\/-]+)$/iu.exec(title);
   const ref=match?'văn bản số '+match[1]:'thông báo “'+title+'”';
   need(title&&title.length<=400,'Tiêu đề không hợp lệ.');
   return {success:true,version:'QT55-R1',draft:{publishId:pub[0],title:'Nhắc xác nhận đã xem – '+(match?match[1]:title),content:'Thầy/cô hoặc anh/chị chưa xác nhận đã xem '+ref+' do nhà trường triển khai. Ban Giám hiệu đề nghị thầy/cô, anh/chị đọc và xác nhận đã xem theo quy định.\n\nTrân trọng!',recipients,unread:d.unread,sourceTitle:title}};
 }
 return {success:true,version:'QT55-R1',item:summarize(pub,true)};
}
function qt55NoticeRoute_(action,p){
 try{
  const session=nvsActor_(p),people=nvsGetPeople_();qt55Actor_(session,people);
  // ID và gid đã đối chiếu trực tiếp metadata CSDL Điều hành. Không nhận nguồn từ client.
  const ss=SpreadsheetApp.openById('1RU3RgDunFVTw316Bl1sYCk0JwHXH3sbMwzwN9-86VlA');
  const pubs=qt55Rows_(ss,'DB_02_PhatHanh',QT55_P_HEADERS_,1103240272);
  const notices=qt55Rows_(ss,'DB_04_ThongBao',QT55_N_HEADERS_,1180970305);
  return nvsResp_(qt55Core_(action,p,people,pubs,notices));
 }catch(e){return nvsResp_({success:false,message:String(e.message||e)});}
}
