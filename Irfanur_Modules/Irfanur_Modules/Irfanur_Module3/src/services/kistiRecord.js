// Kisti Record (Module 3, Member-4): pure rules, no database.
// A Kisti Record is a member's signed proof of what they have saved and what they owe: current savings
// balance, savings history, loans taken, amount still owed and on-time repayment rate. The snapshot is
// frozen when the record is issued, hashed (SHA-256 of a canonical JSON form) and signed with Ed25519.
// Anyone the member shares it with can scan the QR code and see that it is genuine and unchanged.
const crypto = require('crypto');
const { savingsEffect } = require('./passbook');
const { dhakaDate, addMonths } = require('./dates');

const SHARE_DAYS = 30;
const HISTORY_MONTHS = 12;

// JSON with sorted keys, so the same data always gives the same bytes (and the same hash).
function canonicalJson(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value === undefined ? null : value);
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
  return '{' + Object.keys(value).filter((k) => value[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + canonicalJson(value[k])).join(',') + '}';
}

// What gets signed: the record code, when it was issued and the frozen snapshot.
const signedPayload = ({ code, issuedAt, snapshot }) => canonicalJson({ code, issuedAt: new Date(issuedAt).toISOString(), snapshot });
const hashOf = (record) => crypto.createHash('sha256').update(signedPayload(record)).digest('hex');
// Short, readable fingerprint printed on the PDF and shown on the check page: "3F9A-21C0-77DE-B412".
const fingerprint = (hash) => hash.slice(0, 16).toUpperCase().match(/.{4}/g).join('-');

// Savings per month for the last `months` months, newest last. entries: the member's ledger entries.
function savingsHistory(entries, currentBalance, todayIso, months = HISTORY_MONTHS) {
  const out = [];
  let closing = currentBalance;
  let monthStart = todayIso.slice(0, 7) + '-01';
  const byMonth = new Map();
  for (const e of entries) {
    const m = dhakaDate(e.createdAt).slice(0, 7);
    const effect = savingsEffect(e);
    if (!effect) continue;
    const row = byMonth.get(m) || { deposits: 0, withdrawals: 0 };
    if (effect > 0) row.deposits += effect; else row.withdrawals += -effect;
    byMonth.set(m, row);
  }
  for (let i = 0; i < months; i++) {
    const m = monthStart.slice(0, 7);
    const row = byMonth.get(m) || { deposits: 0, withdrawals: 0 };
    out.unshift({ month: m, deposits: row.deposits, withdrawals: row.withdrawals, closing });
    closing -= row.deposits - row.withdrawals; // balance at the end of the month before
    monthStart = addMonths(monthStart, -1);
  }
  return out;
}

// loans: [{ loanCode, amount, status, disbursedAt, closedAt, instalments: [{ amount, paidAmount, paidAt, dueDate }] , paidOnTime, paidLate, total }]
function buildSnapshot({ member, accountNo, entries, loans, todayIso, asOf = new Date() }) {
  const loanRows = loans.map((l) => {
    const owed = (l.instalments || []).reduce((s, i) => s + Math.max(0, i.amount - (i.paidAmount || 0)), 0);
    const paid = (l.paidOnTime || 0) + (l.paidLate || 0);
    return {
      loanCode: l.loanCode, amount: l.amount, status: l.status,
      disbursedOn: l.disbursedAt ? dhakaDate(l.disbursedAt) : null, closedOn: l.closedAt ? dhakaDate(l.closedAt) : null,
      instalments: l.total || (l.instalments || []).length, paid, paidOnTime: l.paidOnTime || 0, owed: l.status === 'closed' ? 0 : owed
    };
  });
  const paid = loanRows.reduce((s, l) => s + l.paid, 0);
  const onTime = loanRows.reduce((s, l) => s + l.paidOnTime, 0);
  return {
    asOf: new Date(asOf).toISOString(),
    member: { name: member.name, memberCode: member.memberCode, branch: member.branch, samity: member.samity || null, memberSince: member.joinedAt ? dhakaDate(member.joinedAt) : null },
    savings: { accountNo: accountNo || null, balance: member.savingsBalance || 0, history: savingsHistory(entries, member.savingsBalance || 0, todayIso) },
    loans: loanRows,
    totals: {
      loansTaken: loanRows.length,
      borrowed: loanRows.reduce((s, l) => s + l.amount, 0),
      owed: loanRows.reduce((s, l) => s + l.owed, 0),
      instalmentsPaid: paid,
      onTimeRate: paid ? Math.round((onTime / paid) * 1000) / 10 : null // % of paid instalments paid on time
    }
  };
}

// private: never shared · active: shared and within 30 days · expired · cancelled (stopped early by the member)
function shareState(share, now = new Date()) {
  if (!share || !share.sharedAt) return 'private';
  if (share.revokedAt) return 'cancelled';
  if (new Date(share.expiresAt) <= new Date(now)) return 'expired';
  return 'active';
}

function shareWindow(now = new Date(), days = SHARE_DAYS) {
  return { sharedAt: new Date(now), expiresAt: new Date(new Date(now).getTime() + days * 86400000), revokedAt: null };
}

// Constant-time token comparison.
function sameToken(a, b) {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
}

module.exports = { SHARE_DAYS, HISTORY_MONTHS, canonicalJson, signedPayload, hashOf, fingerprint, savingsHistory, buildSnapshot, shareState, shareWindow, sameToken };
