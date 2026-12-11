// The manager's AI-prioritised queue (Module 3, faculty suggestion). Gathers everything waiting for a
// decision (loan applications, membership applications, savings withdrawals), runs the triage rules
// (services/triage.js) with the eligibility check, the risk model and the AI document checks, and
// returns one list sorted by priority. Gemini adds a short brief on request.
const LoanApplication = require('../models/LoanApplication');
const MembershipApplication = require('../models/MembershipApplication');
const WithdrawalRequest = require('../models/WithdrawalRequest');
const LoanProduct = require('../models/LoanProduct');
const Member = require('../models/Member');
const User = require('../models/User');
const SavingsAccount = require('../models/SavingsAccount');
const { computeLadder, baseRules, amountRules, summarise } = require('./ladder');
const { memberContext } = require('./lookups');
const { schedule } = require('./loanMath');
const { scoreApplicant } = require('./reports');
const { triageLoan, triageMembership, triageWithdrawal, byPriority, queueSummary } = require('./triage');
const { availableToWithdraw } = require('./withdrawal');
const { outstandingOf } = require('./loanAccount');
const { WITHDRAWAL_LOCK_SHARE } = require('../config');
const { dhakaToday, dhakaDate, daysBetween } = require('./dates');
const gemini = require('./gemini');

const waitedDays = (since, today) => Math.max(0, daysBetween(dhakaDate(since), today));

// Eligibility exactly as the manager's review screen shows it.
async function loanEligibility(app, member) {
  const [product, ctx] = await Promise.all([LoanProduct.findOne({ code: app.productCode }).lean(), memberContext(member, app._id)]);
  const ladder = computeLadder(member, ctx.loans);
  let rules = baseRules(member, ctx.loans, ctx.openApplications);
  if (product) rules = [...rules, ...amountRules({ amount: app.amount, tenureMonths: app.tenureMonths, product: { ...product, monthlyRate: product.annualRate / 1200 }, monthlyIncome: app.monthlyIncome, currentLimit: ladder.currentLimit }).rules];
  return { product, eligibility: summarise(rules) };
}

async function loanItem(app, today) {
  const member = app.member;
  const { product, eligibility } = await loanEligibility(app, member);
  const frequency = product ? product.frequency : 'monthly';
  const plan = product ? schedule(app.amount, product.annualRate, app.tenureMonths, frequency) : null;
  const risk = await scoreApplicant(member, { amount: app.amount, instalmentAmount: plan ? plan.instalment : app.monthlyInstalment, frequency: plan ? frequency : 'monthly' }, today);
  const docs = { total: app.documents.length, flagged: app.documents.filter((d) => d.aiCheck && d.aiCheck.status === 'flagged').length, unchecked: app.documents.filter((d) => !d.aiCheck || ['unchecked', 'error', 'pending'].includes(d.aiCheck.status)).length };
  const since = app.status === 'Approved' && app.decision && app.decision.at ? app.decision.at : app.createdAt;
  const t = triageLoan({ app, eligibility: { eligible: eligibility.eligible, failed: eligibility.rules.filter((r) => !r.passed).map((r) => r.rule) }, risk, docs, waitingDays: waitedDays(since, today) });
  return { ...t, title: member.name, subtitle: app.appCode + ' · ' + app.amount.toLocaleString('en-IN') + ' taka · ' + app.purpose, memberCode: member.memberCode, risk, brief: app.aiBrief && app.aiBrief.text ? app.aiBrief : null };
}

async function membershipItem(app, today) {
  const age = app.dob ? Math.floor(daysBetween(dhakaDate(app.dob), today) / 365.25) : null;
  const duplicate = Boolean((await Member.exists({ $or: [{ nid: app.nid }, { phone: app.phone }] })) || (await User.exists({ phone: app.phone })));
  const t = triageMembership({ app, docCheck: app.aiCheck && app.aiCheck.status ? app.aiCheck : null, age, duplicate, waitingDays: waitedDays(app.createdAt, today) });
  return { ...t, title: app.fullName, subtitle: app.appNo + ' · ' + app.occupation + ' · ' + app.branch, brief: app.aiBrief && app.aiBrief.text ? app.aiBrief : null };
}

async function withdrawalItem(w, today) {
  const member = w.member;
  const account = await SavingsAccount.findOne({ member: member._id }).select('minimumBalance').lean();
  const others = await WithdrawalRequest.find({ member: member._id, status: 'Pending', _id: { $ne: w._id } }).select('amount').lean();
  const available = availableToWithdraw({ balance: member.savingsBalance, minimumBalance: account ? account.minimumBalance : 200, pending: others.reduce((s, o) => s + o.amount, 0), outstanding: await outstandingOf(member._id), lockShare: WITHDRAWAL_LOCK_SHARE });
  const t = triageWithdrawal({ request: w, available, waitingDays: waitedDays(w.createdAt, today) });
  return { ...t, title: member.name, subtitle: w.code + ' · ' + w.amount.toLocaleString('en-IN') + ' taka · ' + w.reason, memberCode: member.memberCode, brief: w.aiBrief && w.aiBrief.text ? w.aiBrief : null };
}

const LINKS = {
  manager: { loan: (c) => '/manage/loans/' + c, membership: (c) => '/manage/applications/' + c, withdrawal: (c) => '/manage/withdrawals/' + c },
  admin: { loan: (c) => '/admin/loans/' + c, membership: (c) => '/admin/applications/' + c, withdrawal: (c) => '/admin/withdrawals/' + c }
};

// kind: all | loan | membership | withdrawal
async function buildQueue(user, kind = 'all', today = dhakaToday()) {
  const branch = user.role === 'manager' ? { branch: user.branch } : {};
  const items = [];
  if (kind === 'all' || kind === 'loan') {
    const apps = await LoanApplication.find({ ...branch, status: { $in: ['Submitted', 'Under Review', 'Approved'] } }).populate('member');
    for (const a of apps) items.push(await loanItem(a, today));
  }
  if (kind === 'all' || kind === 'membership') {
    const apps = await MembershipApplication.find({ ...branch, status: 'Pending' });
    for (const a of apps) items.push(await membershipItem(a, today));
  }
  if (kind === 'all' || kind === 'withdrawal') {
    const reqs = await WithdrawalRequest.find({ ...branch, status: 'Pending' }).populate('member');
    for (const w of reqs) items.push(await withdrawalItem(w, today));
  }
  items.sort(byPriority);
  const link = LINKS[user.role === 'admin' ? 'admin' : 'manager'];
  return items.map((i, n) => ({ ...i, rank: n + 1, link: link[i.kind](i.code) }));
}

// ---------- Gemini briefs ----------
function briefPrompt(item, details) {
  return [
    'You help a branch manager of a Bangladeshi microfinance NGO work through their queue.',
    'Write a brief of at most 3 short sentences in plain English: what this ' + item.kind + ' request is, the strongest reason to approve or worry, and what to check before deciding.',
    'Use only the facts below. Do not invent numbers. Do not make the decision; the manager decides.',
    '',
    'Facts:', JSON.stringify({ title: item.title, summary: item.subtitle, status: item.status, waitingDays: item.waitingDays, suggested: item.recommendation, reasons: item.reasons.map((r) => r.text), ...details }, null, 1),
    '',
    'Reply with JSON only: {"brief": "..."}'
  ].join('\n');
}

const ruleBrief = (item) => item.recommendation + '. ' + item.reasons.slice(0, 3).map((r) => r.text).join('. ') + '.';

// Returns { text, source } and stores it on the record so it is only generated once.
async function briefFor(user, kind, code, { refresh = false } = {}) {
  const items = await buildQueue(user, kind);
  const item = items.find((i) => i.code === code);
  if (!item) return null;
  if (item.brief && !refresh) return item.brief;
  let text = ruleBrief(item);
  let source = 'rules';
  if (gemini.enabled()) {
    try {
      const reply = await gemini.generate({ prompt: briefPrompt(item, { riskLevel: item.risk ? item.risk.level : undefined, riskReasons: item.risk ? item.risk.reasons.map((r) => r.text) : undefined }) });
      const j = JSON.parse(reply.slice(reply.indexOf('{'), reply.lastIndexOf('}') + 1));
      if (j.brief) { text = String(j.brief).slice(0, 600); source = 'gemini'; }
    } catch (err) {
      text += ' (AI brief unavailable: ' + String(err.message).slice(0, 60) + ')';
    }
  }
  const brief = { text, source, at: new Date() };
  const Model = { loan: LoanApplication, membership: MembershipApplication, withdrawal: WithdrawalRequest }[kind];
  const key = { loan: 'appCode', membership: 'appNo', withdrawal: 'code' }[kind];
  await Model.updateOne({ [key]: code }, { aiBrief: brief });
  return brief;
}

// A plan for the whole queue: Gemini when available, otherwise the rule summary.
async function queuePlan(items) {
  const base = queueSummary(items);
  if (!gemini.enabled() || !items.length) return { text: base, source: 'rules' };
  try {
    const reply = await gemini.generate({
      prompt: ['You help a branch manager plan their next hour. Given this prioritised queue, write 2-3 short sentences: what to do first and why, and which items can wait. Use only the facts. Reply with JSON only: {"plan": "..."}', '', JSON.stringify(items.slice(0, 15).map((i) => ({ rank: i.rank, kind: i.kind, code: i.code, who: i.title, band: i.band, suggested: i.recommendation, waitingDays: i.waitingDays, reasons: i.reasons.slice(0, 3).map((r) => r.text) })))].join('\n')
    });
    const j = JSON.parse(reply.slice(reply.indexOf('{'), reply.lastIndexOf('}') + 1));
    return j.plan ? { text: String(j.plan).slice(0, 800), source: 'gemini' } : { text: base, source: 'rules' };
  } catch {
    return { text: base, source: 'rules' };
  }
}

module.exports = { buildQueue, briefFor, queuePlan, loanItem, loanEligibility };
