const mongoose = require('mongoose');

const ACTIONS = [
  'submitted', 'edited', 'resubmitted', 'withdrawn', 'document_added',
  'review_started', 'approved', 'rejected', 'changes_requested', 'disbursed', 'closed'
];

// Feature: manager loan review (Module 2, Member-3). Every decision on a loan application is written here.
// The log is append-only: a saved entry can never be changed (see the hooks below).
const loanAuditSchema = new mongoose.Schema(
  {
    application: { type: mongoose.Schema.Types.ObjectId, ref: 'LoanApplication' },
    appCode: { type: String, required: true, index: true },
    member: { type: mongoose.Schema.Types.ObjectId, ref: 'Member' },
    memberCode: String,
    memberName: String,
    branch: { type: String, index: true },
    action: { type: String, enum: ACTIONS, required: true },
    fromStatus: String,
    toStatus: String,
    reason: String,
    details: { type: mongoose.Schema.Types.Mixed },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    actorName: String,
    actorRole: { type: String, enum: ['member', 'manager', 'admin', 'api'] },
    at: { type: Date, default: Date.now, index: true }
  },
  { timestamps: false }
);

function refuseChange(next) {
  next(new Error('Audit log entries cannot be changed'));
}
loanAuditSchema.pre(['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'findOneAndReplace'], refuseChange);
loanAuditSchema.pre('save', function onSave(next) {
  if (!this.isNew) return refuseChange(next);
  next();
});

loanAuditSchema.statics.ACTIONS = ACTIONS;

module.exports = mongoose.model('LoanAudit', loanAuditSchema);
