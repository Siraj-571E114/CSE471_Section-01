const mongoose = require('mongoose');
const { WEEKDAYS } = require('../config');

// Feature: samities (Module 1, Member-3). A samity is a member group that meets once a week.
const samitySchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true }, // S-01
    name: { type: String, required: true, trim: true },
    area: { type: String, required: true, trim: true },
    branch: { type: String, required: true },
    meetingDay: { type: String, enum: WEEKDAYS, required: true },
    manager: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    members: [
      {
        _id: false,
        member: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
        joinedAt: { type: Date, default: Date.now },
        leftAt: { type: Date, default: null }
      }
    ]
  },
  { timestamps: true }
);

samitySchema.index({ branch: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Samity', samitySchema);
