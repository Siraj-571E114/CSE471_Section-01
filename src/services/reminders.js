// Pure rules for instalment reminders (Module 3, Member-4).
// One SMS the day before an instalment is due, then overdue notices 1 day and 7 days after a missed one.
// Each kind is sent at most once per instalment. If the daily job missed a day, the overdue notices
// still go out late (within a week) rather than never.
const { remaining, dueIso } = require('./repayment');
const { daysBetween } = require('./dates');

const KINDS = ['due_tomorrow', 'overdue_1', 'overdue_7'];

function reminderKind(i, todayIso) {
  if (remaining(i) === 0) return null;
  const days = daysBetween(dueIso(i), todayIso); // > 0 means overdue by that many days
  const sent = new Set(i.reminders || []);
  if (days === -1 && !sent.has('due_tomorrow')) return 'due_tomorrow';
  if (days >= 7 && days <= 13 && !sent.has('overdue_7')) return 'overdue_7';
  if (days >= 1 && days <= 6 && !sent.has('overdue_1')) return 'overdue_1';
  return null;
}

// Instalments that need an SMS today, with the kind of message.
function dueReminders(instalments, todayIso) {
  const out = [];
  for (const i of instalments) {
    const kind = reminderKind(i, todayIso);
    if (kind) out.push({ instalment: i, kind, daysOverdue: Math.max(0, daysBetween(dueIso(i), todayIso)) });
  }
  return out;
}

// Daily overdue list (Member-4): every member with an overdue instalment, most days late first.
// Those 7 or more days late are flagged for a home visit; the rest get a phone call.
const VISIT_AFTER_DAYS = 7;
const needsVisit = (days) => Number(days) >= VISIT_AFTER_DAYS;
function overdueList(rows) {
  return rows
    .filter((r) => r.overdueCount > 0)
    .map((r) => ({ ...r, needsVisit: needsVisit(r.oldestOverdueDays), followUp: needsVisit(r.oldestOverdueDays) ? 'Visit' : 'Call' }))
    .sort((a, b) => b.needsVisit - a.needsVisit || b.oldestOverdueDays - a.oldestOverdueDays || b.overdueAmount - a.overdueAmount);
}

module.exports = { KINDS, reminderKind, dueReminders, VISIT_AFTER_DAYS, needsVisit, overdueList };
