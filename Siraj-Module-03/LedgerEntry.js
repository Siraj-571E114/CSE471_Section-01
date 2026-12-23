const mongoose = require('mongoose');

// Append-only money record. Entries are never edited or deleted:
// a mistake is fixed by a "reversal" entry that points back to the original.
const ledgerEntrySchema = new mongoose.Schema(
  {
    entryNo: { type: String, required: true, unique: true }, // receipt number R-0501
    member: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true, index: true },
    branch: { type: String, required: true },
    type: { type: String, enum: ['savings_deposit', 'savings_withdrawal', 'instalment_payment', 'reversal'], required: true },
    amount: { type: Number, required: true, min: 1 },
    note: String,
    samity: { type: mongoose.Schema.Types.ObjectId, ref: 'Samity' },
    sheet: { type: mongoose.Schema.Types.ObjectId, ref: 'CollectionSheet' },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    recordedByName: String,
    allocations: [{ _id: false, instalment: { type: mongoose.Schema.Types.ObjectId, ref: 'Instalment' }, amount: Number }],
    reversalOf: { type: mongoose.Schema.Types.ObjectId, ref: 'LedgerEntry' },
    reversedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'LedgerEntry' },
    reason: String, // reversal reason
    disputed: { type: Boolean, default: false },
    // Module 3: how the money came in (cash at a meeting or the branch, or paid online), and links
    channel: { type: String, enum: ['cash', 'online'], default: 'cash' },
    loan: { type: mongoose.Schema.Types.ObjectId, ref: 'Loan' },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment' },
    withdrawal: { type: mongoose.Schema.Types.ObjectId, ref: 'WithdrawalRequest' },
    dispute: { type: mongoose.Schema.Types.ObjectId, ref: 'Complaint' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('LedgerEntry', ledgerEntrySchema);
