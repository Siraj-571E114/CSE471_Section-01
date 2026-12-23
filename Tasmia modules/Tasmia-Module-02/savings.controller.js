// Feature: Savings account and passbook (Module 2, Member-1).
// Managers record deposits (usually at the weekly samity meeting, which already writes ledger entries,
// or one at a time at the branch). Members see their balance and full history with a running balance.
const SavingsAccount = require('../models/SavingsAccount');
const Member = require('../models/Member');
const LedgerEntry = require('../models/LedgerEntry');
const { nextCode } = require('../models/Counter');
const { broughtForward, buildPassbook, monthlyDeposits } = require('../services/passbook');
const { HttpError, asyncHandler, ok } = require('../utils/http');
const { notify } = require('../services/sms');

const SAVINGS_TYPES = ['savings_deposit', 'savings_withdrawal', 'reversal'];

// Ledger entries that touch savings, in the plain shape the passbook rules use.
async function savingsEntries(memberId) {
  const list = await LedgerEntry.find({ member: memberId, type: { $in: SAVINGS_TYPES } })
    .populate('reversalOf', 'entryNo type')
    .populate('reversedBy', 'entryNo')
    .populate('dispute', 'ticketNo')
    .sort('createdAt')
    .lean();
  return list.map((e) => ({
    entryNo: e.entryNo, type: e.type, amount: e.amount, at: e.createdAt, note: e.note, recordedByName: e.recordedByName,
    reversalOf: e.reversalOf ? e.reversalOf.entryNo : undefined, reversalOfType: e.reversalOf ? e.reversalOf.type : undefined,
    reversedBy: e.reversedBy ? e.reversedBy.entryNo : undefined, reason: e.reason,
    disputed: Boolean(e.disputed), dispute: e.dispute ? e.dispute.ticketNo : undefined, atMeeting: Boolean(e.sheet)
  }));
}

// Every approved member has one account; it is opened on first use if it is missing.
async function ensureAccount(member, entries) {
  const existing = await SavingsAccount.findOne({ member: member._id });
  if (existing) return existing;
  const list = entries || (await savingsEntries(member._id));
  try {
    return await SavingsAccount.create({
      accountNo: await nextCode('savingsAccount'), member: member._id, branch: member.branch,
      openedAt: member.joinedAt || new Date(), broughtForward: broughtForward(member.savingsBalance || 0, list)
    });
  } catch (err) {
    if (err.code === 11000) return SavingsAccount.findOne({ member: member._id }); // opened by a parallel request
    throw err;
  }
}

async function accountView(member) {
  const entries = await savingsEntries(member._id);
  const account = await ensureAccount(member, entries);
  const pb = buildPassbook(account.broughtForward, entries);
  const lastDeposit = [...pb.rows].reverse().find((r) => r.credit > 0);
  return {
    account: { accountNo: account.accountNo, openedAt: account.openedAt, status: account.status, minimumBalance: account.minimumBalance, branch: account.branch },
    member: { memberCode: member.memberCode, name: member.name, phone: member.phone, samity: member.samity || null, branch: member.branch, expectedWeeklySavings: member.expectedWeeklySavings, joinedAt: member.joinedAt },
    balance: member.savingsBalance,
    balanceMatchesLedger: pb.closing === member.savingsBalance,
    lastDeposit: lastDeposit ? { entryNo: lastDeposit.entryNo, amount: lastDeposit.credit, at: lastDeposit.at } : null,
    monthly: monthlyDeposits(pb.rows, 6),
    passbook: { opening: pb.opening, closing: pb.closing, totals: pb.totals, rows: pb.rows.reverse() } // newest first
  };
}

async function findMemberForStaff(user, memberCode) {
  const member = await Member.findOne({ memberCode: String(memberCode || '').toUpperCase() });
  if (!member || (user.role === 'manager' && member.branch !== user.branch)) throw new HttpError(404, 'Member ' + memberCode + ' not found in your branch');
  return member;
}

// GET /api/savings/mine   (member)
exports.mine = asyncHandler(async (req, res) => {
  const member = await Member.findById(req.user.member);
  if (!member) throw new HttpError(404, 'Member record not found');
  ok(res, await accountView(member));
});

// GET /api/savings/accounts?q=rahima   (manager: own branch, admin: all)
exports.list = asyncHandler(async (req, res) => {
  const filter = { membershipStatus: 'approved' };
  if (req.user.role === 'manager') filter.branch = req.user.branch;
  if (req.query.q) {
    const q = String(req.query.q).trim();
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { memberCode: rx }, { phone: rx }, { samity: rx }];
  }
  const members = await Member.find(filter).sort('memberCode').lean();
  const accounts = await SavingsAccount.find({ member: { $in: members.map((m) => m._id) } }).lean();
  const byMember = new Map(accounts.map((a) => [String(a.member), a]));
  for (const m of members) if (!byMember.has(String(m._id))) byMember.set(String(m._id), (await ensureAccount(m)).toObject());
  const last = await LedgerEntry.aggregate([
    { $match: { member: { $in: members.map((m) => m._id) }, type: 'savings_deposit' } },
    { $group: { _id: '$member', at: { $max: '$createdAt' }, count: { $sum: 1 } } }
  ]);
  const lastBy = new Map(last.map((l) => [String(l._id), l]));
  const rows = members.map((m) => ({
    accountNo: byMember.get(String(m._id)).accountNo, memberCode: m.memberCode, name: m.name, phone: m.phone, samity: m.samity || null,
    branch: m.branch, balance: m.savingsBalance, expectedWeeklySavings: m.expectedWeeklySavings,
    lastDepositAt: lastBy.get(String(m._id)) ? lastBy.get(String(m._id)).at : null, deposits: lastBy.get(String(m._id)) ? lastBy.get(String(m._id)).count : 0
  }));
  ok(res, { count: rows.length, totalBalance: rows.reduce((s, r) => s + r.balance, 0), accounts: rows });
});

// GET /api/savings/accounts/:memberCode   (manager: own branch, admin: all)
exports.getOne = asyncHandler(async (req, res) => {
  const member = await findMemberForStaff(req.user, req.params.memberCode);
  ok(res, await accountView(member));
});

// POST /api/savings/accounts/:memberCode/deposits   { "amount": 500, "note": "Paid at the branch" }   (manager)
// For deposits outside the weekly meeting. Meeting deposits are recorded through the collection sheet.
exports.deposit = asyncHandler(async (req, res) => {
  const member = await findMemberForStaff(req.user, req.params.memberCode);
  if (member.membershipStatus !== 'approved') throw new HttpError(409, 'Only approved members have a savings account');
  const amount = Number(req.body.amount);
  if (!Number.isInteger(amount) || amount < 10) throw new HttpError(400, 'Amount must be a whole number of at least 10 taka', [{ field: 'amount', message: 'At least 10 taka, whole taka only' }]);
  if (amount > 200000) throw new HttpError(400, 'A single deposit cannot be more than 2,00,000 taka', [{ field: 'amount', message: 'Too large for one deposit' }]);
  const note = String(req.body.note || '').trim().slice(0, 120) || 'Deposit at the ' + member.branch + ' branch';
  await ensureAccount(member);

  const entry = await LedgerEntry.create({
    entryNo: await nextCode('receipt'), member: member._id, branch: member.branch, type: 'savings_deposit', amount, note,
    recordedBy: req.user.id, recordedByName: req.user.name
  });
  const updated = await Member.findByIdAndUpdate(member._id, { $inc: { savingsBalance: amount } }, { new: true });
  // Module 3 (Member-3): every cash collection is confirmed to the member by SMS with its receipt number
  const sms = await notify({ event: 'savings_receipt', to: member.phone, recipientName: member.name, member: member._id, memberCode: member.memberCode, branch: member.branch, ref: entry.entryNo, vars: { amount, receiptNo: entry.entryNo, balance: updated.savingsBalance }, sentBy: req.user.name });
  ok(res, { entryNo: entry.entryNo, memberCode: member.memberCode, amount, balance: updated.savingsBalance, at: entry.createdAt, sms: sms ? { status: sms.status, to: sms.to } : null }, 201,
    'Receipt ' + entry.entryNo + ': ' + amount + ' taka saved for ' + member.name + '. New balance ' + updated.savingsBalance + ' taka.');
});

exports._ensureAccount = ensureAccount;
