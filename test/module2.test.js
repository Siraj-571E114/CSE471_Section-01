// Module 2 pure rules. Run with: npm test
const test = require('node:test');
const assert = require('node:assert');
const P = require('../src/services/passbook');
const R = require('../src/services/loanReview');
const S = require('../src/services/smsTemplates');

// ---------- Feature 1 (Member-1): savings passbook ----------
const at = (iso) => new Date(iso + 'T12:00:00+06:00');
const entries = [
  { entryNo: 'R-0501', type: 'savings_deposit', amount: 500, at: at('2026-10-03') },
  { entryNo: 'R-0502', type: 'instalment_payment', amount: 600, at: at('2026-10-03') }, // not savings
  { entryNo: 'R-0503', type: 'savings_deposit', amount: 300, at: at('2026-11-07') },
  { entryNo: 'R-0504', type: 'reversal', reversalOfType: 'savings_deposit', amount: 300, at: at('2026-11-08') },
  { entryNo: 'R-0505', type: 'reversal', reversalOfType: 'instalment_payment', amount: 600, at: at('2026-11-09') } // not savings
];

test('passbook keeps a running balance and ignores loan entries', () => {
  const pb = P.buildPassbook(1000, entries);
  assert.deepStrictEqual(pb.rows.map((r) => r.balance), [1500, 1800, 1500]);
  assert.strictEqual(pb.closing, 1500);
  assert.deepStrictEqual(pb.totals, { deposits: 800, withdrawals: 300, count: 3 });
});

test('brought-forward balance explains the gap to the current balance', () => {
  assert.strictEqual(P.broughtForward(9200, entries), 8700);
  assert.strictEqual(P.buildPassbook(P.broughtForward(9200, entries), entries).closing, 9200);
  assert.strictEqual(P.broughtForward(100, entries), 0, 'never negative');
});

test('monthly deposits are grouped by Bangladesh month', () => {
  const pb = P.buildPassbook(0, entries);
  const m = P.monthlyDeposits(pb.rows, 3, new Date('2026-12-08T10:00:00Z'));
  assert.deepStrictEqual(m, [{ month: '2026-10', amount: 500 }, { month: '2026-11', amount: 0 }, { month: '2026-12', amount: 0 }]);
  // 1 Nov 02:00 in Dhaka is still 31 Oct in UTC
  assert.strictEqual(P.monthKey(new Date('2026-10-31T20:00:00Z')), '2026-11');
});

// ---------- Feature 3 (Member-3): review and disbursement ----------
test('decisions need a reason and the right status', () => {
  assert.strictEqual(R.checkDecision('Under Review', 'approve', 'Good repayment record'), null);
  assert.strictEqual(R.checkDecision('Submitted', 'changes', 'Add your trade licence'), null);
  assert.match(R.checkDecision('Under Review', 'reject', 'no'), /at least 10/);
  assert.match(R.checkDecision('Approved', 'reject', 'Changed my mind about it'), /Submitted or Under Review/);
  assert.match(R.checkDecision('Changes Requested', 'approve', 'Looks good to me now'), /Submitted or Under Review/);
  assert.match(R.checkDecision('Under Review', 'maybe', 'Looks good to me now'), /approve, reject or changes/);
  assert.strictEqual(R.canDisburse('Approved'), true);
  assert.strictEqual(R.canDisburse('Under Review'), false);
});

test('disbursement checks amount, date, method and reference', () => {
  const ctx = { approvedAmount: 35000, approvedOn: '2026-12-05', today: '2026-12-08' };
  assert.deepStrictEqual(R.checkDisbursement({ amount: 35000, date: '2026-12-08', method: 'cash' }, ctx), []);
  assert.deepStrictEqual(R.checkDisbursement({ amount: 30000, date: '2026-12-06', method: 'bkash', reference: '9CX7A2KQ' }, ctx), []);
  const fields = (input) => R.checkDisbursement(input, ctx).map((e) => e.field);
  assert.deepStrictEqual(fields({ amount: 36000, date: '2026-12-08', method: 'cash' }), ['amount']);
  assert.deepStrictEqual(fields({ amount: 35000, date: '2026-12-09', method: 'cash' }), ['date']);
  assert.deepStrictEqual(fields({ amount: 35000, date: '2026-12-01', method: 'cash' }), ['date']);
  assert.deepStrictEqual(fields({ amount: 35000, date: '2026-12-08', method: 'nagad' }), ['reference']);
  assert.deepStrictEqual(fields({ amount: 0, date: 'soon', method: 'cheque' }), ['amount', 'date', 'method']);
});

// ---------- Feature 4 (Member-4): SMS wording ----------
test('SMS texts are plain GSM and fit in two parts', () => {
  const long = 'x'.repeat(400);
  for (const event of Object.keys(S.TEMPLATES)) {
    const text = S.smsText(event, { name: 'Rahima Begum', memberCode: 'M-1001', phone: '01712345678', appNo: 'MA-0004', appCode: 'KST-A-3400', amount: 35000, reason: long, loanCode: 'L-1001', date: '2026-12-08', method: 'bkash', reference: '9CX7A2KQ', instalment: 3310, ticketNo: 'C-0102', reply: long, note: long });
    assert.ok(/^[\x20-\x7E\n]+$/.test(text), event + ' has only GSM characters');
    assert.ok(S.smsSegments(text) <= 2, event + ' fits in 2 SMS parts (' + text.length + ')');
    assert.ok(text.startsWith('Kisti:'), event + ' starts with the sender name');
  }
  assert.match(S.smsText('loan_disbursed', { amount: 35000, loanCode: 'L-1001', date: '2026-12-08', method: 'bkash', reference: '9CX', instalment: 3310 }), /Tk 35,000 .*bKash \(ref 9CX\).*Tk 3,310/);
  assert.strictEqual(S.toGsm('“Hi” – ৳500…'), '"Hi" - Tk 500...');
  assert.throws(() => S.smsText('nope'), /No SMS template/);
});

test('phone numbers are sent in international format', () => {
  assert.strictEqual(S.toInternational('01712345678'), '8801712345678');
  assert.strictEqual(S.toInternational('+8801712345678'), '8801712345678');
  assert.strictEqual(S.smsSegments('a'.repeat(160)), 1);
  assert.strictEqual(S.smsSegments('a'.repeat(161)), 2);
});
