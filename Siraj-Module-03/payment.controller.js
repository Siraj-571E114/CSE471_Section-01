// Feature: online instalment payment (Module 3, Member-3).
// SSLCommerz sandbox (bKash, Nagad, cards) when its keys are set; otherwise a built-in test checkout,
// clearly marked as a test. A successful payment updates the schedule automatically and creates a
// receipt the member can download.
const Payment = require('../models/Payment');
const Loan = require('../models/Loan');
const Member = require('../models/Member');
const Instalment = require('../models/Instalment');
const { nextCode } = require('../models/Counter');
const ssl = require('../services/sslcommerz');
const { recordLoanPayment } = require('../services/loanAccount');
const { loanStats, checkPaymentAmount } = require('../services/repayment');
const { dhakaToday } = require('../services/dates');
const { CLIENT_URL } = require('../config');
const { HttpError, asyncHandler, ok } = require('../utils/http');

const view = (p) => ({ tranId: p.tranId, loanCode: p.loanCode, amount: p.amount, gateway: p.gateway, status: p.status, cardType: p.cardType || null, entryNo: p.entryNo || null, failReason: p.failReason || null, paidAt: p.paidAt || null, createdAt: p.createdAt });

// Applies a confirmed payment exactly once (the browser redirect and the IPN may both arrive).
async function complete(tranId, details) {
  const claimed = await Payment.findOneAndUpdate({ tranId, status: 'initiated' }, { status: 'success', paidAt: new Date(), ...details }, { new: true });
  if (!claimed) return Payment.findOne({ tranId });
  const [loan, member] = await Promise.all([Loan.findById(claimed.loan), Member.findById(claimed.member)]);
  const r = await recordLoanPayment({ loan, member, amount: claimed.amount, channel: 'online', payment: claimed });
  if (r.error) {
    // The loan changed meanwhile (e.g. paid in cash). Keep the money on record for the manager to refund or apply.
    claimed.failReason = 'Paid, but could not be applied: ' + r.error + '. The branch will contact you.';
  } else claimed.entryNo = r.entry.entryNo;
  await claimed.save();
  return claimed;
}

async function fail(tranId, status, reason) {
  await Payment.updateOne({ tranId, status: 'initiated' }, { status, failReason: reason });
  return Payment.findOne({ tranId });
}

// POST /api/payments   { "loanCode": "L-0501", "amount": 588 }   (member) starts a checkout
exports.create = asyncHandler(async (req, res) => {
  const loan = await Loan.findOne({ loanCode: String(req.body.loanCode || '').toUpperCase(), member: req.user.member });
  if (!loan) throw new HttpError(404, 'Loan ' + req.body.loanCode + ' not found');
  if (loan.status !== 'active') throw new HttpError(409, 'Loan ' + loan.loanCode + ' is already ' + loan.status);
  const stats = loanStats(await Instalment.find({ loan: loan._id }).lean(), dhakaToday());
  const amount = Number(req.body.amount);
  const problem = checkPaymentAmount(amount, stats.outstanding);
  if (problem) throw new HttpError(400, problem, [{ field: 'amount', message: problem }]);
  const member = await Member.findById(req.user.member);
  const payment = await Payment.create({ tranId: await nextCode('payment'), member: member._id, loan: loan._id, loanCode: loan.loanCode, branch: member.branch, amount, gateway: ssl.enabled() ? 'sslcommerz' : 'test' });
  if (payment.gateway === 'sslcommerz') {
    try {
      const s = await ssl.createSession({ payment, member, loanCode: loan.loanCode });
      payment.sessionKey = s.sessionKey;
      payment.gatewayUrl = s.url;
      await payment.save();
    } catch (err) {
      await fail(payment.tranId, 'failed', err.message);
      throw new HttpError(502, 'Could not reach the payment gateway: ' + err.message);
    }
  } else payment.gatewayUrl = CLIENT_URL + '/me/pay/test/' + payment.tranId;
  await payment.save();
  ok(res, { ...view(payment), redirectUrl: payment.gatewayUrl, testMode: payment.gateway === 'test' }, 201, 'Checkout started for ' + amount + ' taka');
});

// GET /api/payments   (member: own; manager: branch; admin: all)
exports.list = asyncHandler(async (req, res) => {
  const filter = req.user.role === 'member' ? { member: req.user.member } : req.user.role === 'manager' ? { branch: req.user.branch } : {};
  if (req.query.status) filter.status = req.query.status;
  const rows = await Payment.find(filter).populate('member', 'memberCode name').sort('-createdAt').limit(200).lean();
  ok(res, { payments: rows.map((p) => ({ ...view(p), member: p.member ? { memberCode: p.member.memberCode, name: p.member.name } : null })) });
});

// GET /api/payments/:tranId   (member: own)
exports.getOne = asyncHandler(async (req, res) => {
  const p = await Payment.findOne({ tranId: String(req.params.tranId).toUpperCase() }).lean();
  const visible = p && (req.user.role === 'admin' || (req.user.role === 'manager' && p.branch === req.user.branch) || String(p.member) === String(req.user.member));
  if (!visible) throw new HttpError(404, 'Payment not found');
  const loan = await Loan.findById(p.loan).select('outstanding status').lean();
  ok(res, { ...view(p), loanOutstanding: loan.outstanding, loanStatus: loan.status });
});

// POST /api/payments/:tranId/test-complete   { "outcome": "success" | "fail" | "cancel", "method": "bKash" }
// Only for the built-in test checkout (no SSLCommerz keys). Stands in for the gateway's answer.
exports.testComplete = asyncHandler(async (req, res) => {
  const p = await Payment.findOne({ tranId: String(req.params.tranId).toUpperCase(), member: req.user.member });
  if (!p) throw new HttpError(404, 'Payment not found');
  if (p.gateway !== 'test') throw new HttpError(409, 'This payment goes through SSLCommerz, not the test checkout');
  if (p.status !== 'initiated') return ok(res, view(p), 200, 'Already ' + p.status);
  const outcome = req.body.outcome;
  const method = ['bKash', 'Nagad', 'Card'].includes(req.body.method) ? req.body.method : 'bKash';
  let done;
  if (outcome === 'success') done = await complete(p.tranId, { cardType: method + ' (test)', bankTranId: 'TEST' + Date.now().toString(36).toUpperCase() });
  else if (outcome === 'cancel') done = await fail(p.tranId, 'cancelled', 'Cancelled by the member');
  else done = await fail(p.tranId, 'failed', 'Payment declined (test)');
  ok(res, view(done), 200, done.status === 'success' ? 'Paid. Receipt ' + done.entryNo : 'Payment ' + done.status);
});

// ---------- SSLCommerz callbacks (the browser is sent here after paying) ----------
const back = (res, p) => res.redirect(303, CLIENT_URL + '/me/pay/result?tran=' + encodeURIComponent(p ? p.tranId : ''));

async function confirm(body) {
  const tranId = String(body.tran_id || body.value_a || '');
  const p = await Payment.findOne({ tranId });
  if (!p || p.gateway !== 'sslcommerz') return null;
  if (p.status !== 'initiated') return p;
  if (!body.val_id) return fail(tranId, 'failed', 'No validation id from the gateway');
  const v = await ssl.validate(body.val_id).catch((err) => ({ status: 'ERROR', error: err.message }));
  const problem = ssl.isValidPayment(v, p);
  if (problem) return fail(tranId, 'failed', problem);
  return complete(tranId, { valId: v.val_id, cardType: v.card_type, bankTranId: v.bank_tran_id });
}

// POST /api/payments/sslcommerz/success   (from the gateway, form post)
exports.sslSuccess = asyncHandler(async (req, res) => back(res, await confirm(req.body)));
// POST /api/payments/sslcommerz/ipn   (server-to-server notification)
exports.sslIpn = asyncHandler(async (req, res) => {
  const p = await confirm(req.body);
  res.json({ received: true, status: p ? p.status : 'unknown' });
});
// POST /api/payments/sslcommerz/fail and /cancel
exports.sslFail = asyncHandler(async (req, res) => back(res, await fail(String(req.body.tran_id || ''), 'failed', req.body.error || 'Payment failed at the gateway')));
exports.sslCancel = asyncHandler(async (req, res) => back(res, await fail(String(req.body.tran_id || ''), 'cancelled', 'Cancelled at the gateway')));
