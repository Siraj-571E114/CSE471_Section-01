// Kisti Record (Module 3, Member-4): a frozen, signed snapshot of a member's savings and loans.
// Records are never edited. The only changes are to "share" (start, stop early) and the verification log.
const mongoose = require('mongoose');

const kistiRecordSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true }, // KR-2026-0001
    member: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true, index: true },
    memberCode: { type: String, required: true },
    issuedAt: { type: Date, required: true },
    reason: { type: String, enum: ['download', 'monthly'], default: 'download' },
    snapshot: { type: mongoose.Schema.Types.Mixed, required: true },
    hash: { type: String, required: true }, // SHA-256 of the canonical JSON of { code, issuedAt, snapshot }
    signature: { type: String, required: true }, // Ed25519, base64
    keyId: { type: String, required: true },
    token: { type: String, required: true }, // secret part of the QR link; useless until the member shares
    share: {
      _id: false,
      sharedAt: Date,
      expiresAt: Date,
      revokedAt: Date
    },
    verifications: [{ _id: false, at: Date, result: String, device: String }]
  },
  { timestamps: true, minimize: false }
);

module.exports = mongoose.model('KistiRecord', kistiRecordSchema);
