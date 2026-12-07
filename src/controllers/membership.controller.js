// Feature: Membership application (Module 1, Member-1).
const bcrypt = require('bcryptjs');
const MembershipApplication = require('../models/MembershipApplication');
const Member = require('../models/Member');
const User = require('../models/User');
const SavingsAccount = require('../models/SavingsAccount');
const { nextCode } = require('../models/Counter');
const { notify } = require('../services/sms');
const storage = require('../services/storage');
const { normalizeNid, isValidNid, normalizePhone, isValidPhone, ageOn, normalizeEmail, isValidEmail } = require('../services/validation');
const { BRANCHES } = require('../config');
const { HttpError, asyncHandler, ok, requireString } = require('../utils/http');

const OPEN = ['Pending', 'Approved'];

// Is this NID free to apply with? (No member, and no pending or approved application.)
async function nidStatus(nid) {
  if (await Member.exists({ nid })) return { available: false, reason: 'This NID already belongs to a Kisti member' };
  const app = await MembershipApplication.findOne({ nid, status: { $in: OPEN } }).select('appNo status').lean();
  if (app) return { available: false, reason: 'There is already a ' + app.status.toLowerCase() + ' application with this NID (' + app.appNo + ')' };
  return { available: true };
}

// GET /api/memberships/nid-check?nid=1990123456789   (public, used live by the form)
exports.checkNid = asyncHandler(async (req, res) => {
  const nid = normalizeNid(req.query.nid);
  if (!isValidNid(nid)) return ok(res, { nid, valid: false, available: false, reason: 'An NID has 10, 13 or 17 digits' });
  ok(res, { nid, valid: true, ...(await nidStatus(nid)) });
});

// POST /api/memberships   (public, multipart form-data with photos "nidPhoto" and "selfPhoto")
exports.apply = asyncHandler(async (req, res) => {
  const files = req.files || {};
  const nidFile = files.nidPhoto && files.nidPhoto[0];
  const selfFile = files.selfPhoto && files.selfPhoto[0];
  try {
    const b = req.body;
    const fullName = requireString(b, 'fullName');
    const phone = normalizePhone(requireString(b, 'phone'));
    const password = requireString(b, 'password');
    const email = normalizeEmail(b.email);
    const nid = normalizeNid(requireString(b, 'nid'));
    const dob = new Date(requireString(b, 'dob'));
    const occupation = requireString(b, 'occupation');
    const branch = requireString(b, 'branch');
    const monthlyIncome = Number(b.monthlyIncome);
    const nominee = {
      name: requireString(b, 'nomineeName'),
      relation: requireString(b, 'nomineeRelation'),
      phone: normalizePhone(requireString(b, 'nomineePhone')),
      nid: normalizeNid(b.nomineeNid || '')
    };
    const address = { line: requireString(b, 'addressLine'), upazila: requireString(b, 'upazila'), district: requireString(b, 'district') };

    const errors = [];
    if (!isValidPhone(phone)) errors.push({ field: 'phone', message: 'Use an 11-digit mobile number like 01712345678' });
    if (password.length < 6) errors.push({ field: 'password', message: 'Password needs at least 6 characters' });
    if (email && !isValidEmail(email)) errors.push({ field: 'email', message: 'Enter a valid email, e.g. name@gmail.com' });
    if (!isValidNid(nid)) errors.push({ field: 'nid', message: 'An NID has 10, 13 or 17 digits' });
    if (Number.isNaN(dob.getTime())) errors.push({ field: 'dob', message: 'Enter a valid date of birth' });
    else if (ageOn(dob) < 18) errors.push({ field: 'dob', message: 'Applicants must be at least 18 years old' });
    if (!Number.isInteger(monthlyIncome) || monthlyIncome <= 0) errors.push({ field: 'monthlyIncome', message: 'Monthly income must be a whole number of taka' });
    if (!BRANCHES.includes(branch)) errors.push({ field: 'branch', message: 'Choose a branch: ' + BRANCHES.join(' or ') });
    if (!isValidPhone(nominee.phone)) errors.push({ field: 'nomineePhone', message: "Nominee's phone must be an 11-digit mobile number" });
    if (nominee.nid && !isValidNid(nominee.nid)) errors.push({ field: 'nomineeNid', message: "Nominee's NID has 10, 13 or 17 digits" });
    if (nominee.nid && nominee.nid === nid) errors.push({ field: 'nomineeNid', message: 'The nominee must be a different person' });
    if (!nidFile) errors.push({ field: 'nidPhoto', message: 'Add a photo of your NID card' });
    if (!selfFile) errors.push({ field: 'selfPhoto', message: 'Add a photo of yourself' });
    if (errors.length) throw new HttpError(400, errors[0].message, errors);

    const status = await nidStatus(nid);
    if (!status.available) throw new HttpError(409, status.reason, [{ field: 'nid', message: status.reason }]);
    if (await User.exists({ phone })) throw new HttpError(409, 'This phone number already has a Kisti account', [{ field: 'phone', message: 'Already registered' }]);
    if (email && (await User.exists({ email }))) throw new HttpError(409, 'This email already has a Kisti account', [{ field: 'email', message: 'Already registered' }]);
    if (await MembershipApplication.exists({ phone, status: 'Pending' })) {
      throw new HttpError(409, 'There is already a pending application with this phone number', [{ field: 'phone', message: 'Already applied' }]);
    }

    const appNo = await nextCode('membershipApplication');
    const photos = { nid: await storage.save(nidFile, 'nid'), self: await storage.save(selfFile, 'members') };
    const app = await MembershipApplication.create({
      appNo, fullName, phone, email: email || undefined, passwordHash: await bcrypt.hash(password, 10), nid, dob, address, occupation, monthlyIncome, branch, nominee, photos,
      status: 'Pending', history: [{ status: 'Pending', note: 'Application submitted', by: fullName }]
    });
    ok(res, { appNo: app.appNo, status: app.status, branch: app.branch, submittedAt: app.createdAt }, 201,
      'Application ' + app.appNo + ' submitted. Keep this number to check your status.');
  } finally {
    storage.discard([nidFile, selfFile]); // temp copies are removed whether or not it succeeded
  }
});

// GET /api/memberships/status?appNo=MA-0001&phone=01712345678   (public)
exports.status = asyncHandler(async (req, res) => {
  const appNo = String(req.query.appNo || '').trim().toUpperCase();
  const phone = normalizePhone(req.query.phone);
  const app = await MembershipApplication.findOne({ appNo, phone }).populate('member', 'memberCode').lean();
  if (!app) throw new HttpError(404, 'No application found with that number and phone');
  ok(res, {
    appNo: app.appNo, fullName: app.fullName, branch: app.branch, status: app.status,
    submittedAt: app.createdAt, history: app.history,
    decision: app.decision && app.decision.at ? { at: app.decision.at, reason: app.decision.reason || null, byName: app.decision.byName } : null,
    memberCode: app.member ? app.member.memberCode : null
  });
});

const branchFilter = (user) => (user.role === 'manager' ? { branch: user.branch } : {});

// GET /api/memberships?status=Pending&q=rahima   (manager: own branch, admin: all)
exports.list = asyncHandler(async (req, res) => {
  const base = branchFilter(req.user);
  const filter = { ...base };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.q) {
    const q = String(req.query.q).trim();
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ fullName: rx }, { appNo: rx }, { nid: normalizeNid(q) || '__none__' }, { phone: normalizePhone(q) || '__none__' }];
  }
  const [items, counts] = await Promise.all([
    MembershipApplication.find(filter).select('appNo fullName phone nid branch occupation status createdAt photos.self decision.at').sort('-createdAt').limit(200).lean(),
    MembershipApplication.aggregate([{ $match: base }, { $group: { _id: '$status', n: { $sum: 1 } } }])
  ]);
  ok(res, { counts: Object.fromEntries(counts.map((c) => [c._id, c.n])), applications: items });
});

async function findForStaff(user, appNo) {
  const app = await MembershipApplication.findOne({ appNo }).populate('member', 'memberCode');
  if (!app || (user.role === 'manager' && app.branch !== user.branch)) throw new HttpError(404, 'Application ' + appNo + ' not found');
  return app;
}

// GET /api/memberships/:appNo
exports.getOne = asyncHandler(async (req, res) => {
  const app = (await findForStaff(req.user, req.params.appNo)).toObject();
  delete app.passwordHash;
  ok(res, app);
});

// PATCH /api/memberships/:appNo/decision   { "decision": "approve" | "reject", "reason": "..." }   (manager)
exports.decide = asyncHandler(async (req, res) => {
  const app = await findForStaff(req.user, req.params.appNo);
  if (app.status !== 'Pending') throw new HttpError(409, 'This application was already ' + app.status.toLowerCase());
  const decision = req.body.decision;
  const reason = String(req.body.reason || '').trim();
  if (!['approve', 'reject'].includes(decision)) throw new HttpError(400, '"decision" must be approve or reject');
  if (decision === 'reject' && reason.length < 10) throw new HttpError(400, 'Give the applicant a clear reason (at least 10 characters)');

  app.decision = { by: req.user.id, byName: req.user.name, at: new Date(), reason: reason || undefined };
  if (decision === 'reject') {
    app.status = 'Rejected';
    app.history.push({ status: 'Rejected', note: reason, by: req.user.name });
    await app.save();
    // Module 2 (Member-4): the applicant is told by SMS
    const sms = await notify({ event: 'membership_rejected', to: app.phone, recipientName: app.fullName, branch: app.branch, ref: app.appNo, vars: { name: app.fullName, appNo: app.appNo, reason }, sentBy: req.user.name });
    return ok(res, { appNo: app.appNo, status: app.status, sms: sms ? { status: sms.status, to: sms.to } : null }, 200, 'Application rejected. The applicant can see your reason' + (sms ? ' and gets an SMS.' : '.'));
  }

  // Approve: the NID must still be free (another application could have been approved meanwhile).
  if (await Member.exists({ nid: app.nid })) throw new HttpError(409, 'A member with this NID already exists');
  if (await User.exists({ phone: app.phone })) throw new HttpError(409, 'This phone number already has an account');
  const member = await Member.create({
    memberCode: await nextCode('member'), name: app.fullName, phone: app.phone, nid: app.nid, branch: app.branch,
    membershipStatus: 'approved', joinedAt: new Date(), monthlyIncome: app.monthlyIncome
  });
  // The email links Google sign-in; skip it if someone else took it while the application was waiting.
  const email = app.email && !(await User.exists({ email: app.email })) ? app.email : undefined;
  const user = await User.create({ name: app.fullName, phone: app.phone, email, passwordHash: app.passwordHash, role: 'member', branch: app.branch, member: member._id });
  member.user = user._id;
  await member.save();
  // Module 2 (Member-1): every approved member gets a savings account
  await SavingsAccount.create({ accountNo: await nextCode('savingsAccount'), member: member._id, branch: member.branch, openedAt: member.joinedAt, broughtForward: 0 });
  app.status = 'Approved';
  app.member = member._id;
  app.history.push({ status: 'Approved', note: reason || 'Welcome to Kisti! Member number ' + member.memberCode, by: req.user.name });
  await app.save();
  // Module 2 (Member-4): the new member is told by SMS
  const sms = await notify({ event: 'membership_approved', to: app.phone, recipientName: app.fullName, member: member._id, memberCode: member.memberCode, branch: app.branch, ref: app.appNo, vars: { name: app.fullName, memberCode: member.memberCode, phone: app.phone }, sentBy: req.user.name });
  ok(res, { appNo: app.appNo, status: app.status, memberCode: member.memberCode, sms: sms ? { status: sms.status, to: sms.to } : null }, 200, 'Approved. ' + app.fullName + ' is now member ' + member.memberCode + ' and can log in.' + (sms ? ' SMS ' + sms.status + '.' : ''));
});
