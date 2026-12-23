// Kisti Record with the database (Module 3, Member-4): issue a signed record, make its PDF with a QR code,
// and check it when someone scans the QR. The pure rules are in services/kistiRecord.js.
const crypto = require('crypto');
const QRCode = require('qrcode');
const KistiRecord = require('../models/KistiRecord');
const LedgerEntry = require('../models/LedgerEntry');
const Loan = require('../models/Loan');
const Instalment = require('../models/Instalment');
const SavingsAccount = require('../models/SavingsAccount');
const { nextCode } = require('../models/Counter');
const { buildSnapshot, signedPayload, hashOf, fingerprint, shareState, SHARE_DAYS } = require('./kistiRecord');
const { paidOnTime } = require('./repayment');
const signing = require('./signing');
const { dhakaToday } = require('./dates');
const { CLIENT_URL } = require('../config');

async function liveSnapshot(member, asOf = new Date()) {
  const entries = await LedgerEntry.find({ member: member._id }).populate('reversalOf', 'type').lean();
  const plain = entries.map((e) => ({ ...e, reversalOfType: e.reversalOf ? e.reversalOf.type : undefined }));
  const account = await SavingsAccount.findOne({ member: member._id }).select('accountNo').lean();
  const loans = await Loan.find({ member: member._id }).sort('disbursedAt').lean();
  const rows = [];
  for (const l of loans) {
    const instalments = await Instalment.find({ loan: l._id }).lean();
    const paid = instalments.filter((i) => i.paidAt);
    rows.push({
      ...l, instalments, total: instalments.length || l.instalmentsTotal,
      paidOnTime: instalments.length ? paid.filter(paidOnTime).length : l.instalmentsPaidOnTime || 0,
      paidLate: instalments.length ? paid.filter((i) => !paidOnTime(i)).length : l.instalmentsPaidLate || 0
    });
  }
  return buildSnapshot({ member, accountNo: account && account.accountNo, entries: plain, loans: rows, todayIso: dhakaToday(), asOf });
}

async function issueRecord(member, reason = 'download') {
  const issuedAt = new Date();
  const code = await nextCode('kistiRecord');
  const snapshot = await liveSnapshot(member, issuedAt);
  const hash = hashOf({ code, issuedAt, snapshot });
  const { signature, keyId } = await signing.sign(signedPayload({ code, issuedAt, snapshot }));
  return KistiRecord.create({
    code, member: member._id, memberCode: member.memberCode, issuedAt, reason, snapshot, hash, signature, keyId,
    token: crypto.randomBytes(18).toString('base64url')
  });
}

const verifyUrl = (r) => CLIENT_URL + '/verify/record/' + r.code + '?t=' + r.token;
const qrPng = (text) => QRCode.toBuffer(text, { width: 220, margin: 1, errorCorrectionLevel: 'M' });
const qrDataUrl = (text) => QRCode.toDataURL(text, { width: 220, margin: 1, errorCorrectionLevel: 'M' });

// What the owner sees (never the signature internals beyond the fingerprint).
function ownerView(r, now = new Date()) {
  return {
    code: r.code, issuedAt: r.issuedAt, reason: r.reason, fingerprint: fingerprint(r.hash), keyId: r.keyId,
    snapshot: r.snapshot, share: { state: shareState(r.share, now), sharedAt: r.share && r.share.sharedAt, expiresAt: r.share && r.share.expiresAt, revokedAt: r.share && r.share.revokedAt, days: SHARE_DAYS },
    verifyUrl: verifyUrl(r), verifications: [...(r.verifications || [])].reverse(), timesVerified: (r.verifications || []).filter((v) => v.result === 'genuine').length
  };
}

// The check page. Returns { status, ... }; a record is only shown while its sharing is active.
async function checkRecord(code, token, device) {
  const r = await KistiRecord.findOne({ code: String(code || '').toUpperCase() });
  if (!r || !token || !require('./kistiRecord').sameToken(token, r.token)) return { status: 'not_found' };
  const state = shareState(r.share);
  let result = state === 'active' ? null : state === 'private' ? 'not_shared' : state; // expired | cancelled
  let body = { status: result };
  if (!result) {
    // Recompute the hash from the stored snapshot and check the signature: proves "genuine and unchanged".
    const payload = signedPayload(r);
    const unchanged = hashOf(r) === r.hash;
    const signed = await signing.verify(payload, r.signature);
    result = unchanged && signed ? 'genuine' : 'tampered';
    const key = await signing.publicInfo();
    body = {
      status: result, code: r.code, issuedAt: r.issuedAt, fingerprint: fingerprint(r.hash), hash: r.hash,
      signature: { algorithm: key.algorithm, keyId: r.keyId, publicKey: key.publicKey, valid: signed }, unchanged,
      expiresAt: r.share.expiresAt, snapshot: result === 'genuine' ? r.snapshot : undefined
    };
  }
  // Every check is logged so the member can see it (who scanned is not known; the device type is).
  const first = !(r.verifications || []).some((v) => v.result === 'genuine');
  await KistiRecord.updateOne({ _id: r._id }, { $push: { verifications: { $each: [{ at: new Date(), result, device: device || 'unknown' }], $slice: -200 } } });
  return { ...body, firstGenuineCheck: result === 'genuine' && first, member: r.member };
}

module.exports = { liveSnapshot, issueRecord, ownerView, checkRecord, verifyUrl, qrPng, qrDataUrl };
