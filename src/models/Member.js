const mongoose = require('mongoose');

const memberSchema = new mongoose.Schema(
  {
    memberCode: { type: String, required: true, unique: true }, // e.g. M-1001
    name: { type: String, required: true },
    phone: { type: String, required: true },
    nid: { type: String, unique: true, sparse: true }, // normalised digits only
    branch: { type: String, default: 'Mirpur' },
    samity: { type: String, default: '' }, // current samity name (for display)
    membershipStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    joinedAt: { type: Date, required: true },
    savingsBalance: { type: Number, default: 0 },
    expectedWeeklySavings: { type: Number, default: 100 },
    monthlyIncome: { type: Number, default: 0 },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Member', memberSchema);
