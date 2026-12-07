// Pure rules for the manager's loan review and disbursement (Module 2, Member-3).

const MIN_REASON = 10;
const DECISIONS = {
  approve: { status: 'Approved', action: 'approved', sms: 'loan_approved', label: 'Approved' },
  reject: { status: 'Rejected', action: 'rejected', sms: 'loan_rejected', label: 'Rejected' },
  changes: { status: 'Changes Requested', action: 'changes_requested', sms: 'loan_changes_requested', label: 'Changes requested' }
};
const METHODS = ['cash', 'bkash', 'nagad', 'bank'];
const METHOD_LABEL = { cash: 'Cash at the branch', bkash: 'bKash', nagad: 'Nagad', bank: 'Bank transfer' };

// Statuses where a manager can still decide. (Changes Requested waits for the member to resubmit.)
const DECIDABLE = ['Submitted', 'Under Review'];

const canStartReview = (status) => status === 'Submitted';
const canDecide = (status) => DECIDABLE.includes(status);
const canDisburse = (status) => status === 'Approved';

// Checks a decision. Returns an error message, or null if it is fine.
function checkDecision(status, decision, reason) {
  if (!DECISIONS[decision]) return '"decision" must be approve, reject or changes';
  if (!canDecide(status)) return 'A decision can only be made on a Submitted or Under Review application (this one is ' + status + ')';
  if (String(reason || '').trim().length < MIN_REASON) return 'Write a reason of at least ' + MIN_REASON + ' characters. The member will see it.';
  return null;
}

// Checks a disbursement. today and approvedOn are YYYY-MM-DD strings in Dhaka time.
// Returns a list of { field, message } (empty when everything is fine).
function checkDisbursement({ amount, date, method, reference }, { approvedAmount, approvedOn, today }) {
  const errors = [];
  if (!Number.isInteger(amount) || amount <= 0) errors.push({ field: 'amount', message: 'Amount must be a whole number of taka' });
  else if (amount > approvedAmount) errors.push({ field: 'amount', message: 'Cannot disburse more than the approved ' + approvedAmount + ' taka' });
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) errors.push({ field: 'date', message: 'Date must look like 2026-12-08' });
  else if (date > today) errors.push({ field: 'date', message: 'The disbursement date cannot be in the future' });
  else if (approvedOn && date < approvedOn) errors.push({ field: 'date', message: 'The loan was approved on ' + approvedOn + '; disbursement cannot be earlier' });
  if (!METHODS.includes(method)) errors.push({ field: 'method', message: 'Choose cash, bKash, Nagad or bank transfer' });
  else if (method !== 'cash' && String(reference || '').trim().length < 4) errors.push({ field: 'reference', message: 'Enter the transaction ID for ' + METHOD_LABEL[method] });
  return errors;
}

module.exports = { MIN_REASON, DECISIONS, METHODS, METHOD_LABEL, DECIDABLE, canStartReview, canDecide, canDisburse, checkDecision, checkDisbursement };
