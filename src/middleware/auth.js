// JWT login checks and role checks.
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { JWT_SECRET, JWT_EXPIRES_IN } = require('../config');
const { HttpError, asyncHandler } = require('../utils/http');

const signToken = (user) => jwt.sign({ sub: String(user._id), role: user.role }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

async function userFromRequest(req) {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) return null;
  let payload;
  try {
    payload = jwt.verify(h.slice(7), JWT_SECRET);
  } catch {
    throw new HttpError(401, 'Your session has expired. Please log in again.');
  }
  const user = await User.findById(payload.sub).lean();
  if (!user || !user.active || (user.status && user.status !== 'active')) throw new HttpError(401, 'Your account is not active');
  return { id: user._id, name: user.name, phone: user.phone, email: user.email || null, role: user.role, branch: user.branch || null, member: user.member || null };
}

// Must be logged in.
const requireAuth = asyncHandler(async (req, res, next) => {
  const user = await userFromRequest(req);
  if (!user) throw new HttpError(401, 'Please log in first');
  req.user = user;
  next();
});

// Logged in is optional (e.g. admins see inactive products on a public list).
const optionalAuth = asyncHandler(async (req, res, next) => {
  req.user = await userFromRequest(req).catch(() => null);
  next();
});

// Must have one of these roles (use after requireAuth).
const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : next(new HttpError(403, 'This is only for ' + roles.join(' or ') + ' accounts'));

module.exports = { signToken, requireAuth, optionalAuth, requireRole };
