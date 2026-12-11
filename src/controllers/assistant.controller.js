// Feature: Bangla/English help assistant (Module 3, Member-2).
// Members ask about loan rules, fees and their own loans or savings. The assistant answers only from the
// FAQ entries managers maintain and from the member's own account data (Gemini when GEMINI_API_KEY is set,
// otherwise a rule-based answer from the same sources). When it cannot answer, it points to the complaint form.
const Faq = require('../models/Faq');
const AssistantQuestion = require('../models/AssistantQuestion');
const Member = require('../models/Member');
const Loan = require('../models/Loan');
const Instalment = require('../models/Instalment');
const LoanApplication = require('../models/LoanApplication');
const WithdrawalRequest = require('../models/WithdrawalRequest');
const SavingsAccount = require('../models/SavingsAccount');
const Samity = require('../models/Samity');
const { nextCode } = require('../models/Counter');
const gemini = require('../services/gemini');
const { detectLanguage, rankFaqs, accountFacts, buildPrompt, parseModelReply, fallbackAnswer, NOT_SURE } = require('../services/assistant');
const { computeLadder, LEVELS } = require('../services/ladder');
const { loanStats } = require('../services/repayment');
const { dhakaToday } = require('../services/dates');
const { HttpError, asyncHandler, ok } = require('../utils/http');

const CATEGORIES = ['loans', 'savings', 'payments', 'membership', 'other'];
const faqView = (f) => ({ code: f.code, category: f.category, question: f.question, answer: f.answer, questionBn: f.questionBn, answerBn: f.answerBn, tags: f.tags, active: f.active, timesUsed: f.timesUsed, updatedByName: f.updatedByName, updatedAt: f.updatedAt });

// The member's own facts for the assistant (never another member's).
async function snapshot(memberId) {
  const member = await Member.findById(memberId).lean();
  if (!member) return null;
  const today = dhakaToday();
  const [loans, apps, wrs, account, samity] = await Promise.all([
    Loan.find({ member: member._id }).lean(),
    LoanApplication.find({ member: member._id, status: { $in: ['Submitted', 'Under Review', 'Changes Requested', 'Approved'] } }).select('appCode amount status').lean(),
    WithdrawalRequest.find({ member: member._id, status: 'Pending' }).select('code amount status').lean(),
    SavingsAccount.findOne({ member: member._id }).select('minimumBalance').lean(),
    Samity.findOne({ members: { $elemMatch: { member: member._id, leftAt: null } } }).select('name meetingDay').lean()
  ]);
  const ladder = computeLadder(member, loans);
  const activeLoans = [];
  for (const l of loans.filter((x) => x.status === 'active')) {
    const insts = await Instalment.find({ loan: l._id }).lean();
    const s = insts.length ? loanStats(insts, today) : null;
    activeLoans.push({ loanCode: l.loanCode, amount: l.amount, outstanding: s ? s.outstanding : l.outstanding || 0, nextDue: s ? s.nextDue : null, overdueCount: s ? s.overdueCount : l.instalmentsOverdue || 0, overdueAmount: s ? s.overdueAmount : 0 });
  }
  const next = LEVELS.find((x) => x.level === ladder.level + 1);
  return {
    name: member.name, memberCode: member.memberCode, branch: member.branch, savingsBalance: member.savingsBalance, minimumBalance: account ? account.minimumBalance : 200,
    samity: samity ? samity.name : member.samity, meetingDay: samity ? samity.meetingDay : null,
    ladder: { level: ladder.level, currentLimit: ladder.currentLimit, nextLimit: next ? next.limit : null },
    activeLoans, applications: apps, withdrawals: wrs
  };
}

// Small per-user limit so the AI quota is not used up by one person: 20 questions a minute.
const recent = new Map();
function rateLimit(key) {
  const now = Date.now();
  const list = (recent.get(key) || []).filter((t) => now - t < 60000);
  if (list.length >= 20) throw new HttpError(429, 'Too many questions. Please wait a minute.');
  list.push(now);
  recent.set(key, list);
}

// POST /api/assistant/ask   { "question": "আমার পরের কিস্তি কবে?", "history": [{ "role": "user", "text": "..." }] }
// Logged-in members get answers about their own account too; others get FAQ answers only.
exports.ask = asyncHandler(async (req, res) => {
  const question = String(req.body.question || '').trim().slice(0, 500);
  if (question.length < 2) throw new HttpError(400, 'Type a question', [{ field: 'question', message: 'Type a question' }]);
  rateLimit(req.user ? String(req.user.id) : req.ip);
  const lang = detectLanguage(question);
  const faqs = await Faq.find({ active: true }).lean();
  const list = faqs.map((f) => ({ ...f, id: f.code }));
  const ranked = rankFaqs(question, list, 5);
  const snap = req.user && req.user.role === 'member' && req.user.member ? await snapshot(req.user.member) : null;
  const history = Array.isArray(req.body.history) ? req.body.history.filter((h) => h && typeof h.text === 'string').slice(-6) : [];

  let reply = null;
  let source = 'none';
  if (gemini.enabled()) {
    try {
      // Give Gemini the best matches plus a few more so it can combine entries.
      const chosen = ranked.length ? ranked.map((r) => r.faq) : [];
      reply = parseModelReply(await gemini.generate({ prompt: buildPrompt({ question, lang, faqs: chosen.length ? chosen : list.slice(0, 8), facts: accountFacts(snap), history }) }));
      if (reply) source = 'gemini';
    } catch (err) {
      console.error('Assistant (Gemini):', err.message);
    }
  }
  if (!reply) {
    reply = fallbackAnswer({ question, lang, ranked, snapshot: snap });
    source = reply.source;
  }
  if (!reply.answerable) { reply.answer = reply.answer || NOT_SURE[lang]; source = source === 'gemini' ? 'gemini' : 'none'; }
  const used = list.filter((f) => reply.faqIds.includes(f.code));
  if (used.length) await Faq.updateMany({ code: { $in: used.map((f) => f.code) } }, { $inc: { timesUsed: 1 } });
  await AssistantQuestion.create({ member: snap ? req.user.member : undefined, branch: snap ? snap.branch : undefined, question, language: lang, answer: reply.answer, answerable: reply.answerable, source, faqCodes: used.map((f) => f.code) });
  ok(res, {
    answer: reply.answer, answerable: reply.answerable, language: lang, source, ai: source === 'gemini',
    sources: used.map((f) => ({ code: f.code, question: lang === 'bn' && f.questionBn ? f.questionBn : f.question })),
    suggestComplaint: !reply.answerable,
    related: ranked.filter((r) => !reply.faqIds.includes(r.faq.code)).slice(0, 3).map((r) => (lang === 'bn' && r.faq.questionBn ? r.faq.questionBn : r.faq.question))
  });
});

// GET /api/assistant/suggestions   (public) a few starter questions
exports.suggestions = asyncHandler(async (req, res) => {
  const faqs = await Faq.find({ active: true }).sort('-timesUsed').limit(6).lean();
  ok(res, { en: faqs.map((f) => f.question), bn: faqs.filter((f) => f.questionBn).map((f) => f.questionBn) });
});

// ---------- FAQ entries (managers and head office keep them up to date) ----------
// GET /api/faqs?category=loans   (public: active only; staff with ?all=true also see inactive)
exports.listFaqs = asyncHandler(async (req, res) => {
  const staff = req.user && ['manager', 'admin'].includes(req.user.role);
  const filter = staff && req.query.all === 'true' ? {} : { active: true };
  if (req.query.category) filter.category = req.query.category;
  const faqs = await Faq.find(filter).sort({ category: 1, code: 1 }).lean();
  ok(res, { faqs: faqs.map(faqView) });
});

function readFaq(body, partial) {
  const out = {};
  const errors = [];
  for (const f of ['question', 'answer']) {
    if (body[f] !== undefined || !partial) {
      const v = String(body[f] || '').trim();
      if (v.length < 5) errors.push({ field: f, message: 'At least 5 characters' });
      out[f] = v.slice(0, f === 'answer' ? 1200 : 200);
    }
  }
  for (const f of ['questionBn', 'answerBn']) if (body[f] !== undefined) out[f] = String(body[f]).trim().slice(0, f === 'answerBn' ? 1200 : 200);
  if (body.category !== undefined) {
    if (!CATEGORIES.includes(body.category)) errors.push({ field: 'category', message: 'One of ' + CATEGORIES.join(', ') });
    out.category = body.category;
  }
  if (body.tags !== undefined) out.tags = (Array.isArray(body.tags) ? body.tags : String(body.tags).split(',')).map((t) => String(t).trim().toLowerCase()).filter(Boolean).slice(0, 12);
  if (body.active !== undefined) out.active = Boolean(body.active);
  if (errors.length) throw new HttpError(400, errors[0].field + ': ' + errors[0].message, errors);
  return out;
}

// POST /api/faqs   { question, answer, questionBn?, answerBn?, category, tags }   (manager, admin)
exports.createFaq = asyncHandler(async (req, res) => {
  const data = readFaq(req.body, false);
  const faq = await Faq.create({ ...data, code: await nextCode('faq'), updatedByName: req.user.name });
  if (req.body.fromQuestion) await AssistantQuestion.updateOne({ _id: req.body.fromQuestion }, { handled: true }).catch(() => {});
  ok(res, faqView(faq), 201, 'FAQ ' + faq.code + ' added. The assistant uses it from now on.');
});

// PUT /api/faqs/:code   (manager, admin)
exports.updateFaq = asyncHandler(async (req, res) => {
  const faq = await Faq.findOneAndUpdate({ code: String(req.params.code).toUpperCase() }, { ...readFaq(req.body, true), updatedByName: req.user.name }, { new: true });
  if (!faq) throw new HttpError(404, 'FAQ ' + req.params.code + ' not found');
  ok(res, faqView(faq), 200, 'FAQ ' + faq.code + ' updated');
});

// DELETE /api/faqs/:code   (manager, admin) hides it from the assistant (kept for the record)
exports.deactivateFaq = asyncHandler(async (req, res) => {
  const faq = await Faq.findOneAndUpdate({ code: String(req.params.code).toUpperCase() }, { active: false, updatedByName: req.user.name }, { new: true });
  if (!faq) throw new HttpError(404, 'FAQ ' + req.params.code + ' not found');
  ok(res, faqView(faq), 200, 'FAQ ' + faq.code + ' hidden from the assistant');
});

// GET /api/assistant/questions?unanswered=true   (manager: own branch + guests, admin: all)
exports.questions = asyncHandler(async (req, res) => {
  const filter = req.user.role === 'manager' ? { $or: [{ branch: req.user.branch }, { branch: { $exists: false } }] } : {};
  if (req.query.unanswered === 'true') Object.assign(filter, { answerable: false, handled: false });
  const rows = await AssistantQuestion.find(filter).populate('member', 'memberCode name').sort('-createdAt').limit(100).lean();
  const total = await AssistantQuestion.countDocuments(req.user.role === 'manager' ? { $or: [{ branch: req.user.branch }, { branch: { $exists: false } }] } : {});
  ok(res, { total, questions: rows.map((q) => ({ id: q._id, question: q.question, language: q.language, answer: q.answer, answerable: q.answerable, source: q.source, handled: q.handled, faqCodes: q.faqCodes, at: q.createdAt, member: q.member ? { memberCode: q.member.memberCode, name: q.member.name } : null })) });
});

// PATCH /api/assistant/questions/:id   { "handled": true }   (manager, admin)
exports.markHandled = asyncHandler(async (req, res) => {
  const q = await AssistantQuestion.findByIdAndUpdate(req.params.id, { handled: req.body.handled !== false }, { new: true }).catch(() => null);
  if (!q) throw new HttpError(404, 'Question not found');
  ok(res, { id: q._id, handled: q.handled });
});
