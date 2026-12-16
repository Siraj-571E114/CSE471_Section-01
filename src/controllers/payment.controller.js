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
const { CLIENT_URL, SSLCOMMERZ } = require('../config');
const { HttpError, asyncHandler, ok } = require('../utils/http');

const view = (p) => ({ tranId: p.tranId, loanCode: p.loanCode, amount: p.amount, gateway: p.gateway, status: p.status, cardType: p.cardType || null, entryNo: p.entryNo || null, failReason: p.failReason || null, note: p.note || null, paidAt: p.paidAt || null, createdAt: p.createdAt });

// Applies a confirmed payment exactly once (the browser redirect, the IPN and "Check again" may all arrive).
// A payment marked failed or cancelled earlier is still applied if SSLCommerz later confirms it: the money moved.
async function complete(tranId, details) {
  const claimed = await Payment.findOneAndUpdate({ tranId, status: { $ne: 'success' } }, { status: 'success', paidAt: new Date(), failReason: null, ...details }, { new: true });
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

// After the sandbox could not be reached, skip it for a minute so members are not kept waiting each time.
let gatewayDown = { until: 0, reason: '' };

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
  if (!member) throw new HttpError(404, 'Member record not found');
  const payment = await Payment.create({ tranId: await nextCode('payment'), member: member._id, loan: loan._id, loanCode: loan.loanCode, branch: member.branch, amount, gateway: ssl.enabled() ? 'sslcommerz' : 'test' });
  // Sandbox only: if SSLCommerz cannot be reached, use the labelled test checkout so the demo still works.
  const useTestInstead = (reason) => {
    payment.gateway = 'test';
    payment.gatewayTranId = undefined;
    payment.note = reason + '. This is a practice payment instead: no money moves.';
  };
  if (payment.gateway === 'sslcommerz' && !SSLCOMMERZ.live && Date.now() < gatewayDown.until) useTestInstead(gatewayDown.reason);
  else if (payment.gateway === 'sslcommerz') {
    payment.gatewayTranId = ssl.gatewayTranId(payment.tranId);
    try {
      const s = await ssl.createSession({ payment, member, loanCode: loan.loanCode });
      payment.sessionKey = s.sessionKey;
      payment.gatewayUrl = s.url;
    } catch (err) {
      if (err instanceof ssl.GatewayUnreachable && !SSLCOMMERZ.live) {
        console.warn('[SSLCommerz] ' + err.message + '; using the test checkout for a minute.');
        gatewayDown = { until: Date.now() + 60000, reason: err.message };
        useTestInstead(err.message);
      } else {
        await fail(payment.tranId, 'failed', err.message);
        throw new HttpError(502, 'Could not start the payment: ' + err.message);
      }
    }
  }
  if (payment.gateway === 'test') payment.gatewayUrl = CLIENT_URL + '/me/pay/test/' + payment.tranId;
  await payment.save();
  ok(res, { ...view(payment), redirectUrl: payment.gatewayUrl, testMode: payment.gateway === 'test' }, 201, 'Checkout started for ' + amount + ' taka');
});

// GET /api/payments   (member: own; manager: branch; admin: all)
exports.list = asyncHandler(async (req, res) => {
  const filter = req.user.role === 'member' ? { member: req.user.member } : req.user.role === 'manager' ? { branch: req.user.branch } : {};
  if (req.query.status) filter.status = String(req.query.status);
  const rows = await Payment.find(filter).populate('member', 'memberCode name').sort('-createdAt').limit(200).lean();
  ok(res, { payments: rows.map((p) => ({ ...view(p), member: p.member ? { memberCode: p.member.memberCode, name: p.member.name } : null })) });
});

async function visiblePayment(req) {
  const p = await Payment.findOne({ tranId: String(req.params.tranId).toUpperCase() });
  const visible = p && (req.user.role === 'admin' || (req.user.role === 'manager' && p.branch === req.user.branch) || String(p.member) === String(req.user.member));
  if (!visible) throw new HttpError(404, 'Payment not found');
  return p;
}
async function withLoan(p) {
  const loan = await Loan.findById(p.loan).select('outstanding status').lean();
  return { ...view(p), loanOutstanding: loan ? loan.outstanding : null, loanStatus: loan ? loan.status : null };
}

// GET /api/payments/:tranId   (member: own; manager: branch; admin: all)
exports.getOne = asyncHandler(async (req, res) => ok(res, await withLoan(await visiblePayment(req))));

// POST /api/payments/:tranId/check   (member: own; manager: branch; admin: all)
// Asks SSLCommerz what happened to a checkout that never came back (browser closed, network dropped, or the
// confirmation failed). On localhost this replaces the IPN, which SSLCommerz cannot deliver to 127.0.0.1.
exports.check = asyncHandler(async (req, res) => {
  const p = await visiblePayment(req);
  if (p.gateway !== 'sslcommerz' || p.status === 'success') return ok(res, await withLoan(p), 200, 'Payment is ' + p.status);
  let attempts;
  try { attempts = await ssl.findByTranId(p.gatewayTranId || p.tranId); }
  catch (err) { throw new HttpError(502, err.message + '. Try again in a minute.'); }
  const s = ssl.summarizeAttempts(attempts);
  let done = p;
  if (s && s.valId) done = await confirmWith(p, s.valId);
  else if (s && s.status) done = await fail(p.tranId, s.status, s.status === 'cancelled' ? 'Cancelled at the gateway' : 'Payment failed at the gateway');
  const msg = done.status === 'success' ? 'Paid. Receipt ' + done.entryNo : done.status === 'initiated' ? 'SSLCommerz has no finished payment for this checkout yet' : 'Payment ' + done.status;
  ok(res, await withLoan(done), 200, msg);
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
// The gateway sends back its tran_id (PAY-00001-<time>) and our own id in value_a.
async function gatewayPayment(body) {
  const ids = [body.tran_id, body.value_a].filter((v) => typeof v === 'string' && v).map((v) => v.toUpperCase());
  if (!ids.length) return null;
  return Payment.findOne({ gateway: 'sslcommerz', $or: [{ gatewayTranId: { $in: ids } }, { tranId: { $in: ids } }] });
}

// Confirms one val_id with SSLCommerz. If SSLCommerz cannot be asked right now, the payment stays "initiated"
// (it may well be paid) and "Check again" or the IPN settles it later.
async function confirmWith(p, valId) {
  let v;
  try { v = await ssl.validate(valId); }
  catch (err) {
    await Payment.updateOne({ _id: p._id, status: 'initiated' }, { note: 'Not confirmed yet: ' + err.message + '. Press "Check again" in a minute.' });
    return Payment.findById(p._id);
  }
  const problem = ssl.isValidPayment(v, p);
  if (problem) return fail(p.tranId, 'failed', problem);
  return complete(p.tranId, { valId: v.val_id, cardType: v.card_type, bankTranId: v.bank_tran_id, note: null });
}

async function confirm(body) {
  const p = await gatewayPayment(body);
  if (!p || p.status === 'success') return p;
  if (!body.val_id) return p.status === 'initiated' ? fail(p.tranId, 'failed', 'No validation id from the gateway') : p;
  return confirmWith(p, String(body.val_id));
}

// Always sends the browser back to the website, even if something went wrong here.
const back = (res, tranId) => res.redirect(303, CLIENT_URL + '/me/pay/result?tran=' + encodeURIComponent(tranId || ''));
const callback = (handle) => async (req, res) => {
  const body = req.body || {};
  let p = null;
  try { p = await handle(body); } catch (err) { console.error('[SSLCommerz] callback failed:', err.message); }
  back(res, p ? p.tranId : String(body.value_a || ''));
};

// POST /api/payments/sslcommerz/success   (from the gateway, form post)
exports.sslSuccess = callback(confirm);
// POST /api/payments/sslcommerz/fail and /cancel
exports.sslFail = callback(async (body) => {
  const p = await gatewayPayment(body);
  return p && fail(p.tranId, 'failed', String(body.error || 'Payment failed at the gateway').slice(0, 200));
});
exports.sslCancel = callback(async (body) => {
  const p = await gatewayPayment(body);
  return p && fail(p.tranId, 'cancelled', 'Cancelled at the gateway');
});
// POST /api/payments/sslcommerz/ipn   (server-to-server notification)
exports.sslIpn = asyncHandler(async (req, res) => {
  const p = await confirm(req.body || {});
  res.json({ received: true, status: p ? p.status : 'unknown' });
});
