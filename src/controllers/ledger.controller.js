// Append-only ledger: list entries and reverse mistakes (used by Module 1 Member-3 and Member-4 features).
const LedgerEntry = require('../models/LedgerEntry');
const Member = require('../models/Member');
const Instalment = require('../models/Instalment');
const { nextCode } = require('../models/Counter');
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
  if (original.type === 'savings_deposit' && member.savingsBalance < original.amount) {
    throw new HttpError(409, 'The member has already withdrawn part of this deposit, so it cannot be reversed automatically');
  }
  const reversal = await LedgerEntry.create({
    entryNo: await nextCode('receipt'), member: original.member, branch: original.branch, type: 'reversal', amount: original.amount,
    reversalOf: original._id, reason, note: 'Reversal of ' + original.entryNo, recordedBy: req.user.id, recordedByName: req.user.name
  });
  if (original.type === 'savings_deposit') await Member.updateOne({ _id: member._id }, { $inc: { savingsBalance: -original.amount } });
  if (original.type === 'instalment_payment') {
    for (const a of original.allocations) await Instalment.updateOne({ _id: a.instalment }, { $inc: { paidAmount: -a.amount } });
  }
  original.reversedBy = reversal._id; // the only change ever made to an original: a link to its reversal
  await original.save();
  ok(res, { entryNo: original.entryNo, reversal: reversal.entryNo, amount: original.amount, reason }, 201,
    original.entryNo + ' reversed by ' + reversal.entryNo + '. ' + member.name + ' will see the reason.');
});
