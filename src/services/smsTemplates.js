// Pure SMS wording for notifications (Module 2, Member-4). No database or network code here.
// Messages are plain English GSM text so they work on any basic phone and stay within 1-2 SMS parts.

const tk = (n) => 'Tk ' + Math.round(Number(n) || 0).toLocaleString('en-IN');
const firstName = (name) => String(name || '').trim().split(/\s+/)[0] || 'member';
const METHOD = { cash: 'cash', bkash: 'bKash', nagad: 'Nagad', bank: 'bank transfer' };

// Shortens free text (reasons, replies) so a message never runs past two SMS parts.
function clip(text, max) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : t.slice(0, max - 3).trimEnd() + '...';
}

// Swaps characters that are not in the basic GSM alphabet (curly quotes, dashes, taka sign ...).
// One non-GSM character would turn the whole SMS into Unicode, which fits only 70 characters a part.
function toGsm(text) {
  return String(text)
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/৳/g, 'Tk ')
    .replace(/…/g, '...')
    .replace(/[^\x20-\x7E\n]/g, '');
}

const TEMPLATES = {
  membership_approved: (v) => `Kisti: Congratulations ${firstName(v.name)}! Your membership is approved. Member no ${v.memberCode}. Log in at Kisti with ${v.phone}.`,
  membership_rejected: (v) => `Kisti: Sorry ${firstName(v.name)}, membership application ${v.appNo} was not approved. Reason: ${clip(v.reason, 110)}`,
  loan_approved: (v) => `Kisti: Good news ${firstName(v.name)}! Loan ${v.appCode} for ${tk(v.amount)} is approved. Your branch will disburse it soon.`,
  loan_rejected: (v) => `Kisti: Loan ${v.appCode} for ${tk(v.amount)} was not approved. Reason: ${clip(v.reason, 110)}`,
  loan_changes_requested: (v) => `Kisti: Please update loan ${v.appCode}. Your manager says: ${clip(v.reason, 110)}`,
  loan_disbursed: (v) =>
    `Kisti: ${tk(v.amount)} for loan ${v.loanCode} was disbursed on ${v.date} by ${METHOD[v.method] || v.method}${v.reference ? ' (ref ' + v.reference + ')' : ''}. Instalment ${tk(v.instalment)}.`,
  complaint_answered: (v) => `Kisti: New reply on complaint ${v.ticketNo}: "${clip(v.reply, 90)}" Open Kisti to read it all.`,
  complaint_resolved: (v) => `Kisti: Complaint ${v.ticketNo} is resolved. ${clip(v.note, 110)}`,
  test: () => 'Kisti: Test message from head office. The SMS gateway is working.'
};

function smsText(event, vars = {}) {
  const t = TEMPLATES[event];
  if (!t) throw new Error('No SMS template for "' + event + '"');
  return toGsm(t(vars));
}

// A GSM SMS holds 160 characters, or 153 per part once it is split.
function smsSegments(text) {
  const n = String(text).length;
  return n <= 160 ? 1 : Math.ceil(n / 153);
}

// 01712345678 -> 8801712345678 (the format both gateways expect, Twilio with a leading +)
function toInternational(phone) {
  const d = String(phone || '').replace(/\D/g, '');
  if (d.startsWith('880')) return d;
  if (d.startsWith('0')) return '88' + d;
  return d;
}

module.exports = { TEMPLATES, smsText, smsSegments, toInternational, clip, toGsm };
