// Scheduled jobs (Module 3, Member-4).
//  Daily: refresh every active loan, send due-tomorrow / overdue SMS reminders, score repayment risk.
//  Monthly: email last month's statement to every member who has an email address.
// Each run is stored in JobRun so it happens once per day / month even after a restart. It runs inside
// the server (a 10-minute check), and on Vercel through Vercel Cron calling GET /api/cron/daily.
const JobRun = require('../models/JobRun');
const Loan = require('../models/Loan');
const Instalment = require('../models/Instalment');
const Member = require('../models/Member');
const User = require('../models/User');
const { dueReminders } = require('./reminders');
const { refreshLoan } = require('./loanAccount');
const { scoreLoan, memberStatement } = require('./reports');
const { notify } = require('./sms');
const { sendEmail, emailHtml } = require('./email');
const { statementPdf, kistiRecordPdf } = require('./pdf');
const { issueRecord, verifyUrl, qrPng } = require('./recordStore');
const { fingerprint } = require('./kistiRecord');
const { previousMonth, monthName } = require('./statement');
const { dhakaToday, addDays, dayStart, dayEnd, dhakaDate } = require('./dates');
const { JOBS } = require('../config');

const EVENT = { due_tomorrow: 'instalment_due_tomorrow', overdue_1: 'instalment_overdue_1', overdue_7: 'instalment_overdue_7' };

async function once(job, key, trigger, byName, force, work) {
  if (!force && (await JobRun.exists({ job, key, status: { $in: ['running', 'done'] } }))) return { skipped: true, job, key };
  const run = await JobRun.create({ job, key, trigger, byName });
  try {
    run.result = await work();
    run.status = 'done';
  } catch (err) {
    run.status = 'failed';
    run.error = String(err.stack || err.message).slice(0, 800);
  }
  run.finishedAt = new Date();
  await run.save();
  return run.toObject();
}

async function sendReminders(today) {
  const insts = await Instalment.find({ dueDate: { $gte: dayStart(addDays(today, -13)), $lte: dayEnd(addDays(today, 1)) } }).lean();
  const active = new Set((await Loan.find({ _id: { $in: [...new Set(insts.map((i) => String(i.loan)))] }, status: 'active' }).select('_id').lean()).map((l) => String(l._id)));
  const list = dueReminders(insts.filter((i) => active.has(String(i.loan))), today);
  const sent = { due_tomorrow: 0, overdue_1: 0, overdue_7: 0 };
  const managers = new Map((await User.find({ role: 'manager', status: 'active' }).select('branch phone').lean()).map((u) => [u.branch, u.phone]));
  for (const { instalment: i, kind } of list) {
    const [member, loan] = await Promise.all([Member.findById(i.member).lean(), Loan.findById(i.loan).select('loanCode').lean()]);
    if (!member || !loan) continue;
    const owed = i.amount - (i.paidAmount || 0);
    await notify({ event: EVENT[kind], to: member.phone, recipientName: member.name, member: member._id, memberCode: member.memberCode, branch: member.branch, ref: loan.loanCode + '#' + i.seq, vars: { name: member.name, amount: owed, loanCode: loan.loanCode, date: dhakaDate(i.dueDate), manager: managers.get(member.branch) }, sentBy: 'Kisti reminders', automatic: true });
    await Instalment.updateOne({ _id: i._id }, { $addToSet: { reminders: kind } });
    sent[kind]++;
  }
  return sent;
}

async function runDaily({ today = dhakaToday(), trigger = 'schedule', byName, force = false } = {}) {
  return once('daily', today, trigger, byName, force, async () => {
    const loans = await Loan.find({ status: 'active' });
    let closed = 0;
    for (const l of loans) if ((await refreshLoan(l._id, { today })).closedNow) closed++;
    const reminders = await sendReminders(today);
    const scores = { Low: 0, Medium: 0, High: 0 };
    for (const l of await Loan.find({ status: 'active' }).lean()) scores[(await scoreLoan(l, today)).level]++;
    return { loansChecked: loans.length, loansClosed: closed, reminders, risk: scores };
  });
}

// Emails one member's statement for a month. Returns the email log, or null if they have no email.
async function emailStatement(member, month, to) {
  const { statement, accountNo } = await memberStatement(member, month);
  const pdf = await statementPdf({ statement, member, accountNo });
  return sendEmail({
    kind: 'monthly_statement', to, member, ref: month, subject: 'Your Kisti statement for ' + monthName(month),
    html: emailHtml('Statement for ' + monthName(month), ['Dear ' + member.name + ',', 'Savings: opening ' + statement.savings.opening + ' taka, deposits ' + statement.savings.deposits + ', withdrawals ' + statement.savings.withdrawals + ', closing ' + statement.savings.closing + ' taka.', 'Loan instalments paid this month: ' + statement.loanPayments + ' taka.', 'The full statement is attached. You can download it any time in Kisti.']),
    attachments: [{ filename: 'Kisti-statement-' + member.memberCode + '-' + month + '.pdf', content: pdf }]
  });
}

// Emails a newly signed Kisti Record with the month's statement (used on request; the monthly job sends the statement).
async function emailKistiRecord(member, month, to) {
  const record = await issueRecord(member, 'monthly');
  const url = verifyUrl(record);
  const recordPdf = await kistiRecordPdf({ record, qr: await qrPng(url), url, fingerprint: fingerprint(record.hash) });
  const { statement, accountNo } = await memberStatement(member, month);
  const stmtPdf = await statementPdf({ statement, member, accountNo });
  const s = record.snapshot;
  return sendEmail({
    kind: 'kisti_record', to, member, ref: record.code, subject: 'Your Kisti Record for ' + monthName(month),
    html: emailHtml('Your updated Kisti Record', [
      'Dear ' + member.name + ',',
      'Your signed Kisti Record ' + record.code + ' is attached: savings ' + s.savings.balance + ' taka, still owed ' + s.totals.owed + ' taka' + (s.totals.onTimeRate === null ? '' : ', ' + s.totals.onTimeRate + '% of instalments paid on time') + '.',
      'It is private until you choose to share it in Kisti (sharing lasts 30 days). Your statement for ' + monthName(month) + ' is attached too.'
    ]),
    attachments: [{ filename: 'Kisti-Record-' + record.code + '.pdf', content: recordPdf }, { filename: 'Kisti-statement-' + member.memberCode + '-' + month + '.pdf', content: stmtPdf }]
  });
}

async function runMonthly({ month, trigger = 'schedule', byName, force = false } = {}) {
  const m = month || previousMonth(dhakaToday());
  return once('monthly', m, trigger, byName, force, async () => {
    const users = await User.find({ role: 'member', status: 'active', email: { $exists: true, $ne: null } }).select('email member').lean();
    const out = { month: m, sent: 0, simulated: 0, failed: 0, members: users.length };
    for (const u of users) {
      const member = u.member ? await Member.findById(u.member).lean() : null;
      if (!member) continue;
      const log = await emailStatement(member, m, u.email);
      out[log.status === 'sent' ? 'sent' : log.status === 'failed' ? 'failed' : 'simulated']++;
    }
    return out;
  });
}

// In-process scheduler: checks every 10 minutes (Dhaka time).
let timer = null;
function startScheduler() {
  if (!JOBS.enabled || timer) return;
  const tick = async () => {
    try {
      const now = new Date(Date.now() + 6 * 3600000);
      if (now.getUTCHours() >= JOBS.dailyAtHour) {
        const r = await runDaily({});
        if (!r.skipped) console.log('Daily job done:', JSON.stringify(r.result || r.error));
        const m = await runMonthly({});
        if (!m.skipped) console.log('Monthly statements done:', JSON.stringify(m.result || m.error));
      }
    } catch (err) {
      console.error('Scheduler:', err.message);
    }
  };
  timer = setInterval(tick, 10 * 60 * 1000);
  timer.unref();
  setTimeout(tick, 5000).unref();
}

module.exports = { emailKistiRecord, runDaily, runMonthly, emailStatement, sendReminders, startScheduler };
