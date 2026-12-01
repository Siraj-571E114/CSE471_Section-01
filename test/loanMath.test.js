// Run with: npm test
const test = require('node:test');
const assert = require('node:assert');
const L = require('../src/services/loanMath');

test('monthly instalment matches the Assignment 3 design (35,000 over 12 months at 24%)', () => {
  const s = L.schedule(35000, 24, 12, 'monthly');
  assert.strictEqual(s.instalment, 3310);
  assert.strictEqual(s.numberOfInstalments, 12);
  assert.strictEqual(s.rows.at(-1).balance, 0);
  assert.strictEqual(s.totalPayable, 35000 + s.totalServiceCharge);
});

test('weekly products use 52 instalments a year', () => {
  assert.strictEqual(L.instalmentCount(12, 'weekly'), 52);
  assert.strictEqual(L.instalmentCount(6, 'weekly'), 26);
  assert.strictEqual(L.schedule(25000, 22, 12, 'weekly').numberOfInstalments, 52);
});

test('a zero rate just splits the amount', () => {
  const s = L.schedule(10000, 0, 10, 'monthly');
  assert.strictEqual(s.instalment, 1000);
  assert.strictEqual(s.totalServiceCharge, 0);
});

test('flat rate converts to the right declining-balance rate', () => {
  assert.ok(Math.abs(L.flatToDeclining(12, 12, 'monthly') - 21.46) < 0.02);
  assert.ok(L.flatToDeclining(15, 12, 'monthly') > 24, '15% flat is above the 24% cap');
  assert.strictEqual(L.flatToDeclining(0, 12, 'monthly'), 0);
});

test('the 24% cap is checked on the worst tenure', () => {
  const ok = L.effectiveRate({ rateType: 'flat', rate: 12, tenures: [6, 12, 18], frequency: 'monthly' });
  assert.strictEqual(ok.withinCap, true);
  const bad = L.effectiveRate({ rateType: 'declining', rate: 26, tenures: [12], frequency: 'monthly' });
  assert.strictEqual(bad.withinCap, false);
  const edge = L.effectiveRate({ rateType: 'declining', rate: 24, tenures: [12], frequency: 'monthly' });
  assert.strictEqual(edge.withinCap, true, 'exactly 24% is allowed');
});
