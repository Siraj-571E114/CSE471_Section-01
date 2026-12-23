// Loan repayment, start to finish (Module 3).
//  Member-3: build the instalment schedule at disbursement; record cash or online payments with a receipt and SMS.
//  Member-4: when the last instalment is paid, close the loan and issue the clearance certificate.
// The loan's ladder counters (paid on time / late / overdue) are refreshed from the real instalments
// after every payment, so the loan ladder (Member-2) and the risk model see the true record.
const Loan = require('../models/Loan');
const Instalment = require('../models/Instalment');
const LedgerEntry = require('../models/LedgerEntry');
const LoanApplication = require('../models/LoanApplication');
const Member = require('../models/Member');
const Samity = require('../models/Samity');
const User = require('../models/User');
const { nextCode } = require('../models/Counter');
const { buildSchedule, loanStats, dueIso } = require('./repayment');
const { allocatePayment } = require('./collection');
const { dhakaToday, dhakaDate, noonOf } = require('./dates');
const { notify } = require('./sms');
const { audit } = require('./audit');
const { sendEmail, emailHtml } = require('./email');
const { clearancePdf } = require('./pdf');
const { CLIENT_URL } = require('../config');
const QRCode = require('qrcode');

// What a member still owes on active loans (the unpaid part of every instalment).
async function outstandingOf(memberId) {
  const loans = await Loan.find({ member: memberId, status: 'active' }).select('_id').lean();
  if (!loans.length) return 0;
  const rows = await Instalment.find({ loan: { $in: loans.map((l) => l._id) } }).select('amount paidAmount').lean();
  return rows.reduce((s, i) => s + Math.max(0, i.amount - (i.paidAmount || 0)), 0);
}

async function meetingDayOf(member) {
  const s = await Samity.findOne({ members: { $elemMatch: { member: member._id, leftAt: null } } }).select('meetingDay').lean();
  return s ? s.meetingDay : null;
}

// Member-3: creates the instalments for a newly disbursed loan.
async function createSchedule(loan, { annualRate, frequency, member }) {
  const plan = buildSchedule({ amount: loan.amount, annualRate, tenureMonths: loan.tenureMonths, frequency, disbursedIso: dhakaDate(loan.disbursedAt), meetingDay: frequency === 'weekly' ? await meetingDayOf(member) : null });
  await Instalment.insertMany(plan.rows.map((r) => ({ loan: loan._id, member: member._id, seq: r.seq, dueDate: noonOf(r.dueDate), amount: r.amount, principal: r.principal, serviceCharge: r.serviceCharge })));
  loan.instalmentsTotal = plan.numberOfInstalments;
  loan.instalmentAmount = plan.instalment;
  loan.frequency = frequency;
  loan.annualRate = annualRate;
  loan.outstanding = plan.totalPayable;
  await loan.save();
  return plan;
}

// Marks allocations as paid on their instalments (paidAt is set when an instalment becomes fully paid).
async function markPaid(allocations, { entryNo, at, channel }) {
  for (const a of allocations) {
    const i = await Instalment.findById(a.instalment);
    if (!i) continue;
    i.paidAmount = Math.min(i.amount, (i.paidAmount || 0) + a.amount);
    i.payments.push({ entryNo, amount: a.amount, at, channel });
    if (i.paidAmount >= i.amount && !i.paidAt) i.paidAt = at;
    await i.save();
  }
}

// Recomputes a loan's counters from its instalments; closes it (with a certificate) when all are paid.
async function refreshLoan(loanId, { today = dhakaToday(), byName } = {}) {
  const loan = await Loan.findById(loanId);
  if (!loan) return null;
  const insts = await Instalment.find({ loan: loan._id }).lean();
  if (!insts.length) return { loan, stats: null, closedNow: false };
  const stats = loanStats(insts, today);
  loan.instalmentsPaidOnTime = stats.paidOnTime;
  loan.instalmentsPaidLate = stats.paidLate;
  loan.instalmentsOverdue = stats.overdueCount;
  loan.outstanding = stats.outstanding;
  let closedNow = false;
  if (stats.allPaid && loan.status === 'active') {
    loan.status = 'closed';
    loan.closedAt = new Date();
    loan.clearance = { ref: await nextCode('clearance'), issuedAt: new Date() };
    closedNow = true;
  }
  await loan.save();
  if (closedNow) await afterClose(loan, byName);
  return { loan, stats, closedNow };
}

// Member-4: the application moves to Closed, the member gets an SMS, and (if they have an email) the certificate.
async function afterClose(loan, byName) {
  const member = await Member.findById(loan.member);
  if (loan.application) {
    const app = await LoanApplication.findById(loan.application);
    if (app && app.status === 'Disbursed') {
      app.status = 'Closed';
      app.history.push({ status: 'Closed', note: 'Every instalment is paid. Clearance certificate ' + loan.clearance.ref + '.', by: byName || 'Kisti (automatic)' });
      await app.save();
      await audit({ app, member, user: { name: 'Kisti (automatic)', role: 'api' }, action: 'closed', fromStatus: 'Disbursed', toStatus: 'Closed', details: { loanCode: loan.loanCode, clearance: loan.clearance.ref } });
    }
  }
  if (!member) return;
  await notify({ event: 'loan_closed', to: member.phone, recipientName: member.name, member: member._id, memberCode: member.memberCode, branch: member.branch, ref: loan.loanCode, vars: { name: member.name, loanCode: loan.loanCode, ref: loan.clearance.ref }, sentBy: 'Kisti (automatic)' });
  const user = member.user ? await User.findById(member.user).select('email').lean() : null;
  if (user && user.email) await emailClearance(loan, member, user.email);
}

function clearanceData(loan, member) {
  return {
    ref: loan.clearance.ref, issuedAt: loan.clearance.issuedAt, verifyUrl: CLIENT_URL + '/verify/clearance/' + loan.clearance.ref,
    member: { name: member.name, memberCode: member.memberCode, branch: member.branch },
    loan: { loanCode: loan.loanCode, amount: loan.amount, disbursedAt: loan.disbursedAt, closedAt: loan.closedAt, instalmentsTotal: loan.instalmentsTotal, onTime: loan.instalmentsPaidOnTime }
  };
}

// Adds the QR code (PNG) of the certificate's check link.
async function withQr(c) {
  return { ...c, qr: await QRCode.toBuffer(c.verifyUrl, { width: 200, margin: 1 }) };
}

async function emailClearance(loan, member, to) {
  const pdf = await clearancePdf(await withQr(clearanceData(loan, member)));
  const log = await sendEmail({
    kind: 'clearance_certificate', to, member, ref: loan.clearance.ref, subject: 'Loan ' + loan.loanCode + ' is fully repaid - clearance certificate ' + loan.clearance.ref,
    html: emailHtml('Loan ' + loan.loanCode + ' is closed', ['Dear ' + member.name + ',', 'You have repaid every instalment of loan ' + loan.loanCode + '. Your clearance certificate ' + loan.clearance.ref + ' is attached. Keep it as proof that the loan is settled.', 'You can download it again any time in Kisti.']),
    attachments: [{ filename: 'Kisti-clearance-' + loan.clearance.ref + '.pdf', content: pdf }]
  });
  if (log.status !== 'failed') await Loan.updateOne({ _id: loan._id }, { 'clearance.emailedAt': new Date() });
  return log;
}

// Member-3: records one instalment payment on a loan (cash at the branch, or online). Writes the
// append-only ledger entry, updates the instalments and the loan, and sends the SMS receipt.
async function recordLoanPayment({ loan, member, amount, channel, user, payment }) {
  const insts = await Instalment.find({ loan: loan._id }).lean();
  const allocations = allocatePayment(insts, amount);
  if (!allocations) return { error: 'That is more than the ' + insts.reduce((s, i) => s + Math.max(0, i.amount - (i.paidAmount || 0)), 0) + ' taka still owed on loan ' + loan.loanCode };
  const at = new Date();
  const entry = await LedgerEntry.create({
    entryNo: await nextCode('receipt'), member: member._id, branch: member.branch, type: 'instalment_payment', amount, allocations, channel,
    loan: loan._id, payment: payment ? payment._id : undefined, recordedBy: user && user.id, recordedByName: user ? user.name : 'Online payment',
    note: (channel === 'online' ? 'Paid online' : 'Cash at the ' + member.branch + ' branch') + ' · loan ' + loan.loanCode
  });
  await markPaid(allocations, { entryNo: entry.entryNo, at, channel });
  const { stats, closedNow } = await refreshLoan(loan._id, { byName: user && user.name });
  const sms = await notify({ event: 'payment_receipt', to: member.phone, recipientName: member.name, member: member._id, memberCode: member.memberCode, branch: member.branch, ref: entry.entryNo, vars: { amount, loanCode: loan.loanCode, channel, receiptNo: entry.entryNo, outstanding: stats ? stats.outstanding : 0 }, sentBy: user ? user.name : 'Kisti online payment' });
  const bySeq = new Map(insts.map((i) => [String(i._id), i]));
  return {
    entry, closedNow, outstanding: stats ? stats.outstanding : 0, sms,
    allocations: allocations.map((a) => ({ seq: bySeq.get(String(a.instalment)).seq, dueDate: dueIso(bySeq.get(String(a.instalment))), amount: a.amount }))
  };
}

// A loan with its schedule, as the member and the manager see it.
async function loanView(loan, today = dhakaToday()) {
  const insts = await Instalment.find({ loan: loan._id }).sort('seq').lean();
  const stats = insts.length ? loanStats(insts, today) : null;
  const { instalmentState } = require('./repayment');
  return {
    loanCode: loan.loanCode, appCode: loan.appCode, productCode: loan.productCode, amount: loan.amount, status: loan.status, frequency: loan.frequency,
    disbursedAt: loan.disbursedAt, closedAt: loan.closedAt, instalmentAmount: loan.instalmentAmount, tenureMonths: loan.tenureMonths,
    disbursement: loan.disbursement, clearance: loan.clearance && loan.clearance.ref ? { ref: loan.clearance.ref, issuedAt: loan.clearance.issuedAt } : null,
    risk: loan.risk && loan.risk.level ? loan.risk : null,
    counters: { paidOnTime: loan.instalmentsPaidOnTime, paidLate: loan.instalmentsPaidLate, overdue: loan.instalmentsOverdue, total: loan.instalmentsTotal },
    stats,
    schedule: insts.map((i) => ({ seq: i.seq, dueDate: dueIso(i), amount: i.amount, principal: i.principal, serviceCharge: i.serviceCharge, paidAmount: i.paidAmount || 0, paidAt: i.paidAt, state: instalmentState(i, today), payments: i.payments || [] }))
  };
}

module.exports = { withQr, outstandingOf, createSchedule, markPaid, refreshLoan, recordLoanPayment, loanView, clearanceData, emailClearance, meetingDayOf };
