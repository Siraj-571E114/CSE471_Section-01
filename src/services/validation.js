// Pure input checks shared by several features.

// Bangladeshi NID numbers are 10, 13 or 17 digits. We store digits only.
const normalizeNid = (s) => String(s || '').replace(/\D/g, '');
const isValidNid = (nid) => [10, 13, 17].includes(nid.length);

// Accepts 01712345678, 01712-345678, +8801712345678 ... and returns 01712345678.
function normalizePhone(s) {
  let d = String(s || '').replace(/\D/g, '');
  if (d.startsWith('880')) d = d.slice(2);
  return d;
}
const isValidPhone = (p) => /^01[3-9]\d{8}$/.test(p);

function ageOn(dob, now = new Date()) {
  const b = new Date(dob);
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return age;
}

const isWholeTaka = (v) => Number.isInteger(v) && v >= 0;

module.exports = { normalizeNid, isValidNid, normalizePhone, isValidPhone, ageOn, isWholeTaka };

// Emails: lower-case and trimmed. Gmail ignores dots and anything after "+", but we keep the address as typed.
function normalizeEmail(v) {
  return String(v || '').trim().toLowerCase();
}
function isValidEmail(v) {
  return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(String(v || ''));
}
module.exports.normalizeEmail = normalizeEmail;
module.exports.isValidEmail = isValidEmail;
