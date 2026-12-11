const mongoose = require('mongoose');

// Every question asked to the help assistant, so managers can see what members ask and add FAQ
// entries for the ones it could not answer (Module 3, Member-2).
const assistantQuestionSchema = new mongoose.Schema(
  {
    member: { type: mongoose.Schema.Types.ObjectId, ref: 'Member' },
    branch: String,
    question: { type: String, required: true },
    language: { type: String, enum: ['en', 'bn'] },
    answer: String,
    answerable: Boolean,
    source: { type: String, enum: ['gemini', 'faq', 'account', 'none'] },
    faqCodes: [String],
    handled: { type: Boolean, default: false } // a manager added an FAQ for it
  },
  { timestamps: true }
);

module.exports = mongoose.model('AssistantQuestion', assistantQuestionSchema);
