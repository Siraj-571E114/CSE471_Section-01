const mongoose = require('mongoose');

const EVENTS = [
  'membership_approved', 'membership_rejected',
  'loan_approved', 'loan_rejected', 'loan_changes_requested', 'loan_disbursed',
  'complaint_answered', 'complaint_resolved', 'test',
  // Module 3
  'payment_receipt', 'savings_receipt', 'instalment_due_tomorrow', 'instalment_overdue_1', 'instalment_overdue_7',
  'withdrawal_approved', 'withdrawal_rejected', 'loan_closed', 'document_flagged', 'entry_reversed', 'kisti_record_shared'
];
const STATUSES = ['queued', 'sent', 'delivered', 'failed', 'simulated'];

// Feature: SMS notifications (Module 2, Member-4). One document per message, with its delivery status.
const smsLogSchema = new mongoose.Schema(
  {
    event: { type: String, enum: EVENTS, required: true, index: true },
    to: { type: String, required: true }, // 01XXXXXXXXX
    recipientName: String,
    member: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', index: true },
    memberCode: String,
    branch: { type: String, index: true },
    ref: String, // what it is about: MA-0004, KST-A-3001, C-0102 ...
    text: { type: String, required: true },
    segments: { type: Number, default: 1 },
    provider: { type: String, enum: ['telegram', 'sendmysms', 'alpha', 'bulksmsbd', 'twilio', 'simulated'], required: true },
    status: { type: String, enum: STATUSES, default: 'queued', index: true },
    providerMessageId: { type: String, index: true },
    error: String,
    attempts: { type: Number, default: 0 },
    sentAt: Date,
    deliveredAt: Date,
    statusHistory: [{ _id: false, status: String, note: String, at: { type: Date, default: Date.now } }],
    sentBy: String // staff name, or "System"
  },
  { timestamps: true }
);

smsLogSchema.statics.EVENTS = EVENTS;
smsLogSchema.statics.STATUSES = STATUSES;

module.exports = mongoose.model('SmsLog', smsLogSchema);
