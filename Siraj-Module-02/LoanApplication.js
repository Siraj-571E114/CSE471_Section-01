const mongoose = require('mongoose');

const aiCheck = require('./aiCheck');
const STATUSES = ['Submitted', 'Under Review', 'Changes Requested', 'Approved', 'Rejected', 'Disbursed', 'Closed'];

const documentSchema = new mongoose.Schema(
  {
    originalName: String,
    fileName: String,
    mimeType: String,
    size: Number,
    uploadedAt: { type: Date, default: Date.now },
    aiCheck: aiCheck, // Module 3 (Member-1)
    replacedBy: String // fileName of the clearer copy that replaced a flagged one
  },
  { _id: false }
);

const historySchema = new mongoose.Schema(
  {
    status: { type: String, enum: STATUSES, required: true },
    note: String,
    by: String, // who caused the change (member or manager name)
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
    history: { type: [historySchema], default: [] },
    branch: { type: String, index: true }, // copied from the member when the application is made
    // Module 2, Member-3: the manager's review, decision and disbursement
    review: { startedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, startedByName: String, startedAt: Date },
    decision: {
      outcome: { type: String, enum: ['approve', 'reject', 'changes'] },
      reason: String,
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      byName: String,
      at: Date
    },
    disbursement: {
      amount: Number,
      date: String, // YYYY-MM-DD (Asia/Dhaka)
      method: { type: String, enum: ['cash', 'bkash', 'nagad', 'bank'] },
      reference: String,
      loanCode: String,
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      byName: String,
      at: Date
    },
    // Module 3 (triage): the AI brief a manager asked for
    aiBrief: { _id: false, text: String, source: String, at: Date }
  },
  { timestamps: true }
);

loanApplicationSchema.statics.STATUSES = STATUSES;

module.exports = mongoose.model('LoanApplication', loanApplicationSchema);
