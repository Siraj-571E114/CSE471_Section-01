# Kisti – Microfinance Loan and Savings Management (CSE471 Group 07)

**Module 1** and **Module 2** (website + API) and the **Assignment 3** loan APIs, in one project.

- Backend: Node.js + Express + MongoDB (Mongoose), JWT login · port **1237**
- Website: React (Vite) + Tailwind · port **5173**
- Look: gradient orange → pink → violet, glass cards, 3D tilt and animations, light and dark mode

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
| 4 · SMS notifications | An SMS goes out when a membership is approved or rejected, a loan is approved, rejected, sent back for changes or disbursed, and when a complaint is answered or resolved. Every message is logged with its delivery status. Uses **BulkSMSBD** or **Twilio** if keys are in `.env`; otherwise messages are logged as *simulated*. |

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

**Sign-up page** (<http://localhost:5173/signup>):
- *I'm new to Kisti* opens the membership application.
- *I'm already a member* switches on online access for someone who joined at the branch. Try **M-1010**, phone `01711000010`, NID `1984261234576`.
- *I'm branch staff* sends a request to head office. Log in as the admin and open **Staff** to approve it. **Tanvir Ahmed** is already waiting there.

**Module 2 sample loans:** KST-A-3002 Submitted (Rokeya) · KST-A-3003 Under Review (Mohammadpur) · KST-A-3004 Approved, ready to disburse (Kulsum) · KST-A-3001 Changes Requested · KST-A-3005 Rejected · KST-A-2995 Disbursed · KST-A-2990 Closed. The SMS log has one failed message to retry.

A walkthrough of both modules is in **[docs/DEMO.md](docs/DEMO.md)**.

**Start over:** press Ctrl + C in window 1, then run `npm run seed` and `npm run dev` again. This resets all the data.

---

## Postman
- **Module 1:** import `postman/Kisti_Module1.postman_collection.json`. Run folder **0 · Log in first**; it saves the tokens. Then run each feature folder from top to bottom.
  - The two *Apply* requests need photos. Open **Body**, click **Select files** next to `nidPhoto` and `selfPhoto`, and pick any JPG or PNG.
  - *Record collections* works once per meeting. Run the seed again to repeat it.
- **Module 2:** import `postman/Kisti_Module2.postman_collection.json`. Run folder **0 · Log in first**, then each feature folder from top to bottom. *Upload a document* needs a file: open **Body** and click **Select files**.
- **Assignment 3:** `postman/Kisti_Member2_APIs.postman_collection.json` still works without logging in.

## Module 1 API
Base URL `http://127.0.0.1:1237`. 🔒 means the request needs `Authorization: Bearer <token>` from login.

| Feature | Method | Endpoint | Who |
|---|---|---|---|
| Login | POST | `/api/auth/login` `{phone, password}` | anyone |
| | POST | `/api/auth/google` `{credential}` (Google ID token) | anyone |
| | GET | `/api/auth/config` (is Google on, branch list) | anyone |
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
postman/        Postman collections (Module 1, Module 2 and Assignment 3)
docs/           DEMO.md, requirements, brand files
test/           automated tests (npm test)
```

## Google sign-in (optional)
"Sign in with Google" works once you give the server a Google **Client ID** (free, about 5 minutes). Without it the button says Google sign-in is not available yet, and everything else works.
1. Open <https://console.cloud.google.com> and sign in with your Gmail. Click the project menu at the top → **New project** → name it `Kisti` → **Create**.
2. Left menu → **APIs & Services** → **OAuth consent screen**. Choose **External**, app name `Kisti`, your Gmail as the support and developer email, then save. Under **Test users**, add the Gmail(s) you will log in with.
3. **APIs & Services** → **Credentials** → **Create credentials** → **OAuth client ID** → type **Web application**. Under **Authorized JavaScript origins** add both `http://localhost` and `http://localhost:5173`. Click **Create** and copy the **Client ID** (it ends in `.apps.googleusercontent.com`).
4. In the project folder, copy `.env.example` to `.env` and paste it after `GOOGLE_CLIENT_ID=`. Restart the backend (Ctrl + C, then `npm run dev`).
5. Google only logs you in if your Gmail is saved on a Kisti account. Easiest way to try it: sign up as **branch staff** with your Gmail, approve it as the admin, then use **Sign in with Google**. (Or activate M-1010 and type your Gmail in the optional field.)

## Cloudinary (optional)
Without it, photos are saved in the `uploads` folder and everything still works. To use Cloudinary, copy `.env.example` to `.env`, fill in the three `CLOUDINARY_` values from your Cloudinary dashboard, and restart with `npm run dev`.

## SMS (optional)
Without keys, every SMS is still written, logged and shown (as *simulated*) in the SMS log and on the member's **Messages** page. To send real SMS, copy `.env.example` to `.env` and fill in **one** of:
- **BulkSMSBD** (Bangladesh): `BULKSMSBD_API_KEY` and `BULKSMSBD_SENDER_ID` from your bulksmsbd.net dashboard.
- **Twilio** (trial works): `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_FROM`. For delivery reports, set `PUBLIC_API_URL` to a public address of this server.

Restart with `npm run dev`. Log in as the admin → **SMS** → **Send a test SMS** to check it.

## If something goes wrong
| You see | Fix |
|---|---|
| `'node' is not recognized` | Install Node.js, then **close and reopen** Command Prompt. |
| `Could not connect to MongoDB` | Press the Windows key, type **Services**, find **MongoDB Server**, right-click it → **Start**. |
| `EADDRINUSE … 1237` or `… 5173` | That server is already running in another window. Use that one, or close it first. |
| Website says **Cannot reach the Kisti server** | Window 1 (backend) is not running. Run `npm run dev` there. |
| Login says the phone or password is wrong | Run `npm run seed` again. The password is `kisti1234`. |
| Login says *waiting for head office approval* | That staff account is new. Log in as the admin → **Staff** → **Approve**. |
| Google button says *not available yet* | Add `GOOGLE_CLIENT_ID` to `.env` (see Google sign-in above) and restart the backend. |
| Google says *No Kisti account uses …* | That Gmail is not saved on any account. Sign up with it first. |
| Postman `401 Please log in` | Run the folder **0 · Log in first** again; tokens last 7 days. |
| *Record collections* says it is already recorded | Each meeting locks once. Run `npm run seed` to reset. |
| A loan button is missing (e.g. no *Mark as disbursed*) | Each action only shows in the right status. Run `npm run seed` to get the sample loans back. |
| SMS status says **simulated** | No SMS keys in `.env`. That is fine for the demo (see SMS above). |
