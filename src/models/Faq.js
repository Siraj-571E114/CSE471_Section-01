const mongoose = require('mongoose');

// Feature: help assistant (Module 3, Member-2). Managers write the answers; the assistant may only
// use these entries and the member's own account data.
const faqSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true }, // F-001
    category: { type: String, enum: ['loans', 'savings', 'payments', 'membership', 'other'], default: 'other' },
    question: { type: String, required: true, trim: true },
    answer: { type: String, required: true, trim: true },
    questionBn: { type: String, trim: true, default: '' },
    answerBn: { type: String, trim: true, default: '' },
    tags: [String],
    active: { type: Boolean, default: true },
    updatedByName: String,
    timesUsed: { type: Number, default: 0 }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Faq', faqSchema);
