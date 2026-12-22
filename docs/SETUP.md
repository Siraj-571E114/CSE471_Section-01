# Setup: keys, Telegram, deployment, troubleshooting

Everything runs **without any keys**: each service below has a clearly labelled fallback. To turn one on, copy `.env.example` to `.env`, fill in the values and restart with `npm run dev`.

## Optional keys

| Service | `.env` keys | What it adds | Without it |
|---|---|---|---|
| MongoDB Atlas | `MONGO_URI` | Cloud database (needed for Vercel) | Local MongoDB |
| Cloudinary | `CLOUDINARY_CLOUD_NAME` + `CLOUDINARY_API_KEY`/`_SECRET` (or `CLOUDINARY_URL`, or an unsigned `CLOUDINARY_UPLOAD_PRESET`) | Photos and documents stored online | Saved in `uploads/` |
| Telegram bot | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `SMS_PROVIDER=telegram` | Free notifications instead of SMS (see below) | Messages logged as *simulated* |
| SMS gateway | `SENDMYSMS_*`, `ALPHA_SMS_*`, `BULKSMSBD_*` or `TWILIO_*` | Real SMS (`SMS_PROVIDER` picks one) | Messages logged as *simulated* |
| Google Cloud Vision | `GOOGLE_VISION_API_KEY` | Reads the NID photo on the membership form | Free fallbacks: OCR.space (`OCRSPACE_API_KEY`), then Gemini, then Tesseract.js (no key) |
| Gemini | `GEMINI_API_KEY` (free at <https://aistudio.google.com/apikey>) | AI document check, smarter help assistant, AI briefs | FAQ answers and rule-based briefs |
| SSLCommerz sandbox | `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD` | Real sandbox checkout (bKash, Nagad, cards) | Labelled test checkout (also used if the sandbox can't be reached) |
| Email | `RESEND_API_KEY` or `SENDGRID_API_KEY`, `EMAIL_FROM` | Monthly statements and clearance certificates by email | Logged as *simulated* |

Other settings (all have defaults): `JWT_SECRET`, `CLIENT_URL` (the website address; QR codes and payment returns point there), `PUBLIC_API_URL`, `WITHDRAWAL_LOCK_SHARE=0.1`, `KISTI_SIGNING_KEY` (made automatically if empty), `JOBS_DAILY_HOUR=8`, `AUTO_SMS=live` (automatic reminder SMS stay simulated without it; Telegram reminders always go out), `CRON_SECRET` (Vercel Cron). Every key is explained in [`.env.example`](../.env.example).

**Risk model:** weights are in `src/services/riskModel.json`. To retrain: `pip install scikit-learn numpy`, then `python ml/train_risk_model.py`.

## Telegram instead of SMS (free)

1. In Telegram, open **@BotFather** → `/newbot` → choose a name and a username ending in `bot`. Copy the **token**.
2. Put `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME` and `SMS_PROVIDER=telegram` in `.env` and restart. The server says **Telegram bot @… is listening**.
3. A member connects at **More → Messages → Connect Telegram** and presses **Start** in Telegram. Applicants open the bot and press **Share my phone number**.

Messages to people who haven't connected show **Failed: Not on Telegram yet** and can be sent again later. `/stop` in Telegram (or **Disconnect** in Kisti) stops them.

Only one server receives the bot's messages. The live site uses a webhook, so a local `npm run dev` with the same token only **sends**; `TELEGRAM_TAKE_OVER=true` moves the bot to your PC. Two local servers sharing one token split the bot's messages between their databases, so each member should use their own bot.

## Deploy to Vercel

The live demo runs at <https://kisti-blush.vercel.app>. `vercel.json` builds the website, sends `/api/*` and `/uploads/*` to `api/index.js` (the Express app as one serverless function) and runs the daily jobs at 08:00 Dhaka through Vercel Cron.

1. **MongoDB Atlas:** create a database user, and in **Network Access** allow `0.0.0.0/0`. Put the database name in the address: `...mongodb.net/kisti?...`. Without it MongoDB uses `test`, which another project may own.
2. **Vercel → Environment Variables:** `MONGO_URI`, `JWT_SECRET`, `CRON_SECRET` and `TELEGRAM_WEBHOOK_SECRET` (random text), `CLIENT_URL` and `PUBLIC_API_URL` (both the Vercel address), plus the keys you use. Add Cloudinary: Vercel can't keep uploaded files.
3. Deploy (`vercel deploy --prod`, or import the GitHub repo). Then run `npm run seed` once from your PC with `MONGO_URI` pointing at Atlas.
4. Log in as the admin and call `POST /api/telegram/webhook/setup` once.

Notes:
- `querySrv ECONNREFUSED` when seeding means your router's DNS can't look up Atlas. Use Atlas's *standard* connection string, or set Windows DNS to 8.8.8.8.
- `pdfkit` stays on 0.20.x: 0.21 needs an ESM-only `fontkit` that Vercel's loader refuses. `vercel.json` lists pdfkit's font files because Vercel can't see them being loaded.

## If something goes wrong

| You see | Fix |
|---|---|
| `'node' is not recognized` | Install Node.js, then close and reopen Command Prompt. |
| `Could not connect to MongoDB` | Windows key → **Services** → **MongoDB Server** → right-click → **Start**. |
| `EADDRINUSE … 1237` or `… 5173` | That server is already running in another window. |
| **Cannot reach the Kisti server** | The backend (window 1) isn't running: `npm run dev`. |
| Wrong phone or password | Run `npm run seed` again. The password is `kisti1234`. |
| *Waiting for head office approval* | New staff account: log in as the admin → **Staff** → **Approve**. |
| A button is missing, or *already recorded* | Actions only show in the right status, and meetings lock once. Run `npm run seed` to reset. |
| Message status **simulated** | No SMS/Telegram keys. Fine for a demo. |
