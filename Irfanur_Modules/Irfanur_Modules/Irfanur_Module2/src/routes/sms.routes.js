// Module 2, Member-4: SMS notifications and the message log
const express = require('express');
const router = express.Router();
const c = require('../controllers/sms.controller');
const tg = require('../controllers/telegram.controller');
const { requireAuth, requireRole } = require('../middleware/auth');

const staff = [requireAuth, requireRole('manager', 'admin')];
const admin = [requireAuth, requireRole('admin')];

router.get('/sms/mine', requireAuth, requireRole('member'), c.mine);
router.get('/sms/logs', ...staff, c.list);
router.post('/sms/logs/:id/retry', ...staff, c.retry);
router.get('/sms/config', ...admin, c.config);
router.post('/sms/test', ...admin, c.test);
router.post('/sms/twilio-status', express.urlencoded({ extended: false }), c.twilioStatus);


// Telegram instead of SMS (free): link a chat to a phone number, then messages go there
router.get('/telegram/info', tg.info);
router.get('/telegram/me', requireAuth, tg.me);
router.post('/telegram/me/link', requireAuth, tg.link);
router.delete('/telegram/me', requireAuth, tg.unlink);
router.post('/telegram/webhook', express.json(), tg.webhook);
router.post('/telegram/webhook/setup', ...admin, tg.setupWebhook);
router.get('/telegram/links', ...admin, tg.links);

module.exports = router;
