const mongoose = require('mongoose');

const STATUSES = ['Submitted', 'Under Review', 'Changes Requested', 'Approved', 'Rejected', 'Disbursed', 'Closed'];

const documentSchema = new mongoose.Schema(
  {
    originalName: String,
    fileName: String,
    mimeType: String,
    size: Number,
    uploadedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const historySchema = new mongoose.Schema(
  {
    status: { type: String, enum: STATUSES, required: true },
    note: String,
    at: { type: Date, default: Date.now }
  },
  { _id: false }
);

const loanApplicationSchema = new mongoose.Schema(
  {
    appCode: { type: String, required: true, unique: true }, // e.g. KST-A-3400
    member: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
    productCode: { type: String, required: true },
    amount: { type: Number, required: true },
    tenureMonths: { type: Number, required: true },
    purpose: { type: String, required: true },
    monthlyIncome: { type: Number, required: true },
    monthlyExpenses: { type: Number, required: true },
    monthlyInstalment: { type: Number, required: true },
    totalRepayable: { type: Number, required: true },
    documents: { type: [documentSchema], default: [] },
    status: { type: String, enum: STATUSES, default: 'Submitted' },
    history: { type: [historySchema], default: [] }
  },
  { timestamps: true }
);

loanApplicationSchema.statics.STATUSES = STATUSES;

module.exports = mongoose.model('LoanApplication', loanApplicationSchema);
