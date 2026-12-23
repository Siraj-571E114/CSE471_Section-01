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
  test: () => 'Kisti: Test message from head office. Messages are working.',
  // Module 3
  payment_receipt: (v) => `Kisti: Received ${tk(v.amount)} for loan ${v.loanCode}${v.channel === 'online' ? ' online' : ' in cash'}. Receipt ${v.receiptNo}. Still owed ${tk(v.outstanding)}. Thank you.`,
  savings_receipt: (v) => `Kisti: Savings deposit ${tk(v.amount)} received. Receipt ${v.receiptNo}. New balance ${tk(v.balance)}.`,
  instalment_due_tomorrow: (v) => `Kisti: Reminder ${firstName(v.name)}, instalment ${tk(v.amount)} for loan ${v.loanCode} is due tomorrow (${v.date}). Pay at your samity or online in Kisti.`,
  instalment_overdue_1: (v) => `Kisti: Instalment ${tk(v.amount)} for loan ${v.loanCode} was due on ${v.date} and is not paid yet. Please pay soon to keep your record clean.`,
  instalment_overdue_7: (v) => `Kisti: Instalment ${tk(v.amount)} for loan ${v.loanCode} is 7 days overdue (due ${v.date}). Please pay or talk to your manager ${v.manager || ''}.`,
  withdrawal_approved: (v) => `Kisti: Withdrawal ${v.code} of ${tk(v.amount)} is approved. Receipt ${v.receiptNo}. Collect it at your branch. New balance ${tk(v.balance)}.`,
  withdrawal_rejected: (v) => `Kisti: Withdrawal ${v.code} of ${tk(v.amount)} was not approved. Reason: ${clip(v.reason, 100)}`,
  loan_closed: (v) => `Kisti: Congratulations ${firstName(v.name)}! Loan ${v.loanCode} is fully repaid and closed. Clearance certificate ${v.ref} is ready in Kisti.`,
  entry_reversed: (v) => `Kisti: Entry ${v.entryNo} (${v.what}, ${tk(v.amount)}) was a mistake and has been reversed by ${v.reversalNo}. Reason: ${clip(v.reason, 70)}${v.after ? '. ' + v.after : ''}`,
  kisti_record_shared: (v) => `Kisti: Your Kisti Record ${v.code} was opened by someone you shared it with (${v.when}). Not you? Stop sharing it in Kisti.`,
  document_flagged: (v) => `Kisti: Please check your ${clip(v.what, 60)}. ${clip(v.advice, 90)}`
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
