/**
 * HVA–EDOS | STAGING – TTCM trình phương án dạy thay, PHT CM trả rà soát.
 * Cài cùng NV_A52_DAYTHAY_PREVIEW.gs. Không ghi phân công chính thức.
 * Chỉ gọi trong nvA52Route_ sau xác thực actor, đọc lại rows và giữ script lock.
 * Không khai báo doGet/doPost.
 */
const NV_A52_SUB_WORKFLOW_ACTIONS_=['nvA52SubstitutePropose','nvA52SubstituteReturn','nvA52SubstituteReview','nvA52SubstituteCapabilities'];
function nvA52SubWorkflowCore_(action,p,a,people,rows,preview,authority,now){
 const need=nvA52SubAssert_,key=nvA52SubKey_;
 need(NV_A52_SUB_WORKFLOW_ACTIONS_.includes(action),'Action không hợp lệ.');
 const id=String(p.id||'').trim(),found=rows.filter(h=>h[0]===id&&h[1]==='DAYTHAY');
 need(id&&id.length<=100&&found.length===1,'Không tìm thấy hồ sơ duy nhất.');
 const h=found[0],data=JSON.parse(h[5]),history=JSON.parse(h[6]);
 need(data&&Array.isArray(history),'Dữ liệu hồ sơ không hợp lệ.');
 const role=String(a.role||'').trim().toUpperCase();
 const isPHT=role==='PHT'&&!!authority&&key(a.username)===key(authority);
 const isHead=role==='TTCM'&&key(a.team)===key(h[3])&&key(a.username)!==key(h[2]);
 need(isPHT||isHead,'Không có quyền xử lý hồ sơ.');
 if(action==='nvA52SubstituteCapabilities')return {success:true,staging:true,assignmentEnabled:false,id,status:h[4],canPropose:h[4]==='CHO_TTCM',canReturn:isPHT&&h[4]==='CHO_PHT_CM',canReview:h[4]==='CHO_PHT_CM'};
 if(action==='nvA52SubstituteReview'){
   need(h[4]==='CHO_PHT_CM'&&data.substituteProposal,'Chưa có phương án trình PHT CM.');
   return {success:true,staging:true,assignmentEnabled:false,id,status:h[4],proposal:data.substituteProposal};
 }
 const requestId=String(p.requestId||'').trim(),comment=String(p.comment||'').trim();
 need(/^[A-Za-z0-9-]{16,100}$/.test(requestId),'Thiếu requestId hợp lệ.');
 need(comment.length>0&&comment.length<=2000,'Cần nội dung giải trình từ 1 đến 2.000 ký tự.');
 const mode=action==='nvA52SubstitutePropose'?String(p.mode||''):'RETURN';
 const candidate=action==='nvA52SubstitutePropose'?String(p.candidateUsername||'').trim():'';
 const input={action,mode,candidate,comment};
 const old=history.find(e=>e.requestId===requestId);
 if(old){
   need(key(old.by)===key(a.username)&&JSON.stringify(old.input)===JSON.stringify(input),'requestId đã sử dụng cho thao tác khác.');
   return {success:true,id,status:h[4],duplicate:true,staging:true,assignmentEnabled:false,notificationSent:false};
 }
 let next,proposal=null;
 if(action==='nvA52SubstitutePropose'){
   need(isHead||isPHT,'Không có quyền trình phương án.');
   need(h[4]==='CHO_TTCM','Hồ sơ không ở trạng thái chờ TTCM.');
   need(['CANDIDATE','ESCALATE'].includes(mode),'Chọn phương án tham mưu.');
   // PHT trực tiếp tiếp nhận nếu cần; không tự phê duyệt phân công ở tuyến staging.
   const check=preview({id},a,people,rows);
   need(check.success===true&&check.assignmentEnabled===false,'Chưa xác minh được TKB.');
   if(mode==='CANDIDATE'){
     const match=check.candidates.filter(x=>key(x.username)===key(candidate)&&x.status==='CAN_XAC_MINH_BO_SUNG');
     need(candidate&&match.length===1,'Nhân sự đề xuất không hợp lệ hoặc có xung đột.');
     need(key(candidate)!==key(h[2]),'Không đề xuất chính giáo viên có tiết.');
     proposal={mode,candidateUsername:match[0].username,candidateName:match[0].hoTen,candidateTeam:match[0].team};
   }else{
     need(!candidate,'Phương án báo cáo khó khăn không kèm người dạy thay.');
     proposal={mode};
   }
   Object.assign(proposal,{comment,proposedBy:a.username,proposedAt:now,tkbId:check.tkbId,requires:check.requires,verified:false});
   data.substituteProposal=proposal;
   next='CHO_PHT_CM';
 }else{
   need(isPHT,'Chỉ PHT phụ trách chuyên môn được yêu cầu rà soát lại.');
   need(h[4]==='CHO_PHT_CM'&&data.substituteProposal,'Hồ sơ chưa trình PHT CM.');
   proposal=data.substituteProposal;
   delete data.substituteProposal;
   next='CHO_TTCM';
 }
 history.push({at:now,by:a.username,event:action==='nvA52SubstitutePropose'?'TRINH_PHT_CM':'PHT_CM_YEU_CAU_RA_SOAT_LAI',requestId,input,proposal});
 const payload=JSON.stringify(data),events=JSON.stringify(history);
 need(payload.length<=45000&&events.length<=45000,'Hồ sơ vượt giới hạn lưu trữ.');
 return {success:true,id,status:next,staging:true,assignmentEnabled:false,notificationSent:false,write:{row:rows.indexOf(h)+2,values:[next,payload,events]}};
}
function nvA52SubWorkflow_(action,p,a,people,sh,rows){
 // Cấu hình máy chủ phải do quản trị viên xác nhận bằng username chính thức.
 // Không có cấu hình => khóa mọi thao tác PHT; không mặc định mọi PHT đều có quyền.
 const authority=String(PropertiesService.getScriptProperties().getProperty('EDOS_PHT_CM_USERNAME')||'').trim();
 const enabled=PropertiesService.getScriptProperties().getProperty('EDOS_A52_WORKFLOW_STAGING_ENABLED')==='TRUE';
 nvA52SubAssert_(enabled&&authority,'Luồng trình phương án chưa được mở thử nghiệm.');
 const result=nvA52SubWorkflowCore_(action,p,a,people,rows,nvA52SubstitutePreview_,authority,new Date().toISOString());
 if(result.write){
   sh.getRange(result.write.row,5,1,3).setValues([result.write.values]);
   SpreadsheetApp.flush();
   delete result.write;
 }
 return result;
}
