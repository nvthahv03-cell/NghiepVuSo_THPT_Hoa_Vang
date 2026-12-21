// Menu visibility and form guard. The receiving server owns authorization.
window.hvaProposalAccess = function (u) {
  const roles = [u.vaiTro, u.chucVu, u.viTriViecLam, u.role, u.roles, u.vaiTroKiemNhiem]
    .flat().filter(Boolean).join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  if (/\b(bgh|ht|pht|hieu truong|ban giam hieu)\b/.test(roles)) return 'school';
  if (/\b(ttcm|tpcm|ttvp|to truong|to pho)\b/.test(roles)) return 'team';
  return '';
};
