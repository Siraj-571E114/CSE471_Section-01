// Pure rules for the savings passbook (Module 2, Member-1).
// The passbook is built from the append-only ledger, so it can never disagree with the receipts.

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const monthKey = (d) => new Date(new Date(d).getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 7); // "2026-11"

// How a ledger entry changes the savings balance: + for a deposit, - for a reversed deposit, 0 otherwise.
function savingsEffect(entry) {
  if (entry.type === 'savings_deposit') return entry.amount;
  if (entry.type === 'savings_withdrawal') return -entry.amount;
  if (entry.type === 'reversal' && entry.reversalOfType === 'savings_deposit') return -entry.amount;
  if (entry.type === 'reversal' && entry.reversalOfType === 'savings_withdrawal') return entry.amount;
  return 0;
}

// The balance that existed before the first ledger entry (carried over from the paper passbook).
function broughtForward(currentBalance, entries) {
  const net = entries.reduce((s, e) => s + savingsEffect(e), 0);
  return Math.max(0, currentBalance - net);
}

// entries: any order. Returns oldest-first rows with a running balance, plus totals.
function buildPassbook(opening, entries) {
  const sorted = [...entries].filter((e) => savingsEffect(e) !== 0).sort((a, b) => new Date(a.at) - new Date(b.at));
  let balance = opening;
  let deposits = 0;
  let withdrawals = 0;
  const rows = sorted.map((e) => {
    const effect = savingsEffect(e);
    balance += effect;
    if (effect > 0) deposits += effect;
    else withdrawals += -effect;
    return { ...e, credit: effect > 0 ? effect : 0, debit: effect < 0 ? -effect : 0, balance };
  });
  return { opening, rows, closing: balance, totals: { deposits, withdrawals, count: rows.length } };
}

// Deposits per month for the last `months` months (oldest first), in Bangladesh time.
function monthlyDeposits(rows, months = 6, now = new Date()) {
  const keys = [];
  const base = new Date(now.getTime() + DHAKA_OFFSET_MS);
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() - i, 1));
    keys.push(d.toISOString().slice(0, 7));
  }
  const sums = Object.fromEntries(keys.map((k) => [k, 0]));
  for (const r of rows) {
    const k = monthKey(r.at);
    if (k in sums) sums[k] += r.credit - r.debit;
  }
  return keys.map((k) => ({ month: k, amount: sums[k] }));
}

module.exports = { savingsEffect, broughtForward, buildPassbook, monthlyDeposits, monthKey };
