// Sends SMS notifications and logs every message with its delivery status (Module 2, Member-4).
// Channel: Telegram bot (free, the default when TELEGRAM_BOT_TOKEN is set), or SendMySMS, Alpha SMS, BulkSMSBD
// or Twilio SMS when configured; otherwise "simulated" (logged, not sent).
// Sending never breaks the action that triggered it: errors are stored on the log entry instead.
const SmsLog = require('../models/SmsLog');
const { SMS, ON_VERCEL } = require('../config');
const { smsText, smsSegments, toInternational } = require('./smsTemplates');

const telegram = require('./telegram');
const hasTelegram = () => telegram.configured();
const hasSendMySms = () => Boolean(SMS.sendmysms.username && SMS.sendmysms.apiKey);
const hasAlpha = () => Boolean(SMS.alpha.apiKey);
const hasBulk = () => Boolean(SMS.bulksmsbd.apiKey && SMS.bulksmsbd.senderId);
const hasTwilio = () => Boolean(SMS.twilio.accountSid && SMS.twilio.authToken && SMS.twilio.from);

function providerName() {
  if (SMS.provider === 'simulated') return 'simulated'; // log only, send nothing (handy for demos and tests)
  if (SMS.provider === 'telegram' && hasTelegram()) return 'telegram';
  if (SMS.provider === 'sendmysms' && hasSendMySms()) return 'sendmysms';
  if (SMS.provider === 'alpha' && hasAlpha()) return 'alpha';
  if (SMS.provider === 'bulksmsbd' && hasBulk()) return 'bulksmsbd';
  if (SMS.provider === 'twilio' && hasTwilio()) return 'twilio';
  if (hasTelegram()) return 'telegram'; // free, so it comes first
  if (hasSendMySms()) return 'sendmysms';
  if (hasAlpha()) return 'alpha';
  if (hasBulk()) return 'bulksmsbd';
  if (hasTwilio()) return 'twilio';
  return 'simulated';
}

async function sendMySms(to, text) {
  const url = new URL('https://sendmysms.net/api.php');
  url.search = new URLSearchParams({
    user: SMS.sendmysms.username,
    key: SMS.sendmysms.apiKey,
    to: toInternational(to),
    msg: text
  }).toString();
  const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
  const raw = await r.text();
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    throw new Error('SendMySMS returned a non-JSON response (HTTP ' + r.status + ')');
  }
  const status = String(body.status || '').toUpperCase();
  if (r.ok && status === 'SUCCESS') {
    return { status: 'sent' };
  }
  if (status === 'ERROR') {
    throw new Error('SendMySMS: ' + String(body.response || 'request rejected').slice(0, 250));
  }
  throw new Error('SendMySMS returned an unexpected response (HTTP ' + r.status + ')');
}

const ALPHA_ERRORS = {
  400: 'Missing or invalid parameter', 403: 'Account is not permitted to send',
  405: 'Authorization required', 410: 'Account expired', 411: 'Reseller account expired or suspended',
  412: 'Invalid schedule', 413: 'Invalid sender ID', 414: 'Message is empty',
  415: 'Message is too long', 416: 'No valid recipient number', 417: 'Insufficient balance',
  420: 'Content blocked'
};
async function sendAlphaSms(to, text) {
  const form = new URLSearchParams({ api_key: SMS.alpha.apiKey, msg: text, to: toInternational(to) });
  if (SMS.alpha.senderId) form.set('sender_id', SMS.alpha.senderId);
  const r = await fetch('https://api.sms.net.bd/sendsms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form,
    signal: AbortSignal.timeout(10000)
  });
  const body = await r.json().catch(() => ({}));
  const code = Number(body.error);
  if (r.ok && code === 0) {
    const requestId = body.data && body.data.request_id;
    return { status: 'sent', providerMessageId: requestId === undefined ? undefined : String(requestId) };
  }
  throw new Error('Alpha SMS ' + (code || r.status) + ': ' + (body.msg || ALPHA_ERRORS[code] || 'not accepted'));
}

// BulkSMSBD answers { response_code: 202, success_message: "SMS Submitted Successfully" } on success.
const BULK_ERRORS = {
  1001: 'Invalid number', 1002: 'Sender ID not correct or disabled', 1003: 'Required fields missing', 1005: 'Internal error',
  1006: 'Balance validity not available', 1007: 'Balance insufficient', 1011: 'User ID not found', 1032: 'IP not whitelisted'
};
async function sendBulkSmsBd(to, text) {
  const url = 'http://bulksmsbd.net/api/smsapi?' + new URLSearchParams({
    api_key: SMS.bulksmsbd.apiKey, type: 'text', number: toInternational(to), senderid: SMS.bulksmsbd.senderId, message: text
  });
  const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
  const body = await r.json().catch(() => ({}));
  const code = Number(body.response_code);
  if (code === 202) return { status: 'sent', providerMessageId: body.message_id ? String(body.message_id) : undefined };
  throw new Error('BulkSMSBD ' + (code || r.status) + ': ' + (body.error_message || BULK_ERRORS[code] || 'not accepted'));
}

// Twilio answers with a message SID and status "queued"; it reports "delivered" later to the status callback.
async function sendTwilio(to, text) {
  const { accountSid, authToken, from } = SMS.twilio;
  const form = new URLSearchParams({ To: '+' + toInternational(to), From: from, Body: text });
  if (SMS.publicApiUrl) form.set('StatusCallback', SMS.publicApiUrl + '/api/sms/twilio-status');
  const r = await fetch('https://api.twilio.com/2010-04-01/Accounts/' + accountSid + '/Messages.json', {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(accountSid + ':' + authToken).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form,
    signal: AbortSignal.timeout(10000)
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('Twilio ' + r.status + ': ' + (body.message || 'not accepted'));
  return { status: body.status === 'delivered' ? 'delivered' : 'sent', providerMessageId: body.sid };
}

const SENDERS = { telegram: telegram.sendTelegram, sendmysms: sendMySms, alpha: sendAlphaSms, bulksmsbd: sendBulkSmsBd, twilio: sendTwilio };

// Tries to send one logged message and records the result on it.
async function deliver(log) {
  log.attempts += 1;
  try {
    if (log.provider === 'simulated') {
      console.log('[SMS simulated] to ' + log.to + ': ' + log.text);
      log.status = 'simulated';
      log.sentAt = new Date();
      log.statusHistory.push({ status: 'simulated', note: 'No SMS gateway set up; message shown in Kisti only' });
    } else {
      const result = await SENDERS[log.provider](log.to, log.text);
      log.status = result.status;
      log.providerMessageId = result.providerMessageId || log.providerMessageId;
      log.sentAt = new Date();
      if (result.status === 'delivered') log.deliveredAt = new Date();
      log.error = undefined;
      log.statusHistory.push({ status: result.status, note: 'Accepted by ' + log.provider });
    }
  } catch (err) {
    log.status = 'failed';
    log.error = String(err.message || err).slice(0, 300);
    log.statusHistory.push({ status: 'failed', note: log.error });
    console.error('[SMS failed] to ' + log.to + ': ' + log.error);
  }
  await log.save();
  return log;
}

// Logs and sends a notification. Returns the log entry (status "queued" while a real gateway is working).
// Never throws, so a gateway problem cannot undo an approval or a reply.
// automatic: true for messages no person triggered (the daily reminders). These are only sent through a real
// gateway when AUTO_SMS=live, so a demo database full of sample phone numbers never texts strangers by itself.
// Telegram is the exception: it only reaches people who connected their own number, so reminders go out there.
async function notify({ event, to, recipientName, member, memberCode, branch, ref, vars = {}, sentBy = 'System', automatic = false }) {
  try {
    if (!to) return null;
    const text = smsText(event, vars);
    const chosen = providerName();
    const provider = automatic && process.env.AUTO_SMS !== 'live' && chosen !== 'telegram' ? 'simulated' : chosen;
    const log = await SmsLog.create({
      event, to, recipientName, member, memberCode, branch, ref, text, segments: smsSegments(text),
      provider, status: 'queued', sentBy, statusHistory: [{ status: 'queued', note: 'Created' }]
    });
    // Real gateways answer in the background, except on Vercel, where work left running after the reply
    // may be frozen: there the message is sent before the request finishes (deliver never throws).
    if (log.provider === 'simulated' || ON_VERCEL) await deliver(log);
    else deliver(log).catch((e) => console.error('[SMS]', e));
    return log;
  } catch (err) {
    console.error('[SMS] could not log message:', err.message);
    return null;
  }
}

// Twilio delivery reports: MessageStatus = queued | sent | delivered | undelivered | failed
async function applyTwilioStatus(sid, twilioStatus, errorCode) {
  const map = { delivered: 'delivered', sent: 'sent', queued: 'sent', undelivered: 'failed', failed: 'failed' };
  const status = map[twilioStatus];
  if (!sid || !status) return null;
  const log = await SmsLog.findOne({ providerMessageId: sid });
  if (!log) return null;
  log.status = status;
  if (status === 'delivered') log.deliveredAt = new Date();
  if (status === 'failed') log.error = 'Twilio reported ' + twilioStatus + (errorCode ? ' (error ' + errorCode + ')' : '');
  log.statusHistory.push({ status, note: 'Twilio: ' + twilioStatus });
  await log.save();
  return log;
}

module.exports = { hasTelegram, providerName, notify, deliver, applyTwilioStatus, hasSendMySms, hasAlpha, hasBulk, hasTwilio, sendMySms, sendAlphaSms };
