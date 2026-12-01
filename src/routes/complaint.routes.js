const router = require('express').Router();
const c = require('../controllers/complaint.controller');
const ledger = require('../controllers/ledger.controller');
const { requireAuth, requireRole } = require('../middleware/auth');

const member = [requireAuth, requireRole('member')];

// Complaints
router.post('/complaints', ...member, c.create);
router.get('/complaints', requireAuth, c.list);
router.get('/complaints/:ticketNo', requireAuth, c.getOne);
router.post('/complaints/:ticketNo/messages', requireAuth, c.reply);
router.patch('/complaints/:ticketNo/status', requireAuth, requireRole('manager', 'admin'), c.setStatus);

// Ledger (transaction history, flag, reverse)
router.get('/ledger/mine', ...member, ledger.mine);
router.get('/ledger', requireAuth, requireRole('manager', 'admin'), ledger.list);
router.post('/ledger/:entryNo/flag', ...member, c.flagEntry);
router.post('/ledger/:entryNo/reverse', requireAuth, requireRole('manager'), ledger.reverse);

module.exports = router;
