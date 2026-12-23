// Module 3 routes (all four members) and the faculty's two suggestions (save-and-resume, AI queue).
const express = require('express');
const router = express.Router();
const { requireAuth, optionalAuth, requireRole } = require('../middleware/auth');
const withdrawal = require('../controllers/withdrawal.controller');
const loan = require('../controllers/loan.controller');
const payment = require('../controllers/payment.controller');
const assistant = require('../controllers/assistant.controller');
const triage = require('../controllers/triage.controller');
const report = require('../controllers/report.controller');
const draft = require('../controllers/draft.controller');
const record = require('../controllers/kistiRecord.controller');

const member = [requireAuth, requireRole('member')];
const staff = [requireAuth, requireRole('manager', 'admin')];
const admin = [requireAuth, requireRole('admin')];
const form = express.urlencoded({ extended: false });

// Member-1: savings withdrawal (the AI document check is on the membership and loan routes)
router.post('/savings/withdrawals', requireAuth, requireRole('member', 'manager'), withdrawal.create);
router.get('/savings/withdrawals', requireAuth, withdrawal.list);
router.get('/savings/withdrawals/:code', requireAuth, withdrawal.getOne);
router.patch('/savings/withdrawals/:code/decision', requireAuth, requireRole('manager'), withdrawal.decide);
router.delete('/savings/withdrawals/:code', ...member, withdrawal.cancel);

// Member-2: help assistant + FAQ entries
router.post('/assistant/ask', optionalAuth, assistant.ask);
router.get('/assistant/suggestions', assistant.suggestions);
router.get('/assistant/questions', ...staff, assistant.questions);
router.patch('/assistant/questions/:id', ...staff, assistant.markHandled);
router.get('/faqs', optionalAuth, assistant.listFaqs);
router.post('/faqs', ...staff, assistant.createFaq);
router.put('/faqs/:code', ...staff, assistant.updateFaq);
router.delete('/faqs/:code', ...staff, assistant.deactivateFaq);

// Member-3: instalment schedule, cash collection receipts, online payment
router.get('/loans/mine', ...member, loan.mine);
router.get('/loans', ...staff, loan.list);
router.get('/loans/:loanCode', requireAuth, loan.getOne);
router.post('/loans/:loanCode/payments', requireAuth, requireRole('manager'), loan.recordCash);
router.get('/receipts/:entryNo.pdf', requireAuth, loan.receipt);
router.post('/payments', ...member, payment.create);
router.get('/payments', requireAuth, payment.list);
router.post('/payments/sslcommerz/success', form, payment.sslSuccess);
router.post('/payments/sslcommerz/fail', form, payment.sslFail);
router.post('/payments/sslcommerz/cancel', form, payment.sslCancel);
router.post('/payments/sslcommerz/ipn', form, payment.sslIpn);
router.get('/payments/:tranId', requireAuth, payment.getOne);
router.post('/payments/:tranId/test-complete', ...member, payment.testComplete);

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

// Faculty suggestion 1: save and resume
router.post('/drafts/membership', draft.savePublic);
router.post('/drafts/membership/resume', draft.resumePublic);
router.post('/drafts/membership/discard', draft.discardPublic);
router.get('/drafts/:kind', ...member, draft.get);
router.put('/drafts/:kind', ...member, draft.save);
router.delete('/drafts/:kind', ...member, draft.remove);

// Faculty suggestion 2: AI-prioritised queue for managers
router.get('/triage/queue', ...staff, triage.queue);
router.post('/triage/brief', ...staff, triage.brief);

module.exports = router;
