// Sends SMS notifications and logs every message with its delivery status (Module 2, Member-4).
// Gateway: BulkSMSBD or Twilio when their keys are in .env; otherwise "simulated" (logged, not sent).
// Sending never breaks the action that triggered it: errors are stored on the log entry instead.
const SmsLog = require('../models/SmsLog');
const { SMS } = require('../config');
const { smsText, smsSegments, toInternational } = require('./smsTemplates');

const hasBulk = () => Boolean(SMS.bulksmsbd.apiKey && SMS.bulksmsbd.senderId);
const hasTwilio = () => Boolean(SMS.twilio.accountSid && SMS.twilio.authToken && SMS.twilio.from);

function providerName() {
  if (SMS.provider === 'bulksmsbd' && hasBulk()) return 'bulksmsbd';
  if (SMS.provider === 'twilio' && hasTwilio()) return 'twilio';
  if (hasBulk()) return 'bulksmsbd';
  if (hasTwilio()) return 'twilio';
  return 'simulated';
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

const SENDERS = { bulksmsbd: sendBulkSmsBd, twilio: sendTwilio };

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
async function notify({ event, to, recipientName, member, memberCode, branch, ref, vars = {}, sentBy = 'System' }) {
  try {
    if (!to) return null;
    const text = smsText(event, vars);
    const log = await SmsLog.create({
      event, to, recipientName, member, memberCode, branch, ref, text, segments: smsSegments(text),
      provider: providerName(), status: 'queued', sentBy, statusHistory: [{ status: 'queued', note: 'Created' }]
    });
    if (log.provider === 'simulated') await deliver(log);
    else deliver(log).catch((e) => console.error('[SMS]', e)); // real gateways answer in the background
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

module.exports = { providerName, notify, deliver, applyTwilioStatus, hasBulk, hasTwilio };
