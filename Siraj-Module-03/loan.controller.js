// Module 3 repayment APIs.
//  Member-3: the instalment schedule (paid / due / overdue + remaining balance), cash payments recorded
//            by the manager (instant SMS receipt), downloadable receipts.
//  Member-4: loan clearance certificate (PDF) when the loan is fully repaid, and a public check that it is real.
const Loan = require('../models/Loan');
const Member = require('../models/Member');
const LedgerEntry = require('../models/LedgerEntry');
const Instalment = require('../models/Instalment');
const Payment = require('../models/Payment');
const { recordLoanPayment, loanView, clearanceData, emailClearance, withQr } = require('../services/loanAccount');
const { receiptPdf, clearancePdf } = require('../services/pdf');
const { dueIso } = require('../services/repayment');
const { HttpError, asyncHandler, ok } = require('../utils/http');

// A loan the logged-in user may see: their own (member) or their branch (manager) or any (admin).
async function findLoan(user, loanCode) {
  const loan = await Loan.findOne({ loanCode: String(loanCode || '').toUpperCase() });
  if (!loan) throw new HttpError(404, 'Loan ' + loanCode + ' not found');
  const member = await Member.findById(loan.member);
  const visible = user.role === 'admin' || (user.role === 'manager' && member.branch === user.branch) || (user.role === 'member' && String(member._id) === String(user.member));
  if (!visible) throw new HttpError(404, 'Loan ' + loanCode + ' not found');
  return { loan, member };
}

const pdfOut = (res, buffer, filename, download) => {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', (download ? 'attachment' : 'inline') + '; filename="' + filename + '"');
  res.send(buffer);
};

// GET /api/loans/mine   (member) every loan with its schedule, active first
exports.mine = asyncHandler(async (req, res) => {
  const loans = await Loan.find({ member: req.user.member }).sort({ status: 1, disbursedAt: -1 });
  const views = [];
  for (const l of loans) views.push(await loanView(l));
  ok(res, { loans: views });
});

// GET /api/loans/:loanCode   (member: own, manager: branch, admin: all)
exports.getOne = asyncHandler(async (req, res) => {
  const { loan, member } = await findLoan(req.user, req.params.loanCode);
  ok(res, { ...(await loanView(loan)), member: { memberCode: member.memberCode, name: member.name, phone: member.phone, branch: member.branch, samity: member.samity } });
});

// GET /api/loans?memberCode=M-1005&status=active   (manager: branch, admin: all)
exports.list = asyncHandler(async (req, res) => {
  const mFilter = req.user.role === 'manager' ? { branch: req.user.branch } : {};
  if (req.query.memberCode) mFilter.memberCode = String(req.query.memberCode).toUpperCase();
  const members = await Member.find(mFilter).select('memberCode name').lean();
  const byId = new Map(members.map((m) => [String(m._id), m]));
  const filter = { member: { $in: members.map((m) => m._id) } };
  if (req.query.status) filter.status = req.query.status;
  const loans = await Loan.find(filter).sort('-disbursedAt').lean();
  ok(res, {
    loans: loans.map((l) => ({
      loanCode: l.loanCode, memberCode: byId.get(String(l.member)).memberCode, memberName: byId.get(String(l.member)).name, amount: l.amount, status: l.status,
      outstanding: l.outstanding || 0, disbursedAt: l.disbursedAt, risk: l.risk && l.risk.level ? { level: l.risk.level, score: l.risk.score } : null, clearance: l.clearance && l.clearance.ref ? l.clearance.ref : null
    }))
  });
});

// POST /api/loans/:loanCode/payments   { "amount": 1868 }   (manager) cash paid at the branch, outside a meeting
exports.recordCash = asyncHandler(async (req, res) => {
  if (req.user.role !== 'manager') throw new HttpError(403, 'Only the branch manager records cash');
  const { loan, member } = await findLoan(req.user, req.params.loanCode);
  if (loan.status !== 'active') throw new HttpError(409, 'Loan ' + loan.loanCode + ' is ' + loan.status);
  const amount = Number(req.body.amount);
  if (!Number.isInteger(amount) || amount < 10) throw new HttpError(400, 'Amount must be whole taka, at least 10', [{ field: 'amount', message: 'At least 10 taka' }]);
  const r = await recordLoanPayment({ loan, member, amount, channel: 'cash', user: req.user });
  if (r.error) throw new HttpError(400, r.error, [{ field: 'amount', message: r.error }]);
  ok(res, { receiptNo: r.entry.entryNo, amount, loanCode: loan.loanCode, outstanding: r.outstanding, closed: r.closedNow, allocations: r.allocations, sms: r.sms ? { status: r.sms.status, to: r.sms.to } : null }, 201,
    'Receipt ' + r.entry.entryNo + ': ' + amount + ' taka received. ' + (r.closedNow ? 'The loan is now fully repaid and closed.' : r.outstanding + ' taka still owed.') + (r.sms ? ' SMS receipt ' + r.sms.status + '.' : ''));
});

// GET /api/receipts/:entryNo.pdf   (member: own, staff: branch) receipt for an instalment payment
exports.receipt = asyncHandler(async (req, res) => {
  const entry = await LedgerEntry.findOne({ entryNo: String(req.params.entryNo).toUpperCase(), type: 'instalment_payment' }).lean();
  if (!entry) throw new HttpError(404, 'Receipt ' + req.params.entryNo + ' not found');
  const member = await Member.findById(entry.member).lean();
  const u = req.user;
  if (!(u.role === 'admin' || (u.role === 'manager' && member.branch === u.branch) || (u.role === 'member' && String(member._id) === String(u.member)))) throw new HttpError(404, 'Receipt not found');
  const insts = await Instalment.find({ _id: { $in: (entry.allocations || []).map((a) => a.instalment) } }).lean();
  const byId = new Map(insts.map((i) => [String(i._id), i]));
  const loan = entry.loan ? await Loan.findById(entry.loan).lean() : insts[0] ? await Loan.findById(insts[0].loan).lean() : null;
  const payment = entry.payment ? await Payment.findById(entry.payment).lean() : null;
  const pdf = await receiptPdf({
    receiptNo: entry.entryNo, at: entry.createdAt, amount: entry.amount, channel: entry.channel, recordedByName: entry.recordedByName,
    member, loanCode: loan ? loan.loanCode : '-', outstanding: loan ? loan.outstanding || 0 : 0,
    tranId: payment && payment.tranId, bankTranId: payment && payment.bankTranId, cardType: payment && payment.cardType,
    allocations: (entry.allocations || []).map((a) => ({ seq: byId.get(String(a.instalment)) ? byId.get(String(a.instalment)).seq : '?', dueDate: byId.get(String(a.instalment)) ? dueIso(byId.get(String(a.instalment))) : '', amount: a.amount }))
  });
  pdfOut(res, pdf, 'Kisti-receipt-' + entry.entryNo + '.pdf', req.query.download === '1');
});

// GET /api/loans/:loanCode/clearance.pdf   (member: own, staff) available once the loan is closed
exports.clearance = asyncHandler(async (req, res) => {
  const { loan, member } = await findLoan(req.user, req.params.loanCode);
  if (!loan.clearance || !loan.clearance.ref) throw new HttpError(409, 'Loan ' + loan.loanCode + ' is not fully repaid yet, so there is no clearance certificate');
  pdfOut(res, await clearancePdf(await withQr(clearanceData(loan, member))), 'Kisti-clearance-' + loan.clearance.ref + '.pdf', req.query.download === '1');
});

// POST /api/loans/:loanCode/clearance/email   (member) sends the certificate to the email on their account
exports.emailClearance = asyncHandler(async (req, res) => {
  const { loan, member } = await findLoan(req.user, req.params.loanCode);
  if (!loan.clearance || !loan.clearance.ref) throw new HttpError(409, 'There is no clearance certificate for this loan yet');
  const to = req.user.email;
  if (!to) throw new HttpError(400, 'Add an email address to your account first');
  const log = await emailClearance(loan, member, to);
  ok(res, { to, status: log.status }, 200, log.status === 'failed' ? 'Email failed: ' + log.error : 'Certificate ' + (log.status === 'simulated' ? 'logged (email is in test mode)' : 'sent') + ' to ' + to);
});

// GET /api/verify/clearance/:ref   (public) is this certificate real?
exports.verifyClearance = asyncHandler(async (req, res) => {
  const loan = await Loan.findOne({ 'clearance.ref': String(req.params.ref).toUpperCase() }).lean();
  if (!loan) return ok(res, { valid: false, ref: req.params.ref }, 200, 'No certificate with this reference was issued by Kisti');
  const member = await Member.findById(loan.member).select('name memberCode branch').lean();
  const masked = member.name.split(' ').map((w, i) => (i === 0 ? w : w[0] + '.')).join(' ');
  ok(res, { valid: true, ref: loan.clearance.ref, member: masked, memberCode: member.memberCode, loanCode: loan.loanCode, amount: loan.amount, closedAt: loan.closedAt, issuedAt: loan.clearance.issuedAt }, 200, 'Valid certificate');
});
