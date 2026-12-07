// Module 2, Member-4: SMS notifications and the message log
const express = require('express');
const router = express.Router();
const c = require('../controllers/sms.controller');
const { requireAuth, requireRole } = require('../middleware/auth');

const staff = [requireAuth, requireRole('manager', 'admin')];
const admin = [requireAuth, requireRole('admin')];

router.get('/sms/mine', requireAuth, requireRole('member'), c.mine);
router.get('/sms/logs', ...staff, c.list);
router.post('/sms/logs/:id/retry', ...staff, c.retry);
router.get('/sms/config', ...admin, c.config);
router.post('/sms/test', ...admin, c.test);
router.post('/sms/twilio-status', express.urlencoded({ extended: false }), c.twilioStatus);

module.exports = router;
