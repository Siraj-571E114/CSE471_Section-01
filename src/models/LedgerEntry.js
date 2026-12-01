const mongoose = require('mongoose');

// Append-only money record. Entries are never edited or deleted:
// a mistake is fixed by a "reversal" entry that points back to the original.
const ledgerEntrySchema = new mongoose.Schema(
  {
    entryNo: { type: String, required: true, unique: true }, // receipt number R-0501
    member: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true, index: true },
    branch: { type: String, required: true },
    type: { type: String, enum: ['savings_deposit', 'instalment_payment', 'reversal'], required: true },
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
    dispute: { type: mongoose.Schema.Types.ObjectId, ref: 'Complaint' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('LedgerEntry', ledgerEntrySchema);
