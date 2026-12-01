// Assignment 3 rules (Member-2). Run with: npm test
const test = require('node:test');
const assert = require('node:assert');
const L = require('../src/services/ladder');

const clean = (n) => ({ status: 'closed', instalmentsPaidOnTime: n, instalmentsPaidLate: 0, instalmentsOverdue: 0 });
const rahima = { membershipStatus: 'approved', joinedAt: new Date('2024-03-10'), savingsBalance: 9200, monthlyIncome: 18000 };

test('three clean loans put a member on level 4 with a 39,500 limit', () => {
  const lad = L.computeLadder(rahima, [clean(10), clean(10), clean(10)]);
  assert.strictEqual(lad.level, 4);
  assert.strictEqual(lad.currentLimit, 39500);
});

test('the limit is capped at 5x savings', () => {
  assert.strictEqual(L.computeLadder({ ...rahima, savingsBalance: 1500 }, []).currentLimit, 7500);
});

test('a loan with a late instalment does not move the member up', () => {
  assert.strictEqual(L.computeLadder(rahima, [clean(5), { status: 'closed', instalmentsPaidLate: 1 }]).level, 2);
});
