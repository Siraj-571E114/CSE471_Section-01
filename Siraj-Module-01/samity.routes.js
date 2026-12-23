const router = require('express').Router();
const c = require('../controllers/samity.controller');
const { requireAuth, requireRole } = require('../middleware/auth');

const manager = [requireAuth, requireRole('manager')];
const staff = [requireAuth, requireRole('manager', 'admin')];

router.get('/samities/mine', requireAuth, requireRole('member'), c.mine);
router.get('/samities/available-members', ...manager, c.availableMembers);
router.get('/samities', ...staff, c.list);
router.post('/samities', ...manager, c.create);
router.get('/samities/:id', ...staff, c.getOne);
router.put('/samities/:id', ...manager, c.update);
router.post('/samities/:id/members', ...manager, c.addMember);
router.delete('/samities/:id/members/:memberCode', ...manager, c.removeMember);
router.get('/samities/:id/collection-sheet', ...manager, c.collectionSheet);
router.post('/samities/:id/collections', ...manager, c.recordCollections);

module.exports = router;
