// Pure rules for savings withdrawals (Module 3, Member-1).
const MIN_WITHDRAWAL = 50;
const MIN_REASON = 5;
const MIN_DECISION_REASON = 10;
const OPEN = ['Pending'];

// What must stay in the account (the minimum balance rule).
// - Always: the account's minimum balance stays in the account.
// - Active loan: a set share (default 10%) of what is still owed is locked on top of it.
const LOAN_LOCK_SHARE = 0.10;
function mustKeep({ minimumBalance = 0, outstanding = 0, lockShare = LOAN_LOCK_SHARE }) {
  const hasActiveLoan = outstanding > 0;
  const loanLock = hasActiveLoan ? Math.ceil(outstanding * lockShare) : 0;
  return { total: minimumBalance + loanLock, minimum: minimumBalance, loanLock, hasActiveLoan };
}

// The full picture shown to the member and the manager.
function withdrawalLimits({ balance, minimumBalance, pending = 0, outstanding = 0, lockShare = LOAN_LOCK_SHARE }) {
  const keep = mustKeep({ minimumBalance, outstanding, lockShare });
  return {
    balance, pending, outstanding, lockShare, hasActiveLoan: keep.hasActiveLoan,
    keep: keep.total, minimumKept: keep.minimum, loanLock: keep.loanLock,
    available: Math.max(0, Math.floor(balance - keep.total - pending))
  };
}

const availableToWithdraw = (args) => withdrawalLimits(args).available;

function explainKeep(l) {
  if (!l.hasActiveLoan) return 'The minimum balance of ' + l.minimumKept + ' taka must stay in the account';
  return l.keep + ' taka stays locked while your loan is active (minimum balance ' + l.minimumKept + ' + ' + Math.round(l.lockShare * 100) + '% of the ' + l.outstanding + ' taka still owed = ' + l.loanLock + ')';
}

// Returns field errors ([] when the request is fine) and the limits.
function checkWithdrawal({ amount, reason, balance, minimumBalance, pending = 0, outstanding = 0, lockShare = LOAN_LOCK_SHARE }) {
  const limits = withdrawalLimits({ balance, minimumBalance, pending, outstanding, lockShare });
  const { available } = limits;
  const errors = [];
  if (!Number.isInteger(amount) || amount < MIN_WITHDRAWAL) errors.push({ field: 'amount', message: 'Withdraw at least ' + MIN_WITHDRAWAL + ' taka, in whole taka' });
  else if (amount > available) {
    errors.push({
      field: 'amount',
      message: (available === 0 ? 'Nothing is available to withdraw. ' : 'You can withdraw up to ' + available + ' taka. ') + explainKeep(limits) + (pending ? '; ' + pending + ' taka is already requested' : '') + '.'
    });
  }
  if (String(reason || '').trim().length < MIN_REASON) errors.push({ field: 'reason', message: 'Tell your manager what the money is for' });
  return { errors, available, limits };
}

// When the manager approves, the balance and the loan are checked again (they may have changed since the request).
function checkApproval({ amount, balance, minimumBalance, outstanding = 0, lockShare = LOAN_LOCK_SHARE }) {
  const keep = mustKeep({ minimumBalance, outstanding, lockShare });
  if (balance - amount < keep.total) {
    return 'The balance is now ' + balance + ' taka, so paying ' + amount + ' would leave less than the ' + keep.total + ' taka that must stay' + (keep.hasActiveLoan ? ' locked while the loan is active' : ' in the account (minimum balance)');
  }
  return null;
}

const canDecide = (status) => status === 'Pending';
const canCancel = (status) => status === 'Pending';

module.exports = { MIN_WITHDRAWAL, MIN_REASON, MIN_DECISION_REASON, OPEN, LOAN_LOCK_SHARE, mustKeep, withdrawalLimits, explainKeep, availableToWithdraw, checkWithdrawal, checkApproval, canDecide, canCancel };
