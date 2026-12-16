// Telegram instead of SMS (Module 2, Member-4). Connect / disconnect a Telegram chat, and receive the
// bot's updates by webhook when the server is hosted (long polling is used otherwise; see server.js).
const telegram = require('../services/telegram');
const TelegramLink = require('../models/TelegramLink');
const { TELEGRAM, SMS } = require('../config');
const { HttpError, asyncHandler, ok } = require('../utils/http');

const needBot = () => { if (!telegram.configured()) throw new HttpError(503, 'Telegram is not set up on this server (TELEGRAM_BOT_TOKEN in .env)'); };

// GET /api/telegram/info   (public) is the bot set up, and its t.me link (for applicants without a login)
exports.info = asyncHandler(async (req, res) => ok(res, await telegram.status(null)));

// GET /api/telegram/me   (logged in) am I connected?
exports.me = asyncHandler(async (req, res) => ok(res, { ...(await telegram.status(req.user.phone)), phone: req.user.phone }));

// POST /api/telegram/me/link   (logged in) one-time link that connects this account's phone number
exports.link = asyncHandler(async (req, res) => {
  needBot();
  const r = await telegram.startLink(req.user.phone).catch((e) => { throw new HttpError(400, e.message); });
  if (!r.url) throw new HttpError(503, 'Could not reach Telegram to find the bot name. Set TELEGRAM_BOT_USERNAME in .env.');
  ok(res, r, 200, 'Open the link, then press Start in Telegram.');
});

// DELETE /api/telegram/me   (logged in) stop Telegram messages
exports.unlink = asyncHandler(async (req, res) => { await telegram.unlink(req.user.phone); ok(res, await telegram.status(req.user.phone), 200, 'Telegram disconnected'); });

// POST /api/telegram/webhook   (Telegram; header X-Telegram-Bot-Api-Secret-Token must match)
exports.webhook = asyncHandler(async (req, res) => {
  if (!TELEGRAM.webhookSecret || req.headers['x-telegram-bot-api-secret-token'] !== TELEGRAM.webhookSecret) throw new HttpError(401, 'Not allowed');
  await telegram.handleUpdate(req.body).catch((e) => console.error('[Telegram]', e.message));
  res.json({ ok: true });
});

// POST /api/telegram/webhook/setup   (admin) points the bot at PUBLIC_API_URL/api/telegram/webhook
exports.setupWebhook = asyncHandler(async (req, res) => {
  needBot();
  if (!TELEGRAM.webhookSecret || !SMS.publicApiUrl) throw new HttpError(400, 'Set TELEGRAM_WEBHOOK_SECRET and PUBLIC_API_URL in .env first');
  await telegram.setWebhook(SMS.publicApiUrl);
  ok(res, { url: SMS.publicApiUrl + '/api/telegram/webhook' }, 200, 'Webhook set');
});

// GET /api/telegram/links   (admin) who is connected
exports.links = asyncHandler(async (req, res) => {
  const rows = await TelegramLink.find({ active: true }).sort('-linkedAt').limit(200).lean();
  ok(res, { count: rows.length, links: rows.map((l) => ({ phone: l.phone, telegramName: l.telegramName, telegramUsername: l.telegramUsername, linkedAt: l.linkedAt, linkedBy: l.linkedBy })) });
});
