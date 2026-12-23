// Module 2, Member-3: manager loan review, approval and disbursement (+ audit log)
const router = require('express').Router();
const c = require('../controllers/loanReview.controller');
const { requireAuth, requireRole } = require('../middleware/auth');

const staff = [requireAuth, requireRole('manager', 'admin')];
const manager = [requireAuth, requireRole('manager')];

router.get('/loan-reviews', ...staff, c.list);
router.get('/loan-reviews/:appCode', ...staff, c.getOne);
router.post('/loan-reviews/:appCode/start', ...manager, c.start);
router.patch('/loan-reviews/:appCode/decision', ...manager, c.decide);
router.post('/loan-reviews/:appCode/disburse', ...manager, c.disburse);
router.get('/loan-audit', ...staff, c.auditLog);
// Module 3: run the AI document check again
router.post('/loan-reviews/:appCode/documents/:fileName/ai-check', ...staff, c.recheckDocument);

module.exports = router;
