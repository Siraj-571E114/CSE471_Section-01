// Small helpers so every response has the same shape.
class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

// Lets async route handlers pass errors to the error handler.
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const ok = (res, data, status = 200, message) => res.status(status).json({ success: true, ...(message ? { message } : {}), data });

// Reads a positive number from the request body, or throws a 400.
function requireNumber(body, field) {
  const v = Number(body[field]);
  if (body[field] === undefined || body[field] === '' || !Number.isFinite(v) || v <= 0) {
    throw new HttpError(400, '"' + field + '" must be a positive number');
  }
  return v;
}

function requireString(body, field) {
  const v = body[field];
  if (typeof v !== 'string' || !v.trim()) throw new HttpError(400, '"' + field + '" is required');
  return v.trim();
}

module.exports = { HttpError, asyncHandler, ok, requireNumber, requireString };

// Reads a whole number of taka (>= min) from the body, or throws a 400.
function requireInt(body, field, min = 0) {
  const v = Number(body[field]);
  if (body[field] === undefined || body[field] === '' || !Number.isInteger(v) || v < min) {
    throw new HttpError(400, '"' + field + '" must be a whole number' + (min > 0 ? ' of at least ' + min : ''));
  }
  return v;
}

function requireOneOf(body, field, options) {
  const v = body[field];
  if (!options.includes(v)) throw new HttpError(400, '"' + field + '" must be one of: ' + options.join(', '));
  return v;
}

module.exports.requireInt = requireInt;
module.exports.requireOneOf = requireOneOf;
