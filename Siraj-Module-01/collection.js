// Pure rules for the samity collection sheet (Module 1, Member-3).
const { addDays, dayStart, dayEnd } = require('./dates');

const remaining = (i) => Math.max(0, i.amount - (i.paidAmount || 0));

// What a member owes at a meeting: instalments due in the 7 days up to the meeting,
// plus anything older that is still unpaid (overdue).
function dueSummary(instalments, meetingIso) {
  const windowStart = dayStart(addDays(meetingIso, -6));
  const end = dayEnd(meetingIso);
  let dueNow = 0;
  let overdue = 0;
  for (const i of instalments) {
    const left = remaining(i);
    if (!left) continue;
    const due = new Date(i.dueDate);
    if (due > end) continue;
    if (due >= windowStart) dueNow += left;
    else overdue += left;
  }
  return { dueNow, overdue, total: dueNow + overdue };
}

// Splits a payment across unpaid instalments, oldest first.
// Returns null if the payment is more than everything still owed on the loan.
function allocatePayment(instalments, amount) {
  const open = instalments.filter((i) => remaining(i) > 0).sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
  const totalLeft = open.reduce((s, i) => s + remaining(i), 0);
  if (amount > totalLeft) return null;
  const allocations = [];
  let left = amount;
  for (const i of open) {
    if (!left) break;
    const pay = Math.min(left, remaining(i));
    allocations.push({ instalment: i._id, amount: pay });
    left -= pay;
  }
  return allocations;
}

function instalmentStatus(i, now = new Date()) {
  if (remaining(i) === 0) return 'paid';
  return new Date(i.dueDate) < now ? 'overdue' : 'due';
}

module.exports = { remaining, dueSummary, allocatePayment, instalmentStatus };
