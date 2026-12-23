// Pure rules for instalment schedules and repayment (Module 3, Member-3).
// No database code: controllers pass plain objects in and save what comes back.
const { schedule } = require('./loanMath');
const { addDays, addMonths, daysBetween, dhakaDate, weekdayOf } = require('./dates');

const ON_TIME_GRACE_DAYS = 3; // paid within 3 days of the due date still counts as on time (loan ladder rule)

// First due date: weekly loans fall due at the member's samity meeting at least 7 days after the
// money is paid out (or 7 days later if there is no samity); monthly loans one month later.
function firstDueDate(disbursedIso, frequency, meetingDay) {
  if (frequency !== 'weekly') return addMonths(disbursedIso, 1);
  const start = addDays(disbursedIso, 7);
  if (!meetingDay) return start;
  for (let i = 0; i < 7; i++) if (weekdayOf(addDays(start, i)) === meetingDay) return addDays(start, i);
  return start;
}

// The full instalment schedule for a disbursed loan: one row per instalment with its due date.
function buildSchedule({ amount, annualRate, tenureMonths, frequency, disbursedIso, meetingDay }) {
  const plan = schedule(amount, annualRate, tenureMonths, frequency);
  const first = firstDueDate(disbursedIso, frequency, meetingDay);
  const rows = plan.rows.map((r) => ({
    seq: r.period,
    dueDate: frequency === 'weekly' ? addDays(first, (r.period - 1) * 7) : addMonths(first, r.period - 1),
    amount: r.instalment,
    principal: r.principal,
    serviceCharge: r.serviceCharge,
    balanceAfter: r.balance
  }));
  return { ...plan, firstDue: first, rows };
}

const left = (i) => Math.max(0, i.amount - (i.paidAmount || 0));
const dueIso = (i) => (typeof i.dueDate === 'string' ? i.dueDate.slice(0, 10) : dhakaDate(i.dueDate));

// paid | due | overdue, as the member sees each instalment.
function instalmentState(i, todayIso) {
  if (left(i) === 0) return 'paid';
  return dueIso(i) < todayIso ? 'overdue' : 'due';
}

// Was a fully paid instalment paid on time (within the grace days)?
function paidOnTime(i) {
  if (left(i) > 0 || !i.paidAt) return false;
  return dhakaDate(i.paidAt) <= addDays(dueIso(i), ON_TIME_GRACE_DAYS);
}

// Everything the member page, the ladder counters and the risk model need about one loan.
function loanStats(instalments, todayIso) {
  const rows = [...instalments].sort((a, b) => a.seq - b.seq);
  let paidCount = 0, onTime = 0, late = 0, overdueCount = 0, overdueAmount = 0, outstanding = 0, paidAmount = 0, totalAmount = 0, oldestOverdueDays = 0;
  let nextDue = null;
  for (const i of rows) {
    totalAmount += i.amount;
    paidAmount += Math.min(i.amount, i.paidAmount || 0);
    outstanding += left(i);
    const state = instalmentState(i, todayIso);
    if (state === 'paid') {
      paidCount++;
      if (paidOnTime(i)) onTime++;
      else late++;
    } else if (state === 'overdue') {
      overdueCount++;
      overdueAmount += left(i);
      oldestOverdueDays = Math.max(oldestOverdueDays, daysBetween(dueIso(i), todayIso));
    } else if (!nextDue) {
      nextDue = { seq: i.seq, dueDate: dueIso(i), amount: left(i) };
    }
  }
  return {
    total: rows.length, paidCount, paidOnTime: onTime, paidLate: late, overdueCount, overdueAmount, oldestOverdueDays,
    outstanding, paidAmount, totalAmount, nextDue, allPaid: rows.length > 0 && outstanding === 0,
    // what is owed today: everything overdue plus the next instalment if it is due today
    payableNow: overdueAmount + (nextDue && nextDue.dueDate <= todayIso ? nextDue.amount : 0)
  };
}

// A payment amount a member may make online: at least 10 taka, at most what is still owed.
function checkPaymentAmount(amount, outstanding) {
  if (!Number.isInteger(amount) || amount < 10) return 'Pay at least 10 taka, in whole taka';
  if (amount > outstanding) return 'That is more than the ' + outstanding + ' taka still owed on this loan';
  return null;
}

module.exports = { ON_TIME_GRACE_DAYS, firstDueDate, buildSchedule, instalmentState, paidOnTime, loanStats, checkPaymentAmount, remaining: left, dueIso };
