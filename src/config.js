// Loads settings. A ".env" file is optional; defaults are used if it is missing.
const fs = require('fs');
const path = require('path');

const envFile = path.join(__dirname, '..', '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

function cloudinaryConfig() {
  const m = /^cloudinary:\/\/([^:]+):([^@]+)@([^/?#\s]+)/.exec(String(process.env.CLOUDINARY_URL || '').trim().replace(/^CLOUDINARY_URL=/, ''));
  if (m) return { cloud_name: m[3], api_key: decodeURIComponent(m[1]), api_secret: decodeURIComponent(m[2]) };
  return {
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME || '',
    api_key: process.env.CLOUDINARY_API_KEY || '',
    api_secret: process.env.CLOUDINARY_API_SECRET || ''
  };
}

// On Vercel only /tmp can be written (and it is wiped between runs): photos should go to Cloudinary there.
const ON_VERCEL = Boolean(process.env.VERCEL);

module.exports = {
  ON_VERCEL,
  // Port = last four digits of student ID 23101237
  PORT: Number(process.env.PORT) || 1237,
  MONGO_URI: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kisti',
  JWT_SECRET: process.env.JWT_SECRET || 'kisti-dev-secret-change-me',
  JWT_EXPIRES_IN: '7d',
  UPLOAD_DIR: ON_VERCEL ? '/tmp/uploads' : path.join(__dirname, '..', 'uploads'),
  // Either the three CLOUDINARY_* values, or the one line CLOUDINARY_URL=cloudinary://<key>:<secret>@<cloud name>
  // (copied from the Cloudinary console). CLOUDINARY_URL wins when both are set.
  CLOUDINARY: cloudinaryConfig(),
  // SMS gateway (optional). Without keys, messages are logged as "simulated" and nothing is sent.
  SMS: {
    provider: (process.env.SMS_PROVIDER || '').toLowerCase(), // telegram | sendmysms | alpha | bulksmsbd | twilio | simulated | (empty = pick automatically)
    sendmysms: { username: process.env.SENDMYSMS_USER || '', apiKey: process.env.SENDMYSMS_API_KEY || '' },
    alpha: { apiKey: process.env.ALPHA_SMS_API_KEY || '', senderId: process.env.ALPHA_SMS_SENDER_ID || '' },
    bulksmsbd: { apiKey: process.env.BULKSMSBD_API_KEY || '', senderId: process.env.BULKSMSBD_SENDER_ID || '' },
    twilio: { accountSid: process.env.TWILIO_ACCOUNT_SID || '', authToken: process.env.TWILIO_AUTH_TOKEN || '', from: process.env.TWILIO_FROM || '' },
    // Public address of this API (e.g. an ngrok URL) so Twilio can report delivery. Optional.
    publicApiUrl: (process.env.PUBLIC_API_URL || '').replace(/\/$/, '')
  },
  // Telegram bot instead of paid SMS (free). Create the bot with @BotFather and paste its token here.
  TELEGRAM: {
    botToken: process.env.TELEGRAM_BOT_TOKEN || '',
    botUsername: (process.env.TELEGRAM_BOT_USERNAME || '').replace(/^@/, ''),
    webhookSecret: process.env.TELEGRAM_WEBHOOK_SECRET || '', // only for hosting; empty = long polling
    apiBase: (process.env.TELEGRAM_API_BASE || 'https://api.telegram.org').replace(/\/$/, '') // change only for tests
  },
  // ---------- Module 3 (all optional; without keys each one runs in a clearly marked test mode) ----------
  // Google Gemini: AI document check (Member-1), help assistant (Member-2), AI briefs in the manager's queue.
  // Google Cloud Vision OCR: reads the name, NID number and date of birth from the NID photo (Member-1).
  VISION: { apiKey: process.env.GOOGLE_VISION_API_KEY || '' },
  // Free NID readers without a card: OCR.space (free key by email) and Tesseract.js (runs here, no key; OCR_TESSERACT=off to disable).
  OCRSPACE: { apiKey: process.env.OCRSPACE_API_KEY || '' },
  TESSERACT: { enabled: process.env.OCR_TESSERACT !== 'off', cachePath: process.env.TESSERACT_CACHE || (ON_VERCEL ? '/tmp/tesseract' : path.join(__dirname, '..', '.cache', 'tesseract')) },
  GEMINI: { apiKey: process.env.GEMINI_API_KEY || '', model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite' },
  // SSLCommerz sandbox (bKash, Nagad, cards) for online instalment payment (Member-3).
  SSLCOMMERZ: {
    storeId: process.env.SSLCOMMERZ_STORE_ID || '',
    storePassword: process.env.SSLCOMMERZ_STORE_PASSWORD || '',
    live: process.env.SSLCOMMERZ_LIVE === 'true', // false = sandbox.sslcommerz.com
    apiBase: (process.env.SSLCOMMERZ_API_BASE || '').replace(/\/+$/, '') // change only for tests
  },
  // Email for monthly statements and clearance certificates (Member-4): Resend or SendGrid.
  EMAIL: {
    provider: (process.env.EMAIL_PROVIDER || '').toLowerCase(),
    resendKey: process.env.RESEND_API_KEY || '',
    sendgridKey: process.env.SENDGRID_API_KEY || '',
    from: process.env.EMAIL_FROM || 'Kisti <onboarding@resend.dev>'
  },
  // Where the website runs (payment gateways send the member back here) and where this API is reached.
  CLIENT_URL: (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, ''),
  API_URL: (process.env.PUBLIC_API_URL || 'http://127.0.0.1:' + (Number(process.env.PORT) || 1237)).replace(/\/+$/, ''),
  // Scheduled jobs: reminders + risk scoring every day, statements every month (Member-4).
  JOBS: {
    enabled: process.env.JOBS_ENABLED !== 'false',
    dailyAtHour: Number(process.env.JOBS_DAILY_HOUR || 8), // Dhaka time
    cronSecret: process.env.CRON_SECRET || '' // for Vercel Cron: GET /api/cron/daily with "Authorization: Bearer <secret>"
  },
  // Savings withdrawal: share of the loan still owed that stays locked in savings while a loan is active (Member-1).
  WITHDRAWAL_LOCK_SHARE: Math.min(1, Math.max(0, Number(process.env.WITHDRAWAL_LOCK_SHARE || 0.1))),
  BRANCHES: ['Mirpur', 'Mohammadpur'],
  WEEKDAYS: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  SERVICE_CHARGE_CAP: 24 // % a year, declining balance (MRA cap)
};
