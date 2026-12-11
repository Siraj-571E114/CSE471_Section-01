// The manager's AI-prioritised queue (Module 3, faculty suggestion): every loan application, membership
// application and savings withdrawal waiting for a decision, ranked with reasons and a suggested decision.
const { buildQueue, briefFor, queuePlan } = require('../services/queue');
const gemini = require('../services/gemini');
const { HttpError, asyncHandler, ok } = require('../utils/http');

const KINDS = ['all', 'loan', 'membership', 'withdrawal'];

// GET /api/triage/queue?kind=all&plan=true   (manager: own branch, admin: all)
exports.queue = asyncHandler(async (req, res) => {
  const kind = req.query.kind || 'all';
  if (!KINDS.includes(kind)) throw new HttpError(400, '"kind" must be one of ' + KINDS.join(', '));
  const items = await buildQueue(req.user, kind);
  const counts = { all: items.length, loan: 0, membership: 0, withdrawal: 0, Urgent: 0, High: 0, Normal: 0, Low: 0 };
  for (const i of items) { counts[i.kind]++; counts[i.band]++; }
  const plan = req.query.plan === 'true' ? await queuePlan(items) : null;
  ok(res, { ai: gemini.enabled(), counts, plan, items });
});

// POST /api/triage/brief   { "kind": "loan", "code": "KST-A-3002", "refresh": false }   (manager, admin)
exports.brief = asyncHandler(async (req, res) => {
  const { kind, code } = req.body;
  if (!['loan', 'membership', 'withdrawal'].includes(kind)) throw new HttpError(400, '"kind" must be loan, membership or withdrawal');
  const brief = await briefFor(req.user, kind, String(code || '').toUpperCase(), { refresh: Boolean(req.body.refresh) });
  if (!brief) throw new HttpError(404, String(code) + ' is not waiting in your queue');
  ok(res, brief);
});
