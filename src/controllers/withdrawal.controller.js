// Feature: savings withdrawal (Module 3, Member-1).
// A member asks for an amount with a reason (or a manager enters it at the branch for them). The system
// checks the balance and the minimum-balance rule; the manager approves or rejects with a reason.
// Approval writes a savings_withdrawal ledger entry and lowers the balance in the same step.
const WithdrawalRequest = require('../models/WithdrawalRequest');
const Member = require('../models/Member');
const LedgerEntry = require('../models/LedgerEntry');
const { nextCode } = require('../models/Counter');
const { _ensureAccount: ensureAccount } = require('./savings.controller');
const { outstandingOf } = require('../services/loanAccount');
const { WITHDRAWAL_LOCK_SHARE } = require('../config');
const { checkWithdrawal, checkApproval, withdrawalLimits, mustKeep, explainKeep, canDecide, canCancel, MIN_DECISION_REASON } = require('../services/withdrawal');
const { notify } = require('../services/sms');
const { HttpError, asyncHandler, ok } = require('../utils/http');

const view = (w) => ({
  code: w.code, amount: w.amount, reason: w.reason, status: w.status, branch: w.branch, requestedBy: w.requestedBy, balanceAtRequest: w.balanceAtRequest,
  decision: w.decision && w.decision.at ? { byName: w.decision.byName, at: w.decision.at, reason: w.decision.reason } : null,
  entryNo: w.entryNo || null, createdAt: w.createdAt,
  member: w.member && w.member.memberCode ? { memberCode: w.member.memberCode, name: w.member.name, phone: w.member.phone, samity: w.member.samity, balance: w.member.savingsBalance } : undefined
});

async function pendingTotal(memberId, exceptId) {
  const rows = await WithdrawalRequest.find({ member: memberId, status: 'Pending', ...(exceptId ? { _id: { $ne: exceptId } } : {}) }).select('amount').lean();
  return rows.reduce((s, r) => s + r.amount, 0);
}

async function limitsFor(member, account, exceptId) {
  const [pending, outstanding] = await Promise.all([pendingTotal(member._id, exceptId), outstandingOf(member._id)]);
  const limits = withdrawalLimits({ balance: member.savingsBalance, minimumBalance: account.minimumBalance, pending, outstanding, lockShare: WITHDRAWAL_LOCK_SHARE });
  return { ...limits, minimumBalance: account.minimumBalance, explanation: explainKeep(limits) };
}

async function memberFor(req) {
  if (req.user.role === 'member') {
    const m = await Member.findById(req.user.member);
    if (!m) throw new HttpError(404, 'Member record not found');
    return m;
  }
  const code = String(req.body.memberCode || req.query.memberCode || '').toUpperCase();
  const m = await Member.findOne({ memberCode: code });
  if (!m || (req.user.role === 'manager' && m.branch !== req.user.branch)) throw new HttpError(404, 'Member ' + code + ' not found in your branch');
  return m;
}

async function findForUser(user, code) {
  const w = await WithdrawalRequest.findOne({ code: String(code).toUpperCase() }).populate('member', 'memberCode name phone samity savingsBalance branch user');
  const visible = w && (user.role === 'admin' || (user.role === 'manager' && w.branch === user.branch) || (user.role === 'member' && String(w.member._id) === String(user.member)));
  if (!visible) throw new HttpError(404, 'Withdrawal request ' + code + ' not found');
  return w;
}

// POST /api/savings/withdrawals   { "amount": 2000, "reason": "School fees" }   (member)
//                                 { "memberCode": "M-1001", "amount": 2000, "reason": "..." }   (manager, at the branch)
exports.create = asyncHandler(async (req, res) => {
  if (req.user.role === 'admin') throw new HttpError(403, 'Withdrawals are requested by the member or their branch manager');
  const member = await memberFor(req);
  if (member.membershipStatus !== 'approved') throw new HttpError(409, 'Only approved members have a savings account');
  const account = await ensureAccount(member);
  const amount = Number(req.body.amount);
  const reason = String(req.body.reason || '').trim().slice(0, 200);
  const [pending, outstanding] = await Promise.all([pendingTotal(member._id), outstandingOf(member._id)]);
  const { errors } = checkWithdrawal({ amount, reason, balance: member.savingsBalance, minimumBalance: account.minimumBalance, pending, outstanding, lockShare: WITHDRAWAL_LOCK_SHARE });
  if (errors.length) throw new HttpError(400, errors[0].message, errors);
  const w = await WithdrawalRequest.create({
    code: await nextCode('withdrawal'), member: member._id, branch: member.branch, amount, reason, balanceAtRequest: member.savingsBalance,
    requestedBy: { role: req.user.role, name: req.user.name }
  });
  ok(res, view(w), 201, 'Request ' + w.code + ' sent. Your manager will approve or reject it, and you will get an SMS.');
});

// GET /api/savings/withdrawals?status=Pending   (member: own + what is available; manager: branch; admin: all)
exports.list = asyncHandler(async (req, res) => {
  const filter = {};
  let me = null;
  if (req.user.role === 'member') {
    me = await Member.findById(req.user.member);
    filter.member = me._id;
  } else if (req.user.role === 'manager') filter.branch = req.user.branch;
  if (req.query.memberCode && req.user.role !== 'member') {
    const m = await Member.findOne({ memberCode: String(req.query.memberCode).toUpperCase() }).select('_id').lean();
    filter.member = m ? m._id : null;
  }
  const counts = { Pending: 0, Approved: 0, Rejected: 0, Cancelled: 0 };
  for (const c of await WithdrawalRequest.aggregate([{ $match: filter }, { $group: { _id: '$status', n: { $sum: 1 } } }])) counts[c._id] = c.n;
  if (req.query.status) filter.status = { $in: String(req.query.status).split(',') };
  const rows = await WithdrawalRequest.find(filter).populate('member', 'memberCode name phone samity savingsBalance').sort('-createdAt').limit(200).lean();
  const data = { counts, requests: rows.map(view) };
  if (me) {
    const account = await ensureAccount(me);
    Object.assign(data, await limitsFor(me, account));
  }
  ok(res, data);
});

// GET /api/savings/withdrawals/:code
exports.getOne = asyncHandler(async (req, res) => {
  const w = await findForUser(req.user, req.params.code);
  const account = await ensureAccount(w.member);
  const limits = await limitsFor(w.member, account, w._id);
  ok(res, { ...view(w), minimumBalance: account.minimumBalance, availableNow: limits.available, limits });
});

// PATCH /api/savings/withdrawals/:code/decision   { "decision": "approve" | "reject", "reason": "..." }   (manager)
exports.decide = asyncHandler(async (req, res) => {
  const w = await findForUser(req.user, req.params.code);
  const decision = req.body.decision;
  const reason = String(req.body.reason || '').trim();
  if (!['approve', 'reject'].includes(decision)) throw new HttpError(400, '"decision" must be approve or reject');
  if (reason.length < MIN_DECISION_REASON) throw new HttpError(400, 'Give a reason of at least ' + MIN_DECISION_REASON + ' characters', [{ field: 'reason', message: 'At least ' + MIN_DECISION_REASON + ' characters' }]);
  if (!canDecide(w.status)) throw new HttpError(409, 'This request is already ' + w.status);
  const member = w.member;
  const account = await ensureAccount(member);
  const decisionInfo = { by: req.user.id, byName: req.user.name, at: new Date(), reason };

  if (decision === 'reject') {
    const updated = await WithdrawalRequest.findOneAndUpdate({ _id: w._id, status: 'Pending' }, { status: 'Rejected', decision: decisionInfo }, { new: true });
    if (!updated) throw new HttpError(409, 'Someone else decided this request just now');
    const sms = await notify({ event: 'withdrawal_rejected', to: member.phone, recipientName: member.name, member: member._id, memberCode: member.memberCode, branch: w.branch, ref: w.code, vars: { code: w.code, amount: w.amount, reason }, sentBy: req.user.name });
    return ok(res, { code: w.code, status: 'Rejected', sms: { status: sms.status, to: sms.to } }, 200, 'Rejected. The member gets an SMS with your reason.');
  }

  const outstanding = await outstandingOf(member._id);
  const keep = mustKeep({ minimumBalance: account.minimumBalance, outstanding, lockShare: WITHDRAWAL_LOCK_SHARE }).total;
  const problem = checkApproval({ amount: w.amount, balance: member.savingsBalance, minimumBalance: account.minimumBalance, outstanding, lockShare: WITHDRAWAL_LOCK_SHARE });
  if (problem) throw new HttpError(409, problem);
  // Claim the request first so two clicks cannot pay it twice, then take the money only if the balance still allows it.
  const claimed = await WithdrawalRequest.findOneAndUpdate({ _id: w._id, status: 'Pending' }, { status: 'Approved', decision: decisionInfo }, { new: true });
  if (!claimed) throw new HttpError(409, 'Someone else decided this request just now');
  const paid = await Member.findOneAndUpdate({ _id: member._id, savingsBalance: { $gte: w.amount + keep } }, { $inc: { savingsBalance: -w.amount } }, { new: true });
  if (!paid) {
    await WithdrawalRequest.updateOne({ _id: w._id }, { status: 'Pending', $unset: { decision: 1 } });
    throw new HttpError(409, 'The balance changed and is no longer enough for this withdrawal');
  }
  const entry = await LedgerEntry.create({
    entryNo: await nextCode('receipt'), member: member._id, branch: w.branch, type: 'savings_withdrawal', amount: w.amount, withdrawal: w._id,
    note: 'Withdrawal ' + w.code + ': ' + w.reason, recordedBy: req.user.id, recordedByName: req.user.name
  });
  await WithdrawalRequest.updateOne({ _id: w._id }, { entryNo: entry.entryNo });
  const sms = await notify({ event: 'withdrawal_approved', to: member.phone, recipientName: member.name, member: member._id, memberCode: member.memberCode, branch: w.branch, ref: w.code, vars: { code: w.code, amount: w.amount, receiptNo: entry.entryNo, balance: paid.savingsBalance }, sentBy: req.user.name });
  ok(res, { code: w.code, status: 'Approved', entryNo: entry.entryNo, balance: paid.savingsBalance, sms: { status: sms.status, to: sms.to } }, 200,
    'Approved. Receipt ' + entry.entryNo + ': pay ' + w.amount + ' taka to ' + member.name + '. New balance ' + paid.savingsBalance + ' taka.');
});

// DELETE /api/savings/withdrawals/:code   (member, while it is still Pending)
exports.cancel = asyncHandler(async (req, res) => {
  const w = await findForUser(req.user, req.params.code);
  if (req.user.role !== 'member') throw new HttpError(403, 'Only the member can cancel their request');
  if (!canCancel(w.status)) throw new HttpError(409, 'Only a Pending request can be cancelled (this one is ' + w.status + ')');
  await WithdrawalRequest.updateOne({ _id: w._id, status: 'Pending' }, { status: 'Cancelled' });
  ok(res, { code: w.code, status: 'Cancelled' }, 200, 'Request ' + w.code + ' cancelled');
});
