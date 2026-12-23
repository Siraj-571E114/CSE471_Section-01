const mongoose = require('mongoose');

// Feature: online instalment payment (Module 3, Member-3). One record per checkout attempt.
// Gateway "sslcommerz" (sandbox, supports bKash, Nagad and cards) or "test" when no keys are set.
const paymentSchema = new mongoose.Schema(
  {
    tranId: { type: String, required: true, unique: true }, // PAY-00001
    member: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true, index: true },
    loan: { type: mongoose.Schema.Types.ObjectId, ref: 'Loan', required: true },
    loanCode: String,
    branch: String,
    amount: { type: Number, required: true },
    gateway: { type: String, enum: ['sslcommerz', 'test'], required: true },
    status: { type: String, enum: ['initiated', 'success', 'failed', 'cancelled'], default: 'initiated', index: true },
    sessionKey: String,
    gatewayUrl: String,
    valId: String,
    cardType: String, // e.g. BKASH-BKash, NAGAD-Nagad, VISA-Dutch Bangla
    bankTranId: String,
    failReason: String,
    entryNo: String, // receipt number once it is applied to the loan
    paidAt: Date
  },
  { timestamps: true }
);

module.exports = mongoose.model('Payment', paymentSchema);
