# HVA-EDOS – Sổ ghi đầu bài V2 R4

Heritage: R4 offline workflow and A4/A3 print review, adapted for the public HVA-EDOS repository. This commit does **not** enable production writes.

- Start at the existing `SoDauBai.html`: **Mở bản thử R4**. The original UI, scripts, OCR, routes and other modules are preserved.
- `SoDauBai_V2_R4.html`: offline demo with independently generated 30-class / 750-slot / 60-fictional-teacher dataset. All mock names, class attendance, PPCT and assigned slots are illustrative; none are copied from the school's internal TKB or personnel files. CSP disables network connections on this page; no storage or real session identity is used. The role selector is a demonstration only.
- A4 one-sided or duplex long-edge (15 mm binding margin), A3 landscape weekly spread; overflow supplements. Browser print and physical printing require local acceptance.
- R4 demonstration engine evaluates versioned criteria, remarks, attendance-change reasons, locked-week corrections scoped to the authorized lesson and history snapshots. It is **not** a server-side security implementation. 10/10/5 and 23/20/15 thresholds are demonstration defaults, not a school regulation.
- **Kiểm tra nguồn EDOS** on the original page performs an explicit authenticated POST `{action:'sdbV2',op:'list'}` using the existing EDOS authentication helper and established PCCM API. It displays only a count or generic connectivity status, never copies real lesson data into the demo. No automatic network request occurs.
- R1 server setup previously reported `enabled:false`, `sourceLinked:false`. This is the last reported state, not a verified current live deployment. Before official use: verify deployed Router and R1; map and approve real TKB/PCCM/PPCT and roster server-side; implement R4 scoring, attendance, lock and approval validation server-side; approve policy/version and signing, verify permissions and real transactions including audit/concurrency, then switch production gates in a separate controlled release. Do not apply demo rules as trusted browser-side rules. Keep the existing Apps Script Router and database untouched during this commit.

Local reproducible tests (Node):
```sh
node tests/sdb_v2_r4.test.cjs
node tests/sdb_v2_status.test.cjs
```

Rollback: revert this single commit (preserves existing pages/modules).
