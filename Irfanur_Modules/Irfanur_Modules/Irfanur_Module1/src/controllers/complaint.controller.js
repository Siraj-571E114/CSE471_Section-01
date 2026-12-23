// Feature: Complaints and flag a wrong entry (Module 1, Member-4).
const Complaint = require('../models/Complaint');
const LedgerEntry = require('../models/LedgerEntry');
const Member = require('../models/Member');
const { nextCode } = require('../models/Counter');
const { notify } = require('../services/sms');

// Module 2 (Member-4): tell the member by SMS when staff answer or resolve their complaint.
const smsMember = (c, event, vars, sentBy) => notify({
  event, to: c.member.phone, recipientName: c.member.name, member: c.member._id, memberCode: c.member.memberCode,
  branch: c.branch, ref: c.ticketNo, vars: { ticketNo: c.ticketNo, ...vars }, sentBy
});
const { routeComplaint, canAccessComplaint, canHandleComplaint, canMoveTo } = require('../services/routing');
const { HttpError, asyncHandler, ok, requireString } = require('../utils/http');

const LABEL = { loan: 'Loan', payment: 'Payment', staff: 'Staff behaviour', other: 'Other' };
const TYPE_LABEL = { savings_deposit: 'savings deposit', instalment_payment: 'instalment payment', reversal: 'reversal' };

const summary = (c) => ({
  ticketNo: c.ticketNo, category: c.category, categoryLabel: LABEL[c.category], subject: c.subject, status: c.status,
  assignedTo: c.assignedTo, branch: c.branch, flaggedEntry: c.ledgerEntry && c.ledgerEntry.entryNo ? c.ledgerEntry.entryNo : null,
  member: c.member && c.member.memberCode ? { memberCode: c.member.memberCode, name: c.member.name } : undefined,
  lastMessage: c.messages.length ? c.messages[c.messages.length - 1] : null, messageCount: c.messages.filter((m) => m.kind !== 'status').length,
  createdAt: c.createdAt, updatedAt: c.updatedAt
});

async function loadMember(user) {
  const member = await Member.findById(user.member);
  if (!member) throw new HttpError(404, 'Member record not found');
  return member;
}

async function findComplaint(user, ticketNo) {
  const c = await Complaint.findOne({ ticketNo }).populate('member', 'memberCode name phone').populate('ledgerEntry', 'entryNo type amount createdAt disputed recordedByName');
  if (!c || !canAccessComplaint(user, c)) throw new HttpError(404, 'Complaint ' + ticketNo + ' not found');
  return c;
}

// POST /api/complaints   { "category": "loan", "subject": "...", "message": "..." }   (member)
exports.create = asyncHandler(async (req, res) => {
  const member = await loadMember(req.user);
  const category = req.body.category;
  if (!Complaint.CATEGORIES.includes(category)) throw new HttpError(400, 'Category must be loan, payment, staff or other');
  const subject = requireString(req.body, 'subject');
  const message = requireString(req.body, 'message');
  if (subject.length < 5) throw new HttpError(400, 'Subject needs at least 5 characters');
  if (message.length < 10) throw new HttpError(400, 'Describe the problem in at least 10 characters');
  const assignedTo = routeComplaint({ category });
  const c = await Complaint.create({
    ticketNo: await nextCode('complaint'), member: member._id, branch: member.branch, category, subject, assignedTo,
    messages: [
      { kind: 'message', authorRole: 'member', authorName: member.name, author: req.user.id, text: message },
      { kind: 'status', authorRole: 'system', text: assignedTo === 'admin' ? 'Sent to head office (staff complaints never go to your branch)' : 'Sent to your branch manager' }
    ]
  });
  ok(res, summary(c), 201, 'Complaint ' + c.ticketNo + ' submitted');
});

// POST /api/ledger/:entryNo/flag   { "reason": "I paid 3,310 but it shows 2,310" }   (member)
exports.flagEntry = asyncHandler(async (req, res) => {
  const member = await loadMember(req.user);
  const reason = String(req.body.reason || '').trim();
  if (reason.length < 10) throw new HttpError(400, 'Tell head office what is wrong (at least 10 characters)');
  const entry = await LedgerEntry.findOne({ entryNo: req.params.entryNo, member: member._id });
  if (!entry) throw new HttpError(404, 'Entry not found in your history');
  if (entry.disputed) throw new HttpError(409, 'This entry is already being checked by head office');
  const c = await Complaint.create({
    ticketNo: await nextCode('complaint'), member: member._id, branch: member.branch, category: 'payment',
    subject: 'Wrong entry ' + entry.entryNo + ': ' + entry.amount + ' taka ' + TYPE_LABEL[entry.type],
    assignedTo: routeComplaint({ category: 'payment', flaggedEntry: true }), ledgerEntry: entry._id,
    messages: [
      { kind: 'message', authorRole: 'member', authorName: member.name, author: req.user.id, text: reason },
      { kind: 'status', authorRole: 'system', text: 'Entry ' + entry.entryNo + ' marked as disputed and sent straight to head office' }
    ]
  });
  entry.disputed = true;
  entry.dispute = c._id;
  await entry.save();
  ok(res, { ticketNo: c.ticketNo, entryNo: entry.entryNo, disputed: true }, 201, 'Entry flagged. Head office has complaint ' + c.ticketNo + '.');
});

// GET /api/complaints?status=Open&category=staff&assignedTo=admin
// member: own · manager: own branch, manager-handled only · admin: all (default = assigned to admin)
exports.list = asyncHandler(async (req, res) => {
  const u = req.user;
  const filter = {};
  if (u.role === 'member') filter.member = u.member;
  if (u.role === 'manager') Object.assign(filter, { branch: u.branch, assignedTo: 'manager' });
  if (u.role === 'admin' && req.query.assignedTo !== 'all') filter.assignedTo = req.query.assignedTo === 'manager' ? 'manager' : 'admin';
  if (req.query.status) filter.status = req.query.status;
  if (req.query.category) filter.category = req.query.category;
  const list = await Complaint.find(filter).populate('member', 'memberCode name').populate('ledgerEntry', 'entryNo').sort('-updatedAt').limit(200);
  const counts = { Open: 0, 'In Progress': 0, Resolved: 0 };
  for (const c of list) counts[c.status]++;
  ok(res, { counts, complaints: list.map(summary) });
});

// GET /api/complaints/:ticketNo
exports.getOne = asyncHandler(async (req, res) => {
  const c = await findComplaint(req.user, req.params.ticketNo);
  ok(res, {
    ...summary(c), messages: c.messages, resolution: c.resolution && c.resolution.at ? c.resolution : null,
    member: { memberCode: c.member.memberCode, name: c.member.name, ...(req.user.role !== 'member' ? { phone: c.member.phone } : {}) },
    entry: c.ledgerEntry ? { entryNo: c.ledgerEntry.entryNo, type: c.ledgerEntry.type, amount: c.ledgerEntry.amount, at: c.ledgerEntry.createdAt, disputed: c.ledgerEntry.disputed, recordedByName: c.ledgerEntry.recordedByName } : null,
    canReply: c.status !== 'Resolved' && (req.user.role === 'member' || canHandleComplaint(req.user, c)),
    canChangeStatus: c.status !== 'Resolved' && canHandleComplaint(req.user, c)
  });
});

// POST /api/complaints/:ticketNo/messages   { "text": "..." }
exports.reply = asyncHandler(async (req, res) => {
  const c = await findComplaint(req.user, req.params.ticketNo);
  const text = requireString(req.body, 'text');
  if (c.status === 'Resolved') throw new HttpError(409, 'This complaint is resolved. Open a new one if the problem continues.');
  const staff = req.user.role !== 'member';
  if (staff && !canHandleComplaint(req.user, c)) throw new HttpError(403, 'Only the team handling this complaint can reply');
  c.messages.push({ kind: 'message', authorRole: req.user.role, authorName: req.user.name, author: req.user.id, text });
  if (staff && c.status === 'Open') {
    c.status = 'In Progress';
    c.messages.push({ kind: 'status', authorRole: 'system', text: 'Status changed to In Progress' });
  }
  await c.save();
  const sms = staff ? await smsMember(c, 'complaint_answered', { reply: text }, req.user.name) : null;
  ok(res, { ticketNo: c.ticketNo, status: c.status, messages: c.messages, sms: sms ? { status: sms.status, to: sms.to } : null }, 201, staff && sms ? 'Reply sent. ' + c.member.name + ' gets an SMS.' : 'Reply sent');
});

// PATCH /api/complaints/:ticketNo/status   { "status": "Resolved", "note": "..." }   (the assigned team only)
exports.setStatus = asyncHandler(async (req, res) => {
  const c = await findComplaint(req.user, req.params.ticketNo);
  if (!canHandleComplaint(req.user, c)) throw new HttpError(403, 'Only the team handling this complaint can change its status');
  const to = req.body.status;
  if (!canMoveTo(c.status, to)) throw new HttpError(409, 'Cannot move a complaint from ' + c.status + ' to ' + to);
  const note = String(req.body.note || '').trim();
  if (to === 'Resolved' && note.length < 10) throw new HttpError(400, 'Explain how it was resolved (at least 10 characters)');
  c.status = to;
  c.messages.push({ kind: 'status', authorRole: req.user.role, authorName: req.user.name, author: req.user.id, text: 'Status changed to ' + to + (note ? ': ' + note : '') });
  if (to === 'Resolved') {
    c.resolution = { note, byName: req.user.name, at: new Date() };
    if (c.ledgerEntry) await LedgerEntry.updateOne({ _id: c.ledgerEntry._id }, { disputed: false });
  }
  await c.save();
  const sms = to === 'Resolved' ? await smsMember(c, 'complaint_resolved', { note }, req.user.name) : null;
  ok(res, { ticketNo: c.ticketNo, status: c.status, sms: sms ? { status: sms.status, to: sms.to } : null }, 200, 'Complaint ' + c.ticketNo + ' is now ' + to + (sms ? '. The member gets an SMS.' : ''));
});
