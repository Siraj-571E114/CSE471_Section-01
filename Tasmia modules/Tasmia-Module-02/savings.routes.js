// Module 2, Member-1: savings account and passbook
const router = require('express').Router();
const c = require('../controllers/savings.controller');
const { requireAuth, requireRole } = require('../middleware/auth');

const staff = [requireAuth, requireRole('manager', 'admin')];

router.get('/savings/mine', requireAuth, requireRole('member'), c.mine);
router.get('/savings/accounts', ...staff, c.list);
router.get('/savings/accounts/:memberCode', ...staff, c.getOne);
router.post('/savings/accounts/:memberCode/deposits', requireAuth, requireRole('manager'), c.deposit);

module.exports = router;
