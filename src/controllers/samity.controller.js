// Feature: Samities and collection sheet (Module 1, Member-3).
const Samity = require('../models/Samity');
const Member = require('../models/Member');
const Instalment = require('../models/Instalment');
const LedgerEntry = require('../models/LedgerEntry');
const CollectionSheet = require('../models/CollectionSheet');
const { nextCode } = require('../models/Counter');
const { WEEKDAYS } = require('../config');
const { dhakaToday, isIsoDate, weekdayOf, lastMeetingDate, nextMeetingDate, noonOf } = require('../services/dates');
const { dueSummary, allocatePayment } = require('../services/collection');
const { markPaid, refreshLoan } = require('../services/loanAccount');
const { notify } = require('../services/sms');
const { HttpError, asyncHandler, ok, requireString } = require('../utils/http');

const activeMembers = (s) => s.members.filter((m) => !m.leftAt);

async function findSamity(user, id) {
  const filter = /^S-\d+$/i.test(id) ? { code: id.toUpperCase() } : { _id: id.match(/^[a-f0-9]{24}$/i) ? id : null };
  const s = await Samity.findOne(filter).populate('manager', 'name phone').populate('members.member', 'memberCode name phone savingsBalance expectedWeeklySavings membershipStatus');
  if (!s || (user.role === 'manager' && s.branch !== user.branch)) throw new HttpError(404, 'Samity not found');
  return s;
}

const summary = (s, today = dhakaToday()) => ({
  id: s._id, code: s.code, name: s.name, area: s.area, branch: s.branch, meetingDay: s.meetingDay,
  manager: s.manager && s.manager.name ? { name: s.manager.name, phone: s.manager.phone } : undefined,
  memberCount: activeMembers(s).length,
  lastMeeting: lastMeetingDate(s.meetingDay, today), nextMeeting: nextMeetingDate(s.meetingDay, today)
});

function readSamity(body) {
  const name = requireString(body, 'name');
  const area = requireString(body, 'area');
  const meetingDay = body.meetingDay;
  if (name.length < 3) throw new HttpError(400, 'Samity name needs at least 3 characters');
  if (!WEEKDAYS.includes(meetingDay)) throw new HttpError(400, 'Meeting day must be a day of the week, e.g. Saturday');
  return { name, area, meetingDay };
}

// GET /api/samities   (manager: own branch, admin: all)
exports.list = asyncHandler(async (req, res) => {
  const filter = req.user.role === 'manager' ? { branch: req.user.branch } : {};
  const list = await Samity.find(filter).populate('manager', 'name phone').sort('name');
  ok(res, list.map((s) => summary(s)));
});

// POST /api/samities   { name, area, meetingDay }   (manager)
exports.create = asyncHandler(async (req, res) => {
  const fields = readSamity(req.body);
  if (await Samity.exists({ branch: req.user.branch, name: fields.name })) throw new HttpError(409, 'Your branch already has a samity called ' + fields.name);
  const s = await Samity.create({ code: await nextCode('samity'), ...fields, branch: req.user.branch, manager: req.user.id, members: [] });
  ok(res, summary(s), 201, 'Samity ' + s.name + ' created');
});

// GET /api/samities/:id   (id = S-01 or the database id)
exports.getOne = asyncHandler(async (req, res) => {
  const s = await findSamity(req.user, req.params.id);
  ok(res, {
    ...summary(s),
    members: activeMembers(s).map((m) => ({ memberCode: m.member.memberCode, name: m.member.name, phone: m.member.phone, savingsBalance: m.member.savingsBalance, expectedWeeklySavings: m.member.expectedWeeklySavings, joinedAt: m.joinedAt })),
    formerMembers: s.members.filter((m) => m.leftAt).map((m) => ({ memberCode: m.member.memberCode, name: m.member.name, leftAt: m.leftAt }))
  });
});

// PUT /api/samities/:id   (manager)
exports.update = asyncHandler(async (req, res) => {
  const s = await findSamity(req.user, req.params.id);
  const fields = readSamity({ ...summary(s), ...req.body });
  if (fields.name !== s.name && (await Samity.exists({ branch: s.branch, name: fields.name }))) throw new HttpError(409, 'Your branch already has a samity called ' + fields.name);
  const renamed = fields.name !== s.name;
  Object.assign(s, fields);
  await s.save();
  if (renamed) await Member.updateMany({ _id: { $in: activeMembers(s).map((m) => m.member._id) } }, { samity: s.name });
  ok(res, summary(s), 200, 'Samity updated');
});

// GET /api/samities/available-members   (manager: approved members in the branch who are in no samity)
exports.availableMembers = asyncHandler(async (req, res) => {
  const taken = await Samity.find({ branch: req.user.branch }).select('members').lean();
  const busy = new Set(taken.flatMap((s) => s.members.filter((m) => !m.leftAt).map((m) => String(m.member))));
  const members = await Member.find({ branch: req.user.branch, membershipStatus: 'approved' }).select('memberCode name phone').sort('name').lean();
  ok(res, members.filter((m) => !busy.has(String(m._id))));
});

// POST /api/samities/:id/members   { "memberCode": "M-1005" }   (manager)
exports.addMember = asyncHandler(async (req, res) => {
  const s = await findSamity(req.user, req.params.id);
  const member = await Member.findOne({ memberCode: requireString(req.body, 'memberCode') });
  if (!member) throw new HttpError(404, 'Member not found');
  if (member.membershipStatus !== 'approved') throw new HttpError(409, 'Only approved members can join a samity');
  if (member.branch !== s.branch) throw new HttpError(409, member.name + ' belongs to the ' + member.branch + ' branch');
  const other = await Samity.findOne({ members: { $elemMatch: { member: member._id, leftAt: null } } }).select('name');
  if (other) throw new HttpError(409, member.name + ' is already in ' + other.name + '. Remove them there first.');
  s.members.push({ member: member._id, joinedAt: new Date() });
  await s.save();
  member.samity = s.name;
  await member.save();
  ok(res, { memberCode: member.memberCode, name: member.name, samity: s.name }, 201, member.name + ' added to ' + s.name);
});

// DELETE /api/samities/:id/members/:memberCode   (manager; history is kept with a leftAt date)
exports.removeMember = asyncHandler(async (req, res) => {
  const s = await findSamity(req.user, req.params.id);
  const row = activeMembers(s).find((m) => m.member.memberCode === req.params.memberCode);
  if (!row) throw new HttpError(404, 'This member is not in ' + s.name);
  row.leftAt = new Date();
  await s.save();
  await Member.updateOne({ _id: row.member._id }, { samity: '' });
  ok(res, { memberCode: req.params.memberCode }, 200, row.member.name + ' removed from ' + s.name);
});

// GET /api/samities/mine   (member: their samity, meeting day and manager)
exports.mine = asyncHandler(async (req, res) => {
  const s = await Samity.findOne({ members: { $elemMatch: { member: req.user.member, leftAt: null } } }).populate('manager', 'name phone');
  if (!s) return ok(res, null, 200, 'You are not in a samity yet. Your branch manager will add you.');
  ok(res, summary(s));
});

// Builds the sheet rows for one meeting date.
async function buildSheet(s, date) {
  const rows = [];
  for (const m of activeMembers(s)) {
    const insts = await Instalment.find({ member: m.member._id }).lean();
    const due = dueSummary(insts, date);
    rows.push({
      memberCode: m.member.memberCode, name: m.member.name, savingsBalance: m.member.savingsBalance,
      expectedSavings: m.member.expectedWeeklySavings, instalmentDueNow: due.dueNow, instalmentOverdue: due.overdue, instalmentDue: due.total
    });
  }
  return rows;
}

// GET /api/samities/:id/collection-sheet?date=YYYY-MM-DD   (manager; default = most recent meeting day)
exports.collectionSheet = asyncHandler(async (req, res) => {
  const s = await findSamity(req.user, req.params.id);
  const date = req.query.date || lastMeetingDate(s.meetingDay);
  if (!isIsoDate(date)) throw new HttpError(400, 'Date must look like 2026-11-14');
  const recorded = await CollectionSheet.findOne({ samity: s._id, date }).populate('entries.member', 'memberCode name').lean();
  const rows = await buildSheet(s, date);
  const totals = rows.reduce((t, r) => ({ expectedSavings: t.expectedSavings + r.expectedSavings, expectedInstalments: t.expectedInstalments + r.instalmentDue }), { expectedSavings: 0, expectedInstalments: 0 });
  ok(res, {
    samity: summary(s), date, weekday: weekdayOf(date), isMeetingDay: weekdayOf(date) === s.meetingDay, isFuture: date > dhakaToday(),
    locked: Boolean(recorded), rows, totals,
    recorded: recorded ? { recordedByName: recorded.recordedByName, at: recorded.createdAt, totals: recorded.totals, entries: recorded.entries.map((e) => ({ memberCode: e.member.memberCode, name: e.member.name, savings: e.savings, instalment: e.instalment, absent: e.absent })) } : null
  });
});

// POST /api/samities/:id/collections
// { "date": "2026-11-14", "entries": [ { "memberCode": "M-1001", "savings": 500, "instalment": 0, "absent": false } ] }   (manager)
exports.recordCollections = asyncHandler(async (req, res) => {
  const s = await findSamity(req.user, req.params.id);
  const date = req.body.date;
  if (!isIsoDate(date)) throw new HttpError(400, 'Date must look like 2026-11-14');
  if (date > dhakaToday()) throw new HttpError(400, 'You cannot record a meeting that has not happened yet');
  if (weekdayOf(date) !== s.meetingDay) throw new HttpError(400, s.name + ' meets on ' + s.meetingDay + ', but ' + date + ' is a ' + weekdayOf(date));
  if (await CollectionSheet.exists({ samity: s._id, date })) throw new HttpError(409, 'This meeting is already recorded and locked. Fix mistakes with a reversal.');

  const byCode = new Map(activeMembers(s).map((m) => [m.member.memberCode, m.member]));
  const input = Array.isArray(req.body.entries) ? req.body.entries : [];
  if (!input.length) throw new HttpError(400, 'Send one entry per member present');

  // 1) Validate everything before writing anything.
  const plan = [];
  const seen = new Set();
  for (const e of input) {
    const member = byCode.get(e.memberCode);
    if (!member) throw new HttpError(400, e.memberCode + ' is not a member of ' + s.name);
    if (seen.has(e.memberCode)) throw new HttpError(400, e.memberCode + ' appears twice');
    seen.add(e.memberCode);
    const savings = Number(e.savings || 0);
    const instalment = Number(e.instalment || 0);
    if (!Number.isInteger(savings) || savings < 0 || !Number.isInteger(instalment) || instalment < 0) throw new HttpError(400, 'Amounts for ' + member.name + ' must be whole taka');
    let allocations = [];
    if (instalment > 0) {
      const insts = await Instalment.find({ member: member._id }).lean();
      allocations = allocatePayment(insts, instalment);
      if (!allocations) throw new HttpError(400, member.name + ' does not owe ' + instalment + ' taka in instalments');
    }
    plan.push({ member, savings, instalment, allocations, absent: Boolean(e.absent) && !savings && !instalment });
  }

  // 2) Write the locked sheet, then the append-only ledger entries.
  const rows = await buildSheet(s, date);
  const sheet = await CollectionSheet.create({
    samity: s._id, date, recordedBy: req.user.id, recordedByName: req.user.name,
    totals: {
      expectedSavings: rows.reduce((t, r) => t + r.expectedSavings, 0), expectedInstalments: rows.reduce((t, r) => t + r.instalmentDue, 0),
      savings: plan.reduce((t, p) => t + p.savings, 0), instalments: plan.reduce((t, p) => t + p.instalment, 0)
    },
    entries: plan.map((p) => ({ member: p.member._id, savings: p.savings, instalment: p.instalment, absent: p.absent }))
  });
  const receipts = [];
  for (const p of plan) {
    const common = { member: p.member._id, branch: s.branch, samity: s._id, sheet: sheet._id, recordedBy: req.user.id, recordedByName: req.user.name };
    if (p.savings) {
      const entry = await LedgerEntry.create({ ...common, entryNo: await nextCode('receipt'), type: 'savings_deposit', amount: p.savings, note: s.name + ' meeting ' + date });
      await Member.updateOne({ _id: p.member._id }, { $inc: { savingsBalance: p.savings } });
      receipts.push({ memberCode: p.member.memberCode, entryNo: entry.entryNo, type: entry.type, amount: entry.amount });
    }
    if (p.instalment) {
      const entry = await LedgerEntry.create({ ...common, entryNo: await nextCode('receipt'), type: 'instalment_payment', amount: p.instalment, allocations: p.allocations, note: s.name + ' meeting ' + date });
      // Module 3 (Member-3): mark the instalments paid (with the date, for the on-time record) and refresh the loan
      await markPaid(p.allocations, { entryNo: entry.entryNo, at: noonOf(date), channel: 'cash' });
      receipts.push({ memberCode: p.member.memberCode, entryNo: entry.entryNo, type: entry.type, amount: entry.amount });
    }
  }
  // Module 3 (Member-3): refresh each loan paid today (this may close it), then SMS a receipt to every member who paid
  const loanIds = new Set();
  for (const p of plan) for (const a of p.allocations) {
    const inst = await Instalment.findById(a.instalment).select('loan').lean();
    if (inst) loanIds.add(String(inst.loan));
  }
  const outstanding = {};
  for (const id of loanIds) {
    const r = await refreshLoan(id, { byName: req.user.name });
    if (r && r.loan) outstanding[String(r.loan.member)] = { loanCode: r.loan.loanCode, left: r.stats ? r.stats.outstanding : 0 };
  }
  for (const p of plan) {
    for (const rc of receipts.filter((r) => r.memberCode === p.member.memberCode)) {
      const fresh = rc.type === 'savings_deposit' ? await Member.findById(p.member._id).select('savingsBalance').lean() : null;
      const loanInfo = outstanding[String(p.member._id)] || { loanCode: '-', left: 0 };
      await notify(rc.type === 'savings_deposit'
        ? { event: 'savings_receipt', to: p.member.phone, recipientName: p.member.name, member: p.member._id, memberCode: p.member.memberCode, branch: s.branch, ref: rc.entryNo, vars: { amount: rc.amount, receiptNo: rc.entryNo, balance: fresh.savingsBalance }, sentBy: req.user.name }
        : { event: 'payment_receipt', to: p.member.phone, recipientName: p.member.name, member: p.member._id, memberCode: p.member.memberCode, branch: s.branch, ref: rc.entryNo, vars: { amount: rc.amount, loanCode: loanInfo.loanCode, channel: 'cash', receiptNo: rc.entryNo, outstanding: loanInfo.left }, sentBy: req.user.name });
    }
  }
  ok(res, { sheetId: sheet._id, date, totals: sheet.totals, receipts }, 201, 'Meeting recorded and locked: ' + receipts.length + ' receipts');
});
