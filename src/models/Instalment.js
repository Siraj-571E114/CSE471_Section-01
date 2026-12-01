const mongoose = require('mongoose');

// One scheduled instalment of an active loan. (The full schedule generator is a Module 3 feature;
// Module 1 only reads dues for the collection sheet and records payments against them.)
const instalmentSchema = new mongoose.Schema(
  {
    loan: { type: mongoose.Schema.Types.ObjectId, ref: 'Loan', required: true },
    member: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true, index: true },
    seq: { type: Number, required: true },
    dueDate: { type: Date, required: true },
    amount: { type: Number, required: true },
    paidAmount: { type: Number, default: 0 }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Instalment', instalmentSchema);
