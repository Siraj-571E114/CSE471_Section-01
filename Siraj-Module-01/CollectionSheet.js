const mongoose = require('mongoose');

// The record of one samity meeting's collections. One per samity per date, locked once saved.
const collectionSheetSchema = new mongoose.Schema(
  {
    samity: { type: mongoose.Schema.Types.ObjectId, ref: 'Samity', required: true },
    date: { type: String, required: true }, // YYYY-MM-DD (Asia/Dhaka)
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    recordedByName: String,
    totals: { expectedSavings: Number, expectedInstalments: Number, savings: Number, instalments: Number },
    entries: [{ _id: false, member: { type: mongoose.Schema.Types.ObjectId, ref: 'Member' }, savings: Number, instalment: Number, absent: Boolean }]
  },
  { timestamps: true }
);

collectionSheetSchema.index({ samity: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('CollectionSheet', collectionSheetSchema);
