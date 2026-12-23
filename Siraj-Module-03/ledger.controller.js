// Append-only ledger: list entries and reverse mistakes (used by Module 1 Member-3 and Member-4 features).
const LedgerEntry = require('../models/LedgerEntry');
const Member = require('../models/Member');
const Instalment = require('../models/Instalment');
const Loan = require('../models/Loan');
const { refreshLoan } = require('../services/loanAccount');
const { nextCode } = require('../models/Counter');
const { notify } = require('../services/sms');
const { HttpError, asyncHandler, ok } = require('../utils/http');

const view = (e) => ({
  entryNo: e.entryNo, type: e.type, amount: e.amount, note: e.note, at: e.createdAt, recordedByName: e.recordedByName,
  member: e.member && e.member.memberCode ? { memberCode: e.member.memberCode, name: e.member.name } : undefined,
  reversalOf: e.reversalOf && e.reversalOf.entryNo ? e.reversalOf.entryNo : undefined,
  reversedBy: e.reversedBy && e.reversedBy.entryNo ? e.reversedBy.entryNo : undefined,
  reason: e.reason, disputed: e.disputed, dispute: e.dispute && e.dispute.ticketNo ? e.dispute.ticketNo : undefined
});

const withLinks = (q) => q.populate('reversalOf', 'entryNo').populate('reversedBy', 'entryNo').populate('dispute', 'ticketNo').sort('-createdAt');

// GET /api/ledger/mine   (member: their own transaction history, newest first)
exports.mine = asyncHandler(async (req, res) => {
  const member = await Member.findById(req.user.member).select('memberCode name savingsBalance').lean();
  if (!member) throw new HttpError(404, 'Member record not found');
  const entries = await withLinks(LedgerEntry.find({ member: member._id })).limit(200).lean();
  ok(res, { member, entries: entries.map(view) });
});

// GET /api/ledger?memberCode=M-1001   (manager: own branch, admin: all)
exports.list = asyncHandler(async (req, res) => {
  const filter = req.user.role === 'manager' ? { branch: req.user.branch } : {};
  if (req.query.memberCode) {
    const m = await Member.findOne({ memberCode: req.query.memberCode }).select('_id');
    if (!m) throw new HttpError(404, 'Member not found');
    filter.member = m._id;
  }
  if (req.query.disputed === 'true') filter.disputed = true;
  const entries = await withLinks(LedgerEntry.find(filter).populate('member', 'memberCode name')).limit(200).lean();
  ok(res, entries.map(view));
});

// POST /api/ledger/:entryNo/reverse   { "reason": "Recorded for the wrong member" }   (manager)
// The original is never edited; a new "reversal" entry cancels it and the member is told why.
exports.reverse = asyncHandler(async (req, res) => {
  const reason = String(req.body.reason || '').trim();
  if (reason.length < 10) throw new HttpError(400, 'Give a clear reason for the reversal (at least 10 characters)');
  const original = await LedgerEntry.findOne({ entryNo: req.params.entryNo });
  if (!original || original.branch !== req.user.branch) throw new HttpError(404, 'Entry not found');
  if (original.type === 'reversal') throw new HttpError(409, 'A reversal cannot itself be reversed');
  if (original.reversedBy) throw new HttpError(409, 'This entry has already been reversed');

  const member = await Member.findById(original.member);
  // Module 3: a payment on a loan that is already closed (certificate issued) is not undone here.
  if (original.type === 'instalment_payment') {
    const loanIds = original.loan ? [original.loan] : (await Instalment.find({ _id: { $in: original.allocations.map((a) => a.instalment) } }).distinct('loan'));
    if (await Loan.exists({ _id: { $in: loanIds }, status: 'closed' })) throw new HttpError(409, 'This loan is already closed with a clearance certificate. Contact head office to correct it.');
  }
  if (original.type === 'savings_deposit' && member.savingsBalance < original.amount) {
    throw new HttpError(409, 'The member has already withdrawn part of this deposit, so it cannot be reversed automatically');
  }
  const reversal = await LedgerEntry.create({
    entryNo: await nextCode('receipt'), member: original.member, branch: original.branch, type: 'reversal', amount: original.amount,
    reversalOf: original._id, reason, note: 'Reversal of ' + original.entryNo, recordedBy: req.user.id, recordedByName: req.user.name
  });
  if (original.type === 'savings_deposit') await Member.updateOne({ _id: member._id }, { $inc: { savingsBalance: -original.amount } });
  if (original.type === 'savings_withdrawal') await Member.updateOne({ _id: member._id }, { $inc: { savingsBalance: original.amount } });
  if (original.type === 'instalment_payment') {
    const loans = new Set();
    for (const a of original.allocations) {
      const i = await Instalment.findById(a.instalment);
      if (!i) continue;
      i.paidAmount = Math.max(0, (i.paidAmount || 0) - a.amount);
      i.payments = (i.payments || []).filter((p) => p.entryNo !== original.entryNo);
      if (i.paidAmount < i.amount) i.paidAt = undefined; // unpaid again: it counts as on time only if paid again in time
      await i.save();
      loans.add(String(i.loan));
    }
    for (const id of loans) await refreshLoan(id);
  }
  original.reversedBy = reversal._id; // the only change ever made to an original: a link to its reversal
  await original.save();
  // The member is told by SMS (sent only after the database change is saved; notify() never throws).
  const WHAT = { instalment_payment: 'instalment payment', savings_deposit: 'savings deposit', savings_withdrawal: 'savings withdrawal' };
  const fresh = await Member.findById(member._id).select('savingsBalance').lean();
  let after = '';
  if (original.type === 'instalment_payment') after = 'The instalment is unpaid again';
  else if (fresh) after = 'Savings balance now ' + fresh.savingsBalance + ' taka';
  const sms = await notify({ event: 'entry_reversed', to: member.phone, recipientName: member.name, member: member._id, memberCode: member.memberCode, branch: original.branch, ref: original.entryNo,
    vars: { entryNo: original.entryNo, what: WHAT[original.type] || original.type.replace(/_/g, ' '), amount: original.amount, reversalNo: reversal.entryNo, reason, after }, sentBy: req.user.name });
  ok(res, { entryNo: original.entryNo, reversal: reversal.entryNo, amount: original.amount, reason, sms: sms ? { status: sms.status, to: sms.to } : null }, 201,
    original.entryNo + ' reversed by ' + reversal.entryNo + '. ' + member.name + ' will see the reason and gets an SMS.');
});
