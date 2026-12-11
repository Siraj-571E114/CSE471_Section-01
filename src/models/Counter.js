const mongoose = require('mongoose');

// Readable running numbers: KST-A-3400, M-1101, MA-0001, R-0501, C-0101, S-04 ...
const counterSchema = new mongoose.Schema({ _id: String, seq: Number });
const Counter = mongoose.model('Counter', counterSchema);

async function nextSeq(name) {
  const c = await Counter.findByIdAndUpdate(name, { $inc: { seq: 1 } }, { new: true, upsert: true, setDefaultsOnInsert: true });
  return c.seq;
}

const FORMATS = {
  loanApplication: (n) => 'KST-A-' + (3399 + n),
  member: (n) => 'M-' + (1100 + n),
  membershipApplication: (n) => 'MA-' + String(n).padStart(4, '0'),
  receipt: (n) => 'R-' + String(500 + n).padStart(4, '0'),
  complaint: (n) => 'C-' + String(100 + n).padStart(4, '0'),
  samity: (n) => 'S-' + String(n).padStart(2, '0'),
  savingsAccount: (n) => 'SA-' + (1000 + n),
  loan: (n) => 'L-' + (1000 + n),
  // Module 3
  withdrawal: (n) => 'WR-' + String(n).padStart(4, '0'),
  payment: (n) => 'PAY-' + String(n).padStart(5, '0'),
  clearance: (n) => 'KC-' + new Date().getFullYear() + '-' + String(n).padStart(4, '0'),
  faq: (n) => 'F-' + String(n).padStart(3, '0'),
  kistiRecord: (n) => 'KR-' + new Date().getFullYear() + '-' + String(n).padStart(4, '0')
};

async function nextCode(name) {
  return FORMATS[name](await nextSeq(name));
}

// Kept for the Assignment 3 code.
const nextAppCode = () => nextCode('loanApplication');

module.exports = { Counter, nextSeq, nextCode, nextAppCode, FORMATS };
