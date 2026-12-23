// Member-4, Module 2: SMS wording and Telegram tests (extracted from test/module2.test.js and test/module3.test.js)
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../src/services/smsTemplates');

// ---------- Feature 4 (Member-4): SMS wording ----------
test('SMS texts are plain GSM and fit in two parts', () => {
  const long = 'x'.repeat(400);
  for (const event of Object.keys(S.TEMPLATES)) {
    const text = S.smsText(event, { name: 'Rahima Begum', memberCode: 'M-1001', phone: '01712345678', appNo: 'MA-0004', appCode: 'KST-A-3400', amount: 35000, reason: long, loanCode: 'L-1001', date: '2026-12-08', method: 'bkash', reference: '9CX7A2KQ', instalment: 3310, ticketNo: 'C-0102', reply: long, note: long });
    assert.ok(/^[\x20-\x7E\n]+$/.test(text), event + ' has only GSM characters');
    assert.ok(S.smsSegments(text) <= 2, event + ' fits in 2 SMS parts (' + text.length + ')');
    assert.ok(text.startsWith('Kisti:'), event + ' starts with the sender name');
  }
  assert.match(S.smsText('loan_disbursed', { amount: 35000, loanCode: 'L-1001', date: '2026-12-08', method: 'bkash', reference: '9CX', instalment: 3310 }), /Tk 35,000 .*bKash \(ref 9CX\).*Tk 3,310/);
  assert.strictEqual(S.toGsm('“Hi” – ৳500…'), '"Hi" - Tk 500...');
  assert.throws(() => S.smsText('nope'), /No SMS template/);
});

test('phone numbers are sent in international format', () => {
  assert.strictEqual(S.toInternational('01712345678'), '8801712345678');
  assert.strictEqual(S.toInternational('+8801712345678'), '8801712345678');
  assert.strictEqual(S.smsSegments('a'.repeat(160)), 1);
  assert.strictEqual(S.smsSegments('a'.repeat(161)), 2);
});

// ---------- Telegram instead of SMS (Member-4, Module 2) ----------
test('Telegram: start codes, own contact only, Bangladeshi numbers, stop', () => {
  const { parseUpdate } = require('../src/services/telegram');
  const msg = (m) => ({ update_id: 1, message: { chat: { id: 555, type: 'private' }, from: { id: 42, first_name: 'Rahima' }, ...m } });
  assert.deepEqual([parseUpdate(msg({ text: '/start abcDEF123_xyz' })).kind, parseUpdate(msg({ text: '/start abcDEF123_xyz' })).code], ['start', 'abcDEF123_xyz']);
  assert.equal(parseUpdate(msg({ text: '/start' })).code, null);
  const own = parseUpdate(msg({ contact: { phone_number: '+8801712345678', user_id: 42 } }));
  assert.deepEqual([own.kind, own.phone, own.own, own.valid, own.chatId], ['contact', '01712345678', true, true, '555']);
  assert.equal(parseUpdate(msg({ contact: { phone_number: '8801712345678', user_id: 99 } })).own, false, 'someone else\'s contact card');
  assert.equal(parseUpdate(msg({ contact: { phone_number: '+447700900123', user_id: 42 } })).valid, false);
  assert.equal(parseUpdate(msg({ text: '/stop' })).kind, 'stop');
  assert.equal(parseUpdate(msg({ text: 'hello' })).kind, 'help');
  assert.equal(parseUpdate({ message: { chat: { id: -100, type: 'group' }, text: '/start' } }).kind, 'ignore');
});

