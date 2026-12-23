const mongoose = require('mongoose');

const STATUSES = ['Pending', 'Approved', 'Rejected', 'Cancelled'];

// Feature: savings withdrawal (Module 3, Member-1). The member asks; the manager approves or rejects
// with a reason. Approval writes a savings_withdrawal ledger entry and lowers the balance.
const withdrawalRequestSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true }, // WR-0001
    member: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true, index: true },
    branch: { type: String, required: true, index: true },
    amount: { type: Number, required: true, min: 1 },
    reason: { type: String, required: true, trim: true },
    status: { type: String, enum: STATUSES, default: 'Pending', index: true },
    requestedBy: { role: String, name: String }, // the member online, or a manager at the branch for them
    balanceAtRequest: Number,
    decision: { by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, byName: String, at: Date, reason: String },
    entryNo: String, // receipt of the payout when approved
    aiBrief: { _id: false, text: String, source: String, at: Date }
  },
  { timestamps: true }
);

withdrawalRequestSchema.statics.STATUSES = STATUSES;

module.exports = mongoose.model('WithdrawalRequest', withdrawalRequestSchema);
