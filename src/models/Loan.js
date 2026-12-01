const mongoose = require('mongoose');

// A loan the member has already taken (used for the ladder and eligibility).
const loanSchema = new mongoose.Schema(
  {
    loanCode: { type: String, required: true, unique: true },
    member: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
    amount: { type: Number, required: true },
    status: { type: String, enum: ['active', 'closed'], required: true },
    disbursedAt: { type: Date, required: true },
    closedAt: { type: Date },
    instalmentsTotal: { type: Number, required: true },
    instalmentsPaidOnTime: { type: Number, default: 0 },
    instalmentsPaidLate: { type: Number, default: 0 }, // paid more than 3 days late
    instalmentsOverdue: { type: Number, default: 0 } // due and still unpaid
  },
  { timestamps: true }
);

module.exports = mongoose.model('Loan', loanSchema);
