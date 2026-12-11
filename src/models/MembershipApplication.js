const mongoose = require('mongoose');

const STATUSES = ['Pending', 'Approved', 'Rejected'];
const photo = { _id: false, url: String, key: String };
const aiCheck = require('./aiCheck');

// Feature: membership application (Module 1, Member-1).
const membershipApplicationSchema = new mongoose.Schema(
  {
    appNo: { type: String, required: true, unique: true }, // MA-0001
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true },
    email: { type: String, lowercase: true, trim: true }, // optional, for monthly statements by email
    passwordHash: { type: String, required: true }, // becomes the login password once approved
    nid: { type: String, required: true, index: true }, // digits only
    dob: { type: Date, required: true },
    address: { line: String, upazila: String, district: String },
    occupation: { type: String, required: true },
    monthlyIncome: { type: Number, required: true },
    branch: { type: String, required: true },
    nominee: { name: String, relation: String, phone: String, nid: String },
    photos: { nid: photo, self: photo },
    // Module 3 (Member-1): AI check of the NID photo; re-uploads after a flag are counted
    aiCheck: aiCheck,
    nidReuploads: { type: Number, default: 0 },
    // Module 3 (triage): the AI brief a manager asked for, kept so it is not generated twice
    aiBrief: { _id: false, text: String, source: String, at: Date },
    status: { type: String, enum: STATUSES, default: 'Pending', index: true },
    decision: { by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, byName: String, at: Date, reason: String },
    history: [{ _id: false, status: { type: String, enum: STATUSES }, note: String, by: String, at: { type: Date, default: Date.now } }],
    member: { type: mongoose.Schema.Types.ObjectId, ref: 'Member' }
  },
  { timestamps: true }
);

membershipApplicationSchema.statics.STATUSES = STATUSES;

module.exports = mongoose.model('MembershipApplication', membershipApplicationSchema);
