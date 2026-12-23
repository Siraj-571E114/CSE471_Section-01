// Database side of Member-4's Module 3 features: repayment-risk scores, monthly statements and the
// branch summary. The rules themselves live in risk.js and statement.js (pure, tested).
const Loan = require('../models/Loan');
const Instalment = require('../models/Instalment');
const LedgerEntry = require('../models/LedgerEntry');
const Member = require('../models/Member');
const SavingsAccount = require('../models/SavingsAccount');
const { riskFeatures, scoreRisk, LEVEL_ORDER } = require('./risk');
const { loanStats } = require('./repayment');
const { needsVisit } = require('./reminders');
const { buildStatement, monthRange, branchSummary } = require('./statement');
const { dhakaToday, addDays, dayStart, dayEnd, dhakaDate } = require('./dates');

async function depositDates(memberId, todayIso) {
  const rows = await LedgerEntry.find({ member: memberId, type: 'savings_deposit', createdAt: { $gte: dayStart(addDays(todayIso, -90)) } }).select('createdAt').lean();
  return rows.map((r) => r.createdAt);
}

// Scores one active loan with the trained model and saves the result on the loan.
async function scoreLoan(loan, today = dhakaToday()) {
  const member = await Member.findById(loan.member).lean();
  const [loans, insts, deposits] = await Promise.all([Loan.find({ member: loan.member }).lean(), Instalment.find({ loan: loan._id }).lean(), depositDates(loan.member, today)]);
  const stats = insts.length ? loanStats(insts, today) : null;
  const features = riskFeatures({ member, loans, stats, loan: { amount: loan.amount, instalmentAmount: loan.instalmentAmount || 0, frequency: loan.frequency || 'monthly' }, depositDates: deposits, todayIso: today });
  const r = scoreRisk(features);
  await Loan.updateOne({ _id: loan._id }, { risk: { ...r, scoredAt: new Date() } });
  return { ...r, features };
}

// The same model applied to a loan someone is asking for (used by the manager's AI queue).
async function scoreApplicant(member, { amount, instalmentAmount, frequency }, today = dhakaToday()) {
  const [loans, deposits] = await Promise.all([Loan.find({ member: member._id }).lean(), depositDates(member._id, today)]);
  const active = loans.find((l) => l.status === 'active');
  let stats = null;
  if (active) {
    const insts = await Instalment.find({ loan: active._id }).lean();
    if (insts.length) stats = loanStats(insts, today);
  }
  return scoreRisk(riskFeatures({ member, loans, stats, loan: { amount, instalmentAmount, frequency }, depositDates: deposits, todayIso: today }));
}

// Active loans of a branch, high risk and overdue first, with what a manager needs to follow up.
async function riskList(branch, today = dhakaToday()) {
  const members = await Member.find(branch ? { branch } : {}).select('memberCode name phone branch samity').lean();
  const byId = new Map(members.map((m) => [String(m._id), m]));
  const loans = await Loan.find({ status: 'active', member: { $in: members.map((m) => m._id) } }).lean();
  const rows = [];
  for (const l of loans) {
    const insts = await Instalment.find({ loan: l._id }).lean();
    const stats = insts.length ? loanStats(insts, today) : null;
    const m = byId.get(String(l.member));
    rows.push({
      loanCode: l.loanCode, memberCode: m.memberCode, memberName: m.name, phone: m.phone, samity: m.samity, branch: m.branch,
      amount: l.amount, outstanding: stats ? stats.outstanding : l.outstanding || 0, overdueCount: stats ? stats.overdueCount : l.instalmentsOverdue || 0,
      overdueAmount: stats ? stats.overdueAmount : 0, oldestOverdueDays: stats ? stats.oldestOverdueDays : 0, nextDue: stats ? stats.nextDue : null,
      needsVisit: needsVisit(stats ? stats.oldestOverdueDays : 0),
      riskLevel: l.risk && l.risk.level ? l.risk.level : 'Low', riskScore: l.risk && l.risk.score !== undefined ? l.risk.score : null, riskReasons: (l.risk && l.risk.reasons) || [],
      scoredAt: l.risk && l.risk.scoredAt, reason: l.risk && l.risk.reasons && l.risk.reasons[0] ? l.risk.reasons[0].text : ''
    });
  }
  // Overdue first, then by risk level, then by score
  rows.sort((a, b) => (b.overdueCount > 0) - (a.overdueCount > 0) || LEVEL_ORDER[a.riskLevel] - LEVEL_ORDER[b.riskLevel] || (b.riskScore || 0) - (a.riskScore || 0) || b.oldestOverdueDays - a.oldestOverdueDays);
  return rows;
}

async function branchSummaryData(branch, from, to) {
  const memberFilter = branch ? { branch } : {};
  const members = await Member.find(memberFilter).select('_id').lean();
  const ids = members.map((m) => m._id);
  const loans = await Loan.find({ member: { $in: ids } }).lean();
  const active = loans.filter((l) => l.status === 'active');
  const outstandingByLoan = {};
  const overdueByLoan = {};
  const today = dhakaToday();
  for (const l of active) {
    const insts = await Instalment.find({ loan: l._id }).lean();
    const s = insts.length ? loanStats(insts, today) : null;
    outstandingByLoan[String(l._id)] = s ? s.outstanding : l.outstanding || 0;
    overdueByLoan[String(l._id)] = s ? s.overdueAmount : 0;
  }
  const entries = await LedgerEntry.find({ ...(branch ? { branch } : {}), createdAt: { $gte: dayStart(from), $lte: dayEnd(to) } }).select('type amount channel createdAt').lean();
  return branchSummary({ loans, outstandingByLoan, overdueByLoan, entries, from, to });
}

// One member's statement for a month (YYYY-MM).
async function memberStatement(member, month) {
  const entries = await LedgerEntry.find({ member: member._id }).populate('reversalOf', 'type').sort('createdAt').lean();
  const plain = entries.map((e) => ({ ...e, reversalOfType: e.reversalOf ? e.reversalOf.type : undefined }));
  const { from, to } = monthRange(month);
  const loans = await Loan.find({ member: member._id, disbursedAt: { $lt: dayStart(to) } }).lean();
  const loanRows = [];
  for (const l of loans) {
    if (l.closedAt && dhakaDate(l.closedAt) < from) continue; // closed before this month
    const insts = await Instalment.find({ loan: l._id }).lean();
    const paidInMonth = insts.flatMap((i) => i.payments || []).filter((p) => dhakaDate(p.at) >= from && dhakaDate(p.at) < to).reduce((s, p) => s + p.amount, 0);
    const paidAfter = insts.flatMap((i) => i.payments || []).filter((p) => dhakaDate(p.at) >= to).reduce((s, p) => s + p.amount, 0);
    const outstandingNow = insts.reduce((s, i) => s + Math.max(0, i.amount - (i.paidAmount || 0)), 0);
    loanRows.push({ loanCode: l.loanCode, amount: l.amount, status: l.status, paidInMonth, outstandingEnd: insts.length ? outstandingNow + paidAfter : l.outstanding || 0 });
  }
  const statement = buildStatement({ month, currentBalance: member.savingsBalance || 0, entries: plain, loans: loanRows });
  const account = await SavingsAccount.findOne({ member: member._id }).select('accountNo').lean();
  return { statement, accountNo: account ? account.accountNo : null };
}

module.exports = { scoreLoan, scoreApplicant, riskList, branchSummaryData, memberStatement };
