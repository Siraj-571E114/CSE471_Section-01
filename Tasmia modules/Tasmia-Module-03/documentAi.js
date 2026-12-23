// Runs the AI document check (Module 3, Member-1) and saves the result on the document.
// Gemini reads the picture; services/docCheck.js decides pass or flag. Flagged documents are shown to the
// manager with the reason, and the member gets an SMS asking for a clearer or correct copy.
const fs = require('fs');
const path = require('path');
const MembershipApplication = require('../models/MembershipApplication');
const LoanApplication = require('../models/LoanApplication');
const gemini = require('./gemini');
const { extractionPrompt, judgeDocument, memberAdvice } = require('./docCheck');
const { notify } = require('./sms');
const { UPLOAD_DIR } = require('../config');

const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.pdf': 'application/pdf', '.svg': 'image/svg+xml' };

async function readFile(urlOrPath) {
  if (/^https?:\/\//.test(urlOrPath)) {
    const r = await fetch(urlOrPath, { signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error('Could not download the file (HTTP ' + r.status + ')');
    return { buffer: Buffer.from(await r.arrayBuffer()), mimeType: (r.headers.get('content-type') || '').split(';')[0] };
  }
  const local = path.join(UPLOAD_DIR, urlOrPath.replace(/^\/?uploads\//, ''));
  if (!local.startsWith(UPLOAD_DIR)) throw new Error('Bad file path');
  return { buffer: fs.readFileSync(local), mimeType: MIME[path.extname(local).toLowerCase()] || 'application/octet-stream' };
}

const notChecked = (why) => ({ status: 'unchecked', checks: [], reasons: [why], advice: '', model: 'none', checkedAt: new Date() });

// Checks one file. expected = { kind: 'nid' | 'loan_document', name, nid }. Never throws.
async function checkFile(urlOrPath, expected) {
  if (!gemini.enabled()) return notChecked('AI check is not set up (no GEMINI_API_KEY): please compare the document yourself');
  try {
    const file = await readFile(urlOrPath);
    if (!gemini.READABLE.includes(file.mimeType)) return notChecked('This file type (' + (file.mimeType || 'unknown') + ') cannot be checked by AI: open it yourself');
    const text = await gemini.generate({ prompt: extractionPrompt(expected.kind), file });
    const extraction = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    const verdict = judgeDocument(extraction, expected);
    return { ...verdict, advice: memberAdvice(verdict), model: gemini.model(), checkedAt: new Date() };
  } catch (err) {
    return { status: 'error', checks: [], reasons: ['AI check failed: ' + String(err.message).slice(0, 160) + '. Compare the document yourself.'], advice: '', model: gemini.model(), checkedAt: new Date() };
  }
}

// Membership application: checks the NID photo against the typed name and NID number.
async function checkMembershipNid(appId) {
  const app = await MembershipApplication.findById(appId);
  if (!app || !app.photos || !app.photos.nid || !app.photos.nid.url) return null;
  const result = await checkFile(app.photos.nid.url, { kind: 'nid', name: app.fullName, nid: app.nid });
  app.aiCheck = result;
  await app.save();
  if (result.status === 'flagged' && app.status === 'Pending') {
    await notify({ event: 'document_flagged', to: app.phone, recipientName: app.fullName, branch: app.branch, ref: app.appNo, vars: { name: app.fullName, what: 'NID photo for ' + app.appNo, advice: result.advice }, sentBy: 'Kisti AI check' });
  }
  return result;
}

// Loan application: checks one uploaded supporting document.
async function checkLoanDocument(appId, fileName) {
  const app = await LoanApplication.findById(appId).populate('member', 'memberCode name phone nid branch');
  if (!app) return null;
  const doc = app.documents.find((d) => d.fileName === fileName);
  if (!doc) return null;
  const result = await checkFile(doc.fileName, { kind: 'loan_document', name: app.member.name, nid: app.member.nid });
  doc.aiCheck = result;
  app.markModified('documents');
  await app.save();
  if (result.status === 'flagged') {
    await notify({ event: 'document_flagged', to: app.member.phone, recipientName: app.member.name, member: app.member._id, memberCode: app.member.memberCode, branch: app.branch, ref: app.appCode, vars: { name: app.member.name, what: 'document "' + doc.originalName + '" on ' + app.appCode, advice: result.advice }, sentBy: 'Kisti AI check' });
  }
  return result;
}

// Starts a check without making the member wait. Errors are already stored on the document.
const inBackground = (promise) => { promise.catch((err) => console.error('AI document check:', err.message)); };

module.exports = { checkFile, checkMembershipNid, checkLoanDocument, inBackground };
