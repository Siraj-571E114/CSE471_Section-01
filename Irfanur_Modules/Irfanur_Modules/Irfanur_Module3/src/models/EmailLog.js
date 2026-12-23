const mongoose = require('mongoose');

// Every email sent (monthly statements, clearance certificates), with its delivery status (Module 3, Member-4).
const emailLogSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ['monthly_statement', 'kisti_record', 'clearance_certificate', 'test'], required: true },
    to: { type: String, required: true },
    member: { type: mongoose.Schema.Types.ObjectId, ref: 'Member' },
    memberCode: String,
    subject: String,
    ref: String, // 2026-11, KC-2026-0001 ...
    provider: { type: String, enum: ['resend', 'sendgrid', 'simulated'] },
    status: { type: String, enum: ['sent', 'failed', 'simulated'] },
    providerMessageId: String,
    error: String
  },
  { timestamps: true }
);

module.exports = mongoose.model('EmailLog', emailLogSchema);
