// Monthly account statements and the branch summary report (Module 3, Member-4). Pure functions.
const { savingsEffect } = require('./passbook');
const { dhakaDate, addMonths } = require('./dates');

const isMonth = (m) => typeof m === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
const monthRange = (month) => ({ from: month + '-01', to: addMonths(month + '-01', 1) }); // [from, to)
const monthName = (month) => new Date(month + '-01T00:00:00Z').toLocaleString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

// The month before "today" ("2026-12-09" -> "2026-11").
const previousMonth = (todayIso) => addMonths(todayIso.slice(0, 7) + '-01', -1).slice(0, 7);

// entries: the member's ledger entries (all time, with reversalOfType on reversals).
// currentBalance: today's savings balance. loans: [{ loanCode, amount, status, paidInMonth, outstandingEnd }]
function buildStatement({ month, currentBalance, entries, loans = [] }) {
  const { from, to } = monthRange(month);
  const iso = (e) => dhakaDate(e.createdAt);
  const inMonth = entries.filter((e) => iso(e) >= from && iso(e) < to).sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const after = entries.filter((e) => iso(e) >= to);
  const closing = currentBalance - after.reduce((s, e) => s + savingsEffect(e), 0);
  const opening = closing - inMonth.reduce((s, e) => s + savingsEffect(e), 0);
  let running = opening;
  const rows = inMonth.map((e) => {
    const effect = savingsEffect(e);
    running += effect;
    return { date: iso(e), entryNo: e.entryNo, type: e.type, note: e.note || '', savings: effect, loanPayment: e.type === 'instalment_payment' ? e.amount : 0, balance: running };
  });
  const sum = (f) => rows.reduce((s, r) => s + f(r), 0);
  return {
    month, monthName: monthName(month), from, to,
    savings: { opening, deposits: sum((r) => (r.savings > 0 ? r.savings : 0)), withdrawals: sum((r) => (r.savings < 0 ? -r.savings : 0)), closing },
    loanPayments: sum((r) => r.loanPayment),
    rows,
    loans
  };
}

// Branch summary for a period. loans: Loan records (amount, disbursedAt, status); instalments: unpaid
// amounts per active loan; entries: ledger entries in the period.
function branchSummary({ loans, outstandingByLoan, overdueByLoan, entries, from, to }) {
  const iso = (d) => dhakaDate(d);
  const inRange = (d) => iso(d) >= from && iso(d) <= to;
  const disbursed = loans.filter((l) => l.disbursedAt && inRange(l.disbursedAt));
  const active = loans.filter((l) => l.status === 'active');
  const collections = { instalmentsCash: 0, instalmentsOnline: 0, savingsDeposits: 0, savingsWithdrawals: 0, count: 0 };
  for (const e of entries) {
    if (!inRange(e.createdAt)) continue;
    collections.count++;
    if (e.type === 'instalment_payment') collections[e.channel === 'online' ? 'instalmentsOnline' : 'instalmentsCash'] += e.amount;
    else if (e.type === 'savings_deposit') collections.savingsDeposits += e.amount;
    else if (e.type === 'savings_withdrawal') collections.savingsWithdrawals += e.amount;
  }
  const outstanding = active.reduce((s, l) => s + (outstandingByLoan[String(l._id)] || 0), 0);
  const overdue = active.reduce((s, l) => s + (overdueByLoan[String(l._id)] || 0), 0);
  return {
    from, to,
    disbursed: { count: disbursed.length, amount: disbursed.reduce((s, l) => s + l.amount, 0) },
    activeLoans: active.length,
    outstanding,
    overdue,
    // Portfolio at risk: share of the outstanding balance on loans with something overdue
    parPercent: outstanding ? Math.round((active.filter((l) => overdueByLoan[String(l._id)]).reduce((s, l) => s + (outstandingByLoan[String(l._id)] || 0), 0) / outstanding) * 1000) / 10 : 0,
    collections: { ...collections, instalments: collections.instalmentsCash + collections.instalmentsOnline }
  };
}

module.exports = { isMonth, monthRange, monthName, previousMonth, buildStatement, branchSummary };
