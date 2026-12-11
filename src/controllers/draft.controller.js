// Save and resume (Module 3, faculty suggestion). A half-filled application is kept so the person can come
// back later, on this or another device, and either carry on or start from scratch.
//  - Logged-in members: one draft per form, saved automatically while they type.
//  - People applying for membership (no login yet): a 6-character resume code + their phone number.
// Passwords, PINs and photos are never stored in a draft.
const crypto = require('crypto');
const Draft = require('../models/Draft');
const { normalizePhone, isValidPhone } = require('../services/validation');
const { HttpError, asyncHandler, ok } = require('../utils/http');

const MEMBER_KINDS = ['loan_application', 'withdrawal'];
const KEEP_DAYS = 30;
const SECRET = /pass|pin|otp|secret|token|photo|file/i;
const MAX_BYTES = 20000;

// Removes anything secret and keeps the draft small.
function clean(data) {
  const out = {};
  for (const [k, v] of Object.entries(data && typeof data === 'object' ? data : {})) {
    if (SECRET.test(k)) continue;
    if (v && typeof v === 'object' && !Array.isArray(v)) out[k] = clean(v);
    else if (Array.isArray(v)) out[k] = v.slice(0, 20).map((x) => (x && typeof x === 'object' ? clean(x) : x));
    else if (['string', 'number', 'boolean'].includes(typeof v) || v === null) out[k] = typeof v === 'string' ? v.slice(0, 1000) : v;
  }
  if (Buffer.byteLength(JSON.stringify(out)) > MAX_BYTES) throw new HttpError(413, 'This draft is too large to save');
  return out;
}

const expires = () => new Date(Date.now() + KEEP_DAYS * 86400000);
const view = (d) => (d ? { kind: d.kind, step: d.step, data: d.data, savedAt: d.updatedAt, expiresAt: d.expiresAt, resumeCode: d.resumeCode || undefined } : null);
const checkKind = (k) => { if (!MEMBER_KINDS.includes(k)) throw new HttpError(400, 'Unknown form "' + k + '"'); return k; };

// GET /api/drafts/:kind   (member) the saved draft, or null
exports.get = asyncHandler(async (req, res) => {
  const d = await Draft.findOne({ user: req.user.id, kind: checkKind(req.params.kind) }).lean();
  ok(res, view(d));
});

// PUT /api/drafts/:kind   { "step": 1, "data": {...} }   (member) saves (creates or replaces)
exports.save = asyncHandler(async (req, res) => {
  const kind = checkKind(req.params.kind);
  const d = await Draft.findOneAndUpdate({ user: req.user.id, kind }, { data: clean(req.body.data), step: Math.max(0, Math.min(10, Number(req.body.step) || 0)), expiresAt: expires() }, { upsert: true, new: true, setDefaultsOnInsert: true });
  ok(res, view(d));
});

// DELETE /api/drafts/:kind   (member) "start from scratch", or after submitting
exports.remove = asyncHandler(async (req, res) => {
  await Draft.deleteOne({ user: req.user.id, kind: checkKind(req.params.kind) });
  ok(res, null, 200, 'Draft deleted');
});

// ---------- Membership application (public) ----------
const newCode = () => Array.from(crypto.randomBytes(6), (b) => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('');

async function findPublic(body) {
  const code = String(body.resumeCode || '').trim().toUpperCase();
  const phone = normalizePhone(body.phone);
  if (!code || !phone) throw new HttpError(400, 'Enter your resume code and phone number');
  const d = await Draft.findOne({ kind: 'membership_application', resumeCode: code, phone });
  if (!d) throw new HttpError(404, 'No saved application with that code and phone number. Codes last ' + KEEP_DAYS + ' days.');
  return d;
}

// POST /api/drafts/membership   { "phone": "01711...", "step": 2, "data": {...}, "resumeCode"?: "K7Q2M9" }
// Saves a membership application to finish later. Returns the resume code (keep it with your phone number).
exports.savePublic = asyncHandler(async (req, res) => {
  const phone = normalizePhone(req.body.phone || (req.body.data && req.body.data.phone));
  if (!isValidPhone(phone)) throw new HttpError(400, 'Enter your mobile number first, so you can resume with it', [{ field: 'phone', message: 'Needed to resume later' }]);
  const data = clean(req.body.data);
  const step = Math.max(0, Math.min(10, Number(req.body.step) || 0));
  let d = null;
  if (req.body.resumeCode) d = await Draft.findOne({ kind: 'membership_application', resumeCode: String(req.body.resumeCode).toUpperCase(), phone });
  if (d) Object.assign(d, { data, step, expiresAt: expires() });
  else d = new Draft({ kind: 'membership_application', resumeCode: newCode(), phone, data, step, expiresAt: expires() });
  await d.save();
  ok(res, view(d), 200, 'Saved. To continue later, use code ' + d.resumeCode + ' with your phone number.');
});

// POST /api/drafts/membership/resume   { "resumeCode": "K7Q2M9", "phone": "01711..." }
exports.resumePublic = asyncHandler(async (req, res) => {
  ok(res, view(await findPublic(req.body)), 200, 'Welcome back. Your answers are restored.');
});

// POST /api/drafts/membership/discard   { "resumeCode": "...", "phone": "..." }
exports.discardPublic = asyncHandler(async (req, res) => {
  const d = await findPublic(req.body);
  await d.deleteOne();
  ok(res, null, 200, 'Saved application deleted');
});

exports._clean = clean;
