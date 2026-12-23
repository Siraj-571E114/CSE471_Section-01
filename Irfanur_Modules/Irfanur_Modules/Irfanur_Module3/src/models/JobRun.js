const mongoose = require('mongoose');

// One record per run of a scheduled job (daily reminders + risk scoring, monthly statements),
// so a job runs once per day even if the server restarts (Module 3, Member-4).
const jobRunSchema = new mongoose.Schema(
  {
    job: { type: String, required: true }, // daily | monthly
    key: { type: String, required: true }, // 2026-12-09 or 2026-11
    trigger: { type: String, enum: ['schedule', 'manual', 'cron', 'seed'], default: 'schedule' },
    status: { type: String, enum: ['running', 'done', 'failed'], default: 'running' },
    result: mongoose.Schema.Types.Mixed,
    error: String,
    startedAt: { type: Date, default: Date.now },
    finishedAt: Date,
    byName: String
  },
  { timestamps: true }
);

jobRunSchema.index({ job: 1, key: 1 });

module.exports = mongoose.model('JobRun', jobRunSchema);
