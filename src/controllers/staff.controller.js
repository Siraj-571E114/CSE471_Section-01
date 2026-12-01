// Head office: staff accounts. Branch managers who sign up online wait here for approval.
const User = require('../models/User');
const { HttpError, asyncHandler, ok } = require('../utils/http');

const view = (u) => ({
  id: u._id, name: u.name, phone: u.phone, email: u.email || null, role: u.role, branch: u.branch || null,
  status: u.status || 'active', active: u.active, lastLoginAt: u.lastLoginAt || null, createdAt: u.createdAt,
  staffRequest: u.staffRequest && u.staffRequest.requestedAt ? u.staffRequest : null
});

// GET /api/staff   (admin)
exports.list = asyncHandler(async (req, res) => {
  const users = await User.find({ role: { $in: ['manager', 'admin'] } }).sort('-createdAt').lean();
  const pending = users.filter((u) => u.status === 'pending').map(view);
  const staff = users.filter((u) => (u.status || 'active') === 'active').map(view);
  const rejected = users.filter((u) => u.status === 'rejected').map(view);
  ok(res, { pending, staff, rejected });
});

// PATCH /api/staff/:id/decision   { "decision": "approve" | "reject", "reason": "..." }   (admin)
exports.decide = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user || user.role === 'member') throw new HttpError(404, 'Staff request not found');
  if (user.status !== 'pending') throw new HttpError(409, 'This request was already ' + (user.status === 'active' ? 'approved' : 'rejected'));
  const decision = req.body.decision;
  const reason = String(req.body.reason || '').trim();
  if (!['approve', 'reject'].includes(decision)) throw new HttpError(400, '"decision" must be approve or reject');
  if (decision === 'reject' && reason.length < 10) throw new HttpError(400, 'Give a clear reason (at least 10 characters)');

  user.status = decision === 'approve' ? 'active' : 'rejected';
  user.staffRequest = { ...(user.staffRequest ? (user.staffRequest.toObject ? user.staffRequest.toObject() : user.staffRequest) : {}), decidedAt: new Date(), decidedBy: req.user.name, reason: reason || undefined };
  await user.save();
  ok(res, view(user.toObject ? user.toObject() : user), 200,
    decision === 'approve' ? user.name + ' can now log in as manager of ' + user.branch : 'Request rejected. ' + user.name + ' will see your reason when trying to log in.');
});
