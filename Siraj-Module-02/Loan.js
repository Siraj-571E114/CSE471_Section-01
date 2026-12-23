const mongoose = require('mongoose');

// A loan the member has taken (used for the ladder and eligibility).
// Loans disbursed through Kisti (Module 2, manager review) also link back to their application.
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
    instalmentsOverdue: { type: Number, default: 0 }, // due and still unpaid
    // Set for loans disbursed from an application in Kisti
    application: { type: mongoose.Schema.Types.ObjectId, ref: 'LoanApplication' },
    appCode: String,
    productCode: String,
    tenureMonths: Number,
    instalmentAmount: Number,
    disbursement: { method: String, reference: String, byName: String },
    // Module 3
    frequency: { type: String, enum: ['weekly', 'monthly'] },
    annualRate: Number,
    outstanding: Number, // kept up to date after every payment
    // Member-4: latest repayment-risk score from the daily job
    risk: { _id: false, level: { type: String, enum: ['Low', 'Medium', 'High'] }, score: Number, probability: Number, reasons: [{ _id: false, text: String, direction: String, weight: Number }], scoredAt: Date },
    // Member-4: loan clearance certificate, issued when the last instalment is paid
    clearance: { _id: false, ref: String, issuedAt: Date, emailedAt: Date }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Loan', loanSchema);
