// Help assistant rules (Module 3, Member-2). Pure: picks the FAQ entries that fit a question, writes the
// prompt for Gemini, reads its reply, and answers by itself (without AI) when Gemini is not set up.
// The assistant may only use the branch's FAQ entries and the member's own account facts.

const BN = /[ঀ-৿]/;
const STOP = new Set(['the', 'a', 'an', 'is', 'are', 'my', 'i', 'me', 'to', 'of', 'for', 'and', 'or', 'in', 'on', 'can', 'do', 'does', 'how', 'what', 'when', 'will', 'be', 'it', 'you', 'your', 'with', 'if', 'at', 'much', 'many', 'there', 'আমি', 'আমার', 'কি', 'কী', 'কত', 'কবে', 'কিভাবে', 'কীভাবে', 'হবে', 'করতে', 'এর', 'ও', 'না', 'আছে', 'জন্য']);

const detectLanguage = (text) => (BN.test(String(text || '')) ? 'bn' : 'en');
const tokens = (text) => String(text || '').toLowerCase().split(/[^a-z0-9ঀ-৿]+/).filter((t) => t.length > 1 && !STOP.has(t));

// Light stemming so "loans" finds "loan" and "withdrawal" finds "withdraw".
const stem = (t) => (BN.test(t) ? t : t.replace(/(ings|ing|als|al|ed|es|s)$/, ''));

// FAQ entries ranked by how many of the question's words they share (question and tags count double).
function rankFaqs(question, faqs, limit = 4) {
  const q = new Set(tokens(question).map(stem));
  if (!q.size) return [];
  return faqs
    .map((f) => {
      const strong = new Set([...tokens(f.question), ...tokens(f.questionBn), ...(f.tags || []).flatMap(tokens)].map(stem));
      const weak = new Set([...tokens(f.answer), ...tokens(f.answerBn)].map(stem));
      let hit = 0;
      for (const t of q) hit += strong.has(t) ? 2 : weak.has(t) ? 0.6 : 0;
      return { faq: f, score: Math.round((hit / (2 * q.size)) * 100) / 100 };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

const tk = (n) => Math.round(Number(n) || 0).toLocaleString('en-IN') + ' taka';

// The member's own facts, as plain lines (also shown to Gemini).
function accountFacts(s) {
  if (!s) return [];
  const lines = ['Name: ' + s.name + ' (member ' + s.memberCode + ', ' + s.branch + ' branch)', 'Savings balance: ' + tk(s.savingsBalance) + ' (minimum to keep: ' + tk(s.minimumBalance) + ')'];
  if (s.samity) lines.push('Samity: ' + s.samity + (s.meetingDay ? ', meets every ' + s.meetingDay : ''));
  if (s.ladder) lines.push('Loan ladder: level ' + s.ladder.level + ' of 5, current loan limit ' + tk(s.ladder.currentLimit) + (s.ladder.nextLimit ? ', next level ' + tk(s.ladder.nextLimit) : ''));
  for (const l of s.activeLoans || []) {
    lines.push('Active loan ' + l.loanCode + ': ' + tk(l.amount) + ', still owed ' + tk(l.outstanding) + (l.nextDue ? ', next instalment ' + tk(l.nextDue.amount) + ' due on ' + l.nextDue.dueDate : '') + (l.overdueCount ? ', ' + l.overdueCount + ' instalment(s) overdue (' + tk(l.overdueAmount) + ')' : ''));
  }
  if (!(s.activeLoans || []).length) lines.push('No active loan');
  for (const a of s.applications || []) lines.push('Loan application ' + a.appCode + ' for ' + tk(a.amount) + ' is ' + a.status);
  for (const w of s.withdrawals || []) lines.push('Withdrawal request ' + w.code + ' for ' + tk(w.amount) + ' is ' + w.status);
  return lines;
}

function buildPrompt({ question, lang, faqs, facts, history = [] }) {
  return [
    'You are the Kisti help assistant for members of a microfinance NGO in Bangladesh.',
    'Rules:',
    '- Answer ONLY from the FAQ entries and the member account facts below. Never invent rules, fees, dates or amounts.',
    '- If they do not contain the answer, set "answerable" to false and say you are not sure.',
    '- Reply in ' + (lang === 'bn' ? 'Bangla (বাংলা), simple words' : 'simple English') + ', at most 4 short sentences. Use "taka" for money.',
    '- Never ask for passwords, PINs or OTP codes.',
    '',
    'FAQ entries:',
    ...(faqs.length ? faqs.map((f) => '[' + f.id + '] Q: ' + f.question + (f.questionBn ? ' / ' + f.questionBn : '') + '\n    A: ' + f.answer + (f.answerBn ? ' / ' + f.answerBn : '')) : ['(none matched)']),
    '',
    'Member account facts:',
    ...(facts.length ? facts.map((l) => '- ' + l) : ['- (not logged in: no account facts)']),
    '',
    ...(history.length ? ['Conversation so far:', ...history.slice(-6).map((h) => (h.role === 'user' ? 'Member: ' : 'Assistant: ') + String(h.text).slice(0, 400)), ''] : []),
    'Member question: ' + question,
    '',
    'Reply with JSON only: {"answer": "...", "answerable": true or false, "faqIds": ["ids of the FAQ entries you used"]}'
  ].join('\n');
}

function parseModelReply(text) {
  const raw = String(text || '').trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
  try {
    const j = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
    if (typeof j.answer !== 'string' || !j.answer.trim()) return null;
    return { answer: j.answer.trim(), answerable: j.answerable !== false, faqIds: Array.isArray(j.faqIds) ? j.faqIds.map(String) : [] };
  } catch {
    return null;
  }
}

const NOT_SURE = {
  en: "Sorry, I don't have an answer for that. Please send it to your branch through the complaint form and a manager will reply.",
  bn: 'দুঃখিত, এই প্রশ্নের উত্তর আমার কাছে নেই। অভিযোগ ফর্মে লিখে পাঠান, শাখা ব্যবস্থাপক উত্তর দেবেন।'
};

// Questions about the member's own numbers, answered straight from their account facts.
const INTENTS = [
  { key: 'balance', words: ['balance', 'savings', 'saving', 'সঞ্চয়', 'ব্যালেন্স', 'জমা'] },
  { key: 'instalment', words: ['instalment', 'installment', 'kisti', 'due', 'pay', 'কিস্তি', 'বাকি'] },
  { key: 'limit', words: ['limit', 'ladder', 'eligible', 'borrow', 'সীমা', 'লিমিট', 'যোগ্য'] },
  { key: 'application', words: ['application', 'status', 'applied', 'আবেদন'] }
];

function ownAnswer(question, s, lang) {
  if (!s) return null;
  const t = tokens(question);
  const has = (ws) => t.some((x) => ws.some((w) => x === w || x.startsWith(w)));
  const own = t.some((x) => ['my', 'mine', 'আমার'].includes(x)) || /\bmy\b|আমার/i.test(question);
  if (!own) return null;
  const bn = lang === 'bn';
  if (has(INTENTS[0].words)) return bn ? `আপনার সঞ্চয় ${tk(s.savingsBalance)}। কমপক্ষে ${tk(s.minimumBalance)} রেখে বাকিটা তুলতে পারবেন।` : `Your savings balance is ${tk(s.savingsBalance)}. You need to keep at least ${tk(s.minimumBalance)} in the account.`;
  if (has(INTENTS[1].words)) {
    const l = (s.activeLoans || [])[0];
    if (!l) return bn ? 'আপনার এখন কোনো চলতি ঋণ নেই।' : 'You have no active loan right now.';
    if (l.overdueCount) return bn ? `ঋণ ${l.loanCode}: ${l.overdueCount}টি কিস্তি বকেয়া (${tk(l.overdueAmount)})। দয়া করে দ্রুত পরিশোধ করুন।` : `Loan ${l.loanCode}: ${l.overdueCount} instalment(s) are overdue (${tk(l.overdueAmount)}). Please pay them soon.`;
    return l.nextDue ? (bn ? `পরের কিস্তি ${tk(l.nextDue.amount)}, ${l.nextDue.dateText || l.nextDue.dueDate} তারিখে। ঋণে এখনো ${tk(l.outstanding)} বাকি।` : `Your next instalment is ${tk(l.nextDue.amount)}, due on ${l.nextDue.dueDate}. ${tk(l.outstanding)} is still owed on loan ${l.loanCode}.`) : null;
  }
  if (has(INTENTS[2].words) && s.ladder) return bn ? `আপনি ঋণ সিঁড়ির ${s.ladder.level} ধাপে আছেন। এখন সর্বোচ্চ ${tk(s.ladder.currentLimit)} ঋণ নিতে পারবেন।` : `You are on level ${s.ladder.level} of the loan ladder. You can borrow up to ${tk(s.ladder.currentLimit)} now.`;
  if (has(INTENTS[3].words)) {
    const a = (s.applications || [])[0];
    if (a) return bn ? `আপনার আবেদন ${a.appCode} (${tk(a.amount)}) এখন "${a.status}" অবস্থায় আছে।` : `Your application ${a.appCode} for ${tk(a.amount)} is ${a.status}.`;
  }
  return null;
}

// The answer when Gemini is not set up (or fails): own facts, else the best FAQ, else "not sure".
function fallbackAnswer({ question, lang, ranked, snapshot }) {
  const own = ownAnswer(question, snapshot, lang);
  if (own) return { answer: own, answerable: true, faqIds: [], source: 'account' };
  const best = ranked[0];
  if (best && best.score >= 0.34) {
    const f = best.faq;
    return { answer: lang === 'bn' && f.answerBn ? f.answerBn : f.answer, answerable: true, faqIds: [String(f.id)], source: 'faq' };
  }
  return { answer: NOT_SURE[lang], answerable: false, faqIds: [], source: 'none' };
}

module.exports = { detectLanguage, tokens, rankFaqs, accountFacts, buildPrompt, parseModelReply, fallbackAnswer, ownAnswer, NOT_SURE };
