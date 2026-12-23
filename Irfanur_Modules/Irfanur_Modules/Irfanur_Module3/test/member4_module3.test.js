// Member-4, Module 3 tests (extracted from test/module3.test.js): reminders, risk score, statements, branch summary,
// overdue list, Kisti Record.
const test = require('node:test');
const assert = require('node:assert/strict');
const { reminderKind, dueReminders } = require('../src/services/reminders');
const { riskFeatures, scoreRisk } = require('../src/services/risk');
const { buildStatement, branchSummary, previousMonth, isMonth } = require('../src/services/statement');
const noon = (iso) => new Date(iso + 'T12:00:00+06:00');

// ---------- Reminders (Member-4) ----------
test('reminders: day before, 1 day and 7 days overdue, each once', () => {
  const i = { amount: 500, paidAmount: 0, dueDate: noon('2026-12-11') };
  assert.equal(reminderKind(i, '2026-12-10'), 'due_tomorrow');
  assert.equal(reminderKind({ ...i, reminders: ['due_tomorrow'] }, '2026-12-10'), null);
  assert.equal(reminderKind(i, '2026-12-12'), 'overdue_1');
  assert.equal(reminderKind({ ...i, reminders: ['overdue_1'] }, '2026-12-18'), 'overdue_7');
  assert.equal(reminderKind(i, '2026-12-30'), null); // too late to remind
  assert.equal(reminderKind({ ...i, paidAmount: 500 }, '2026-12-10'), null);
  assert.equal(dueReminders([i, { ...i, dueDate: noon('2026-12-20') }], '2026-12-10').length, 1);
});

// ---------- Risk score (Member-4) ----------
test('risk: a clean saver is Low, a member with overdue instalments scores higher', () => {
  const member = { monthlyIncome: 18000, savingsBalance: 9200, joinedAt: noon('2024-03-10') };
  const weekly = Array.from({ length: 12 }, (_, k) => noon('2026-12-0' + 1).getTime() - k * 7 * 86400000).map((t) => new Date(t));
  const clean = scoreRisk(riskFeatures({ member, loans: [{ status: 'closed', instalmentsTotal: 10, instalmentsPaidOnTime: 10 }], loan: { amount: 20000, instalmentAmount: 1900, frequency: 'monthly' }, depositDates: weekly, todayIso: '2026-12-10' }));
  const stats = { overdueCount: 3, oldestOverdueDays: 25 };
  const bad = scoreRisk(riskFeatures({ member: { ...member, savingsBalance: 500, joinedAt: noon('2026-01-01') }, loans: [{ status: 'active', instalmentsPaidOnTime: 2, instalmentsPaidLate: 3, instalmentsOverdue: 3 }], stats, loan: { amount: 30000, instalmentAmount: 2800, frequency: 'monthly' }, depositDates: [], todayIso: '2026-12-10' }));
  assert.equal(clean.level, 'Low');
  assert.ok(bad.probability > clean.probability);
  assert.notEqual(bad.level, 'Low');
  assert.ok(bad.reasons.length >= 1 && bad.reasons.every((r) => r.direction === 'up'));
});

// ---------- Statements and branch summary (Member-4) ----------
test('monthly statement: opening, deposits, withdrawals and closing balance', () => {
  const e = (date, type, amount, extra = {}) => ({ createdAt: noon(date), type, amount, entryNo: 'R-' + date, ...extra });
  const entries = [e('2026-10-20', 'savings_deposit', 500), e('2026-11-02', 'savings_deposit', 500), e('2026-11-09', 'savings_withdrawal', 300), e('2026-11-16', 'instalment_payment', 1900), e('2026-12-02', 'savings_deposit', 400)];
  const s = buildStatement({ month: '2026-11', currentBalance: 5000, entries });
  assert.deepEqual(s.savings, { opening: 4400, deposits: 500, withdrawals: 300, closing: 4600 });
  assert.equal(s.loanPayments, 1900);
  assert.equal(s.rows.length, 3);
  assert.equal(previousMonth('2026-12-09'), '2026-11');
  assert.equal(isMonth('2026-13'), false);
});

test('branch summary: disbursed, collections by channel and portfolio at risk', () => {
  const loans = [
    { _id: 'a', amount: 10000, status: 'active', disbursedAt: noon('2026-11-05') },
    { _id: 'b', amount: 20000, status: 'active', disbursedAt: noon('2026-06-01') },
    { _id: 'c', amount: 15000, status: 'closed', disbursedAt: noon('2025-06-01') }
  ];
  const entries = [
    { createdAt: noon('2026-11-10'), type: 'instalment_payment', amount: 1000, channel: 'cash' },
    { createdAt: noon('2026-11-11'), type: 'instalment_payment', amount: 800, channel: 'online' },
    { createdAt: noon('2026-11-12'), type: 'savings_deposit', amount: 500 }
  ];
  const r = branchSummary({ loans, outstandingByLoan: { a: 8000, b: 12000 }, overdueByLoan: { b: 2000 }, entries, from: '2026-11-01', to: '2026-11-30' });
  assert.deepEqual(r.disbursed, { count: 1, amount: 10000 });
  assert.equal(r.collections.instalments, 1800);
  assert.equal(r.collections.instalmentsOnline, 800);
  assert.equal(r.parPercent, 60);
});

// ---------- Overdue list with visit flag (Member-4) ----------
test('overdue list: only overdue members, 7+ days late flagged for a visit and listed first', () => {
  const { overdueList, needsVisit } = require('../src/services/reminders');
  const rows = [
    { loanCode: 'L-1', overdueCount: 1, oldestOverdueDays: 2, overdueAmount: 500 },
    { loanCode: 'L-2', overdueCount: 0, oldestOverdueDays: 0, overdueAmount: 0 },
    { loanCode: 'L-3', overdueCount: 2, oldestOverdueDays: 9, overdueAmount: 900 },
    { loanCode: 'L-4', overdueCount: 1, oldestOverdueDays: 7, overdueAmount: 300 }
  ];
  const list = overdueList(rows);
  assert.deepEqual(list.map((r) => r.loanCode), ['L-3', 'L-4', 'L-1']);
  assert.deepEqual(list.map((r) => r.followUp), ['Visit', 'Visit', 'Call']);
  assert.equal(needsVisit(6), false);
  assert.equal(needsVisit(7), true);
});

// ---------- Kisti Record (Member-4) ----------
test('Kisti Record: snapshot totals, 12-month savings history and on-time rate', () => {
  const { buildSnapshot } = require('../src/services/kistiRecord');
  const at = (d) => new Date(d + 'T06:00:00Z');
  const entries = [
    { type: 'savings_deposit', amount: 1000, createdAt: at('2026-10-05') },
    { type: 'savings_deposit', amount: 500, createdAt: at('2026-11-05') },
    { type: 'savings_withdrawal', amount: 300, createdAt: at('2026-12-02') }
  ];
  const s = buildSnapshot({
    member: { name: 'Rahima Begum', memberCode: 'M-1001', branch: 'Mirpur', samity: 'Shapla', joinedAt: at('2024-01-10'), savingsBalance: 9200 },
    accountNo: 'SA-1001', entries, todayIso: '2026-12-10',
    loans: [
      { loanCode: 'L-1', amount: 20000, status: 'closed', disbursedAt: at('2025-01-01'), closedAt: at('2025-12-01'), total: 12, paidOnTime: 12, paidLate: 0, instalments: [] },
      { loanCode: 'L-2', amount: 10000, status: 'active', disbursedAt: at('2026-06-01'), total: 6, paidOnTime: 3, paidLate: 1, instalments: [{ amount: 1800, paidAmount: 1800 }, { amount: 1800, paidAmount: 600 }, { amount: 1800, paidAmount: 0 }] }
    ]
  });
  assert.equal(s.savings.history.length, 12);
  assert.deepEqual(s.savings.history.at(-1), { month: '2026-12', deposits: 0, withdrawals: 300, closing: 9200 });
  assert.equal(s.savings.history.at(-2).closing, 9500); // end of November = before December's withdrawal
  assert.equal(s.savings.history.at(-3).closing, 9000);
  assert.deepEqual([s.totals.loansTaken, s.totals.borrowed, s.totals.owed, s.totals.onTimeRate], [2, 30000, 3000, 93.8]);
  assert.equal(s.member.memberSince, '2024-01-10');
});

test('Kisti Record: canonical hash is stable, any change is detected, and the Ed25519 signature checks', () => {
  const crypto = require('crypto');
  const { canonicalJson, hashOf, signedPayload, fingerprint } = require('../src/services/kistiRecord');
  assert.equal(canonicalJson({ b: 1, a: { d: [2, { y: 1, x: 2 }], c: null } }), '{"a":{"c":null,"d":[2,{"x":2,"y":1}]},"b":1}');
  const rec = { code: 'KR-2026-0001', issuedAt: new Date('2026-12-10T05:00:00Z'), snapshot: { savings: { balance: 9200 }, totals: { owed: 0 } } };
  const h = hashOf(rec);
  assert.equal(h, hashOf({ ...rec, snapshot: { totals: { owed: 0 }, savings: { balance: 9200 } } }), 'key order does not matter');
  assert.notEqual(h, hashOf({ ...rec, snapshot: { savings: { balance: 92000 }, totals: { owed: 0 } } }), 'a changed balance changes the hash');
  assert.match(fingerprint(h), /^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/);
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  const sig = crypto.sign(null, Buffer.from(signedPayload(rec)), privateKey);
  assert.ok(crypto.verify(null, Buffer.from(signedPayload(rec)), publicKey, sig));
  const forged = { ...rec, snapshot: { savings: { balance: 99999 }, totals: { owed: 0 } } };
  assert.ok(!crypto.verify(null, Buffer.from(signedPayload(forged)), publicKey, sig));
});

test('Kisti Record sharing: private, active for 30 days, expired, cancelled; tokens compared safely', () => {
  const { shareState, shareWindow, sameToken, SHARE_DAYS } = require('../src/services/kistiRecord');
  const now = new Date('2026-12-10T06:00:00Z');
  assert.equal(SHARE_DAYS, 30);
  assert.equal(shareState(null, now), 'private');
  const w = shareWindow(now);
  assert.equal(shareState(w, new Date('2027-01-08T06:00:00Z')), 'active');
  assert.equal(shareState(w, new Date('2027-01-09T06:00:00Z')), 'expired');
  assert.equal(shareState({ ...w, revokedAt: new Date('2026-12-11') }, new Date('2026-12-12')), 'cancelled');
  assert.ok(sameToken('abc123', 'abc123'));
  assert.ok(!sameToken('abc123', 'abc124'));
  assert.ok(!sameToken('', ''));
});

