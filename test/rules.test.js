// Run with: npm test
const test = require('node:test');
const assert = require('node:assert');
const V = require('../src/services/validation');
const D = require('../src/services/dates');
const C = require('../src/services/collection');
const R = require('../src/services/routing');

test('NIDs are normalised to digits and must have 10, 13 or 17 digits', () => {
  assert.strictEqual(V.normalizeNid('1990 2612-345678'), '19902612345678');
  assert.strictEqual(V.isValidNid(V.normalizeNid('199026 1234567')), true);
  assert.strictEqual(V.isValidNid('12345'), false);
  assert.strictEqual(V.isValidNid('1234567890'), true);
  assert.strictEqual(V.isValidNid('12345678901234567'), true);
});

test('phone numbers accept +880 and dashes', () => {
  assert.strictEqual(V.normalizePhone('+880 1712-345678'), '01712345678');
  assert.strictEqual(V.isValidPhone('01712345678'), true);
  assert.strictEqual(V.isValidPhone('01212345678'), false);
});

test('age check', () => {
  assert.strictEqual(V.ageOn('2008-11-18', new Date('2026-11-17')), 17);
  assert.strictEqual(V.ageOn('2008-11-17', new Date('2026-11-17')), 18);
});

test('meeting dates are worked out in Bangladesh time', () => {
  assert.strictEqual(D.weekdayOf('2026-11-14'), 'Saturday');
  assert.strictEqual(D.lastMeetingDate('Saturday', '2026-11-17'), '2026-11-14');
  assert.strictEqual(D.nextMeetingDate('Saturday', '2026-11-17'), '2026-11-21');
  assert.strictEqual(D.lastMeetingDate('Tuesday', '2026-11-17'), '2026-11-17');
  assert.strictEqual(D.isIsoDate('2026-02-30'), false);
  assert.strictEqual(D.dhakaToday(new Date('2026-11-16T19:30:00Z')), '2026-11-17');
});

test('collection sheet splits dues into this week and overdue', () => {
  const at = (iso) => new Date(iso + 'T12:00:00+06:00');
  const insts = [
    { _id: 'a', dueDate: at('2026-10-31'), amount: 600, paidAmount: 0 }, // overdue
    { _id: 'b', dueDate: at('2026-11-07'), amount: 600, paidAmount: 100 }, // overdue, part paid
    { _id: 'c', dueDate: at('2026-11-14'), amount: 600, paidAmount: 0 }, // due at this meeting
    { _id: 'd', dueDate: at('2026-11-21'), amount: 600, paidAmount: 0 }, // next week, not counted
    { _id: 'e', dueDate: at('2026-10-24'), amount: 600, paidAmount: 600 } // paid
  ];
  assert.deepStrictEqual(C.dueSummary(insts, '2026-11-14'), { dueNow: 600, overdue: 1100, total: 1700 });
  assert.deepStrictEqual(C.allocatePayment(insts, 800), [{ instalment: 'a', amount: 600 }, { instalment: 'b', amount: 200 }]);
  assert.strictEqual(C.allocatePayment(insts, 99999), null, 'cannot pay more than the loan owes');
});

test('complaint routing keeps staff complaints and flagged entries away from branch managers', () => {
  assert.strictEqual(R.routeComplaint({ category: 'loan' }), 'manager');
  assert.strictEqual(R.routeComplaint({ category: 'staff' }), 'admin');
  assert.strictEqual(R.routeComplaint({ category: 'payment', flaggedEntry: true }), 'admin');
  const c = { assignedTo: 'admin', branch: 'Mirpur', member: 'm1' };
  assert.strictEqual(R.canAccessComplaint({ role: 'manager', branch: 'Mirpur' }, c), false);
  assert.strictEqual(R.canAccessComplaint({ role: 'member', member: 'm1' }, c), true);
  assert.strictEqual(R.canHandleComplaint({ role: 'admin' }, c), true);
  assert.strictEqual(R.canHandleComplaint({ role: 'admin' }, { ...c, assignedTo: 'manager' }), false);
  assert.strictEqual(R.canMoveTo('Resolved', 'Open'), false);
  assert.strictEqual(R.canMoveTo('Open', 'In Progress'), true);
});
