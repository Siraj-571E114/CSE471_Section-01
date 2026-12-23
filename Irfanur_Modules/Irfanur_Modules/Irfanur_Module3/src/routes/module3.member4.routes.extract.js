// EXTRACT of src/routes/module3.routes.js: only the Member-4 routes (the full file holds all four members' routes).
// Full file: ../../../Shared_reference/src/routes/module3.routes.js
// Member-4: reminders + risk (daily job), branch summary export, statements, clearance certificate
router.get('/risk/loans', ...staff, report.riskLoans);
router.get('/reports/branch-summary', ...staff, report.branchSummary);
router.get('/statements/mine', ...member, report.statement);
router.post('/statements/mine/email', ...member, report.emailMine);
router.get('/statements/member/:memberCode', ...staff, report.statement);
router.get('/loans/:loanCode/clearance.pdf', requireAuth, loan.clearance);
router.post('/loans/:loanCode/clearance/email', ...member, loan.emailClearance);
router.get('/verify/clearance/:ref', loan.verifyClearance);
// Member-4: Kisti Record (signed statement + QR, shared for 30 days, every check logged)
router.get('/kisti-record/preview', ...member, record.preview);
router.post('/kisti-records', ...member, record.create);
router.get('/kisti-records', ...member, record.list);
router.get('/kisti-records/:code.pdf', ...member, record.pdf);
router.get('/kisti-records/:code', ...member, record.getOne);
router.post('/kisti-records/:code/share', ...member, record.share);
router.post('/kisti-records/:code/stop-sharing', ...member, record.stopSharing);
router.get('/verify/record/:code', record.verify);
router.get('/verify/signing-key', record.signingKey);
router.get('/jobs', ...admin, report.jobs);
router.post('/jobs/:job/run', ...staff, report.runJob);
router.get('/cron/daily', report.cron);
router.get('/emails', ...admin, report.emails);
