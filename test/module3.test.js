// Module 3 business rules (pure functions, no database). Run with: npm test
const test = require('node:test');
const assert = require('node:assert/strict');

const { buildSchedule, instalmentState, paidOnTime, loanStats, checkPaymentAmount, firstDueDate } = require('../src/services/repayment');
const { availableToWithdraw, withdrawalLimits, checkWithdrawal, checkApproval, canDecide } = require('../src/services/withdrawal');
const { reminderKind, dueReminders } = require('../src/services/reminders');
const { riskFeatures, scoreRisk } = require('../src/services/risk');
const { judgeDocument, nidMatches, nameSimilarity } = require('../src/services/docCheck');
const { detectLanguage, rankFaqs, fallbackAnswer, parseModelReply, NOT_SURE } = require('../src/services/assistant');
const { triageLoan, triageMembership, triageWithdrawal, byPriority, band, isUrgent } = require('../src/services/triage');
const { buildStatement, branchSummary, previousMonth, isMonth } = require('../src/services/statement');
const { _clean } = require('../src/controllers/draft.controller');

const noon = (iso) => new Date(iso + 'T12:00:00+06:00');

// ---------- Instalment schedule and repayment (Member-3) ----------
test('monthly schedule: 6 instalments a month apart, totals add up', () => {
  const s = buildSchedule({ amount: 10000, annualRate: 24, tenureMonths: 6, frequency: 'monthly', disbursedIso: '2026-01-31' });
  assert.equal(s.rows.length, 6);
  assert.equal(s.rows[0].dueDate, '2026-02-28'); // month end is kept
  assert.equal(s.rows[5].dueDate, '2026-07-28');
  assert.equal(s.rows.reduce((t, r) => t + r.principal, 0), 10000);
});

test('weekly loans fall due on the samity meeting day, at least 7 days after payout', () => {
  // 2026-12-10 is a Thursday; the next Saturday at least 7 days later is 2026-12-19
  assert.equal(firstDueDate('2026-12-10', 'weekly', 'Saturday'), '2026-12-19');
  const s = buildSchedule({ amount: 20000, annualRate: 21.6, tenureMonths: 6, frequency: 'weekly', disbursedIso: '2026-12-10', meetingDay: 'Saturday' });
  assert.equal(s.rows[1].dueDate, '2026-12-26');
});

test('paid, due and overdue; on time means within 3 days', () => {
  const i = { amount: 1000, paidAmount: 1000, dueDate: noon('2026-12-01'), paidAt: noon('2026-12-04') };
  assert.equal(instalmentState(i, '2026-12-10'), 'paid');
  assert.equal(paidOnTime(i), true);
  assert.equal(paidOnTime({ ...i, paidAt: noon('2026-12-05') }), false);
  assert.equal(instalmentState({ amount: 1000, paidAmount: 400, dueDate: noon('2026-12-01') }, '2026-12-10'), 'overdue');
  assert.equal(instalmentState({ amount: 1000, paidAmount: 0, dueDate: noon('2026-12-10') }, '2026-12-10'), 'due');
});

test('loan stats: outstanding, overdue and closing when all paid', () => {
  const rows = [
    { seq: 1, amount: 1000, paidAmount: 1000, dueDate: noon('2026-10-01'), paidAt: noon('2026-10-01') },
    { seq: 2, amount: 1000, paidAmount: 1000, dueDate: noon('2026-11-01'), paidAt: noon('2026-11-20') },
    { seq: 3, amount: 1000, paidAmount: 200, dueDate: noon('2026-12-01') },
    { seq: 4, amount: 1000, paidAmount: 0, dueDate: noon('2027-01-01') }
  ];
  const s = loanStats(rows, '2026-12-10');
  assert.deepEqual([s.paidOnTime, s.paidLate, s.overdueCount, s.overdueAmount, s.outstanding, s.oldestOverdueDays], [1, 1, 1, 800, 1800, 9]);
  assert.equal(s.nextDue.seq, 4);
  assert.equal(s.payableNow, 800);
  assert.equal(s.allPaid, false);
  const done = loanStats(rows.map((r) => ({ ...r, paidAmount: r.amount, paidAt: r.dueDate })), '2026-12-10');
  assert.equal(done.allPaid, true);
});

test('online payment amount must be whole taka, at least 10, at most what is owed', () => {
  assert.equal(checkPaymentAmount(500, 1800), null);
  assert.match(checkPaymentAmount(5, 1800), /at least 10/);
  assert.match(checkPaymentAmount(2000, 1800), /more than/);
  assert.match(checkPaymentAmount(10.5, 1800), /whole taka/);
});

// ---------- Savings withdrawal (Member-1) ----------
test('withdrawal: minimum balance always kept; share of the loan locked too with one; pending counted', () => {
  // No active loan: everything above the minimum balance (minus requests already waiting) can be withdrawn.
  assert.equal(availableToWithdraw({ balance: 5000, minimumBalance: 500, pending: 1000 }), 3500);
  assert.equal(checkWithdrawal({ amount: 4500, reason: 'School fees', balance: 5000, minimumBalance: 500 }).errors.length, 0);
  assert.match(checkWithdrawal({ amount: 4600, reason: 'School fees', balance: 5000, minimumBalance: 500 }).errors[0].message, /up to 4500.*minimum balance of 500/);
  assert.match(checkApproval({ amount: 4600, balance: 5000, minimumBalance: 500 }), /minimum balance/);
  // Active loan with 20,000 owed: minimum 500 + 10% of 20,000 = 2,500 stays locked.
  const l = withdrawalLimits({ balance: 5000, minimumBalance: 500, outstanding: 20000, lockShare: 0.1 });
  assert.deepEqual([l.keep, l.loanLock, l.available, l.hasActiveLoan], [2500, 2000, 2500, true]);
  const tooMuch = checkWithdrawal({ amount: 3000, reason: 'School fees', balance: 5000, minimumBalance: 500, outstanding: 20000, lockShare: 0.1 });
  assert.match(tooMuch.errors[0].message, /up to 2500/);
  assert.match(tooMuch.errors[0].message, /10% of the 20000/);
  const noReason = checkWithdrawal({ amount: 100, reason: 'x', balance: 5000, minimumBalance: 500 });
  assert.equal(noReason.errors[0].field, 'reason');
  assert.match(checkApproval({ amount: 3000, balance: 5000, minimumBalance: 500, outstanding: 20000, lockShare: 0.1 }), /must stay locked while the loan is active/);
  assert.equal(checkApproval({ amount: 2500, balance: 5000, minimumBalance: 500, outstanding: 20000, lockShare: 0.1 }), null);
  assert.equal(checkApproval({ amount: 4500, balance: 5000, minimumBalance: 500 }), null);
  assert.equal(canDecide('Approved'), false);
});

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

// ---------- AI document check (Member-1) ----------
test('document check: matching NID passes, blurry or wrong name is flagged with reasons', () => {
  assert.equal(nidMatches('1985261234567', '19851985261234567'), true);
  assert.equal(nidMatches('1985261234567', '1985261234500'), false);
  assert.ok(nameSimilarity('Rahima Begum', 'RAHIMA BEGUM') >= 0.99);
  const ok = judgeDocument({ documentType: 'nid', readable: true, nameOnDocument: 'Rahima Begum', nidNumber: '1985 2612 34567' }, { kind: 'nid', name: 'Rahima Begum', nid: '1985261234567' });
  assert.equal(ok.status, 'passed');
  const bad = judgeDocument({ documentType: 'nid', readable: false, clarityIssue: 'Blurry', nameOnDocument: 'Karim Mia' }, { kind: 'nid', name: 'Rahima Begum', nid: '1985261234567' });
  assert.equal(bad.status, 'flagged');
  assert.ok(bad.reasons.some((r) => /Blurry/.test(r)) && bad.reasons.some((r) => /Name/.test(r)));
  assert.ok(bad.reasons.some((r) => /^Name does not match the member: /.test(r)) && bad.reasons.some((r) => /^Not clear enough: Blurry/.test(r)));
  const notDoc = judgeDocument({ documentType: 'selfie', readable: true }, { kind: 'loan_document', name: 'Rahima Begum' });
  assert.equal(notDoc.status, 'flagged');
});

// ---------- Help assistant (Member-2) ----------
const FAQS = [
  { id: 'a', question: 'How do I withdraw my savings?', answer: 'Go to Savings > Withdraw.', questionBn: 'সঞ্চয় কীভাবে তুলব?', answerBn: '"সঞ্চয়" পাতায় যান।', tags: ['withdraw'] },
  { id: 'b', question: 'What are the branch opening hours?', answer: 'Saturday to Thursday, 9 to 5.', tags: ['hours', 'open'] }
];
test('assistant: detects Bangla, answers from FAQ or own data, else points to the complaint form', () => {
  assert.equal(detectLanguage('সঞ্চয় কীভাবে তুলব?'), 'bn');
  assert.equal(detectLanguage('When is the branch open?'), 'en');
  const ranked = rankFaqs('How can I withdraw savings', FAQS);
  assert.equal(ranked[0].faq.id, 'a');
  assert.equal(fallbackAnswer({ question: 'How can I withdraw savings', lang: 'en', ranked, snapshot: null }).source, 'faq');
  const bn = fallbackAnswer({ question: 'সঞ্চয় কীভাবে তুলব?', lang: 'bn', ranked: rankFaqs('সঞ্চয় কীভাবে তুলব?', FAQS), snapshot: null });
  assert.equal(bn.answer, FAQS[0].answerBn);
  const own = fallbackAnswer({ question: 'What is my savings balance?', lang: 'en', ranked: [], snapshot: { savingsBalance: 9200, minimumBalance: 500 } });
  assert.equal(own.source, 'account');
  assert.match(own.answer, /9,200/);
  const none = fallbackAnswer({ question: 'Who won the cricket match?', lang: 'en', ranked: rankFaqs('Who won the cricket match?', FAQS), snapshot: null });
  assert.equal(none.answerable, false);
  assert.equal(none.answer, NOT_SURE.en);
  assert.equal(parseModelReply('not json'), null);
});

// ---------- AI triage for the manager's queue ----------
test('triage: approved loans and ready applications come first; urgent purposes move up', () => {
  const elig = { eligible: true, failed: [] };
  const low = { level: 'Low', score: 8, reasons: [] };
  const ready = triageLoan({ app: { appCode: 'A', status: 'Submitted', purpose: 'Sewing machine', amount: 18000 }, eligibility: elig, risk: low, docs: { total: 2, flagged: 0, unchecked: 0 }, waitingDays: 2 });
  const payout = triageLoan({ app: { appCode: 'B', status: 'Approved', purpose: 'Shop', amount: 10000 }, eligibility: elig, risk: low, waitingDays: 1 });
  const fails = triageLoan({ app: { appCode: 'C', status: 'Submitted', purpose: 'Shop', amount: 10000 }, eligibility: { eligible: false, failed: ['Member for 6+ months'] }, risk: low, waitingDays: 0 });
  const flagged = triageLoan({ app: { appCode: 'D', status: 'Submitted', purpose: 'Goats', amount: 15000 }, eligibility: elig, risk: low, docs: { total: 1, flagged: 1, unchecked: 0 }, waitingDays: 0 });
  assert.equal(ready.recommendation, 'Likely approve');
  assert.equal(payout.recommendation, 'Pay out now');
  assert.equal(fails.recommendation, 'Likely reject');
  assert.equal(flagged.recommendation, 'Needs a closer look');
  const order = [fails, flagged, ready, payout].sort(byPriority).map((x) => x.code);
  assert.deepEqual(order.slice(0, 2), ['B', 'A']);
  const urgent = triageLoan({ app: { appCode: 'E', status: 'Submitted', purpose: 'Hospital treatment for my son', amount: 5000 }, eligibility: elig, risk: low, docs: { total: 1, flagged: 0, unchecked: 0 }, waitingDays: 0 });
  assert.ok(urgent.priority > triageLoan({ app: { appCode: 'F', status: 'Submitted', purpose: 'Shop', amount: 5000 }, eligibility: elig, risk: low, docs: { total: 1, flagged: 0, unchecked: 0 }, waitingDays: 0 }).priority);
  assert.equal(isUrgent('মায়ের ওষুধ'), true);
  assert.equal(band(80), 'Urgent');
  assert.equal(band(10), 'Low');
});

test('triage: membership and withdrawal suggestions', () => {
  assert.equal(triageMembership({ app: { appNo: 'MA-1', status: 'Pending' }, docCheck: { status: 'passed', reasons: [] }, age: 30, waitingDays: 1 }).recommendation, 'Likely approve');
  assert.equal(triageMembership({ app: { appNo: 'MA-2', status: 'Pending' }, docCheck: { status: 'flagged', reasons: ['Blurry'] }, age: 30, waitingDays: 1 }).recommendation, 'Needs a closer look');
  assert.equal(triageMembership({ app: { appNo: 'MA-3', status: 'Pending' }, docCheck: null, age: 30, duplicate: true, waitingDays: 1 }).recommendation, 'Likely reject');
  const med = triageWithdrawal({ request: { code: 'W1', amount: 2000, reason: "Mother's medicine", status: 'Pending' }, available: 7000, waitingDays: 0 });
  const fees = triageWithdrawal({ request: { code: 'W2', amount: 3000, reason: 'School fees', status: 'Pending' }, available: 11000, waitingDays: 1 });
  assert.ok(med.priority > fees.priority);
  assert.equal(triageWithdrawal({ request: { code: 'W3', amount: 9000, reason: 'Phone', status: 'Pending' }, available: 3000, waitingDays: 0 }).recommendation, 'Likely reject');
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

// ---------- Save and resume drafts (faculty suggestion) ----------
test('drafts never keep passwords, PINs or photos', () => {
  const out = _clean({ fullName: 'Sharmin', password: 'x', confirmPassword: 'x', nominee: { name: 'Karim', otp: '1234' }, nidPhoto: 'data:...', amount: 18000, tags: [{ pin: 1, a: 2 }] });
  assert.deepEqual(out, { fullName: 'Sharmin', nominee: { name: 'Karim' }, amount: 18000, tags: [{ a: 2 }] });
  assert.throws(() => _clean({ big: 'x'.repeat(1000), more: Array.from({ length: 20 }, () => 'y'.repeat(1000)), m2: Object.fromEntries(Array.from({ length: 80 }, (_, i) => ['k' + i, 'z'.repeat(1000)])) }), /too large/);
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

// ---------- Reversal SMS (Member-3) ----------
test('reversal SMS names the entry, the amount, the reversal and the reason', () => {
  const { smsText } = require('../src/services/smsTemplates');
  const t = smsText('entry_reversed', { entryNo: 'R-0510', what: 'instalment payment', amount: 1785, reversalNo: 'R-0533', reason: 'Recorded for the wrong member', after: 'The instalment is unpaid again' });
  assert.match(t, /R-0510/); assert.match(t, /R-0533/); assert.match(t, /wrong member/); assert.match(t, /1,785|1785/);
});

// ---------- NID OCR auto-fill (Member-1) ----------
test('NID OCR: old card with labels on the same line', () => {
  const { parseNidText } = require('../src/services/nidOcr');
  const text = 'গণপ্রজাতন্ত্রী বাংলাদেশ সরকার\nGovernment of the People\'s Republic of Bangladesh\nনাম: মোছাঃ শারমিন আক্তার\nName: MST. SHARMIN AKTER\nপিতা: আব্দুল করিম\nDate of Birth: 12 Apr 1993\nID NO: 1993261234581';
  const r = parseNidText(text, [], '2026-12-10');
  assert.deepEqual(r.fields, { fullName: 'Mst. Sharmin Akter', nid: '1993261234581', dob: '1993-04-12' });
  assert.deepEqual(r.uncertain, []);
  assert.equal(r.found, 3);
});

test('NID OCR: smart card (value on the next line), Bangla digits, low OCR confidence is highlighted', () => {
  const { parseNidText } = require('../src/services/nidOcr');
  const text = 'National ID Card\nName\nRAHIMA BEGUM\nDate of Birth\n০৩ Mar 1985\nNID No.\n198 526 1234';
  const words = [{ text: 'RAHIMA', confidence: 0.98 }, { text: 'BEGUM', confidence: 0.55 }];
  const r = parseNidText(text, words, '2026-12-10');
  assert.equal(r.fields.fullName, 'Rahima Begum');
  assert.equal(r.fields.dob, '1985-03-03');
  assert.equal(r.fields.nid, '1985261234');
  assert.ok(r.uncertain.includes('fullName'), 'a blurry word lowers the name confidence');
  assert.ok(!r.uncertain.includes('dob'));
});

test('NID OCR: wrong digit count, under-18 date and missing fields are flagged with a reason', () => {
  const { finalise } = require('../src/services/nidOcr');
  const r = finalise({ fullName: 'Amena Khatun', nid: '19902612345', dob: '2015-01-01' }, { fullName: 0.95, nid: 0.95, dob: 0.95 }, '2026-12-10');
  assert.deepEqual(r.uncertain.sort(), ['dob', 'nid']);
  assert.match(r.notes.nid, /10, 13 or 17/);
  assert.match(r.notes.dob, /age of 11/);
  const empty = finalise({}, {}, '2026-12-10');
  assert.equal(empty.found, 0);
  assert.equal(empty.uncertain.length, 3);
  // 17-digit NID must start with the birth year
  const mismatch = finalise({ fullName: 'Parvin Sultana', nid: '19882612345678901', dob: '1990-05-05' }, { fullName: 1, nid: 1, dob: 1 }, '2026-12-10');
  assert.ok(mismatch.uncertain.includes('nid') && mismatch.uncertain.includes('dob'));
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

// ---------- Telegram instead of SMS (Member-4, Module 2) ----------
test('Telegram: start codes, own contact only, Bangladeshi numbers, stop', () => {
  const { parseUpdate } = require('../src/services/telegram');
  const msg = (m) => ({ update_id: 1, message: { chat: { id: 555, type: 'private' }, from: { id: 42, first_name: 'Rahima' }, ...m } });
  assert.deepEqual([parseUpdate(msg({ text: '/start abcDEF123_xyz' })).kind, parseUpdate(msg({ text: '/start abcDEF123_xyz' })).code], ['start', 'abcDEF123_xyz']);
  assert.equal(parseUpdate(msg({ text: '/start' })).code, null);
  const own = parseUpdate(msg({ contact: { phone_number: '+8801712345678', user_id: 42 } }));
  assert.deepEqual([own.kind, own.phone, own.own, own.valid, own.chatId], ['contact', '01712345678', true, true, '555']);
  assert.equal(parseUpdate(msg({ contact: { phone_number: '8801712345678', user_id: 99 } })).own, false, 'someone else\'s contact card');
  assert.equal(parseUpdate(msg({ contact: { phone_number: '+447700900123', user_id: 42 } })).valid, false);
  assert.equal(parseUpdate(msg({ text: '/stop' })).kind, 'stop');
  assert.equal(parseUpdate(msg({ text: 'hello' })).kind, 'help');
  assert.equal(parseUpdate({ message: { chat: { id: -100, type: 'group' }, text: '/start' } }).kind, 'ignore');
});

test('SSLCommerz: unique gateway tran_id, validation record checks, outcome of a transaction query', () => {
  const ssl = require('../src/services/sslcommerz');
  const g = ssl.gatewayTranId('PAY-00001');
  assert.match(g, /^PAY-00001-[0-9A-Z]+$/);
  assert.ok(g.length <= 30, 'SSLCommerz allows 30 characters');
  assert.notEqual(g, ssl.gatewayTranId('PAY-00001'), 'a reseed must not reuse the same gateway id');
  const pay = { tranId: 'PAY-00001', gatewayTranId: 'PAY-00001-ABC', amount: 588 };
  const v = { status: 'VALID', tran_id: 'PAY-00001-ABC', amount: '588.00', currency_type: 'BDT' };
  assert.equal(ssl.isValidPayment(v, pay), null);
  assert.equal(ssl.isValidPayment({ ...v, status: 'VALIDATED' }, pay), null, 'a second validation still counts');
  assert.match(ssl.isValidPayment({ ...v, tran_id: 'PAY-00001' }, pay), /Transaction id/);
  assert.match(ssl.isValidPayment({ ...v, amount: '10.00' }, pay), /Amount/);
  assert.match(ssl.isValidPayment({ ...v, currency_type: 'USD' }, pay), /Amount/);
  assert.match(ssl.isValidPayment({ status: 'INVALID_TRANSACTION' }, pay), /not confirmed/);
  assert.match(ssl.isValidPayment(null, pay), /no answer/);
  assert.equal(ssl.isValidPayment({ ...v, tran_id: 'PAY-00002' }, { tranId: 'PAY-00002', amount: 588 }), null, 'older payments without a gateway id');
  assert.equal(ssl.summarizeAttempts([]), null, 'nothing yet: still open');
  assert.equal(ssl.summarizeAttempts([{ status: 'UNATTEMPTED' }]), null, 'page opened, not paid yet');
  assert.deepEqual(ssl.summarizeAttempts([{ status: 'FAILED' }, { status: 'VALID', val_id: 'v1' }]), { valId: 'v1' }, 'a later try paid');
  assert.deepEqual(ssl.summarizeAttempts([{ status: 'CANCELLED' }, { status: 'FAILED' }]), { status: 'failed' });
  assert.deepEqual(ssl.summarizeAttempts([{ status: 'CANCELLED' }]), { status: 'cancelled' });
  assert.equal(ssl.summarizeAttempts([{ status: 'CANCELLED' }, { status: 'PENDING' }]), null);
});

test('NID OCR: readers tried in order (Vision, OCR.space, Gemini, Tesseract); OCR.space replies parsed', () => {
  const { providerOrder, ocrSpaceText } = require('../src/services/ocr');
  assert.deepEqual(providerOrder({ vision: true, ocrspace: true, gemini: true, tesseract: true }), ['google-vision', 'ocr-space', 'gemini', 'tesseract']);
  assert.deepEqual(providerOrder({ vision: false, ocrspace: false, gemini: false, tesseract: true }), ['tesseract']);
  assert.deepEqual(providerOrder({}), []);
  assert.equal(ocrSpaceText({ ParsedResults: [{ ParsedText: 'Name: RAHIMA BEGUM\r\n' }], IsErroredOnProcessing: false }), 'Name: RAHIMA BEGUM\r\n');
  assert.throws(() => ocrSpaceText({ IsErroredOnProcessing: true, ErrorMessage: ['Invalid API key'] }), /Invalid API key/);
  assert.throws(() => ocrSpaceText('You may only perform this action upto maximum 180 number of times'), /180/);
});
