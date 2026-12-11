// Sends email (monthly statements, clearance certificates) through Resend or SendGrid, and logs every
// message with its status (Module 3, Member-4). Without a key the email is logged as "simulated".
const EmailLog = require('../models/EmailLog');
const { EMAIL } = require('../config');

function providerName() {
  if (EMAIL.provider === 'simulated') return 'simulated';
  if (EMAIL.provider === 'sendgrid' && EMAIL.sendgridKey) return 'sendgrid';
  if (EMAIL.provider === 'resend' && EMAIL.resendKey) return 'resend';
  if (EMAIL.resendKey) return 'resend';
  if (EMAIL.sendgridKey) return 'sendgrid';
  return 'simulated';
}

async function sendResend({ to, subject, html, attachments }) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + EMAIL.resendKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: EMAIL.from, to: [to], subject, html, attachments: attachments.map((a) => ({ filename: a.filename, content: a.content.toString('base64') })) }),
    signal: AbortSignal.timeout(20000)
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('Resend ' + r.status + ': ' + (body.message || 'not accepted'));
  return body.id;
}

async function sendSendGrid({ to, subject, html, attachments }) {
  const m = /^(.*)<(.+)>$/.exec(EMAIL.from);
  const from = m ? { name: m[1].trim(), email: m[2].trim() } : { email: EMAIL.from };
  const r = await fetch('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + EMAIL.sendgridKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      personalizations: [{ to: [{ email: to }] }], from, subject, content: [{ type: 'text/html', value: html }],
      attachments: attachments.map((a) => ({ filename: a.filename, content: a.content.toString('base64'), type: 'application/pdf', disposition: 'attachment' }))
    }),
    signal: AbortSignal.timeout(20000)
  });
  if (!r.ok) throw new Error('SendGrid ' + r.status + ': ' + (await r.text()).slice(0, 200));
  return r.headers.get('x-message-id') || undefined;
}

// Never throws: the result is on the returned log.
async function sendEmail({ kind, to, subject, html, attachments = [], member, ref }) {
  const provider = providerName();
  const log = await EmailLog.create({ kind, to, subject, ref, member: member ? member._id : undefined, memberCode: member ? member.memberCode : undefined, provider, status: 'simulated' });
  if (provider === 'simulated') return log;
  try {
    log.providerMessageId = await (provider === 'resend' ? sendResend : sendSendGrid)({ to, subject, html, attachments });
    log.status = 'sent';
  } catch (err) {
    log.status = 'failed';
    log.error = String(err.message).slice(0, 300);
  }
  await log.save();
  return log;
}

// A simple branded HTML body.
function emailHtml(title, lines) {
  return '<div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:auto;color:#1c1d21">'
    + '<div style="background:linear-gradient(115deg,#FF7A45,#FF3D81,#8B5CF6);color:#fff;padding:20px 24px;border-radius:16px 16px 0 0"><div style="font-size:13px;letter-spacing:2px;opacity:.85">KISTI</div><div style="font-size:22px;font-weight:800">' + title + '</div></div>'
    + '<div style="border:1px solid #eee;border-top:0;padding:20px 24px;border-radius:0 0 16px 16px;line-height:1.6">' + lines.map((l) => '<p style="margin:0 0 10px">' + l + '</p>').join('') + '<p style="color:#888;font-size:12px;margin-top:18px">Kisti · Kha-224, Merul Badda, Dhaka 1212</p></div></div>';
}

module.exports = { providerName, sendEmail, emailHtml };
