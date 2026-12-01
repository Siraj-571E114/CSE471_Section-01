const mongoose = require('mongoose');
const { SERVICE_CHARGE_CAP } = require('../config');

// Feature: loan products (Module 1, Member-2).
// annualRate is always stored as a yearly DECLINING-BALANCE rate (%), the basis of the 24% MRA cap.
const loanProductSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, lowercase: true, trim: true }, // e.g. biz
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    frequency: { type: String, enum: ['weekly', 'monthly'], required: true },
    annualRate: { type: Number, required: true, min: 0, max: SERVICE_CHARGE_CAP },
    rateInput: { type: { type: String, enum: ['flat', 'declining'], default: 'declining' }, value: Number },
    minAmount: { type: Number, required: true },
    maxAmount: { type: Number, required: true },
    tenures: { type: [Number], required: true }, // allowed months, e.g. [6, 12, 18]
    active: { type: Boolean, default: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    history: [{ _id: false, by: String, at: { type: Date, default: Date.now }, change: String }]
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

// Monthly rate used by the Assignment 3 instalment rules (24% a year -> 0.02 a month).
loanProductSchema.virtual('monthlyRate').get(function monthlyRate() {
  return this.annualRate / 1200;
});

module.exports = mongoose.model('LoanProduct', loanProductSchema);
