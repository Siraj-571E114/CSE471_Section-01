// Shared shape of an AI document check result (Module 3, Member-1), stored on the document it checked.
module.exports = {
  _id: false,
  status: { type: String, enum: ['pending', 'passed', 'flagged', 'unchecked', 'error'], default: 'pending' },
  documentType: String,
  checks: [{ _id: false, check: String, passed: Boolean, detail: String }],
  reasons: [String],
  advice: String, // what the member is asked to do when it is flagged
  model: String, // e.g. gemini-3.5-flash-lite, or "none" when no AI key is set up
  checkedAt: Date
};
