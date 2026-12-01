// Shared groundwork: logging in (phone + password, or Google), signing up, and "who am I".
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Member = require('../models/Member');
const { signToken } = require('../middleware/auth');
const { GOOGLE_CLIENT_ID, BRANCHES } = require('../config');
const { normalizePhone, isValidPhone, normalizeNid, normalizeEmail, isValidEmail } = require('../services/validation');
const { verifyGoogleCredential } = require('../services/google');
const { HttpError, asyncHandler, ok, requireString } = require('../utils/http');

// Staff who signed up online cannot log in until head office approves them.
function assertCanLogIn(user) {
  if (user.status === 'pending') throw new HttpError(403, 'Your staff account is waiting for head office approval. You will be able to log in once it is approved.');
  if (user.status === 'rejected') {
    throw new HttpError(403, 'Head office did not approve this staff account' + (user.staffRequest && user.staffRequest.reason ? ': ' + user.staffRequest.reason : '.'));
  }
}

async function startSession(res, user, message, code = 200) {
  user.lastLoginAt = new Date();
  await user.save();
  ok(res, { token: signToken(user), user: user.toPublic() }, code, message || 'Welcome, ' + user.name);
}

// GET /api/auth/config   (public) – what the login and sign-up pages need to know
exports.config = (req, res) => ok(res, { googleClientId: GOOGLE_CLIENT_ID || null, branches: BRANCHES });

// POST /api/auth/login   { "phone": "01700000002", "password": "kisti1234" }
exports.login = asyncHandler(async (req, res) => {
  const phone = normalizePhone(requireString(req.body, 'phone'));
  const password = requireString(req.body, 'password');
  const user = await User.findOne({ phone });
  // Same message for a wrong phone or a wrong password, so nobody can guess which phones exist.
  if (!user || !user.active || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, 'Phone number or password is wrong');
  }
  assertCanLogIn(user);
  await startSession(res, user);
});

// POST /api/auth/google   { "credential": "<ID token from Google>" }
exports.google = asyncHandler(async (req, res) => {
  const g = await verifyGoogleCredential(req.body.credential);
  const user = await User.findOne({ email: g.email });
  if (!user || !user.active) {
    throw new HttpError(404, 'No Kisti account uses ' + g.email + '. Sign up first, or log in with your mobile number.');
  }
  assertCanLogIn(user);
  await startSession(res, user);
});

// POST /api/auth/activate   (existing member who joined at the branch on paper)
// { memberCode, phone, nid, password, email? }  ->  creates their online login
exports.activate = asyncHandler(async (req, res) => {
  const memberCode = requireString(req.body, 'memberCode').toUpperCase();
  const phone = normalizePhone(requireString(req.body, 'phone'));
  const nid = normalizeNid(requireString(req.body, 'nid'));
  const password = requireString(req.body, 'password');
  const email = normalizeEmail(req.body.email);

  const errors = [];
  if (!/^M-\d{4}$/.test(memberCode)) errors.push({ field: 'memberCode', message: 'Your member ID looks like M-1010. It is printed on your passbook.' });
  if (!isValidPhone(phone)) errors.push({ field: 'phone', message: 'Use an 11-digit mobile number like 01712345678' });
  if (password.length < 6) errors.push({ field: 'password', message: 'Password needs at least 6 characters' });
  if (email && !isValidEmail(email)) errors.push({ field: 'email', message: 'Enter a valid email, e.g. name@gmail.com' });
  if (errors.length) throw new HttpError(400, errors[0].message, errors);

  const member = await Member.findOne({ memberCode });
  // One message for any mismatch, so the form cannot be used to look people up.
  if (!member || member.membershipStatus !== 'approved' || member.phone !== phone || normalizeNid(member.nid || '') !== nid) {
    throw new HttpError(400, "These details don't match our records. Check your member ID and NID, or ask your branch.", [{ field: 'memberCode', message: 'Details do not match' }]);
  }
  if (member.user || (await User.exists({ member: member._id }))) {
    throw new HttpError(409, 'Online access is already active for ' + memberCode + '. Log in instead, or use "Forgot password?".');
  }
  if (await User.exists({ phone })) throw new HttpError(409, 'This phone number already has a Kisti login', [{ field: 'phone', message: 'Already registered' }]);
  if (email && (await User.exists({ email }))) throw new HttpError(409, 'This email is already used by another Kisti account', [{ field: 'email', message: 'Already used' }]);

  const user = await User.create({
    name: member.name, phone, email: email || undefined, passwordHash: await bcrypt.hash(password, 10),
    role: 'member', branch: member.branch, member: member._id, status: 'active'
  });
  member.user = user._id;
  await member.save();
  await startSession(res, user, 'Welcome to Kisti online, ' + member.name, 201);
});

// POST /api/auth/staff-request   (branch manager asks for an account; head office approves it)
// { name, phone, email, branch, employeeId, password, note? }
exports.staffRequest = asyncHandler(async (req, res) => {
  const name = requireString(req.body, 'name');
  const phone = normalizePhone(requireString(req.body, 'phone'));
  const email = normalizeEmail(requireString(req.body, 'email'));
  const branch = requireString(req.body, 'branch');
  const employeeId = requireString(req.body, 'employeeId').toUpperCase();
  const password = requireString(req.body, 'password');
  const note = String(req.body.note || '').trim().slice(0, 300);

  const errors = [];
  if (name.length < 3) errors.push({ field: 'name', message: 'Enter your full name as on your NID' });
  if (!isValidPhone(phone)) errors.push({ field: 'phone', message: 'Use an 11-digit mobile number like 01712345678' });
  if (!isValidEmail(email)) errors.push({ field: 'email', message: 'Enter a valid email, e.g. name@gmail.com' });
  if (!BRANCHES.includes(branch)) errors.push({ field: 'branch', message: 'Choose your branch' });
  if (!/^[A-Z0-9-]{3,15}$/.test(employeeId)) errors.push({ field: 'employeeId', message: 'Use the ID on your staff card, e.g. EMP-2291' });
  if (password.length < 8) errors.push({ field: 'password', message: 'Staff passwords need at least 8 characters' });
  if (errors.length) throw new HttpError(400, errors[0].message, errors);

  if (await User.exists({ phone })) throw new HttpError(409, 'This phone number already has a Kisti account', [{ field: 'phone', message: 'Already registered' }]);
  if (await User.exists({ email })) throw new HttpError(409, 'This email already has a Kisti account', [{ field: 'email', message: 'Already registered' }]);
  if (await User.exists({ 'staffRequest.employeeId': employeeId, status: { $ne: 'rejected' } })) {
    throw new HttpError(409, 'A request with this employee ID is already waiting or approved', [{ field: 'employeeId', message: 'Already used' }]);
  }

  const user = await User.create({
    name, phone, email, branch, role: 'manager', status: 'pending', passwordHash: await bcrypt.hash(password, 10),
    staffRequest: { employeeId, note, requestedAt: new Date() }
  });
  ok(res, { id: user._id, name: user.name, branch: user.branch, status: user.status }, 201,
    'Request sent. Head office will check your employee ID and approve your account, usually within one working day.');
});

// GET /api/auth/me
exports.me = asyncHandler(async (req, res) => {
  let member = null;
  if (req.user.member) {
    member = await Member.findById(req.user.member).select('memberCode name samity branch savingsBalance membershipStatus').lean();
  }
  ok(res, { user: req.user, member });
});
