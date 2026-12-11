const mongoose = require('mongoose');

// Save-and-resume (Module 3, faculty suggestion): a half-filled form kept on the server so it can be
// resumed later or on another device. Logged-in members have one draft per form; people applying for
// membership (not logged in yet) get a resume code that works together with their phone number.
// Passwords and photos are never stored here.
const draftSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ['loan_application', 'membership_application', 'withdrawal'], required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    resumeCode: { type: String, index: true }, // public drafts only, e.g. K7Q2M9
    phone: String, // public drafts only: must match to resume
    step: { type: Number, default: 0 },
    data: { type: mongoose.Schema.Types.Mixed, default: {} },
    expiresAt: { type: Date, required: true }
  },
  { timestamps: true, minimize: false }
);

draftSchema.index({ user: 1, kind: 1 }, { unique: true, partialFilterExpression: { user: { $exists: true } } });
draftSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // MongoDB removes old drafts by itself

module.exports = mongoose.model('Draft', draftSchema);
