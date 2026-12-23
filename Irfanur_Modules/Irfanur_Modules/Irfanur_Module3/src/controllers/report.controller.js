// Module 3, Member-4: repayment-risk list (high risk and overdue first), branch summary export (PDF/Excel),
// monthly statements (view, download, email), scheduled jobs and the email log.
const ExcelJS = require('exceljs');
const Member = require('../models/Member');
const User = require('../models/User');
const JobRun = require('../models/JobRun');
const EmailLog = require('../models/EmailLog');
const { riskList, branchSummaryData, memberStatement } = require('../services/reports');
const { runDaily, runMonthly, emailStatement } = require('../services/jobs');
const { statementPdf, branchReportPdf } = require('../services/pdf');
const { isMonth, previousMonth } = require('../services/statement');
const { MODEL } = require('../services/risk');
const { overdueList, VISIT_AFTER_DAYS } = require('../services/reminders');
const email = require('../services/email');
const { dhakaToday, isIsoDate } = require('../services/dates');
const { BRANCHES, JOBS } = require('../config');
const { HttpError, asyncHandler, ok } = require('../utils/http');

const branchOf = (req) => (req.user.role === 'manager' ? req.user.branch : BRANCHES.includes(req.query.branch) ? req.query.branch : null);

// GET /api/risk/loans?level=High   (manager: own branch, admin: all or ?branch=)
exports.riskLoans = asyncHandler(async (req, res) => {
  let rows = await riskList(branchOf(req));
  const overdue = overdueList(rows);
  const counts = { High: 0, Medium: 0, Low: 0, overdue: overdue.length, visit: overdue.filter((r) => r.needsVisit).length };
  for (const r of rows) counts[r.riskLevel]++;
  if (req.query.level) rows = rows.filter((r) => r.riskLevel === req.query.level);
  const last = await JobRun.findOne({ job: 'daily', status: 'done' }).sort('-finishedAt').lean();
  ok(res, { date: dhakaToday(), visitAfterDays: VISIT_AFTER_DAYS, counts, overdue, loans: rows, model: { kind: 'Logistic regression (scikit-learn)', data: MODEL.data, testAuc: MODEL.testAuc, thresholds: MODEL.thresholds, features: MODEL.features.map((f) => ({ name: f.name, meaning: f.meaning, weight: Math.round(f.weight * 1000) / 1000 })) }, lastScoredAt: last ? last.finishedAt : null });
});

// GET /api/reports/branch-summary?from=2026-11-01&to=2026-11-30&format=json|pdf|xlsx   (manager, admin)
exports.branchSummary = asyncHandler(async (req, res) => {
  const today = dhakaToday();
  const from = isIsoDate(req.query.from) ? req.query.from : today.slice(0, 8) + '01';
  const to = isIsoDate(req.query.to) ? req.query.to : today;
  if (from > to) throw new HttpError(400, '"from" must be on or before "to"');
  const branch = branchOf(req);
  const summary = await branchSummaryData(branch, from, to);
  const allRows = await riskList(branch);
  const risky = allRows.filter((r) => r.overdueCount || r.riskLevel !== 'Low');
  const overdue = overdueList(allRows);
  const name = 'Kisti-' + (branch || 'all-branches') + '-' + from + '-to-' + to;
  if (req.query.format === 'pdf') {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="' + name + '.pdf"');
    return res.send(await branchReportPdf({ branch, summary, risky, overdue, today }));
  }
  if (req.query.format === 'xlsx') {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Kisti';
    const s = wb.addWorksheet('Summary');
    s.columns = [{ header: 'Item', key: 'k', width: 34 }, { header: 'Value', key: 'v', width: 22 }];
    [
      ['Branch', branch || 'All branches'], ['From', from], ['To', to], ['Loans disbursed (count)', summary.disbursed.count], ['Loans disbursed (taka)', summary.disbursed.amount],
      ['Active loans', summary.activeLoans], ['Outstanding balance (taka)', summary.outstanding], ['Overdue amount (taka)', summary.overdue], ['Portfolio at risk (%)', summary.parPercent],
      ['Instalments collected (taka)', summary.collections.instalments], ['  of which cash', summary.collections.instalmentsCash], ['  of which online', summary.collections.instalmentsOnline],
      ['Savings deposited (taka)', summary.collections.savingsDeposits], ['Savings withdrawn (taka)', summary.collections.savingsWithdrawals],
      ['Members overdue today (' + today + ')', overdue.length], ['  of which to visit (' + VISIT_AFTER_DAYS + '+ days late)', overdue.filter((o) => o.needsVisit).length]
    ].forEach(([k, v]) => s.addRow({ k, v }));
    s.getRow(1).font = { bold: true };
    const r = wb.addWorksheet('Risk and overdue');
    r.columns = [
      { header: 'Member', key: 'memberName', width: 22 }, { header: 'Code', key: 'memberCode', width: 10 }, { header: 'Phone', key: 'phone', width: 14 }, { header: 'Loan', key: 'loanCode', width: 10 },
      { header: 'Risk', key: 'riskLevel', width: 9 }, { header: 'Score %', key: 'riskScore', width: 9 }, { header: 'Overdue instalments', key: 'overdueCount', width: 12 }, { header: 'Overdue taka', key: 'overdueAmount', width: 12 },
      { header: 'Outstanding taka', key: 'outstanding', width: 14 }, { header: 'Top reason', key: 'reason', width: 40 }
    ];
    risky.forEach((row) => r.addRow(row));
    r.getRow(1).font = { bold: true };
    const o = wb.addWorksheet('Overdue today');
    o.columns = [
      { header: 'Follow-up', key: 'followUp', width: 11 }, { header: 'Days late', key: 'oldestOverdueDays', width: 10 }, { header: 'Member', key: 'memberName', width: 22 }, { header: 'Code', key: 'memberCode', width: 10 },
      { header: 'Phone', key: 'phone', width: 14 }, { header: 'Samity', key: 'samity', width: 16 }, { header: 'Loan', key: 'loanCode', width: 10 }, { header: 'Overdue instalments', key: 'overdueCount', width: 12 },
      { header: 'Overdue taka', key: 'overdueAmount', width: 12 }, { header: 'Outstanding taka', key: 'outstanding', width: 14 }
    ];
    overdue.forEach((row) => { const added = o.addRow(row); if (row.needsVisit) added.font = { bold: true, color: { argb: 'FFB91C1C' } }; });
    o.getRow(1).font = { bold: true };
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="' + name + '.xlsx"');
    return res.send(Buffer.from(await wb.xlsx.writeBuffer()));
  }
  ok(res, { branch: branch || 'All branches', date: today, summary, risky, overdue });
});

// ---------- Statements ----------
async function statementTarget(req) {
  if (req.params.memberCode) {
    const m = await Member.findOne({ memberCode: String(req.params.memberCode).toUpperCase() }).lean();
    if (!m || (req.user.role === 'manager' && m.branch !== req.user.branch)) throw new HttpError(404, 'Member ' + req.params.memberCode + ' not found');
    return m;
  }
  const m = await Member.findById(req.user.member).lean();
  if (!m) throw new HttpError(404, 'Member record not found');
  return m;
}
const monthOf = (req) => {
  const m = req.query.month || previousMonth(dhakaToday());
  if (!isMonth(m)) throw new HttpError(400, '"month" must look like 2026-11');
  if (m > dhakaToday().slice(0, 7)) throw new HttpError(400, 'That month has not started yet');
  return m;
};

// GET /api/statements/mine?month=2026-11&format=pdf   and   GET /api/statements/member/:memberCode?month=   (staff)
exports.statement = asyncHandler(async (req, res) => {
  const member = await statementTarget(req);
  const month = monthOf(req);
  const { statement, accountNo } = await memberStatement(member, month);
  if (req.query.format === 'pdf') {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', (req.query.download === '1' ? 'attachment' : 'inline') + '; filename="Kisti-statement-' + member.memberCode + '-' + month + '.pdf"');
    return res.send(await statementPdf({ statement, member, accountNo }));
  }
  ok(res, { member: { memberCode: member.memberCode, name: member.name, branch: member.branch, samity: member.samity }, accountNo, statement });
});

// POST /api/statements/mine/email?month=2026-11   (member) sends it to the email on their account
exports.emailMine = asyncHandler(async (req, res) => {
  if (!req.user.email) throw new HttpError(400, 'Your account has no email address yet. Ask your branch to add one.');
  const member = await statementTarget(req);
  const month = monthOf(req);
  const log = await emailStatement(member, month, req.user.email);
  ok(res, { to: req.user.email, status: log.status, month }, 200, log.status === 'failed' ? 'Email failed: ' + log.error : 'Statement ' + (log.status === 'simulated' ? 'logged (email is in test mode)' : 'sent') + ' to ' + req.user.email);
});

// ---------- Jobs ----------
// GET /api/jobs   (admin) recent runs and settings
exports.jobs = asyncHandler(async (req, res) => {
  const runs = await JobRun.find().sort('-startedAt').limit(30).lean();
  ok(res, { schedule: { enabled: JOBS.enabled, dailyAtHour: JOBS.dailyAtHour, timezone: 'Asia/Dhaka' }, email: email.providerName(), runs });
});

// POST /api/jobs/daily/run  |  POST /api/jobs/monthly/run { "month": "2026-11" }   (manager, admin) runs now
exports.runJob = asyncHandler(async (req, res) => {
  const opts = { trigger: 'manual', byName: req.user.name, force: true };
  const run = req.params.job === 'daily' ? await runDaily(opts) : req.params.job === 'monthly' && req.user.role === 'admin' ? await runMonthly({ ...opts, month: req.body.month }) : null;
  if (!run) throw new HttpError(req.params.job === 'monthly' ? 403 : 404, req.params.job === 'monthly' ? 'Only head office sends the monthly statements' : 'Unknown job');
  ok(res, run, 200, run.status === 'done' ? 'Done' : 'Failed: ' + run.error);
});

// GET /api/cron/daily   (Vercel Cron, header "Authorization: Bearer <CRON_SECRET>")
exports.cron = asyncHandler(async (req, res) => {
  if (!JOBS.cronSecret || req.headers.authorization !== 'Bearer ' + JOBS.cronSecret) throw new HttpError(401, 'Not allowed');
  const daily = await runDaily({ trigger: 'cron' });
  const monthly = await runMonthly({ trigger: 'cron' });
  ok(res, { daily, monthly });
});

// GET /api/emails   (admin) every email sent, with its status
exports.emails = asyncHandler(async (req, res) => {
  const logs = await EmailLog.find().sort('-createdAt').limit(200).lean();
  const withEmail = await User.countDocuments({ role: 'member', email: { $exists: true, $ne: null } });
  ok(res, { provider: email.providerName(), membersWithEmail: withEmail, logs });
});

