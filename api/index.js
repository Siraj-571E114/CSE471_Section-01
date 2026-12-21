// Vercel entry point: the whole Express API runs as one serverless function (see vercel.json).
// Locally, use `npm run dev` (src/server.js) instead; this file is only used on Vercel.
// No long-running work here: daily jobs come from Vercel Cron (GET /api/cron/daily) and the Telegram
// bot uses a webhook (POST /api/telegram/webhook/setup once, as the admin).
const mongoose = require('mongoose');
const app = require('../src/app');
const { MONGO_URI } = require('../src/config');

// One connection per warm function instance, shared by its requests.
let connecting = null;
function connect() {
  if (mongoose.connection.readyState === 1) return Promise.resolve();
  if (!connecting) connecting = mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 10000 }).catch((err) => { connecting = null; throw err; });
  return connecting;
}

module.exports = async (req, res) => {
  try {
    await connect();
  } catch (err) {
    console.error('MongoDB:', err.message);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ success: false, message: 'Database is not reachable. Check MONGO_URI and the Atlas network access list (allow 0.0.0.0/0).' }));
  }
  return app(req, res);
};
