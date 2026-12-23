// Alpha SMS gateway adapter tests. Run with: npm test
const test = require('node:test');
const assert = require('node:assert/strict');

const previousKey = process.env.ALPHA_SMS_API_KEY;
const previousSender = process.env.ALPHA_SMS_SENDER_ID;
const previousProvider = process.env.SMS_PROVIDER;
const previousUser = process.env.SENDMYSMS_USER;
const previousSendMySmsKey = process.env.SENDMYSMS_API_KEY;
process.env.ALPHA_SMS_API_KEY = 'test-api-key';
process.env.ALPHA_SMS_SENDER_ID = 'KistiTest';
process.env.SMS_PROVIDER = 'alpha';
process.env.SENDMYSMS_USER = 'test-user';
process.env.SENDMYSMS_API_KEY = 'test-sendmysms-key';
const { providerName, sendAlphaSms } = require('../src/services/sms');
if (previousKey === undefined) delete process.env.ALPHA_SMS_API_KEY;
else process.env.ALPHA_SMS_API_KEY = previousKey;
if (previousSender === undefined) delete process.env.ALPHA_SMS_SENDER_ID;
else process.env.ALPHA_SMS_SENDER_ID = previousSender;
if (previousProvider === undefined) delete process.env.SMS_PROVIDER;
else process.env.SMS_PROVIDER = previousProvider;
if (previousUser === undefined) delete process.env.SENDMYSMS_USER;
else process.env.SENDMYSMS_USER = previousUser;
if (previousSendMySmsKey === undefined) delete process.env.SENDMYSMS_API_KEY;
else process.env.SENDMYSMS_API_KEY = previousSendMySmsKey;

test('Alpha SMS submits form data with an international Bangladesh number', async (t) => {
  const originalFetch = global.fetch;
  t.after(() => { global.fetch = originalFetch; });
  let request;
  global.fetch = async (url, options) => {
    request = { url, options };
    return { ok: true, json: async () => ({ error: 0, data: { request_id: 12345 } }) };
  };

  assert.strictEqual(providerName(), 'alpha');
  assert.deepStrictEqual(await sendAlphaSms('01307691835', 'Kisti test'), {
    status: 'sent',
    providerMessageId: '12345'
  });
  assert.strictEqual(request.url, 'https://api.sms.net.bd/sendsms');
  assert.strictEqual(request.options.method, 'POST');
  assert.deepStrictEqual(Object.fromEntries(new URLSearchParams(request.options.body)), {
    api_key: 'test-api-key',
    msg: 'Kisti test',
    to: '8801307691835',
    sender_id: 'KistiTest'
  });
});

test('Alpha SMS gateway errors are surfaced with the provider message', async (t) => {
  const originalFetch = global.fetch;
  t.after(() => { global.fetch = originalFetch; });
  global.fetch = async () => ({
    ok: true,
    json: async () => ({ error: 417, msg: 'Insufficient balance' })
  });

  await assert.rejects(sendAlphaSms('01307691835', 'Kisti test'), /Alpha SMS 417: Insufficient balance/);
});

test('SendMySMS uses its documented GET fields and requires explicit success', async (t) => {
  const originalFetch = global.fetch;
  t.after(() => { global.fetch = originalFetch; });
  const { sendMySms } = require('../src/services/sms');
  let request;
  global.fetch = async (url, options) => {
    request = { url: String(url), options };
    return { ok: true, status: 200, text: async () => '{"status":"SUCCESS","response":"Accepted"}' };
  };
  assert.deepStrictEqual(await sendMySms('01307691835', 'Kisti test'), { status: 'sent' });
  const parsed = new URL(request.url);
  assert.strictEqual(parsed.origin + parsed.pathname, 'https://sendmysms.net/api.php');
  assert.deepStrictEqual(Object.fromEntries(parsed.searchParams), {
    user: 'test-user',
    key: 'test-sendmysms-key',
    to: '8801307691835',
    msg: 'Kisti test'
  });
  assert.ok(request.options.signal);
});

test('SendMySMS provider errors are surfaced instead of marked sent', async (t) => {
  const originalFetch = global.fetch;
  t.after(() => { global.fetch = originalFetch; });
  global.fetch = async () => ({
    ok: true,
    status: 200,
    text: async () => '{"status":"ERROR","response":"Missing authentication credentials"}'
  });

  const { sendMySms } = require('../src/services/sms');
  await assert.rejects(sendMySms('01307691835', 'Kisti test'), /SendMySMS: Missing authentication credentials/);
});
