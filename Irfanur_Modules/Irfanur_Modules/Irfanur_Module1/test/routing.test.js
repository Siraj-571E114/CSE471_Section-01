// Run with: npm test
const test = require('node:test');
const assert = require('node:assert');
const R = require('../src/services/routing');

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
