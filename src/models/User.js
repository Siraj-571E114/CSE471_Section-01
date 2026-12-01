const mongoose = require('mongoose');

// Anyone who can log in: members, branch managers and head-office admins.
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, unique: true }, // 01XXXXXXXXX
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['member', 'manager', 'admin'], required: true },
    branch: { type: String }, // managers and members; admins work across branches
    member: { type: mongoose.Schema.Types.ObjectId, ref: 'Member' },
    // Optional. Used for "Continue with Google": the Google account's email must match this.
    email: { type: String, lowercase: true, trim: true, unique: true, sparse: true },
    // Staff who sign up online wait for head office: pending -> active (approved) or rejected.
    status: { type: String, enum: ['active', 'pending', 'rejected'], default: 'active' },
    staffRequest: {
      employeeId: String,
      note: String,
      requestedAt: Date,
      decidedAt: Date,
      decidedBy: String,
      reason: String
    },
    active: { type: Boolean, default: true },
    lastLoginAt: Date
  },
  { timestamps: true }
);

userSchema.methods.toPublic = function toPublic() {
  return { id: this._id, name: this.name, phone: this.phone, email: this.email || null, role: this.role, branch: this.branch || null, member: this.member || null };
};

module.exports = mongoose.model('User', userSchema);
