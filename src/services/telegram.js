// Telegram Bot API (free) as the message channel instead of paid SMS (Module 2, Member-4).
// The bot does two things: (1) links a Telegram chat to a phone number, (2) delivers Kisti messages.
// Updates arrive by long polling while the server runs (no public address needed), or by a webhook when
// TELEGRAM_WEBHOOK_SECRET and PUBLIC_API_URL are set (for hosting).
const crypto = require('crypto');
const TelegramLink = require('../models/TelegramLink');
const { TELEGRAM } = require('../config');
const { normalizePhone, isValidPhone } = require('./validation');

const configured = () => Boolean(TELEGRAM.botToken);
let botUsername = TELEGRAM.botUsername || null;

async function call(method, body = {}, timeoutMs = 15000) {
  const r = await fetch(TELEGRAM.apiBase + '/bot' + TELEGRAM.botToken + '/' + method, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs)
  });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) {
    const e = new Error('Telegram ' + (j.error_code || r.status) + ': ' + (j.description || 'request failed'));
    e.code = j.error_code || r.status;
    e.description = j.description || '';
    e.retryAfter = j.parameters && j.parameters.retry_after;
    throw e;
  }
  return j.result;
}

async function getBotUsername() {
  if (botUsername || !configured()) return botUsername;
  try { botUsername = (await call('getMe')).username; } catch (e) { console.warn('[Telegram] getMe failed: ' + e.message); }
  return botUsername;
}

// ---------- Pure: what an incoming update means ----------
// { kind: 'start', code } | { kind: 'contact', phone, own } | { kind: 'stop' } | { kind: 'help' } | { kind: 'ignore' }
function parseUpdate(update) {
  const m = update && (update.message || update.edited_message);
  if (!m || !m.chat || m.chat.type !== 'private') return { kind: 'ignore' };
  const base = { chatId: String(m.chat.id), name: [m.from && m.from.first_name, m.from && m.from.last_name].filter(Boolean).join(' '), username: m.from && m.from.username };
  if (m.contact) {
    const phone = normalizePhone(m.contact.phone_number);
    // Only the person's own number counts (a forwarded contact card has someone else's user_id).
    return { ...base, kind: 'contact', phone, own: Boolean(m.from && m.contact.user_id === m.from.id), valid: isValidPhone(phone) };
  }
  const text = String(m.text || '').trim();
  const start = text.match(/^\/start(?:@\w+)?(?:\s+([A-Za-z0-9_-]{4,64}))?$/);
  if (start) return { ...base, kind: 'start', code: start[1] || null };
  if (/^\/stop\b/.test(text)) return { ...base, kind: 'stop' };
  return { ...base, kind: 'help' };
}

const SHARE_KEYBOARD = { keyboard: [[{ text: '📱 Share my phone number · ফোন নম্বর দিন', request_contact: true }]], resize_keyboard: true, one_time_keyboard: true };
const NO_KEYBOARD = { remove_keyboard: true };
const masked = (p) => p.slice(0, 3) + '•••••' + p.slice(-3);

async function link(phone, info, by) {
  await TelegramLink.updateMany({ chatId: info.chatId, phone: { $ne: phone } }, { active: false, chatId: null }); // one chat, one number
  return TelegramLink.findOneAndUpdate({ phone }, {
    chatId: info.chatId, active: true, telegramName: info.name, telegramUsername: info.username, linkedAt: new Date(), linkedBy: by,
    $unset: { startCode: 1, startCodeExpires: 1 }
  }, { upsert: true, new: true });
}

async function reply(chatId, text, markup) {
  try { await call('sendMessage', { chat_id: chatId, text, ...(markup ? { reply_markup: markup } : {}) }); } catch (e) { console.warn('[Telegram] reply failed: ' + e.message); }
}

async function handleUpdate(update) {
  const u = parseUpdate(update);
  if (u.kind === 'ignore') return u;
  if (u.kind === 'start' && u.code) {
    const l = await TelegramLink.findOne({ startCode: u.code, startCodeExpires: { $gt: new Date() } });
    if (l) {
      await link(l.phone, u, 'start_code');
      await reply(u.chatId, '✅ Connected to Kisti for ' + masked(l.phone) + '. Kisti messages will now come here instead of SMS.\n✅ কিস্তি সংযুক্ত হয়েছে। এখন থেকে বার্তা এখানে আসবে।\n\nSend /stop to stop.', NO_KEYBOARD);
      return { ...u, linked: l.phone };
    }
    await reply(u.chatId, 'That link has expired. Press the button below to connect with your phone number instead.', SHARE_KEYBOARD);
    return u;
  }
  if (u.kind === 'start' || u.kind === 'help') {
    const current = await TelegramLink.findOne({ chatId: u.chatId, active: true }).lean();
    if (current) {
      await reply(u.chatId, '✅ You are connected for ' + masked(current.phone) + '. Kisti messages for that number come here.\nTo use another number, share it with the button below. Send /stop to stop.', SHARE_KEYBOARD);
      return u;
    }
    await reply(u.chatId, 'Welcome to Kisti 👋\nPress the button below to share your phone number. Then Kisti messages for that number (loan, savings, complaint updates and receipts) come here, free.\n\nকিস্তিতে স্বাগতম। নিচের বোতাম চেপে আপনার ফোন নম্বর দিন।', SHARE_KEYBOARD);
    return u;
  }
  if (u.kind === 'contact') {
    if (!u.own) { await reply(u.chatId, 'Please share your own number with the button, not someone else\'s contact.', SHARE_KEYBOARD); return u; }
    if (!u.valid) { await reply(u.chatId, 'Kisti works with Bangladeshi mobile numbers (01XXXXXXXXX). This number cannot be used.', NO_KEYBOARD); return u; }
    await link(u.phone, u, 'contact');
    await reply(u.chatId, '✅ Connected for ' + masked(u.phone) + '. Kisti messages for this number will now come here.\n✅ সংযুক্ত হয়েছে। Send /stop to stop.', NO_KEYBOARD);
    return { ...u, linked: u.phone };
  }
  if (u.kind === 'stop') {
    await TelegramLink.updateMany({ chatId: u.chatId }, { active: false, chatId: null });
    await reply(u.chatId, 'Stopped. Kisti will not send messages here any more. Send /start to connect again.', NO_KEYBOARD);
  }
  return u;
}

// ---------- Sending (used by services/sms.js as the "telegram" provider) ----------
const MAX_TEXT = 4096; // Telegram's limit for one message

async function sendTelegram(to, text) {
  const phone = normalizePhone(to);
  const l = await TelegramLink.findOne({ phone, active: true, chatId: { $ne: null } }).lean();
  const bot = await getBotUsername();
  if (!l) throw new Error('Not on Telegram yet: ' + phone + ' has not connected Kisti on Telegram' + (bot ? ' (open t.me/' + bot + ' and share the phone number)' : '') + '. Press "Send again" after they connect.');
  const body = String(text || '');
  try {
    const m = await call('sendMessage', { chat_id: l.chatId, text: body.length > MAX_TEXT ? body.slice(0, MAX_TEXT - 1) + '…' : body });
    return { status: 'delivered', providerMessageId: 'tg:' + l.chatId + ':' + m.message_id };
  } catch (e) {
    // 403: the person blocked the bot or deleted their account. 400 "chat not found": the chat is gone.
    // Either way this link no longer works: switch it off so they are asked to connect again.
    if (e.code === 403 || (e.code === 400 && /chat not found|user not found/i.test(e.description))) {
      await TelegramLink.updateOne({ _id: l._id }, { active: false, chatId: null });
      throw new Error('Telegram chat for ' + phone + ' no longer works (' + (e.description || e.message) + '). They need to connect Kisti on Telegram again.');
    }
    if (e.code === 429) throw new Error('Telegram is limiting messages; press "Send again" in ' + (e.retryAfter || 30) + ' seconds.');
    throw e;
  }
}

// ---------- For a logged-in user: one-time "Connect Telegram" link ----------
async function startLink(rawPhone) {
  const phone = normalizePhone(rawPhone);
  if (!isValidPhone(phone)) throw new Error('This account has no Bangladeshi mobile number (01XXXXXXXXX) to connect');
  const code = crypto.randomBytes(12).toString('base64url');
  await TelegramLink.findOneAndUpdate({ phone }, { $set: { startCode: code, startCodeExpires: new Date(Date.now() + 30 * 60000) }, $setOnInsert: { phone } }, { upsert: true });
  const bot = await getBotUsername();
  return { url: bot ? 'https://t.me/' + bot + '?start=' + code : null, expiresInMinutes: 30 };
}

async function status(rawPhone) {
  const phone = rawPhone ? normalizePhone(rawPhone) : null;
  const l = phone ? await TelegramLink.findOne({ phone }).lean() : null;
  const bot = await getBotUsername();
  return { configured: configured(), botUsername: bot, botUrl: bot ? 'https://t.me/' + bot : null, connected: Boolean(l && l.active && l.chatId), telegramName: l && l.active ? l.telegramName : null, linkedAt: l && l.active ? l.linkedAt : null };
}

async function unlink(rawPhone) {
  const phone = normalizePhone(rawPhone);
  const l = await TelegramLink.findOne({ phone, active: true });
  if (l && l.chatId) await reply(l.chatId, 'You disconnected Telegram in Kisti, so Kisti messages will not come here. Send /start to connect again.', NO_KEYBOARD);
  await TelegramLink.updateOne({ phone }, { active: false, chatId: null });
}

// ---------- Receiving updates ----------
let polling = false;
async function startPolling() {
  if (!configured() || polling || TELEGRAM.webhookSecret) return;
  // If the deployed site (Vercel) receives the bot by webhook, leave it alone: this server can still SEND
  // messages, but bot updates (Start, Share my phone number) go to the deployed site and its database.
  // TELEGRAM_TAKE_OVER=true moves the bot to this server instead (the deployed site then stops receiving).
  const hook = await call('getWebhookInfo').catch(() => null);
  if (hook && hook.url && process.env.TELEGRAM_TAKE_OVER !== 'true') {
    console.log('Telegram: the bot is connected to ' + hook.url.replace(/\/api\/telegram\/webhook$/, '') + ' (webhook), so this server only sends messages. Set TELEGRAM_TAKE_OVER=true in .env to receive bot messages here instead.');
    return;
  }
  polling = true;
  try { await call('deleteWebhook', { drop_pending_updates: false }); } catch (e) { console.warn('[Telegram] ' + e.message); }
  const bot = await getBotUsername();
  console.log('Telegram bot ' + (bot ? '@' + bot : '') + ' is listening (long polling).');
  let offset = 0;
  let lastError = '';
  (async function loop() {
    while (polling) {
      try {
        const updates = await call('getUpdates', { offset, timeout: 25, allowed_updates: ['message'] }, 35000);
        if (lastError) { console.log('[Telegram] connected again.'); lastError = ''; }
        for (const up of updates) {
          offset = up.update_id + 1;
          const u = await handleUpdate(up).catch((e) => { console.error('[Telegram] update failed:', e.message); return null; });
          console.log('[Telegram] message received: ' + ((u && u.kind) || 'ignored'));
        }
      } catch (e) {
        let wait = 5000;
        if (e.code === 409 && /webhook/i.test(e.description)) {
          // The deployed site took the bot over (webhook) while this server was running: leave it to the site.
          console.log('Telegram: the bot was connected to a website (webhook), so this server stops receiving and only sends messages.');
          polling = false;
          break;
        } else if (e.code === 409) {
          // Another server (a second window, or a teammate with the same bot token) is polling this bot. Only one
          // copy receives each message, so links made there are saved in THEIR database. Keep retrying slowly, so
          // this copy takes over when the other one stops.
          // The first one can be a just-restarted server (npm run dev) meeting its own old request: retry soon.
          if (e.message !== lastError) { console.warn('[Telegram] another copy of this bot is running (another window, or a teammate using the same TELEGRAM_BOT_TOKEN). Messages sent to the bot may go to that copy. Retrying.'); wait = 5000; }
          else wait = 60000;
        } else if (e.code === 401 || e.code === 404) {
          if (e.message !== lastError) console.warn('[Telegram] the bot token is wrong (' + e.message + '). Check TELEGRAM_BOT_TOKEN in .env. Retrying every 60 seconds.');
          wait = 60000;
        } else if (e.message !== lastError) {
          // Say so once (not every 5 seconds), so a blocked network is visible in the server window.
          console.warn('[Telegram] cannot reach Telegram (' + e.message + '); retrying every 5 seconds.');
        }
        lastError = e.message;
        await new Promise((r) => setTimeout(r, e.retryAfter ? e.retryAfter * 1000 : wait));
      }
    }
  })();
}
const stopPolling = () => { polling = false; };

async function setWebhook(publicApiUrl) {
  return call('setWebhook', { url: publicApiUrl.replace(/\/$/, '') + '/api/telegram/webhook', secret_token: TELEGRAM.webhookSecret, allowed_updates: ['message'] });
}

module.exports = { configured, getBotUsername, parseUpdate, handleUpdate, sendTelegram, startLink, status, unlink, startPolling, stopPolling, setWebhook };
