const mongoose = require('mongoose');

// Feature: online instalment payment (Module 3, Member-3). One record per checkout attempt.
// Gateway "sslcommerz" (sandbox, supports bKash, Nagad and cards) or "test" when no keys are set
// (or when the SSLCommerz sandbox cannot be reached; the reason is kept in "note").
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
    gatewayTranId: { type: String, index: true, sparse: true }, // tran_id sent to SSLCommerz: PAY-00001-<time>, unique for the store
    note: String, // e.g. why the test checkout was used instead of SSLCommerz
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
