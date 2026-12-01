const router = require('express').Router();
const c = require('../controllers/auth.controller');
const staff = require('../controllers/staff.controller');
const { requireAuth, requireRole } = require('../middleware/auth');

// Logging in
router.get('/auth/config', c.config);
router.post('/auth/login', c.login);
router.post('/auth/google', c.google);
router.get('/auth/me', requireAuth, c.me);

// Signing up (new members apply through /api/memberships instead)
router.post('/auth/activate', c.activate);
router.post('/auth/staff-request', c.staffRequest);

// Head office: approve staff sign-ups
router.get('/staff', requireAuth, requireRole('admin'), staff.list);
router.patch('/staff/:id/decision', requireAuth, requireRole('admin'), staff.decide);

module.exports = router;
