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
    paidAmount: { type: Number, default: 0 },
    // Module 3 (Member-3): payment details, and (Member-4) which reminder SMS were sent
    principal: Number,
    serviceCharge: Number,
    paidAt: Date, // when it became fully paid (on time = within 3 days of the due date)
    payments: [{ _id: false, entryNo: String, amount: Number, at: Date, channel: { type: String, enum: ['cash', 'online'] } }],
    reminders: [{ type: String, enum: ['due_tomorrow', 'overdue_1', 'overdue_7'] }]
  },
  { timestamps: true }
);

instalmentSchema.index({ loan: 1, seq: 1 });

module.exports = mongoose.model('Instalment', instalmentSchema);
