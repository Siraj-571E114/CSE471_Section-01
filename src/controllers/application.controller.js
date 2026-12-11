// Feature 02 - Loan application and tracking (Assignment 3 APIs, used by the Module 2 website).
// Without a login token these behave exactly as in Assignment 3. With one, a member can only use
// their own applications and a manager only their branch (see assertMemberAccess).
const fs = require('fs');
const path = require('path');
const LoanApplication = require('../models/LoanApplication');
const { nextAppCode } = require('../models/Counter');
const { computeLadder, baseRules, amountRules, summarise } = require('../services/ladder');
const { findMember, findProduct, memberContext, findApplication, assertMemberAccess } = require('../services/lookups');
const { audit } = require('../services/audit');
const { HttpError, asyncHandler, ok, requireNumber, requireString } = require('../utils/http');
const { checkLoanDocument, inBackground } = require('../services/documentAi');
const { UPLOAD_DIR } = require('../config');

const MAIN_PATH = ['Submitted', 'Under Review', 'Approved', 'Disbursed', 'Closed'];
const EDITABLE = ['Submitted', 'Changes Requested'];
const METHOD_LABEL = { cash: 'Cash', bkash: 'bKash', nagad: 'Nagad', bank: 'Bank transfer' };

function readNonNegative(body, field) {
  const v = Number(body[field]);
  if (body[field] === undefined || body[field] === '' || !Number.isFinite(v) || v < 0) {
    throw new HttpError(400, '"' + field + '" must be zero or a positive number');
  }
  return v;
}

const byName = (req, member) => (req.user ? req.user.name : member ? member.name : 'Member');

// Adds a link to each uploaded document (served from /uploads).
function withDocUrls(app) {
  const o = app.toObject ? app.toObject() : app;
  o.documents = (o.documents || []).map((d) => ({ ...d, url: '/uploads/' + d.fileName }));
  return o;
}

// Loads an application and checks the logged-in user (if any) may use it.
async function loadApplication(req) {
  const app = await findApplication(req.params.appCode);
  assertMemberAccess(req.user, app.member);
  return app;
}

// Runs every eligibility rule; throws 422 with the failed rules if the member cannot apply.
async function assertEligible(member, { productCode, amount, tenureMonths, monthlyIncome }, excludeAppId) {
  const product = await findProduct(productCode);
  const { loans, openApplications } = await memberContext(member, excludeAppId);
  const ladder = computeLadder(member, loans);
  const amountCheck = amountRules({ amount, tenureMonths, product, monthlyIncome, currentLimit: ladder.currentLimit });
  const result = summarise([...baseRules(member, loans, openApplications), ...amountCheck.rules]);
  if (!result.eligible) {
    throw new HttpError(422, 'Not eligible for this loan', result.rules.filter((r) => !r.passed));
  }
  return { instalment: amountCheck.instalment };
}

// POST /api/loan-applications
exports.createApplication = asyncHandler(async (req, res) => {
  const b = req.body;
  const member = await findMember(requireString(b, 'memberCode'));
  assertMemberAccess(req.user, member);
  const input = {
    productCode: requireString(b, 'productCode'),
    amount: requireNumber(b, 'amount'),
    tenureMonths: requireNumber(b, 'tenureMonths'),
    purpose: requireString(b, 'purpose'),
    monthlyIncome: requireNumber(b, 'monthlyIncome'),
    monthlyExpenses: readNonNegative(b, 'monthlyExpenses')
  };
  const { instalment } = await assertEligible(member, input);

  const app = await LoanApplication.create({
    appCode: await nextAppCode(),
    member: member._id,
    branch: member.branch,
    ...input,
    monthlyInstalment: instalment,
    totalRepayable: instalment * input.tenureMonths,
    status: 'Submitted',
    history: [{ status: 'Submitted', note: req.user && req.user.role === 'manager' ? 'Application made at the branch' : 'Application submitted by member', by: byName(req, member) }]
  });
  await audit({ app, member, user: req.user, action: 'submitted', toStatus: 'Submitted', details: { ...input } });
  ok(res, app, 201, 'Application ' + app.appCode + ' submitted');
});

// GET /api/loan-applications?memberCode=M-1001&status=Submitted
exports.listApplications = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.memberCode) {
    const member = await findMember(req.query.memberCode);
    assertMemberAccess(req.user, member);
    filter.member = member._id;
  }
  if (req.user && req.user.role === 'member') filter.member = req.user.member; // members only ever see their own
  if (req.user && req.user.role === 'manager') filter.branch = req.user.branch;
  if (req.query.status) filter.status = req.query.status;
  const apps = await LoanApplication.find(filter)
    .populate('member', 'memberCode name')
    .select('appCode member productCode amount tenureMonths monthlyInstalment status purpose createdAt updatedAt')
    .sort('-createdAt');
  ok(res, { count: apps.length, applications: apps });
});

// GET /api/loan-applications/:appCode
exports.getApplication = asyncHandler(async (req, res) => {
  ok(res, withDocUrls(await loadApplication(req)));
});

// GET /api/loan-applications/:appCode/tracking
exports.trackApplication = asyncHandler(async (req, res) => {
  const app = await loadApplication(req);
  const reachedAt = {};
  for (const h of app.history) reachedAt[h.status] = h.at;

  const steps = MAIN_PATH.map((status) => ({
    status,
    reached: Boolean(reachedAt[status]),
    current: app.status === status,
    at: reachedAt[status] || null
  }));

  const nextStep = {
    Submitted: 'Waiting for your branch manager to start the review',
    'Under Review': 'Your branch manager is reviewing the application',
    'Changes Requested': 'Update your application and resubmit it',
    Approved: 'Money will be disbursed to you',
    Rejected: 'See the reason in the history; you can apply again later',
    Disbursed: 'Repay your instalments on time to move up the ladder',
    Closed: 'Loan finished'
  }[app.status];

  const d = app.disbursement && app.disbursement.at ? app.disbursement : null;
  ok(res, {
    appCode: app.appCode, member: app.member, currentStatus: app.status, nextStep, steps, history: app.history,
    // Module 2 additions (the manager's decision and the disbursement, when there is one)
    decision: app.decision && app.decision.at ? { outcome: app.decision.outcome, reason: app.decision.reason, byName: app.decision.byName, at: app.decision.at } : null,
    disbursement: d ? { amount: d.amount, date: d.date, method: d.method, methodLabel: METHOD_LABEL[d.method], reference: d.reference || null, loanCode: d.loanCode, byName: d.byName } : null
  });
});

// PUT /api/loan-applications/:appCode
// Edit a Submitted application, or resubmit one that has "Changes Requested".
exports.updateApplication = asyncHandler(async (req, res) => {
  const app = await loadApplication(req);
  if (!EDITABLE.includes(app.status)) {
    throw new HttpError(409, 'Only Submitted or Changes Requested applications can be edited (this one is ' + app.status + ')');
  }
  const b = req.body;
  const input = {
    productCode: b.productCode !== undefined ? requireString(b, 'productCode') : app.productCode,
    amount: b.amount !== undefined ? requireNumber(b, 'amount') : app.amount,
    tenureMonths: b.tenureMonths !== undefined ? requireNumber(b, 'tenureMonths') : app.tenureMonths,
    purpose: b.purpose !== undefined ? requireString(b, 'purpose') : app.purpose,
    monthlyIncome: b.monthlyIncome !== undefined ? requireNumber(b, 'monthlyIncome') : app.monthlyIncome,
    monthlyExpenses: b.monthlyExpenses !== undefined ? readNonNegative(b, 'monthlyExpenses') : app.monthlyExpenses
  };
  const member = await findMember(app.member.memberCode);
  const { instalment } = await assertEligible(member, input, app._id);

  const wasChangesRequested = app.status === 'Changes Requested';
  const before = { amount: app.amount, tenureMonths: app.tenureMonths, productCode: app.productCode };
  Object.assign(app, input, { monthlyInstalment: instalment, totalRepayable: instalment * input.tenureMonths, status: 'Submitted' });
  if (!app.branch) app.branch = member.branch;
  app.history.push({ status: 'Submitted', note: wasChangesRequested ? 'Resubmitted with the requested changes' : 'Edited by member', by: byName(req, member) });
  await app.save();
  await audit({ app, member, user: req.user, action: wasChangesRequested ? 'resubmitted' : 'edited', fromStatus: wasChangesRequested ? 'Changes Requested' : 'Submitted', toStatus: 'Submitted', details: { before, after: input } });
  ok(res, app, 200, wasChangesRequested ? 'Application resubmitted' : 'Application updated');
});

// POST /api/loan-applications/:appCode/documents   (form-data, field name: document)
exports.uploadDocument = asyncHandler(async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Attach a file in form-data with the key "document"');
  let app;
  try {
    app = await loadApplication(req);
  } catch (err) {
    fs.rmSync(req.file.path, { force: true }); // do not keep files for unknown (or someone else's) applications
    throw err;
  }
  if (!EDITABLE.includes(app.status) && app.status !== 'Under Review') {
    fs.rmSync(req.file.path, { force: true });
    throw new HttpError(409, 'Documents cannot be added once an application is ' + app.status);
  }
  app.documents.push({ originalName: req.file.originalname, fileName: req.file.filename, mimeType: req.file.mimetype, size: req.file.size, aiCheck: { status: 'pending' } });
  await app.save();
  // Module 3 (Member-1): the AI checks the document in the background
  inBackground(checkLoanDocument(app._id, req.file.filename));
  await audit({ app, member: app.member, user: req.user, action: 'document_added', details: { file: req.file.originalname, size: req.file.size } });
  ok(res, { appCode: app.appCode, documents: withDocUrls(app).documents }, 201, 'Document uploaded');
});

// DELETE /api/loan-applications/:appCode   (withdraw while still Submitted)
exports.deleteApplication = asyncHandler(async (req, res) => {
  const app = await loadApplication(req);
  if (app.status !== 'Submitted') {
    throw new HttpError(409, 'Only applications that are still Submitted can be withdrawn (this one is ' + app.status + ')');
  }
  for (const d of app.documents) fs.rmSync(path.join(UPLOAD_DIR, d.fileName), { force: true });
  await audit({ app, member: app.member, user: req.user, action: 'withdrawn', fromStatus: 'Submitted', details: { amount: app.amount, productCode: app.productCode } });
  await app.deleteOne();
  ok(res, { appCode: app.appCode }, 200, 'Application ' + app.appCode + ' withdrawn and deleted');
});
