// Feature: Kisti Record (Module 3, Member-4). A member downloads a digitally signed record of their savings
// and loans at any time. They choose when to share it: sharing lasts 30 days, can be cancelled early, and
// every check of the QR code is logged for the member to see.
const Member = require('../models/Member');
const KistiRecord = require('../models/KistiRecord');
const { liveSnapshot, issueRecord, ownerView, checkRecord, verifyUrl, qrPng, qrDataUrl } = require('../services/recordStore');
const { shareState, shareWindow, fingerprint, SHARE_DAYS } = require('../services/kistiRecord');
const { kistiRecordPdf } = require('../services/pdf');
const signing = require('../services/signing');
const { notify } = require('../services/sms');
const { HttpError, asyncHandler, ok } = require('../utils/http');

async function me(req) {
  const m = await Member.findById(req.user.member).lean();
  if (!m) throw new HttpError(404, 'Member record not found');
  return m;
}

async function mine(req, code) {
  const r = await KistiRecord.findOne({ code: String(code).toUpperCase(), member: req.user.member });
  if (!r) throw new HttpError(404, 'Kisti Record ' + code + ' not found');
  return r;
}

// GET /api/kisti-record/preview   (member) what a record made now would say (nothing is saved)
exports.preview = asyncHandler(async (req, res) => ok(res, await liveSnapshot(await me(req))));

// POST /api/kisti-records   (member) make and sign a new record
exports.create = asyncHandler(async (req, res) => {
  const r = await issueRecord(await me(req), 'download');
  ok(res, ownerView(r), 201, 'Kisti Record ' + r.code + ' is signed and ready to download.');
});

// GET /api/kisti-records   (member) my records, newest first, with sharing and checks
exports.list = asyncHandler(async (req, res) => {
  const rows = await KistiRecord.find({ member: req.user.member }).sort('-issuedAt').limit(50);
  ok(res, { records: rows.map((r) => ownerView(r)), shareDays: SHARE_DAYS });
});

// GET /api/kisti-records/:code   (member)
exports.getOne = asyncHandler(async (req, res) => {
  const r = await mine(req, req.params.code);
  const view = ownerView(r);
  ok(res, { ...view, qr: view.share.state === 'active' ? await qrDataUrl(view.verifyUrl) : null });
});

// GET /api/kisti-records/:code.pdf?download=1   (member)
exports.pdf = asyncHandler(async (req, res) => {
  const r = await mine(req, req.params.code);
  const url = verifyUrl(r);
  const pdf = await kistiRecordPdf({ record: r, qr: await qrPng(url), url, fingerprint: fingerprint(r.hash) });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', (req.query.download === '1' ? 'attachment' : 'inline') + '; filename="Kisti-Record-' + r.code + '.pdf"');
  res.send(pdf);
});

// POST /api/kisti-records/:code/share   (member) start sharing for 30 days (or restart the 30 days)
exports.share = asyncHandler(async (req, res) => {
  const r = await mine(req, req.params.code);
  r.share = shareWindow(new Date(), SHARE_DAYS);
  await r.save();
  const view = ownerView(r);
  ok(res, { ...view, qr: await qrDataUrl(view.verifyUrl) }, 200, 'Shared until ' + r.share.expiresAt.toLocaleDateString('en-GB', { timeZone: 'Asia/Dhaka' }) + '. Anyone with the QR code or link can check it.');
});

// POST /api/kisti-records/:code/stop-sharing   (member) cancel early
exports.stopSharing = asyncHandler(async (req, res) => {
  const r = await mine(req, req.params.code);
  if (shareState(r.share) !== 'active') throw new HttpError(409, 'This record is not being shared');
  r.share.revokedAt = new Date();
  r.markModified('share');
  await r.save();
  ok(res, ownerView(r), 200, 'Sharing stopped. The QR code no longer shows this record.');
});

const deviceOf = (ua = '') => (/mobile|android|iphone/i.test(ua) ? 'Phone' : /tablet|ipad/i.test(ua) ? 'Tablet' : /postman/i.test(ua) ? 'Postman' : ua ? 'Computer' : 'unknown') + (/edg\//i.test(ua) ? ' · Edge' : /chrome/i.test(ua) ? ' · Chrome' : /firefox/i.test(ua) ? ' · Firefox' : /safari/i.test(ua) ? ' · Safari' : '');

// GET /api/verify/record/:code?t=<token>   (public: the QR code opens the website page that calls this)
exports.verify = asyncHandler(async (req, res) => {
  const r = await checkRecord(req.params.code, req.query.t, deviceOf(req.headers['user-agent']));
  const { member, firstGenuineCheck, ...body } = r;
  if (firstGenuineCheck) {
    const m = await Member.findById(member).lean();
    if (m) await notify({ event: 'kisti_record_shared', to: m.phone, recipientName: m.name, member: m._id, memberCode: m.memberCode, branch: m.branch, ref: body.code, vars: { code: body.code, when: new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' }) }, automatic: true });
  }
  const MESSAGES = {
    genuine: 'Genuine: this record was signed by Kisti and has not been changed.',
    tampered: 'Warning: this record has been changed since Kisti signed it. Do not trust it.',
    not_shared: 'The member has not shared this record.',
    expired: 'This shared record has expired (records are shared for ' + SHARE_DAYS + ' days). Ask the member to share it again.',
    cancelled: 'The member stopped sharing this record.',
    not_found: 'No Kisti Record matches this QR code.'
  };
  ok(res, body, 200, MESSAGES[body.status]);
});

// GET /api/verify/signing-key   (public) the key that signs every Kisti Record
exports.signingKey = asyncHandler(async (req, res) => ok(res, await signing.publicInfo()));
