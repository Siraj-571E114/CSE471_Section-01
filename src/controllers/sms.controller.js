// Feature: SMS notifications and the message log (Module 2, Member-4).
// Messages are sent automatically when a membership is approved or rejected, when a loan is approved,
// rejected, sent back for changes or disbursed, and when a complaint is answered or resolved.
const crypto = require('crypto');
const SmsLog = require('../models/SmsLog');
const Member = require('../models/Member');
const { providerName, deliver, notify, applyTwilioStatus, hasSendMySms, hasAlpha, hasBulk, hasTwilio, hasTelegram } = require('../services/sms');
const { normalizePhone, isValidPhone } = require('../services/validation');
const { SMS } = require('../config');
const { HttpError, asyncHandler, ok } = require('../utils/http');

const EVENT_LABEL = {
  membership_approved: 'Membership approved', membership_rejected: 'Membership rejected',
  loan_approved: 'Loan approved', loan_rejected: 'Loan rejected', loan_changes_requested: 'Loan changes requested', loan_disbursed: 'Loan disbursed',
  complaint_answered: 'Complaint answered', complaint_resolved: 'Complaint resolved', test: 'Test message'
};

const view = (l) => ({
  id: l._id, event: l.event, eventLabel: EVENT_LABEL[l.event], to: l.to, recipientName: l.recipientName, memberCode: l.memberCode, branch: l.branch,
  ref: l.ref, text: l.text, segments: l.segments, provider: l.provider, status: l.status, error: l.error || null, attempts: l.attempts,
  providerMessageId: l.providerMessageId || null, sentAt: l.sentAt || null, deliveredAt: l.deliveredAt || null, createdAt: l.createdAt,
  sentBy: l.sentBy, statusHistory: l.statusHistory
});

const scope = (user) => (user.role === 'manager' ? { branch: user.branch } : {});

// GET /api/sms/logs?status=failed&event=loan_approved&q=rahima   (manager: own branch, admin: all)
exports.list = asyncHandler(async (req, res) => {
  const base = scope(req.user);
  const filter = { ...base };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.event) filter.event = req.query.event;
  if (req.query.q) {
    const q = String(req.query.q).trim();
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ to: rx }, { recipientName: rx }, { memberCode: rx }, { ref: rx }, { text: rx }];
  }
  const [logs, counts] = await Promise.all([
    SmsLog.find(filter).sort('-createdAt').limit(300).lean(),
    SmsLog.aggregate([{ $match: base }, { $group: { _id: '$status', n: { $sum: 1 } } }])
  ]);
  const byStatus = Object.fromEntries(SmsLog.STATUSES.map((s) => [s, 0]));
  for (const c of counts) byStatus[c._id] = c.n;
  const telegram = hasTelegram() ? { botUsername: await require('../services/telegram').getBotUsername(), connected: await require('../models/TelegramLink').countDocuments({ active: true }) } : null;
  ok(res, { provider: providerName(), telegram, counts: byStatus, total: Object.values(byStatus).reduce((a, b) => a + b, 0), events: EVENT_LABEL, logs: logs.map(view) });
});

// POST /api/sms/logs/:id/retry   (manager: own branch, admin: all) — only failed messages
exports.retry = asyncHandler(async (req, res) => {
  const log = await SmsLog.findById(String(req.params.id).match(/^[a-f0-9]{24}$/i) ? req.params.id : null);
  if (!log || (req.user.role === 'manager' && log.branch !== req.user.branch)) throw new HttpError(404, 'Message not found');
  if (log.status !== 'failed') throw new HttpError(409, 'Only failed messages can be sent again (this one is ' + log.status + ')');
  log.provider = providerName(); // the gateway may have been set up since it failed
  log.statusHistory.push({ status: 'queued', note: 'Retried by ' + req.user.name });
  log.status = 'queued';
  await deliver(log);
  ok(res, view(log.toObject()), 200, log.status === 'failed' ? 'Still failing: ' + log.error : 'Message ' + log.status + ' to ' + log.to);
});

// GET /api/sms/mine   (member: every SMS sent to them, newest first)
exports.mine = asyncHandler(async (req, res) => {
  const member = await Member.findById(req.user.member).select('phone memberCode').lean();
  if (!member) throw new HttpError(404, 'Member record not found');
  const logs = await SmsLog.find({ $or: [{ member: member._id }, { to: member.phone }] }).sort('-createdAt').limit(100).lean();
  ok(res, { phone: member.phone, messages: logs.map((l) => ({ id: l._id, event: l.event, eventLabel: EVENT_LABEL[l.event], text: l.text, status: l.status, ref: l.ref, at: l.sentAt || l.createdAt })) });
});

// GET /api/sms/config   (admin) — which gateway is in use (keys are never shown)
exports.config = asyncHandler(async (req, res) => {
  ok(res, {
    provider: providerName(),
    telegram: { configured: hasTelegram(), ...(hasTelegram() ? { botUsername: await require('../services/telegram').getBotUsername(), connected: await require('../models/TelegramLink').countDocuments({ active: true }) } : {}) },
    sendmysms: { configured: hasSendMySms() },
    alpha: { configured: hasAlpha(), senderId: SMS.alpha.senderId || null },
    bulksmsbd: { configured: hasBulk(), senderId: SMS.bulksmsbd.senderId || null },
    twilio: { configured: hasTwilio(), from: SMS.twilio.from || null, deliveryReports: Boolean(SMS.publicApiUrl) },
    events: EVENT_LABEL
  });
});

// POST /api/sms/test   { "phone": "01712345678" }   (admin) — checks the gateway
exports.test = asyncHandler(async (req, res) => {
  const phone = normalizePhone(req.body.phone);
  if (!isValidPhone(phone)) throw new HttpError(400, 'Use an 11-digit mobile number like 01712345678', [{ field: 'phone', message: 'Use an 11-digit mobile number' }]);
  const log = await notify({ event: 'test', to: phone, recipientName: 'Test', ref: 'TEST', sentBy: req.user.name });
  if (!log) throw new HttpError(500, 'Could not create the message');
  // Real gateways answer in the background; wait briefly so the result can be shown.
  for (let i = 0; i < 20 && log.provider !== 'simulated'; i++) {
    const fresh = await SmsLog.findById(log._id).lean();
    if (fresh.status !== 'queued') return ok(res, view(fresh), 201, fresh.status === 'failed' ? 'Gateway error: ' + fresh.error : 'Test SMS ' + fresh.status + ' to ' + phone);
    await new Promise((r) => setTimeout(r, 500));
  }
  const fresh = await SmsLog.findById(log._id).lean();
  ok(res, view(fresh), 201, fresh.status === 'simulated' ? 'No message channel is set up, so the test was logged as simulated. Add TELEGRAM_BOT_TOKEN (free) or SMS keys to .env.' : 'Test SMS ' + fresh.status);
});

// POST /api/sms/twilio-status   (public webhook; Twilio posts MessageSid + MessageStatus as a form)
// Twilio signs each report with the auth token (X-Twilio-Signature), so fake reports are refused.
function validTwilioSignature(req) {
  const sig = String(req.headers['x-twilio-signature'] || '');
  if (!sig || !SMS.publicApiUrl) return false;
  const url = SMS.publicApiUrl + '/api/sms/twilio-status';
  const data = url + Object.keys(req.body || {}).sort().map((k) => k + req.body[k]).join('');
  const expected = crypto.createHmac('sha1', SMS.twilio.authToken).update(data).digest('base64');
  return sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

exports.twilioStatus = asyncHandler(async (req, res) => {
  if (!hasTwilio()) throw new HttpError(404, 'Twilio is not set up on this server');
  if (!validTwilioSignature(req)) throw new HttpError(403, 'Invalid Twilio signature');
  await applyTwilioStatus(req.body.MessageSid, req.body.MessageStatus, req.body.ErrorCode);
  res.status(204).end();
});

exports.EVENT_LABEL = EVENT_LABEL;
