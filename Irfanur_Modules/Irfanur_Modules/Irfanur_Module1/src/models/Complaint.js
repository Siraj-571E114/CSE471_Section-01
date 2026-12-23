const mongoose = require('mongoose');

const CATEGORIES = ['loan', 'payment', 'staff', 'other'];
const STATUSES = ['Open', 'In Progress', 'Resolved'];

// Feature: complaints and flagged entries (Module 1, Member-4).
const complaintSchema = new mongoose.Schema(
  {
    ticketNo: { type: String, required: true, unique: true }, // C-0101
    member: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true, index: true },
    branch: { type: String, required: true },
    category: { type: String, enum: CATEGORIES, required: true },
    subject: { type: String, required: true, trim: true },
    status: { type: String, enum: STATUSES, default: 'Open' },
    assignedTo: { type: String, enum: ['manager', 'admin'], required: true },
    ledgerEntry: { type: mongoose.Schema.Types.ObjectId, ref: 'LedgerEntry' }, // set when a member flags an entry
    messages: [
      {
        _id: false,
        kind: { type: String, enum: ['message', 'status'], default: 'message' },
        authorRole: { type: String, enum: ['member', 'manager', 'admin', 'system'] },
        authorName: String,
        author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        text: String,
        at: { type: Date, default: Date.now }
      }
    ],
    resolution: { note: String, byName: String, at: Date }
  },
  { timestamps: true }
);

complaintSchema.statics.CATEGORIES = CATEGORIES;
complaintSchema.statics.STATUSES = STATUSES;

module.exports = mongoose.model('Complaint', complaintSchema);
