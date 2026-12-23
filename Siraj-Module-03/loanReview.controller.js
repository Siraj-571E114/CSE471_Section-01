// Feature: Manager loan review, approval and disbursement (Module 2, Member-3).
// One screen shows the application with the member's membership details, savings and past loans.
// The manager approves, rejects or requests changes (a reason is always required), then marks an
// approved loan as disbursed with the amount, date and method. Every step goes into the audit log.
const LoanApplication = require('../models/LoanApplication');
const LoanAudit = require('../models/LoanAudit');
const LoanProduct = require('../models/LoanProduct');
const Loan = require('../models/Loan');
const Member = require('../models/Member');
const LedgerEntry = require('../models/LedgerEntry');
const SavingsAccount = require('../models/SavingsAccount');
const User = require('../models/User');
const { nextCode } = require('../models/Counter');
const { computeLadder, baseRules, amountRules, summarise, monthsBetween } = require('../services/ladder');
const { memberContext } = require('../services/lookups');
const { instalmentCount } = require('../services/loanMath');
const { DECISIONS, METHOD_LABEL, canStartReview, canDecide, canDisburse, checkDecision, checkDisbursement } = require('../services/loanReview');
const { dhakaToday } = require('../services/dates');
const { audit } = require('../services/audit');
const { notify } = require('../services/sms');
const { HttpError, asyncHandler, ok } = require('../utils/http');
// Module 3
const { createSchedule } = require('../services/loanAccount');
const { loanItem } = require('../services/queue');
const { checkLoanDocument } = require('../services/documentAi');

const STATUSES = LoanApplication.STATUSES;
const dhakaDate = (d) => new Date(new Date(d).getTime() + 6 * 3600000).toISOString().slice(0, 10);
const docView = (d) => ({ ...d, url: '/uploads/' + d.fileName });

async function findForStaff(user, appCode) {
  const app = await LoanApplication.findOne({ appCode: String(appCode || '').toUpperCase() }).populate('member');
  if (!app) throw new HttpError(404, 'Application ' + appCode + ' not found');
  if (!app.branch && app.member) app.branch = app.member.branch; // older records
  if (user.role === 'manager' && app.branch !== user.branch) throw new HttpError(404, 'Application ' + appCode + ' not found');
  return app;
}

const listView = (a) => ({
  appCode: a.appCode, status: a.status, productCode: a.productCode, amount: a.amount, tenureMonths: a.tenureMonths,
  monthlyInstalment: a.monthlyInstalment, purpose: a.purpose, branch: a.branch, documents: (a.documents || []).length,
  member: a.member ? { memberCode: a.member.memberCode, name: a.member.name, samity: a.member.samity || null } : null,
  submittedAt: a.createdAt, updatedAt: a.updatedAt, lastChange: a.history && a.history.length ? a.history[a.history.length - 1] : null
});

// GET /api/loan-reviews?status=Submitted,Under Review&q=rahima   (manager: own branch, admin: all branches, read-only)
exports.list = asyncHandler(async (req, res) => {
  const base = req.user.role === 'manager' ? { branch: req.user.branch } : {};
  const filter = { ...base };
  if (req.query.status) {
    // One status, or several separated by commas: ?status=Submitted,Under Review
    const wanted = String(req.query.status).split(',').map((x) => x.trim()).filter(Boolean);
    const unknown = wanted.find((x) => !STATUSES.includes(x));
    if (unknown) throw new HttpError(400, 'Unknown status "' + unknown + '"');
    filter.status = { $in: wanted };
  }
  if (req.query.q) {
    const q = String(req.query.q).trim();
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const members = await Member.find({ $or: [{ name: rx }, { memberCode: rx }] }).select('_id').lean();
    filter.$or = [{ appCode: rx }, { member: { $in: members.map((m) => m._id) } }];
  }
  const [apps, counts] = await Promise.all([
    LoanApplication.find(filter).populate('member', 'memberCode name samity').sort('-updatedAt').limit(200).lean(),
    LoanApplication.aggregate([{ $match: base }, { $group: { _id: '$status', n: { $sum: 1 } } }])
  ]);
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  for (const c of counts) byStatus[c._id] = c.n;
  ok(res, { counts: byStatus, waiting: byStatus.Submitted + byStatus['Under Review'], applications: apps.map(listView) });
});

// GET /api/loan-reviews/:appCode   (everything the manager needs on one screen)
exports.getOne = asyncHandler(async (req, res) => {
  const app = await findForStaff(req.user, req.params.appCode);
  const member = app.member;
  const [product, ctx, loans, account, deposits, auditLog, hasLogin] = await Promise.all([
    LoanProduct.findOne({ code: app.productCode }).lean(),
    memberContext(member, app._id),
    Loan.find({ member: member._id }).sort('-disbursedAt').lean(),
    SavingsAccount.findOne({ member: member._id }).lean(),
    LedgerEntry.find({ member: member._id, type: 'savings_deposit' }).sort('-createdAt').limit(8).select('entryNo amount createdAt note').lean(),
    LoanAudit.find({ appCode: app.appCode }).sort('at').lean(),
    User.exists({ member: member._id })
  ]);

  const ladder = computeLadder(member, ctx.loans);
  let eligibility = summarise(baseRules(member, ctx.loans, ctx.openApplications));
  let instalment = app.monthlyInstalment;
  if (product) {
    const amountCheck = amountRules({ amount: app.amount, tenureMonths: app.tenureMonths, product: { ...product, monthlyRate: product.annualRate / 1200 }, monthlyIncome: app.monthlyIncome, currentLimit: ladder.currentLimit });
    eligibility = summarise([...eligibility.rules, ...amountCheck.rules]);
    instalment = amountCheck.instalment;
  }
  const twelveWeeksAgo = new Date(Date.now() - 84 * 86400000);
  const recent = await LedgerEntry.aggregate([
    { $match: { member: member._id, type: 'savings_deposit', createdAt: { $gte: twelveWeeksAgo } } },
    { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }
  ]);

  ok(res, {
    application: {
      appCode: app.appCode, status: app.status, productCode: app.productCode, amount: app.amount, tenureMonths: app.tenureMonths,
      purpose: app.purpose, monthlyIncome: app.monthlyIncome, monthlyExpenses: app.monthlyExpenses, monthlyInstalment: app.monthlyInstalment,
      totalRepayable: app.totalRepayable, branch: app.branch, submittedAt: app.createdAt, updatedAt: app.updatedAt,
      documents: app.documents.map((d) => docView(d.toObject ? d.toObject() : d)), history: app.history,
      review: app.review && app.review.startedAt ? app.review : null, decision: app.decision && app.decision.at ? app.decision : null,
      disbursement: app.disbursement && app.disbursement.at ? app.disbursement : null,
      incomeShare: app.monthlyIncome > 0 ? Math.round((instalment / app.monthlyIncome) * 100) : null,
      leftAfterExpenses: app.monthlyIncome - app.monthlyExpenses - instalment
    },
    product: product ? { code: product.code, name: product.name, frequency: product.frequency, annualRate: product.annualRate, minAmount: product.minAmount, maxAmount: product.maxAmount, tenures: product.tenures, active: product.active } : null,
    member: {
      memberCode: member.memberCode, name: member.name, phone: member.phone, nid: member.nid || null, branch: member.branch, samity: member.samity || null,
      membershipStatus: member.membershipStatus, joinedAt: member.joinedAt, monthsAsMember: monthsBetween(member.joinedAt, new Date()),
      monthlyIncomeOnFile: member.monthlyIncome, onlineAccess: Boolean(hasLogin)
    },
    savings: {
      accountNo: account ? account.accountNo : null, balance: member.savingsBalance, expectedWeekly: member.expectedWeeklySavings,
      last12Weeks: recent[0] ? { total: recent[0].total, deposits: recent[0].count } : { total: 0, deposits: 0 },
      recentDeposits: deposits.map((d) => ({ entryNo: d.entryNo, amount: d.amount, at: d.createdAt, note: d.note }))
    },
    loans: loans.map((l) => ({
      loanCode: l.loanCode, amount: l.amount, status: l.status, disbursedAt: l.disbursedAt, closedAt: l.closedAt || null, appCode: l.appCode || null,
      instalmentsTotal: l.instalmentsTotal, onTime: l.instalmentsPaidOnTime || 0, late: l.instalmentsPaidLate || 0, overdue: l.instalmentsOverdue || 0
    })),
    ladder: { level: ladder.level, totalLevels: ladder.totalLevels, currentLimit: ladder.currentLimit, ladderLimit: ladder.ladderLimit, savingsCap: ladder.savingsCap, limitedBySavings: ladder.limitedBySavings, trackRecord: ladder.trackRecord },
    eligibility,
    audit: auditLog,
    // Module 3: the AI queue's priority, suggestion and repayment-risk score for this application
    triage: ['Submitted', 'Under Review', 'Approved'].includes(app.status) ? await triageFor(app) : null,
    actions: req.user.role === 'manager'
      ? { canStart: canStartReview(app.status), canDecide: canDecide(app.status), canApprove: canDecide(app.status) && eligibility.eligible, canDisburse: canDisburse(app.status) }
      : { canStart: false, canDecide: false, canApprove: false, canDisburse: false }
  });
});

async function triageFor(app) {
  const t = await loanItem(app, dhakaToday());
  return { priority: t.priority, band: t.band, recommendation: t.recommendation, tone: t.tone, reasons: t.reasons, risk: t.risk, brief: t.brief };
}

// POST /api/loan-reviews/:appCode/documents/:fileName/ai-check   (manager, admin) runs the AI document check again
exports.recheckDocument = asyncHandler(async (req, res) => {
  const app = await findForStaff(req.user, req.params.appCode);
  const doc = app.documents.find((d) => d.fileName === req.params.fileName);
  if (!doc) throw new HttpError(404, 'Document not found on ' + app.appCode);
  const result = await checkLoanDocument(app._id, doc.fileName);
  ok(res, { fileName: doc.fileName, aiCheck: result }, 200, 'AI check: ' + result.status);
});

// POST /api/loan-reviews/:appCode/start   (manager) Submitted -> Under Review
exports.start = asyncHandler(async (req, res) => {
  const app = await findForStaff(req.user, req.params.appCode);
  if (!canStartReview(app.status)) throw new HttpError(409, 'Only a Submitted application can be taken into review (this one is ' + app.status + ')');
  app.status = 'Under Review';
  app.review = { startedBy: req.user.id, startedByName: req.user.name, startedAt: new Date() };
  app.history.push({ status: 'Under Review', note: 'Review started by ' + req.user.name, by: req.user.name });
  await app.save();
  await audit({ app, member: app.member, user: req.user, action: 'review_started', fromStatus: 'Submitted', toStatus: 'Under Review' });
  ok(res, { appCode: app.appCode, status: app.status }, 200, 'You are now reviewing ' + app.appCode + '. The member can see it is under review.');
});

// PATCH /api/loan-reviews/:appCode/decision   { "decision": "approve" | "reject" | "changes", "reason": "..." }   (manager)
exports.decide = asyncHandler(async (req, res) => {
  const app = await findForStaff(req.user, req.params.appCode);
  const decision = req.body.decision;
  const reason = String(req.body.reason || '').trim();
  const problem = checkDecision(app.status, decision, reason);
  if (problem) throw new HttpError(problem.startsWith('A decision') ? 409 : 400, problem, problem.startsWith('Write') ? [{ field: 'reason', message: problem }] : undefined);

  const member = app.member;
  // The ladder rules still apply at approval time (the member's record may have changed since they applied).
  if (decision === 'approve') {
    const product = await LoanProduct.findOne({ code: app.productCode }).lean();
    const ctx = await memberContext(member, app._id);
    const ladder = computeLadder(member, ctx.loans);
    const rules = [...baseRules(member, ctx.loans, ctx.openApplications)];
    if (product) rules.push(...amountRules({ amount: app.amount, tenureMonths: app.tenureMonths, product: { ...product, monthlyRate: product.annualRate / 1200 }, monthlyIncome: app.monthlyIncome, currentLimit: ladder.currentLimit }).rules);
    else rules.push({ rule: 'Loan product still offered', passed: false, detail: app.productCode + ' no longer exists' });
    const result = summarise(rules);
    if (!result.eligible) throw new HttpError(422, 'Cannot approve: the member does not meet every rule. Request changes or reject instead.', result.rules.filter((r) => !r.passed));
  }

  const from = app.status;
  if (from === 'Submitted') {
    // Deciding straight away still counts as a review, so the member's tracker shows the step.
    app.review = { startedBy: req.user.id, startedByName: req.user.name, startedAt: new Date() };
    app.history.push({ status: 'Under Review', note: 'Review started by ' + req.user.name, by: req.user.name });
    await audit({ app, member, user: req.user, action: 'review_started', fromStatus: 'Submitted', toStatus: 'Under Review' });
  }
  const d = DECISIONS[decision];
  app.status = d.status;
  app.decision = { outcome: decision, reason, by: req.user.id, byName: req.user.name, at: new Date() };
  app.history.push({ status: d.status, note: reason, by: req.user.name });
  await app.save();
  await audit({ app, member, user: req.user, action: d.action, fromStatus: 'Under Review', toStatus: d.status, reason });
  const sms = await notify({
    event: d.sms, to: member.phone, recipientName: member.name, member: member._id, memberCode: member.memberCode, branch: app.branch, ref: app.appCode,
    vars: { name: member.name, appCode: app.appCode, amount: app.amount, reason }, sentBy: req.user.name
  });
  const msg = { approve: 'Approved. Next, mark it as disbursed when the money is paid out.', reject: 'Rejected. The member can see your reason.', changes: 'Changes requested. The member can edit and resubmit.' }[decision];
  ok(res, { appCode: app.appCode, status: app.status, sms: sms ? { status: sms.status, to: sms.to } : null }, 200, msg + (sms ? ' SMS ' + sms.status + ' to ' + sms.to + '.' : ''));
});

// POST /api/loan-reviews/:appCode/disburse   { "amount": 35000, "date": "2026-12-08", "method": "bkash", "reference": "9CX7A2KQ" }   (manager)
exports.disburse = asyncHandler(async (req, res) => {
  const app = await findForStaff(req.user, req.params.appCode);
  if (!canDisburse(app.status)) throw new HttpError(409, 'Only an Approved application can be disbursed (this one is ' + app.status + ')');
  const input = {
    amount: req.body.amount === undefined || req.body.amount === '' ? app.amount : Number(req.body.amount),
    date: req.body.date || dhakaToday(),
    method: req.body.method,
    reference: String(req.body.reference || '').trim().slice(0, 40)
  };
  const errors = checkDisbursement(input, { approvedAmount: app.amount, approvedOn: app.decision && app.decision.at ? dhakaDate(app.decision.at) : null, today: dhakaToday() });
  if (errors.length) throw new HttpError(400, errors[0].message, errors);

  const member = app.member;
  const product = await LoanProduct.findOne({ code: app.productCode }).lean();
  const frequency = product ? product.frequency : 'monthly';
  const loan = await Loan.create({
    loanCode: await nextCode('loan'), member: member._id, amount: input.amount, status: 'active',
    disbursedAt: new Date(input.date + 'T12:00:00+06:00'), instalmentsTotal: instalmentCount(app.tenureMonths, frequency),
    application: app._id, appCode: app.appCode, productCode: app.productCode, tenureMonths: app.tenureMonths,
    instalmentAmount: app.monthlyInstalment, disbursement: { method: input.method, reference: input.reference || undefined, byName: req.user.name }
  });
  // Module 3 (Member-3): the instalment schedule is generated as soon as the money is paid out
  const plan = await createSchedule(loan, { annualRate: product ? product.annualRate : 24, frequency, member });
  app.status = 'Disbursed';
  app.disbursement = { ...input, reference: input.reference || undefined, loanCode: loan.loanCode, by: req.user.id, byName: req.user.name, at: new Date() };
  app.history.push({ status: 'Disbursed', note: input.amount + ' taka paid by ' + METHOD_LABEL[input.method] + ' on ' + input.date + (input.reference ? ' (ref ' + input.reference + ')' : '') + '. Loan ' + loan.loanCode, by: req.user.name });
  await app.save();
  await audit({ app, member, user: req.user, action: 'disbursed', fromStatus: 'Approved', toStatus: 'Disbursed', details: { amount: input.amount, date: input.date, method: input.method, reference: input.reference || null, loanCode: loan.loanCode } });
  const sms = await notify({
    event: 'loan_disbursed', to: member.phone, recipientName: member.name, member: member._id, memberCode: member.memberCode, branch: app.branch, ref: app.appCode,
    vars: { amount: input.amount, loanCode: loan.loanCode, date: input.date, method: input.method, reference: input.reference, instalment: plan.instalment }, sentBy: req.user.name
  });
  ok(res, { appCode: app.appCode, status: app.status, loanCode: loan.loanCode, disbursement: app.disbursement, schedule: { instalments: plan.numberOfInstalments, instalment: plan.instalment, firstDue: plan.firstDue, totalPayable: plan.totalPayable }, sms: sms ? { status: sms.status, to: sms.to } : null }, 201,
    'Disbursed. Loan ' + loan.loanCode + ' is now active for ' + member.name + ': ' + plan.numberOfInstalments + ' instalments of ' + plan.instalment + ' taka, first due ' + plan.firstDue + '.');
});

// GET /api/loan-audit?appCode=KST-A-3001&action=approved   (manager: own branch, admin: all)
exports.auditLog = asyncHandler(async (req, res) => {
  const filter = req.user.role === 'manager' ? { branch: req.user.branch } : {};
  if (req.query.appCode) filter.appCode = String(req.query.appCode).toUpperCase();
  if (req.query.action) filter.action = req.query.action;
  if (req.query.branch && req.user.role === 'admin') filter.branch = req.query.branch;
  const entries = await LoanAudit.find(filter).sort('-at').limit(300).lean();
  ok(res, { count: entries.length, entries });
});
