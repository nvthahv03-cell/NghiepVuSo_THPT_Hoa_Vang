/** Shared reopen-policy evaluator. Integrate inside authenticated create flow AFTER
 * reading the authoritative target deadline/policy and BEFORE appending requests.
 * No writes, notifications, or changes to existing pending requests here.
 * Caller must use server time and stored target fields, not payload deadline/flags.
 */
function hvaReopenPolicyEvaluate_(target, nowMs) {
 const raw=target||{}, now=Number(nowMs);
 const parse=v=>v instanceof Date?v.getTime():typeof v==='number'?v:typeof v==='string'&&/T.*(?:Z|[+-]\d\d:\d\d)$/.test(v)?Date.parse(v):NaN;
 const due=parse(raw.deadline);
 if(!Number.isFinite(now)||!Number.isFinite(due))return {allowed:false,code:'DEADLINE_UNVERIFIED'};
 if(raw.locked===true||raw.allowReopen===false)return {allowed:false,code:'REOPEN_DISABLED'};
 const hours=raw.reopenHours==null?72:Number(raw.reopenHours);
 if(!Number.isFinite(hours)||hours<0||hours>8760)return {allowed:false,code:'POLICY_INVALID'};
 if(now<due)return {allowed:false,code:'NOT_EXPIRED'};
 if(now>due+hours*3600000)return {allowed:false,code:'REOPEN_TOO_LATE'};
 return {allowed:true,code:'REOPEN_ALLOWED',requiresReason:now>due+24*3600000,requestUntil:new Date(due+hours*3600000).toISOString()};
}
function TEST_HVA_REOPEN_POLICY_R1(){
 const due=Date.parse('2026-12-11T12:00:00+07:00'), h=3600000;
 const cases=[[{deadline:due},due-1,'NOT_EXPIRED'],[{deadline:due},due,'REOPEN_ALLOWED'],[{deadline:due},due+72*h,'REOPEN_ALLOWED'],[{deadline:due},due+72*h+1,'REOPEN_TOO_LATE'],[{deadline:due,locked:true},due+h,'REOPEN_DISABLED'],[{deadline:due,allowReopen:false},due+h,'REOPEN_DISABLED'],[{deadline:due,reopenHours:48},due+49*h,'REOPEN_TOO_LATE'],[{deadline:'11/12/2026'},due,'DEADLINE_UNVERIFIED']];
 for(const [t,n,want] of cases)if(hvaReopenPolicyEvaluate_(t,n).code!==want)throw Error('Policy case failed: '+want);
 if(!hvaReopenPolicyEvaluate_({deadline:due},due+25*h).requiresReason)throw Error('Reason required');
 return {success:true,passed:cases.length+1};
}
