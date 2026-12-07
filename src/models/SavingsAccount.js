const mongoose = require('mongoose');

// Feature: savings account and passbook (Module 2, Member-1).
// Every approved member has exactly one savings account. The balance itself lives on Member.savingsBalance
// (it is what the collection sheet and the loan ladder already use); this record gives the account its
// number and remembers the balance carried over from the paper passbook ("brought forward").
const savingsAccountSchema = new mongoose.Schema(
  {
    accountNo: { type: String, required: true, unique: true }, // SA-1001
    member: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true, unique: true },
    branch: { type: String, required: true, index: true },
    openedAt: { type: Date, default: Date.now },
    broughtForward: { type: Number, default: 0 }, // balance before the first entry in Kisti
    minimumBalance: { type: Number, default: 200 }, // used later by savings withdrawals (Module 3)
    status: { type: String, enum: ['active', 'closed'], default: 'active' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('SavingsAccount', savingsAccountSchema);
