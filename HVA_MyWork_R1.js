/* HVA-EDOS – One classification for authenticated personal work, not notification counts. */
(function(root){
'use strict';
const fold=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toUpperCase().trim().replace(/[_\s-]+/g,' ');
const user=v=>String(v??'').trim().toLowerCase();
const groups={
 pending:['CHUA TIEP NHAN','DUOC GIAO','DA GIAO','CHO TIEP NHAN'],
 doing:['DANG THUC HIEN','DA TIEP NHAN','YEU CAU BO SUNG','TRA LAI','BI TRA LAI','DANG XU LY'],
 overdue:['QUA HAN'],
 done:['DA HOAN THANH','HOAN THANH','DA XAC NHAN','DA NGHIEM THU'],
 review:['CHO XAC NHAN','CHO PHE DUYET','DA GUI BAO CAO','DA NOP','DA TRINH','DA BAO CAO'],
 inactive:['DA HUY','HUY','HUY BO','DA HUY BO','THU HOI','DA THU HOI','TAM DUNG']
};
const states=new Map(Object.entries(groups).flatMap(([k,v])=>v.map(x=>[x,k])));
const labels={pending:'Chờ tiếp nhận',doing:'Đang thực hiện',overdue:'Quá hạn',done:'Hoàn thành',review:'Chờ xác nhận',inactive:'Đã hủy / tạm dừng',unknown:'Chưa xác minh trạng thái'};
const isKS3=t=>/^NV-KS3_[a-f0-9]{64}$/.test(String(t?.taskId||''));
const confirmedKS3=t=>isKS3(t)&&typeof t.ks3Events?.confirmAt==='string'&&Number.isFinite(Date.parse(t.ks3Events.confirmAt));
function state(t){
 if(!t||t._workConflict)return 'unknown';
 let k=states.get(fold(t.status))||'unknown';
 if(k==='inactive')return k;
 if(confirmedKS3(t))return 'done';
 // Without the authenticated event journal, do not manufacture a pending survey.
 if(isKS3(t)&&(!t.ks3Events||typeof t.ks3Events.confirmAt!=='string'||(t.ks3Events.confirmAt&&!Number.isFinite(Date.parse(t.ks3Events.confirmAt))))&&!['done','review'].includes(k))return 'unknown';
 if(['pending','doing'].includes(k)&&fold(t.late)==='QUA HAN')k='overdue';
 return k;
}
const actionable=t=>['pending','doing','overdue'].includes(state(t));
function identifier(t,kind){const v=kind==='general'?t?.recordId:t?.id;return v==null?'':String(v).trim()}
function rows(input,kind,username){
 const out=new Map(),u=user(username);if(!u||!Array.isArray(input))return [];
 for(const t of input){
  if(!t||typeof t!=='object'||kind==='general'&&t.view!=='mine')continue;
  const assignee=kind==='general'?(t.assignee??t.assigneeUsername):t.assigneeUsername;
  if(assignee!=null&&user(assignee)!==u)continue;
  const id=identifier(t,kind);
  if(!id)continue;
  const prior=out.get(id);
  if(!prior)out.set(id,t);
  else if(state(prior)!==state(t))out.set(id,{...prior,_workConflict:true});
 }
 return [...out.values()];
}
function summary(items){
 const counts={pending:0,doing:0,overdue:0,done:0,review:0,inactive:0,unknown:0,actionable:0};
 for(const t of items||[])counts[state(t)]++;
 counts.actionable=counts.pending+counts.doing+counts.overdue;return counts;
}
function label(t){return confirmedKS3(t)&&state(t)==='done'?'Đã tự xác nhận':labels[state(t)]}
function total(general,kt,team){return summary(general).actionable+summary(kt).actionable+(team?.status==='PENDING'?1:0)}
root.HVA_MyWork=Object.freeze({state,rows,summary,label,actionable,total,isKS3,confirmedKS3});
})(typeof window==='object'?window:globalThis);
