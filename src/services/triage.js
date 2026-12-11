// AI triage for the manager's queue (Module 3, faculty suggestion).
// When many applications and requests wait, each one gets a priority (0-100), a band, a suggested
// decision and the reasons behind both, so the manager knows what to open first. Pure functions:
// the controller passes in eligibility, the risk model's score and the AI document checks.
// The suggestion never decides anything: the manager still opens the item and decides with a reason.

const URGENT_WORDS = ['medical', 'hospital', 'treatment', 'surgery', 'emergency', 'accident', 'flood', 'fire', 'death', 'funeral', 'medicine', 'operation', 'চিকিৎসা', 'হাসপাতাল', 'জরুরি', 'অসুখ', 'বন্যা', 'আগুন', 'মৃত্যু', 'ওষুধ'];
const isUrgent = (text) => URGENT_WORDS.some((w) => String(text || '').toLowerCase().includes(w));

const band = (p) => (p >= 75 ? 'Urgent' : p >= 55 ? 'High' : p >= 35 ? 'Normal' : 'Low');
const clampScore = (x) => Math.max(0, Math.min(100, Math.round(x)));

// Waiting time adds up to 30 points (5 a day), so nothing is forgotten at the bottom of the list.
function waiting(days) {
  const pts = Math.min(30, Math.max(0, days) * 5);
  return { pts, reason: days >= 1 ? { text: 'Waiting ' + days + ' day' + (days === 1 ? '' : 's'), effect: 'up' } : { text: 'Arrived today', effect: 'info' } };
}

function result(base, recommendation, score, reasons, extra = {}) {
  const tone = { 'Likely approve': 'ok', 'Needs a closer look': 'warn', 'Likely reject': 'bad', 'Pay out now': 'brand' }[recommendation] || 'neutral';
  return { ...base, priority: clampScore(score), band: band(score), recommendation, tone, reasons, ...extra };
}

// Loan application. Input: { app, eligibility: {eligible, failed: [rule names]}, risk: {level, score, reasons},
// docs: { total, flagged, unchecked }, waitingDays }
function triageLoan({ app, eligibility, risk, docs = { total: 0, flagged: 0, unchecked: 0 }, waitingDays }) {
  const reasons = [];
  const w = waiting(waitingDays);
  let score = 25 + w.pts;
  reasons.push(w.reason);
  let recommendation;

  if (app.status === 'Approved') {
    score += 30;
    reasons.unshift({ text: 'Approved: the member is waiting for the money', effect: 'up' });
    recommendation = 'Pay out now';
  } else {
    if (app.status === 'Under Review') { score += 8; reasons.push({ text: 'Review already started', effect: 'up' }); }
    if (!eligibility.eligible) {
      recommendation = 'Likely reject';
      score += 5; // quick to close, but less urgent than a good application
      reasons.unshift({ text: 'Fails ' + eligibility.failed.length + ' eligibility rule' + (eligibility.failed.length === 1 ? '' : 's') + ': ' + eligibility.failed.slice(0, 2).join('; '), effect: 'down' });
    } else if (docs.flagged || (risk && risk.level === 'High')) {
      recommendation = 'Needs a closer look';
      score += 10;
      if (docs.flagged) reasons.unshift({ text: docs.flagged + ' document' + (docs.flagged === 1 ? '' : 's') + ' flagged by the AI check', effect: 'down' });
      if (risk && risk.level === 'High') reasons.unshift({ text: 'High repayment risk (' + risk.score + '%): ' + risk.reasons.map((r) => r.text.toLowerCase()).slice(0, 2).join(', '), effect: 'down' });
    } else {
      recommendation = 'Likely approve';
      score += 18; // ready to decide in a minute: a quick win for the member
      reasons.unshift({ text: 'Passes every eligibility rule' + (risk ? ', ' + risk.level.toLowerCase() + ' repayment risk' : ''), effect: 'up' });
      if (risk && risk.level === 'Medium') reasons.push({ text: 'Medium risk: ' + (risk.reasons[0] ? risk.reasons[0].text.toLowerCase() : 'check the record'), effect: 'info' });
    }
    if (!docs.total) reasons.push({ text: 'No supporting documents uploaded', effect: 'info' });
    else if (docs.unchecked) reasons.push({ text: docs.unchecked + ' document' + (docs.unchecked === 1 ? '' : 's') + ' not checked by AI yet', effect: 'info' });
  }
  if (isUrgent(app.purpose)) { score += 15; reasons.splice(1, 0, { text: 'Urgent purpose: "' + String(app.purpose).slice(0, 50) + '"', effect: 'up' }); }
  return result({ kind: 'loan', code: app.appCode, status: app.status, amount: app.amount, waitingDays }, recommendation, score, reasons, { riskLevel: risk ? risk.level : null });
}

// Membership application. Input: { app, docCheck: {status, reasons} | null, age, duplicate: bool, waitingDays }
function triageMembership({ app, docCheck, age, duplicate = false, waitingDays }) {
  const reasons = [];
  const w = waiting(waitingDays);
  let score = 30 + w.pts;
  reasons.push(w.reason);
  let recommendation;
  if (duplicate) {
    recommendation = 'Likely reject';
    reasons.unshift({ text: 'Phone or NID already belongs to a member', effect: 'down' });
  } else if (age !== null && age < 18) {
    recommendation = 'Likely reject';
    reasons.unshift({ text: 'Under 18 (' + age + ')', effect: 'down' });
  } else if (!docCheck || docCheck.status === 'unchecked' || docCheck.status === 'pending' || docCheck.status === 'error') {
    recommendation = 'Needs a closer look';
    score += 8;
    reasons.unshift({ text: 'NID photo not checked by AI: compare it yourself', effect: 'info' });
  } else if (docCheck.status === 'flagged') {
    recommendation = 'Needs a closer look';
    score += 10;
    reasons.unshift({ text: 'AI flagged the NID photo: ' + (docCheck.reasons[0] || 'see details'), effect: 'down' });
  } else {
    recommendation = 'Likely approve';
    score += 20;
    reasons.unshift({ text: 'AI check passed: NID name and number match', effect: 'up' });
  }
  if (app.monthlyIncome !== undefined && app.monthlyIncome < 3000) reasons.push({ text: 'Low stated income (' + app.monthlyIncome + ' taka)', effect: 'info' });
  return result({ kind: 'membership', code: app.appNo, status: app.status, waitingDays }, recommendation, score, reasons);
}

// Savings withdrawal. Input: { request, available (incl. this request), waitingDays }
function triageWithdrawal({ request, available, waitingDays }) {
  const reasons = [];
  const w = waiting(waitingDays);
  let score = 35 + w.pts; // members usually need this money quickly
  reasons.push(w.reason);
  let recommendation;
  if (request.amount > available) {
    recommendation = 'Likely reject';
    reasons.unshift({ text: 'More than the ' + available + ' taka available now', effect: 'down' });
  } else {
    recommendation = 'Likely approve';
    score += 15;
    reasons.unshift({ text: 'Within the available balance (' + available + ' taka)', effect: 'up' });
  }
  if (isUrgent(request.reason)) { score += 20; reasons.splice(1, 0, { text: 'Urgent: "' + String(request.reason).slice(0, 50) + '"', effect: 'up' }); }
  return result({ kind: 'withdrawal', code: request.code, status: request.status, amount: request.amount, waitingDays }, recommendation, score, reasons);
}

// Highest priority first; ties go to whoever has waited longest.
const byPriority = (a, b) => b.priority - a.priority || b.waitingDays - a.waitingDays;

// A plain summary of the queue, used when Gemini is not set up (and as Gemini's input).
function queueSummary(items) {
  if (!items.length) return 'Nothing is waiting. Well done.';
  const counts = (k) => items.filter((i) => i.recommendation === k).length;
  const top = items.slice(0, 3).map((i) => i.code + ' (' + i.recommendation.toLowerCase() + ')').join(', ');
  const parts = [items.length + ' item' + (items.length === 1 ? '' : 's') + ' waiting.'];
  if (counts('Pay out now')) parts.push(counts('Pay out now') + ' approved loan(s) to pay out.');
  if (counts('Likely approve')) parts.push(counts('Likely approve') + ' look ready to approve.');
  if (counts('Needs a closer look')) parts.push(counts('Needs a closer look') + ' need a closer look.');
  if (counts('Likely reject')) parts.push(counts('Likely reject') + ' fail the rules.');
  parts.push('Start with ' + top + '.');
  return parts.join(' ');
}

module.exports = { URGENT_WORDS, isUrgent, band, triageLoan, triageMembership, triageWithdrawal, byPriority, queueSummary };
