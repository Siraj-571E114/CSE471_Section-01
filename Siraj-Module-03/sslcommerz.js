// SSLCommerz checkout (Module 3, Member-3). Sandbox by default: bKash, Nagad and test cards all work there.
// Flow: create a session -> the member pays on the SSLCommerz page -> SSLCommerz sends the browser back to
// our success/fail/cancel URL (and calls the IPN) -> we confirm with the validation API before applying it.
const { SSLCOMMERZ, API_URL } = require('../config');

const enabled = () => Boolean(SSLCOMMERZ.storeId && SSLCOMMERZ.storePassword);
const host = () => (SSLCOMMERZ.live ? 'https://securepay.sslcommerz.com' : 'https://sandbox.sslcommerz.com');

async function createSession({ payment, member, loanCode }) {
  const cb = (path) => API_URL + '/api/payments/sslcommerz/' + path;
  const form = new URLSearchParams({
    store_id: SSLCOMMERZ.storeId, store_passwd: SSLCOMMERZ.storePassword,
    total_amount: String(payment.amount), currency: 'BDT', tran_id: payment.tranId,
    success_url: cb('success'), fail_url: cb('fail'), cancel_url: cb('cancel'), ipn_url: cb('ipn'),
    shipping_method: 'NO', product_name: 'Loan instalment ' + loanCode, product_category: 'Microfinance', product_profile: 'non-physical-goods',
    cus_name: member.name, cus_email: 'member-' + member.memberCode.toLowerCase() + '@kisti.local', cus_add1: member.branch + ' branch', cus_city: 'Dhaka', cus_country: 'Bangladesh', cus_phone: member.phone,
    value_a: payment.tranId, value_b: loanCode
  });
  const r = await fetch(host() + '/gwprocess/v4/api.php', { method: 'POST', body: form, signal: AbortSignal.timeout(20000) });
  const body = await r.json().catch(() => ({}));
  if (body.status !== 'SUCCESS' || !body.GatewayPageURL) throw new Error('SSLCommerz: ' + (body.failedreason || 'could not start the payment'));
  return { url: body.GatewayPageURL, sessionKey: body.sessionkey };
}

// Asks SSLCommerz whether a payment really went through. Returns the validation record.
async function validate(valId) {
  const url = new URL(host() + '/validator/api/validationserverAPI.php');
  url.search = new URLSearchParams({ val_id: valId, store_id: SSLCOMMERZ.storeId, store_passwd: SSLCOMMERZ.storePassword, format: 'json' }).toString();
  const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
  return r.json();
}

// Pure check of a validation record against our payment.
function isValidPayment(v, payment) {
  if (!v || !['VALID', 'VALIDATED'].includes(v.status)) return 'Payment was not confirmed by SSLCommerz (' + ((v && v.status) || 'no answer') + ')';
  if (v.tran_id !== payment.tranId) return 'Transaction id does not match';
  if (Math.abs(Number(v.amount) - payment.amount) > 0.5 || (v.currency_type && v.currency_type !== 'BDT')) return 'Amount does not match';
  return null;
}

module.exports = { enabled, createSession, validate, isValidPayment };
