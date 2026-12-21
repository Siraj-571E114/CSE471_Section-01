# Kisti – Microfinance Loan and Savings Management (CSE471 Group 07)

**Modules 1, 2 and 3** (website + API) and the **Assignment 3** loan APIs, in one project.

**🌐 Live demo: <https://kisti-blush.vercel.app>** (Vercel + MongoDB Atlas). Log in with any sample account below, password `kisti1234`. The demo data can be reset at any time.

- Backend: Node.js + Express + MongoDB (Mongoose), JWT login · port **1237**
- Website: React (Vite) + Tailwind · port **5173**
- Look: gradient orange → pink → violet, glass cards, 3D tilt and animations, light and dark mode

**BRAC University · CSE471 System Analysis and Design · Lab Section 01 · Group 07 · Fall 2026**

| Member | Features |
|---|---|
| Member-1 · Tasmia Hossain | Membership application · Savings account and passbook · NID OCR auto-fill · Savings withdrawal |
| Member-2 · Khondkar Nahiyan Karim | Loan products and calculator · Loan application and tracking · Loan ladder and eligibility · Bangla/English help assistant |
| Member-3 · Md. Manzar Siraj | Samities and collection sheet · Manager loan review, approval and disbursement · Instalments, cash collection and receipts · Online instalment payment |
| Member-4 · Md. Irfanur Rahman | Complaints and flag a wrong entry · SMS / Telegram notifications · Reminders, overdue list and reports · Kisti Record (signed statement + QR) |

**Contents:** [Run it on Windows](#run-it-on-windows) · [Log in](#4-log-in) · [Postman](#postman) · [Module 1 API](#module-1-api) · [Module 2 API](#module-2-api) · [Module 3 API](#module-3-api) · [Assignment 3 API](#assignment-3-api-unchanged) · [Folders](#folders) · [Deploy to Vercel](#deploy-to-vercel-optional) · [Telegram](#telegram-instead-of-sms-free-recommended) · [Keys](#module-3-keys-all-optional) · [Troubleshooting](#if-something-goes-wrong) · [Tests](#tests)

| Module 1 feature | What it does |
|---|---|
| 1 · Membership application | Apply with NID, date of birth, address, job, income, nominee and two photos. A duplicate NID is blocked. The manager approves, or rejects with a reason. The applicant tracks Pending / Approved / Rejected. Photos go to Cloudinary when it is set up. |
| 2 · Loan products and calculator | The admin creates, edits and deactivates products. A rate above **24% a year (declining balance)** is refused, and flat rates are converted first. Anyone can browse the active products and use the calculator (instalment, number of instalments, total). |
| 3 · Samities and collection sheet | The manager creates samities (name, area, weekly meeting day) and adds or removes approved members. Members see their samity, meeting day and manager. The weekly sheet lists savings and instalments due; recording it locks the meeting and issues receipts. |
| 4 · Complaints and flag a wrong entry | Complaints by category (loan, payment, staff, other) move Open → In Progress → Resolved. The manager replies and resolves. **Staff complaints go to head office.** A member can flag any entry: that opens a head-office complaint and marks the entry *disputed* until it is resolved. The full history is kept. |

| Module 2 feature | What it does |
|---|---|
| 1 · Savings account | Every approved member gets one savings account (SA-xxxx). The manager records deposits at the counter (each gets a receipt). The member sees the balance, a monthly chart and the full passbook with a running balance. |
| 2 · Loan application and tracking | The member picks a product, amount, tenure and purpose, enters income and expenses, and uploads documents, with a live eligibility check. They track it through Submitted, Under Review, Changes Requested, Approved, Rejected, Disbursed and Closed. |
| 3 · Manager loan review | One screen with the member's details, savings, past loans and eligibility. The manager approves, rejects or requests changes, **always with a reason**, then marks approved loans as disbursed (amount, date, cash / bKash / Nagad / bank). Every step goes into an audit log that can't be edited. |
| 4 · SMS notifications | A message goes out (on **Telegram**, free, or by SMS) when a membership is approved or rejected, a loan is approved, rejected, sent back for changes or disbursed, and when a complaint is answered or resolved. Every message is logged with its delivery status. Uses **SendMySMS**, **Alpha SMS**, **BulkSMSBD** or **Twilio** if credentials are in `.env`; otherwise messages are logged as *simulated*. |


| Module 3 feature | What it does |
|---|---|
| 1 · NID OCR auto-fill + savings withdrawal | **Fill from my NID photo** on the membership form: **Google Cloud Vision OCR** reads the name, NID number and date of birth and fills them in (free fallbacks: OCR.space, then Tesseract.js on the server, so it works without any key). Fields it is unsure about are highlighted with the reason, and the applicant must tick that they checked every detail before sending. Gemini also checks each NID photo and loan document (right type, readable, name matches). Members ask to withdraw savings: the **minimum balance (৳200) always stays** in the account, and **while a loan is active, 10% of what is still owed is locked on top of it**. The manager approves or rejects with a reason, the balance updates, and an SMS confirms it. |
| 2 · Help assistant (Bangla/English) | A chat on every page and at **/help**. It answers from the FAQ and, when logged in, from the member's own savings and loans. If it can't answer, it points to the complaint form, and the question appears in the manager's **Help answers** page. |
| 3 · Instalments and online payment | The schedule is made automatically when a loan is disbursed (paid, due, late, overdue, remaining balance). The manager records cash instalments, each with a receipt PDF and an instant SMS receipt. A wrong entry is fixed only by a reversal with a reason, and **the member is told by SMS**. Members pay online through the **SSLCommerz sandbox** (bKash, Nagad, card), or a built-in test checkout when no keys are set. |
| 4 · Reminders, risk and reports | Every day: SMS reminders the day before and 1 and 7 days after a due date, and a risk score for every active loan (a logistic-regression model, `ml/`). Managers get a **daily overdue list with members 7 or more days late flagged for a visit** (the rest: call), high-risk loans first, and a branch summary (disbursed, outstanding, collections, portfolio at risk) for any period as PDF or Excel. **Kisti Record:** members download a **digitally signed** record (Ed25519) of their savings balance, savings history, loans, amount owed and on-time rate, with a **QR code**. They choose to share it for **30 days**; another NGO or bank scans the QR to see it is genuine and unchanged. Members see every check and can stop sharing early. Members with an email get an updated record every month. A loan clearance certificate (also with a QR check) is issued when a loan is closed. |

**Faculty suggestions (built into all modules):**
- **Save and resume.** Half-filled forms (membership application, loan application, savings withdrawal) are saved as you type. Coming back shows *"Continue where you left off"* or *Start over*. Guests get a 6-letter resume code to continue on another device with their phone number. Passwords and codes are never saved; photos stay only in that browser.
- **AI-prioritised queue.** Managers get one **AI queue** with every loan application, membership application and withdrawal, sorted by a priority score (Urgent / High / Normal / Low) with the reasons and a suggestion (*Likely approve*, *Needs a closer look*, *Likely reject*, *Pay out now*). A one-click AI brief summarises any item. The manager still makes every decision.

---

## Run it on Windows

### 1. One-time installs
1. **Node.js LTS:** <https://nodejs.org>. Install it and click Next through every step.
2. **MongoDB Community:** <https://www.mongodb.com/try/download/community> → Windows → msi. Choose **Complete** and keep **"Install MongoD as a Service"** ticked.
3. **Postman desktop app:** <https://www.postman.com/downloads> (only needed for API screenshots).

### 2. Start the backend (window 1)
Open the project folder, click the address bar, type `cmd` and press Enter. Then run:
```
npm install
npm run seed
npm run dev
```
You should see **MongoDB connected** and **Kisti API running at http://127.0.0.1:1237**. Keep this window open.

### 3. Start the website (window 2)
Open a **second** Command Prompt in the same folder:
```
cd client
npm install
npm run dev
```
Open **http://localhost:5173** in Edge.

---

### 4. Log in
Every sample account uses the password **`kisti1234`**. While developing, the login page has a **Demo logins** list that fills the form for you.

| Role | Name | Phone |
|---|---|---|
| Admin (head office) | Nusrat Jahan | `01700000001` |
| Manager, Mirpur | Kamal Hossain | `01700000002` |
| Manager, Mohammadpur | Farzana Akter | `01700000003` |
| Member M-1001 | Rahima Begum (Shapla samity) | `01712345678` |
| Member M-1006 | Parvin Sultana (has a flagged entry) | `01711000006` |
| Member M-1005 | Nasima Akter (weekly loan, disbursed KST-A-2995) | `01711000005` |
| Member M-1007 | Rokeya Khatun (loan KST-A-3002 waiting for review) | `01711000007` |
| Member M-1011 | Jesmin Ara (loan L-0701, one instalment left: pay it online) | `01711000011` |

**Sign-up page** (<http://localhost:5173/signup>):
- *I'm new to Kisti* opens the membership application.
- *I'm already a member* switches on online access for someone who joined at the branch. Try **M-1010**, phone `01711000010`, NID `1984261234576`.
- *I'm branch staff* sends a request to head office. Log in as the admin and open **Staff** to approve it. **Tanvir Ahmed** is already waiting there.

**Module 2 sample loans:** KST-A-3002 Submitted (Rokeya) · KST-A-3003 Under Review (Mohammadpur) · KST-A-3004 Approved, ready to disburse (Kulsum) · KST-A-3001 Changes Requested · KST-A-3005 Rejected · KST-A-2995 Disbursed · KST-A-2990 Closed. The SMS log has one failed message to retry.

**Module 3 sample data:** withdrawals WR-0003 and WR-0004 are waiting for a decision · Jesmin's L-0701 has one instalment left · 12 FAQ entries · 3 unanswered questions for the manager · the risk scores are filled in by the seed · Parvin and Salma are 7+ days late (visit), Nasima 5 days (call) · Rahima's Kisti Record KR-2026-0001 is shared and was checked once.

A walkthrough of all three modules is in **[docs/DEMO.md](docs/DEMO.md)**.

**Start over:** press Ctrl + C in window 1, then run `npm run seed` and `npm run dev` again. This resets all the data.

---

## Postman
- **Module 1:** import `postman/Kisti_Module1.postman_collection.json`. Run folder **0 · Log in first**; it saves the tokens. Then run each feature folder from top to bottom.
  - The two *Apply* requests need photos. Open **Body**, click **Select files** next to `nidPhoto` and `selfPhoto`, and pick any JPG or PNG.
  - *Record collections* works once per meeting. Run the seed again to repeat it.
- **Module 2:** import `postman/Kisti_Module2.postman_collection.json`. Run folder **0 · Log in first**, then each feature folder from top to bottom. *Upload a document* needs a file: open **Body** and click **Select files**.
- **Module 3:** import `postman/Kisti_Module3.postman_collection.json`. Run folder **0 · Log in first**, then the folders from top to bottom. It changes data (pays Jesmin's loan, approves a withdrawal), so run `npm run seed` before running it again.
- **Assignment 3:** `postman/Kisti_Member2_APIs.postman_collection.json` still works without logging in.

## Module 1 API
Base URL `http://127.0.0.1:1237`. 🔒 means the request needs `Authorization: Bearer <token>` from login.

| Feature | Method | Endpoint | Who |
|---|---|---|---|
| Login | POST | `/api/auth/login` `{phone, password}` | anyone |
| | GET | `/api/auth/config` (branch list) | anyone |
| | GET | `/api/auth/me` | 🔒 any |
| Sign-up | POST | `/api/auth/activate` `{memberCode, phone, nid, password, email?}` | existing member |
| | POST | `/api/auth/staff-request` `{name, phone, email, branch, employeeId, password, note?}` | branch staff |
| | GET | `/api/staff` | 🔒 admin |
| | PATCH | `/api/staff/:id/decision` `{decision: approve\|reject, reason}` | 🔒 admin |
| 1 | GET | `/api/memberships/nid-check?nid=` | public |
| 1 | POST | `/api/memberships` (form-data + `nidPhoto`, `selfPhoto`) | public |
| 1 | GET | `/api/memberships/status?appNo=&phone=` | public |
| 1 | GET | `/api/memberships?status=&q=` | 🔒 manager, admin |
| 1 | GET | `/api/memberships/:appNo` | 🔒 manager, admin |
| 1 | PATCH | `/api/memberships/:appNo/decision` `{decision: approve\|reject, reason}` | 🔒 manager |
| 2 | GET | `/api/loan-products` (`?all=true` for admin) | public |
| 2 | GET | `/api/loan-products/:code` | public |
| 2 | POST | `/api/loan-products/rate-check` | 🔒 admin |
| 2 | POST | `/api/loan-products` | 🔒 admin |
| 2 | PUT | `/api/loan-products/:code` | 🔒 admin |
| 2 | PATCH | `/api/loan-products/:code/status` `{active}` | 🔒 admin |
| 2 | POST | `/api/loan-calculator` `{productCode, amount, tenureMonths, compare?}` | public |
| 3 | GET / POST | `/api/samities` | 🔒 manager (admin can read) |
| 3 | GET / PUT | `/api/samities/:id` (e.g. `S-01`) | 🔒 manager |
| 3 | GET | `/api/samities/available-members` | 🔒 manager |
| 3 | POST | `/api/samities/:id/members` `{memberCode}` | 🔒 manager |
| 3 | DELETE | `/api/samities/:id/members/:memberCode` | 🔒 manager |
| 3 | GET | `/api/samities/:id/collection-sheet?date=` | 🔒 manager |
| 3 | POST | `/api/samities/:id/collections` `{date, entries:[{memberCode, savings, instalment}]}` | 🔒 manager |
| 3 | GET | `/api/samities/mine` | 🔒 member |
| 4 | POST | `/api/complaints` `{category, subject, message}` | 🔒 member |
| 4 | GET | `/api/complaints` | 🔒 any (each role sees its own inbox) |
| 4 | GET | `/api/complaints/:ticketNo` | 🔒 any |
| 4 | POST | `/api/complaints/:ticketNo/messages` `{text}` | 🔒 any |
| 4 | PATCH | `/api/complaints/:ticketNo/status` `{status, note}` | 🔒 manager, admin |
| 4 | GET | `/api/ledger/mine` | 🔒 member |
| 4 | POST | `/api/ledger/:entryNo/flag` `{reason}` | 🔒 member |
| 4 | GET | `/api/ledger?memberCode=&disputed=` | 🔒 manager, admin |
| 4 | POST | `/api/ledger/:entryNo/reverse` `{reason}` | 🔒 manager |

Responses look like `{ "success": true, "data": … }` or `{ "success": false, "message": "…" }`. Form errors also carry `errors: [{field, message}]`.

## Module 2 API
| Feature | Method | Endpoint | Who |
|---|---|---|---|
| 1 | GET | `/api/savings/mine` | 🔒 member |
| 1 | GET | `/api/savings/accounts?q=` | 🔒 manager (own branch), admin |
| 1 | GET | `/api/savings/accounts/:memberCode` | 🔒 manager, admin |
| 1 | POST | `/api/savings/accounts/:memberCode/deposits` `{amount, note?}` | 🔒 manager |
| 2 | (Assignment 3 routes below) | `/api/loan-applications…`, `/api/members/:memberCode/eligibility…` | public, or 🔒 member (own records only) |
| 3 | GET | `/api/loan-reviews?status=Submitted,Under Review&q=` | 🔒 manager, admin |
| 3 | GET | `/api/loan-reviews/:appCode` (application + member + savings + past loans + eligibility + audit) | 🔒 manager, admin |
| 3 | POST | `/api/loan-reviews/:appCode/start` | 🔒 manager |
| 3 | PATCH | `/api/loan-reviews/:appCode/decision` `{decision: approve\|reject\|changes, reason}` | 🔒 manager |
| 3 | POST | `/api/loan-reviews/:appCode/disburse` `{amount, date, method: cash\|bkash\|nagad\|bank, reference?}` | 🔒 manager |
| 3 | GET | `/api/loan-audit?appCode=&action=` | 🔒 manager, admin |
| 4 | GET | `/api/sms/mine` | 🔒 member |
| 4 | GET | `/api/sms/logs?status=&event=&q=` | 🔒 manager, admin |
| 4 | POST | `/api/sms/logs/:id/retry` (failed messages only) | 🔒 manager, admin |
| 4 | GET | `/api/sms/config` | 🔒 admin |
| 4 | POST | `/api/sms/test` `{phone}` | 🔒 admin |
| 4 | POST | `/api/sms/twilio-status` (Twilio delivery webhook, signature checked) | Twilio |

Reasons must be at least 10 characters. Approval is refused (422 with `failedRules`) if the member is no longer eligible.

## Module 3 API
| Area | Method | Endpoint | Who |
|---|---|---|---|
| Save & resume | GET / PUT / DELETE | `/api/drafts/:kind` (`loan_application`, `withdrawal`) `{step, data}` | 🔒 member |
| Save & resume | POST | `/api/drafts/membership` `{phone, step, data, resumeCode?}` → resume code | public |
| Save & resume | POST | `/api/drafts/membership/resume` · `/api/drafts/membership/discard` `{phone, resumeCode}` | public |
| AI queue | GET | `/api/triage/queue?kind=all\|loan\|membership\|withdrawal&plan=true` | 🔒 manager (own branch), admin |
| AI queue | POST | `/api/triage/brief` `{kind, code, refresh?}` | 🔒 manager, admin |
| 1 | POST | `/api/memberships/nid-ocr` (form-data `nidPhoto`) → `{fields, confidence, uncertain, notes}` | public |
| 1 | POST | `/api/memberships/:appNo/ai-check` | 🔒 manager, admin |
| 1 | POST | `/api/loan-reviews/:appCode/documents/:fileName/ai-check` | 🔒 manager, admin |
| 1 | PUT | `/api/memberships/status/nid-photo` (form-data `nidPhoto`, `appNo`, `phone`) | applicant |
| 1 | POST | `/api/savings/withdrawals` `{amount, reason}` | 🔒 member (or manager with `memberCode`) |
| 1 | GET | `/api/savings/withdrawals?status=` · `/api/savings/withdrawals/:code` | 🔒 member (own), manager, admin |
| 1 | PATCH | `/api/savings/withdrawals/:code/decision` `{decision: approve\|reject, reason}` | 🔒 manager |
| 1 | DELETE | `/api/savings/withdrawals/:code` (while pending) | 🔒 member |
| 2 | POST | `/api/assistant/ask` `{question, history?}` | public, or 🔒 member (uses own data) |
| 2 | GET | `/api/assistant/suggestions` · `/api/faqs?category=` | public |
| 2 | GET / PATCH | `/api/assistant/questions?unanswered=true` · `/api/assistant/questions/:id` | 🔒 manager, admin |
| 2 | POST / PUT / DELETE | `/api/faqs` · `/api/faqs/:code` | 🔒 manager, admin |
| 3 | GET | `/api/loans/mine` | 🔒 member |
| 3 | GET | `/api/loans?status=&memberCode=` · `/api/loans/:loanCode` | 🔒 manager, admin (member: own loan) |
| 3 | POST | `/api/loans/:loanCode/payments` `{amount}` (cash at the branch) | 🔒 manager |
| 3 | GET | `/api/receipts/:entryNo.pdf` | 🔒 |
| 3 | POST | `/api/payments` `{loanCode, amount}` → SSLCommerz page, or test checkout | 🔒 member |
| 3 | GET | `/api/payments` · `/api/payments/:tranId` | 🔒 |
| 3 | POST | `/api/payments/:tranId/check` (asks SSLCommerz about an unfinished checkout and applies it if paid) | 🔒 member own · manager branch · admin |
| 3 | POST | `/api/payments/:tranId/test-complete` `{outcome: success\|fail\|cancel, method}` | 🔒 member (test checkout only) |
| 3 | POST | `/api/payments/sslcommerz/success\|fail\|cancel\|ipn` (validated with SSLCommerz) | SSLCommerz |
| 4 | POST | `/api/jobs/daily/run` (reminders + risk now) · `/api/jobs/monthly/run` `{month?}` | 🔒 manager · admin |
| 4 | GET | `/api/jobs` · `/api/emails` | 🔒 admin |
| 4 | GET | `/api/cron/daily` (header `Authorization: Bearer <CRON_SECRET>`) | Vercel Cron |
| 4 | GET | `/api/risk/loans?level=` | 🔒 manager, admin |
| 4 | GET | `/api/reports/branch-summary?from=&to=&format=pdf\|xlsx` | 🔒 manager, admin |
| 4 | GET | `/api/statements/mine?month=&format=pdf` · POST `/api/statements/mine/email` | 🔒 member |
| 4 | GET | `/api/statements/member/:memberCode?month=` | 🔒 manager, admin |
| 4 | GET | `/api/loans/:loanCode/clearance.pdf` · POST `/api/loans/:loanCode/clearance/email` | 🔒 |
| 4 | GET | `/api/verify/clearance/:ref` (the QR on the certificate opens `/verify/clearance/:ref` on the website) | public |
| 4 | GET | `/api/kisti-record/preview` | 🔒 member |
| 4 | POST / GET | `/api/kisti-records` (make and sign a record · list mine) | 🔒 member |
| 4 | GET | `/api/kisti-records/:code` · `/api/kisti-records/:code.pdf` | 🔒 member (own) |
| 4 | POST | `/api/kisti-records/:code/share` (30 days) · `/api/kisti-records/:code/stop-sharing` | 🔒 member |
| 4 | GET | `/api/verify/record/:code?t=` (the QR opens `/verify/record/:code?t=` on the website) · `/api/verify/signing-key` | public |
| 3 | POST | `/api/ledger/:entryNo/reverse` `{reason}` (Module 1 route; now also sends the member an SMS) | 🔒 manager |


## Assignment 3 API (unchanged)
| # | Method | Endpoint |
|---|---|---|
| 1 | GET | `/api/ladder/levels` |
| 2 | GET | `/api/members/:memberCode/ladder` |
| 3 | GET | `/api/members/:memberCode/eligibility` |
| 4 | POST | `/api/members/:memberCode/eligibility/check` |
| 5 | GET | `/api/loan-products` |
| 6 | POST | `/api/loan-applications` |
| 7 | GET | `/api/loan-applications?memberCode=` |
| 8 | GET | `/api/loan-applications/:appCode` |
| 9 | POST | `/api/loan-applications/:appCode/documents` |
| 10 | GET | `/api/loan-applications/:appCode/tracking` |
| 11 | PUT | `/api/loan-applications/:appCode` |
| 12 | DELETE | `/api/loan-applications/:appCode` |

## Folders
```
src/            backend: models, controllers, routes, services (business rules), seed.js
client/src/     website: pages/public, pages/member, pages/manager, pages/admin, components, lib
api/            Vercel entry point (runs the Express app as one serverless function)
postman/        Postman collections (Modules 1, 2, 3 and Assignment 3)
docs/           DEMO.md, requirements, feature briefs, brand files
test/           automated tests (npm test)
test-data/      sample NID photos and values for trying the forms
ml/             risk model training script (writes src/services/riskModel.json)
```

## Deploy to Vercel (optional)
The site and API can run on Vercel with a **MongoDB Atlas** database. `vercel.json` builds the website, sends `/api/*` and `/uploads/*` to `api/index.js`, and runs the daily jobs at 02:00 UTC (08:00 Dhaka) through Vercel Cron.
1. In Atlas → **Network Access**, allow `0.0.0.0/0` (Vercel has no fixed IP).
2. Import the GitHub repo in Vercel. Leave the build settings empty: `vercel.json` sets them.
3. In **Settings → Environment Variables**, add at least `MONGO_URI` (Atlas), `JWT_SECRET`, `CLIENT_URL` and `PUBLIC_API_URL` (both = the Vercel address), and `CRON_SECRET` (any random text). Add the Cloudinary keys too: Vercel can't keep files, so uploads only last with Cloudinary.
4. Deploy, then run `npm run seed` once from your PC with `MONGO_URI` in `.env` pointing at the same Atlas database. Put the database name in the address (`...mongodb.net/kisti?...`): without it MongoDB uses `test`, which another project may own. If Node says `querySrv ECONNREFUSED`, your router's DNS can't look up Atlas; use the *Standard connection string* from Atlas, or change Windows DNS to 8.8.8.8.
   - `pdfkit` stays on 0.20.x: 0.21 needs an ESM-only `fontkit` that Vercel's loader refuses, and `vercel.json` lists pdfkit's font files because Vercel can't see them being loaded.
5. Telegram: set `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME` and `TELEGRAM_WEBHOOK_SECRET`, then log in as the admin and call `POST /api/telegram/webhook/setup` once. A local `npm run dev` then only sends messages; `TELEGRAM_TAKE_OVER=true` moves the bot back to your PC.

## Cloudinary (optional)
Without it, photos are saved in the `uploads` folder and everything still works. To use Cloudinary, put your **cloud name** in `CLOUDINARY_CLOUD_NAME` and then either:
- the API key and secret (`CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, or the one line `CLOUDINARY_URL=cloudinary://key:secret@cloud`), or
- **no secret:** in Cloudinary go to **Settings → Upload → Add upload preset**, name it `kisti_unsigned`, set **Signing mode: Unsigned**, save, and add `CLOUDINARY_UPLOAD_PRESET=kisti_unsigned`.

Restart with `npm run dev`. Photos go to the `kisti/` folder in your Media Library. If Cloudinary refuses an upload, the photo is kept in `uploads` so the application still goes through.

## Telegram instead of SMS (free, recommended)
SMS gateways need a paid plan, so Kisti can send every notification (membership and loan decisions, disbursement, receipts, withdrawals, reminders, complaint replies) to **Telegram** instead.

**1. Make the bot (2 minutes, once):**
1. Install Telegram on your phone or open <https://web.telegram.org>, and log in.
2. Search for **@BotFather** (blue tick) and press **Start**.
3. Send `/newbot`. Give a name (e.g. `Kisti`) and a username ending in `bot` (e.g. `kisti_group07_bot`).
4. BotFather replies with a **token** like `7012345678:AAH...`. Keep it secret.
5. Optional: send `/setuserpic` and choose the bot, then send the Kisti logo from `docs/brand/`.

**2. Put it in `.env`** (project folder; copy `.env.example` to `.env` if you have none):
```
TELEGRAM_BOT_TOKEN=7012345678:AAH...
TELEGRAM_BOT_USERNAME=kisti_group07_bot
SMS_PROVIDER=telegram
```
Restart with `npm run dev`. You should see **Telegram bot @kisti_group07_bot is listening**.

**3. Connect a member:** log in as the member → **More** → **Messages** → **Connect Telegram** → Telegram opens → press **Start**. Kisti shows *Connected*. Applicants without a login open the bot, press **Start** and then **Share my phone number** (the success page after applying shows the link).

Messages to someone who has not connected yet are logged as **Failed: Not on Telegram yet**; press **Send again** in the message log once they connect. Sending `/stop` to the bot (or **Disconnect** in Kisti) stops messages. Only one server can read the bot at a time: if a teammate runs Kisti with the **same bot token**, the bot's messages (Start, Share my phone number) may reach *their* server and be saved in *their* database, so the link never shows up in yours. The server window then says *another copy of this bot is running*. Each member should make their own bot with @BotFather, or the group should share one MongoDB Atlas database. For hosting, set `TELEGRAM_WEBHOOK_SECRET` and `PUBLIC_API_URL`, then call `POST /api/telegram/webhook/setup` as the admin.

| Method | Endpoint | Who |
|---|---|---|
| GET | `/api/telegram/info` (bot name and t.me link) | public |
| GET / DELETE | `/api/telegram/me` (status · disconnect) | 🔒 any logged-in user |
| POST | `/api/telegram/me/link` → one-time `https://t.me/<bot>?start=<code>` (30 min) | 🔒 any logged-in user |
| GET | `/api/telegram/links` | 🔒 admin |
| POST | `/api/telegram/webhook` (header `X-Telegram-Bot-Api-Secret-Token`) · `/api/telegram/webhook/setup` | Telegram · 🔒 admin |

## SMS (optional)
Without credentials, every SMS is still written, logged and shown (as *simulated*) in the SMS log and on the member's **Messages** page. To send real SMS, copy `.env.example` to `.env` and fill in **one** of:
- **SendMySMS** (Bangladesh): `SENDMYSMS_USER` and `SENDMYSMS_API_KEY` from the account panel. The public site advertises 3 free SMS credits for new accounts, then pay-as-you-go pricing. The provider's API example uses a GET request; credentials are sent server-to-server from Kisti.
- **Alpha SMS** (Bangladesh): `ALPHA_SMS_API_KEY` from the Alpha SMS portal. `ALPHA_SMS_SENDER_ID` is optional and must be approved by Alpha. The integration uses `https://api.sms.net.bd/sendsms`; check Alpha's current account, sender-ID and pricing requirements before sending.
- **BulkSMSBD** (Bangladesh): `BULKSMSBD_API_KEY` and `BULKSMSBD_SENDER_ID` from your bulksmsbd.net dashboard.
- **Twilio** (trial works): `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_FROM`. For delivery reports, set `PUBLIC_API_URL` to a public address of this server.

Set `SMS_PROVIDER=sendmysms` (or `alpha`, `bulksmsbd`, or `twilio`) to select a provider explicitly. Restart with `npm run dev`. Log in as the admin → **SMS** → **Send a test SMS** to check it. SendMySMS API success is recorded as accepted by the gateway; final carrier delivery status is not currently polled by Kisti. Alpha's API also reports when a request is accepted; later delivery status is not currently polled by Kisti.

## Module 3 keys (all optional)
Everything works without keys. Add them to `.env` and restart with `npm run dev`:
- **Google Cloud Vision** (`GOOGLE_VISION_API_KEY`, from <https://console.cloud.google.com/apis/credentials> after enabling the *Cloud Vision API*; a billing account is needed, the first 1,000 images a month are free): reads the NID photo to fill the membership form. **No card? Two free readers:** **OCR.space** (`OCRSPACE_API_KEY`, free key by email at <https://ocr.space/ocrapi/freekey>, 25,000 photos a month) and **Tesseract.js**, which runs inside the server with no key at all (it downloads its English data once into `.cache/tesseract`; `OCR_TESSERACT=off` disables it). Readers are tried in the order Cloud Vision → OCR.space → Gemini → Tesseract, and a reader that fails (bad key, no billing) hands over to the next one, so photo reading works out of the box.
- **Gemini** (`GEMINI_API_KEY`, free at <https://aistudio.google.com/apikey>): AI document checks, a smarter help assistant, and AI briefs. Without it: documents show *not checked by AI*, the assistant answers from the FAQ, and briefs use simple rules.
- **SSLCommerz sandbox** (`SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, free at <https://developer.sslcommerz.com/registration/>): real sandbox checkout with bKash, Nagad and cards. Without it, a clearly marked test checkout is used. If the sandbox cannot be reached (it is sometimes offline, or blocked on some networks), the test checkout is used too, with the reason shown, and SSLCommerz is tried again after a minute; this never happens with `SSLCOMMERZ_LIVE=true`. The IPN needs SSLCommerz to reach `PUBLIC_API_URL` (e.g. via ngrok); on localhost the result page instead asks SSLCommerz directly (**Check again**), so a payment whose confirmation was interrupted is still applied.
- **Email** (`RESEND_API_KEY` or `SENDGRID_API_KEY`, and `EMAIL_FROM`): statements and clearance certificates by email. Without it, emails are logged as *simulated* (admin → **More** → **Jobs and emails**).
- **Withdrawal lock:** `WITHDRAWAL_LOCK_SHARE=0.1` (10% of what is still owed stays locked while a loan is active).
- **Kisti Record signing key:** created once and kept in the database. To use your own, put an Ed25519 private key (PEM) in `KISTI_SIGNING_KEY`. `CLIENT_URL` must be the website's public address, because the QR codes point there.
- **Daily jobs** run at `JOBS_DAILY_HOUR` (Dhaka time) while the server runs. **Reminder SMS stay simulated unless `AUTO_SMS=live`**, so test phone numbers are never texted by accident. With Telegram they are sent for real, because Telegram only reaches people who connected their own number. On Vercel, use Vercel Cron with `CRON_SECRET`.
- **Risk model:** the weights are in `src/services/riskModel.json`. To retrain, install Python with `pip install scikit-learn numpy`, then run `python ml/train_risk_model.py` (or pass your own CSV of past loans) and restart.

## Tests
```
npm test
```
Runs the business-rule tests (ladder, loan maths, collection sheet, SMS, payments, Telegram and more). They need no database or keys. GitHub runs them, and builds the website, on every push (`.github/workflows/test.yml`); a red ✗ next to a commit means something broke.

## If something goes wrong
| You see | Fix |
|---|---|
| `'node' is not recognized` | Install Node.js, then **close and reopen** Command Prompt. |
| `Could not connect to MongoDB` | Press the Windows key, type **Services**, find **MongoDB Server**, right-click it → **Start**. |
| `EADDRINUSE … 1237` or `… 5173` | That server is already running in another window. Use that one, or close it first. |
| Website says **Cannot reach the Kisti server** | Window 1 (backend) is not running. Run `npm run dev` there. |
| Login says the phone or password is wrong | Run `npm run seed` again. The password is `kisti1234`. |
| Login says *waiting for head office approval* | That staff account is new. Log in as the admin → **Staff** → **Approve**. |
| Postman `401 Please log in` | Run the folder **0 · Log in first** again; tokens last 7 days. |
| *Record collections* says it is already recorded | Each meeting locks once. Run `npm run seed` to reset. |
| A loan button is missing (e.g. no *Mark as disbursed*) | Each action only shows in the right status. Run `npm run seed` to get the sample loans back. |
| SMS status says **simulated** | No SMS keys in `.env`. That is fine for the demo (see SMS above). |
