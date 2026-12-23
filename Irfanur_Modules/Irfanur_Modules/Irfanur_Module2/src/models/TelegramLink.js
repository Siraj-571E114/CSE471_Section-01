// Telegram instead of SMS (Module 2, Member-4, faculty suggestion): which Telegram chat belongs to which
// phone number. A person links by sharing their phone number with the Kisti bot, or by pressing
// "Connect Telegram" in Kisti (a one-time start code). Messages to that phone then go to this chat.
const mongoose = require('mongoose');

const telegramLinkSchema = new mongoose.Schema(
  {
    phone: { type: String, required: true, unique: true }, // 01712345678
    chatId: { type: String, default: null },
    active: { type: Boolean, default: false },
    telegramName: String,
    telegramUsername: String,
    linkedAt: Date,
    linkedBy: { type: String, enum: ['contact', 'start_code'] },
    startCode: { type: String, index: true, sparse: true }, // one-time code for t.me/<bot>?start=<code>
    startCodeExpires: Date
  },
  { timestamps: true }
);

module.exports = mongoose.model('TelegramLink', telegramLinkSchema);
