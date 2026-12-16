// SSLCommerz checkout (Module 3, Member-3). Sandbox by default: bKash, Nagad and test cards all work there.
// Flow: create a session -> the member pays on the SSLCommerz page -> SSLCommerz sends the browser back to
// our success/fail/cancel URL (and calls the IPN) -> we confirm with the validation API before applying it.
const { SSLCOMMERZ, API_URL } = require('../config');

const enabled = () => Boolean(SSLCOMMERZ.storeId && SSLCOMMERZ.storePassword);
const host = () => SSLCOMMERZ.apiBase || (SSLCOMMERZ.live ? 'https://securepay.sslcommerz.com' : 'https://sandbox.sslcommerz.com');
const POSTCODES = { Mirpur: '1216', Mohammadpur: '1207' };

// The gateway could not be reached at all (network down, sandbox offline, timeout), as opposed to
// the gateway answering "no". Only this kind may fall back to the test checkout in sandbox mode.
class GatewayUnreachable extends Error {}
async function request(url, options, what) {
  let r;
  try {
    r = await fetch(url, { ...options, signal: AbortSignal.timeout(15000) });
  } catch (err) {
    const why = (err.cause && (err.cause.code || err.cause.message)) || err.name || err.message;
    throw new GatewayUnreachable('SSLCommerz ' + (SSLCOMMERZ.live ? '' : 'sandbox ') + 'could not be reached (' + why + ')');
  }
  const text = await r.text();
  try { return JSON.parse(text); } catch { throw new GatewayUnreachable('SSLCommerz ' + what + ' gave an unreadable answer (HTTP ' + r.status + ')'); }
}

// SSLCommerz wants a tran_id that is unique for the store. Our PAY-00001 numbers restart after a reseed and
// the sandbox store is shared by the group, so the gateway gets PAY-00001-<time>.
const gatewayTranId = (tranId) => (tranId + '-' + Date.now().toString(36) + Math.floor(Math.random() * 36).toString(36)).toUpperCase();

async function createSession({ payment, member, loanCode }) {
  const cb = (path) => API_URL + '/api/payments/sslcommerz/' + path;
  const form = new URLSearchParams({
    store_id: SSLCOMMERZ.storeId, store_passwd: SSLCOMMERZ.storePassword,
    total_amount: String(payment.amount), currency: 'BDT', tran_id: payment.gatewayTranId || payment.tranId,
    success_url: cb('success'), fail_url: cb('fail'), cancel_url: cb('cancel'), ipn_url: cb('ipn'),
    shipping_method: 'NO', num_of_item: '1', product_name: 'Loan instalment ' + loanCode, product_category: 'Microfinance', product_profile: 'non-physical-goods',
    cus_name: member.name, cus_email: member.email || 'member-' + member.memberCode.toLowerCase() + '@kisti.example.com',
    cus_add1: (member.branch || 'Head office') + ' branch', cus_city: 'Dhaka', cus_postcode: POSTCODES[member.branch] || '1212', cus_country: 'Bangladesh', cus_phone: member.phone,
    value_a: payment.tranId, value_b: loanCode
  });
  const body = await request(host() + '/gwprocess/v4/api.php', { method: 'POST', body: form }, 'checkout');
  if (body.status !== 'SUCCESS' || !body.GatewayPageURL) throw new Error('SSLCommerz: ' + (body.failedreason || 'could not start the payment'));
  return { url: body.GatewayPageURL, sessionKey: body.sessionkey };
}

const query = (path, params) => {
  const url = new URL(host() + path);
  url.search = new URLSearchParams({ ...params, store_id: SSLCOMMERZ.storeId, store_passwd: SSLCOMMERZ.storePassword, format: 'json' }).toString();
  return url;
};

// Asks SSLCommerz whether a payment really went through. Returns the validation record.
// Throws GatewayUnreachable when there is no usable answer (the payment must then stay "initiated").
const validate = (valId) => request(query('/validator/api/validationserverAPI.php', { val_id: valId }), {}, 'validation');

// Looks a checkout up by our tran_id (for when the browser never came back and the IPN cannot reach us,
// e.g. on localhost). Returns the list of attempts SSLCommerz knows for it (possibly empty).
async function findByTranId(tranId) {
  const body = await request(query('/validator/api/merchantTransIDvalidationAPI.php', { tran_id: tranId }), {}, 'transaction query');
  return Array.isArray(body.element) ? body.element : [];
}

// Pure check of a validation record against our payment.
function isValidPayment(v, payment) {
  if (!v || !['VALID', 'VALIDATED'].includes(v.status)) return 'Payment was not confirmed by SSLCommerz (' + ((v && v.status) || 'no answer') + ')';
  if (v.tran_id !== (payment.gatewayTranId || payment.tranId)) return 'Transaction id does not match';
  if (Math.abs(Number(v.amount) - payment.amount) > 0.5 || (v.currency_type && v.currency_type !== 'BDT')) return 'Amount does not match';
  return null;
}

// Pure: what a list of attempts from findByTranId means for us.
// { valId } = paid, confirm it with this val_id | { status: 'failed'|'cancelled' } = every attempt ended | null = still open
function summarizeAttempts(elements) {
  const list = elements || [];
  const paid = list.find((e) => ['VALID', 'VALIDATED'].includes(String(e.status).toUpperCase()));
  if (paid) return { valId: paid.val_id };
  if (!list.length) return null;
  const ended = list.every((e) => ['FAILED', 'CANCELLED', 'EXPIRED'].includes(String(e.status).toUpperCase()));
  if (!ended) return null;
  return { status: list.some((e) => String(e.status).toUpperCase() === 'FAILED') ? 'failed' : 'cancelled' };
}

module.exports = { enabled, createSession, validate, findByTranId, isValidPayment, summarizeAttempts, gatewayTranId, GatewayUnreachable };
