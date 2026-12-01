# CLAUDE.md — Kisti, Member 2 (Khondkar Nahiyan Karim)

This file gives Claude Code the full context of this project. Read it before doing anything here.

## Current task
**Module 1 is built** (all four features, backend + React website), in this folder. The original brief is `docs/MODULE1_BRIEF.md`; the section **"Module 1 (built)"** below describes what exists. Your job now is to **review, run and fix**, not rebuild. Keep changes small and keep Assignment 3's 12 APIs working.
- The code was written in a sandbox without real MongoDB or npm installs. It was checked with in-memory stand-ins for Express/Mongoose, 14 unit tests, 9 end-to-end flows, all 40 JSON requests in the Module 1 Postman collection, and 27 screenshots of the website. **The first real `npm install` + `npm run seed` + both `npm run dev` runs are still to be done on Windows.** Fix anything that only shows up there.
- Each teammate should review and own the feature listed for them in the brief.

## Who I am, and how to work with me
- **Khondkar Nahiyan Karim**, student ID **23101237**, BRAC University, **CSE471** (System Analysis and Design), **Group 07, Lab Section 01, Fall 2026**. I am **Member-2** of a 4-person group.
- I'm on **Windows** and use **Microsoft Edge**. I'm a beginner with backends and Postman. Give me click-by-click steps, exact commands to type in Command Prompt, and what I should see after each one.
- Every CSE471 assignment is **individual**. I only build **my own features**, never a teammate's. Rule: *"The developed APIs/interfaces cannot be duplicated among group members."*
- Keep text short and plain. I'm often short on time.

## The project: Kisti
**Kisti: Microfinance Loan and Savings Management System**, a web system for Bangladeshi microfinance NGOs and their members.
- **Roles:** Member (borrower), Manager (branch staff), Admin (head office).
- **Selling point: "built around the member's money".** Every money movement is confirmed by SMS. Records are never edited, only reversed with a reason. Members can download a signed statement (the Kisti Record). MRA savings rules are built in. The supporting data is MRA, June 2025: members' savings are about 40% of MFI funds (Tk 79,932 crore, 4.4 crore members).
- **Agreed tech stack (Assignment 1):** MERN (MongoDB Atlas, Express, React with Vite, Node), Mongoose, JWT + bcrypt with role-based auth, TailwindCSS, Gemini, Cloud Vision OCR, SSLCommerz/bKash sandbox, SMS gateway, Cloudinary, Vercel.
- The full requirements, word for word, are in **`docs/requirements.md`**.

### Who owns what (16 features, 4 per member)
| Member | Features |
|---|---|
| Member-1 Tasmia Hossain | Membership application · Savings account and passbook · NID OCR auto-fill · Savings withdrawal |
| **Member-2 (me)** | Loan products and calculator · **Loan application and tracking** · **Loan ladder and eligibility** · Bangla/English help assistant (Gemini) |
| Member-3 Md. Manzar Siraj | Samities and collection sheet · **Manager loan review, approval and disbursement** · Instalment schedule, cash collection and SMS receipts · Online instalment payment |
| Member-4 Md. Irfanur Rahman | Complaints and flag a wrong entry · SMS notifications and SMS-code confirmation · Reminders, overdue list and reports · Kisti Record (signed statement + QR) |

**Do not build teammates' features.** In particular, approving, rejecting, requesting changes or disbursing a loan belongs to **Member-3**. My APIs only *show* those statuses. They never set them, except Submitted on create and resubmit.

### My two chosen features (used for Assignments 2, 3 and onwards)
1. **Feature 01 – Loan ladder and eligibility (Module 3, Member-2):**
   - Each member's loan limit grows with their record. The first loan has a set cap, and each loan repaid on time (no instalment more than 3 days late) raises the next limit, up to a maximum tied to savings.
   - Before applying, each rule is shown passed or failed with a reason: membership approved, member 6+ months, no overdue instalments, no other active loan, instalment ≤ 40% of monthly income.
   - The member also sees their current limit and what's needed for the next level.
2. **Feature 02 – Loan application and tracking (Module 2, Member-2):**
   - Approved members apply by choosing a product, amount, tenure and purpose, entering monthly income and expenses, and uploading documents.
   - They track the application through Submitted, Under Review, Changes Requested, Approved, Rejected, Disbursed and Closed.

## Assignment history
### Assignment 1 – Functional requirements — DONE
The final file is `Assignment_01_Functional_Requirements_Group-07_Revised_v2.docx` (content in `docs/requirements.md`).

### Assignment 2 – Figma design of 2 features — DONE and submitted
- The rules were: design 2 of my features, no login, signup or profile screens, and no duplication with teammates.
- The screens were designed with Claude, then imported into Figma with the html.to.design plugin.
- The submitted PDF used two screens: **M2-01 Ladder – Eligible** and **M2-03 Apply – Loan (step 1)**.
- Figma file: `https://www.figma.com/design/odfkI0smuaAwEMJ6MAyAh5/Kisti_Group-07?node-id=5-2&t=VM6E12dJJGoY8kKg-1`
- Prototype: `https://www.figma.com/proto/odfkI0smuaAwEMJ6MAyAh5/Kisti_Group-07?node-id=5-15&t=VM6E12dJJGoY8kKg-1`
- The 8 screen states exist as standalone HTML files, but they are **kept outside this project** because they are very large (embedded images). The description below is enough to rebuild them.

**My design style** (each member has a deliberately different look, so keep mine consistent and don't copy theirs):
- **Theme:** dark neon. Background `#0E0A1A`. Text `#F7F3FF`, muted text `#B9B0D3`.
- **Gradient accent:** `#FF7A45 → #FF3D81 → #8B5CF6`. Light violet `#A78BFA`.
- **Fonts:** **Bricolage Grotesque** for headings and big numbers, **Inter** for body, **Hind Siliguri** for Bangla.
- **Shapes:**
  - Glass cards: `rgba(255,255,255,0.05)` with a 1px `rgba(255,255,255,0.12)` border and 28px radius.
  - Pill buttons with the gradient fill and dark text `#1A0B12`.
  - A floating glass pill nav (Savings · **Loans** · Help · Record).
  - Soft blurred colour blobs in the background.
- **Ladder screen:**
  - "LEVEL 4 OF 5" tag.
  - Huge gradient **৳39,500**.
  - Glowing isometric staircase with steps 20k / 25k / 31.5k / **39.5k** / 46k, the last one dashed (next level).
  - Cards: Eligibility (5 rules, ✓ or ✕), a gradient "Unlock ৳46,000" card, and a Track record card (30/30).
  - The "not eligible" state shows 3/5 and a disabled "Not eligible yet" button.
- **Apply screen:**
  - Title "New loan", "Step N of 4" and a gradient progress bar.
  - Step pills: Loan · About you · Documents · Review.
  - Right-hand gradient card with a sewing-machine line icon and a live monthly instalment (৳3,310 for ৳35,000 over 12 months).
  - Confirm pop-up "Submit ৳35,000?" with "Yes, submit" and "Not yet".
  - Tracker chips: Submitted → Under review → Decision → Disbursed → Closed.
- **Logo:** Bangla wordmark "কিস্তি" with a pink brush underline and a doyel bird. Files are `kisti-mark-light-text.png` (for dark backgrounds) and `kisti-logo.png`, both in `docs/brand/`.

### Assignment 3 – API Postman collection — DONE (this folder)
**Requirements (from the template):**
1. Develop **all REST APIs** of the same 2 features using my chosen backend framework. **The database must be connected.**
2. For each API, give the **Endpoint URL, HTTP method, headers and body/parameters**.
3. Individual submission. The APIs can't be duplicated among group members.
4. Add a **code snippet** for each API.
5. Run the server on a port equal to the **last 4 digits of my ID: 1237**.
6. **Test each API in Postman** and add a **screenshot** of each.
7. **Report layout:**
   - Cover: Project Title, Group Number, **Backend Framework**, name, ID, section, date.
   - Then "APIs of Feature - 01", then "APIs of Feature - 02".

**Status:**
- ✅ Backend written (this folder).
- ✅ Postman collection (`postman/Kisti_Member2_APIs.postman_collection.json`).
- ✅ Report finished with all 12 Postman screenshots (every API returned 200/201 on the real server and MongoDB). **Assignment 3 is DONE.**
- ✅ Logic and every handler were tested against an in-memory stand-in for MongoDB.

## This backend (Assignment 3)
- **Stack:** Node.js (CommonJS) + Express 4 + Mongoose 8 + Multer 2. No other dependencies, and a `.env` file is optional.
- **Defaults** (`src/config.js`): `PORT=1237`, `MONGO_URI=mongodb://127.0.0.1:27017/kisti`. To use MongoDB Atlas instead (the agreed stack), create `.env` with `MONGO_URI=<atlas connection string>`.
- **Commands:** `npm install` · `npm run seed` (resets the sample data) · `npm start` · `npm run dev` (auto-restart).
- **Response shape:** `{ success: true, message?, data }`, or `{ success: false, message, failedRules? }`.
- **Status codes:** 400 bad input, 404 not found, 409 wrong state, 422 not eligible (with `failedRules`).

### Structure
```
src/
  server.js          connects to MongoDB, then listens on PORT
  app.js             express app, request logger, routes, 404 and error handler
  config.js          PORT / MONGO_URI / UPLOAD_DIR (+ tiny .env loader)
  db.js              mongoose.connect
  seed.js            sample data (npm run seed)
  models/            Member, Loan (past loans), LoanProduct, LoanApplication, Counter (KST-A-3400, 3401, ...)
  services/ladder.js pure rules: LEVELS, computeLadder, baseRules, amountRules, monthlyInstalment
  services/lookups.js DB lookups: findMember, findProduct, memberContext, findApplication
  controllers/       ladder.controller.js (Feature 01), application.controller.js (Feature 02)
  routes/            ladder.routes.js, application.routes.js (multer upload, 5 MB, jpg/png/pdf)
  utils/http.js      HttpError, asyncHandler, ok, requireNumber, requireString
postman/             importable collection; request 6 saves {{appCode}} automatically
docs/                requirements.md, MODULE1_BRIEF.md (current task), brand/ (logo PNGs)
```

### Business rules (in `services/ladder.js`)
- **Ladder levels:** L1 20,000 · L2 25,000 · L3 31,500 · L4 39,500 · L5 46,000 (about +25% per level).
- **Level** = number of loans closed cleanly (no late or overdue instalments) + 1, with a maximum of 5.
- **Current limit** = min(ladder limit, 5 × savings).
- **Base rules:** membership approved · member ≥ 6 months · no overdue instalments · no active loan · no other open application. Open means Submitted, Under Review, Changes Requested or Approved.
- **Amount rules:** amount ≤ current limit · within the product's min/max · tenure offered by the product · instalment ≤ 40% of income.
- **Instalment:** equal monthly instalment on a reducing balance, `A·r / (1 − (1+r)^−n)`, rounded. Product `biz` is 2% a month, so 35,000 over 12 months = **3,310** (matches the design).

### The 12 APIs (base URL `http://127.0.0.1:1237`)
| # | Feature | Method | Endpoint | Body / params |
|---|---|---|---|---|
| 1 | 01 | GET | `/api/ladder/levels` | – |
| 2 | 01 | GET | `/api/members/:memberCode/ladder` | e.g. M-1001 |
| 3 | 01 | GET | `/api/members/:memberCode/eligibility` | M-1001 passes, M-1002 fails |
| 4 | 01 | POST | `/api/members/:memberCode/eligibility/check` | `{productCode, amount, tenureMonths, monthlyIncome?}` |
| 5 | 02 | GET | `/api/loan-products` | – |
| 6 | 02 | POST | `/api/loan-applications` | `{memberCode, productCode, amount, tenureMonths, purpose, monthlyIncome, monthlyExpenses}` |
| 7 | 02 | GET | `/api/loan-applications?memberCode=&status=` | – |
| 8 | 02 | GET | `/api/loan-applications/:appCode` | – |
| 9 | 02 | POST | `/api/loan-applications/:appCode/documents` | form-data `document` (file) |
| 10 | 02 | GET | `/api/loan-applications/:appCode/tracking` | try KST-A-3001 |
| 11 | 02 | PUT | `/api/loan-applications/:appCode` | partial fields; resubmits if Changes Requested |
| 12 | 02 | DELETE | `/api/loan-applications/:appCode` | only while Submitted |

### Sample data (`npm run seed`)
| Member | Name | State |
|---|---|---|
| M-1001 | Rahima Begum | Eligible, level 4, limit 39,500, 30/30 on time, savings 9,200, income 18,000 |
| M-1002 | Salma Khatun | Not eligible: active loan with 1 overdue instalment |
| M-1003 | Morjina Bibi | Not eligible: joined 2 months ago |
| M-1004 | Amena Khatun | Owns **KST-A-3001**, status *Changes Requested* ("lower to 18,000 and add trade licence") |

Products: `biz` (Small business, monthly, 2%, 10k–60k, 6/12/18 months) and `agri` (Agriculture, weekly, 1.8%, 5k–40k, 6/12 months). New applications are numbered from **KST-A-3400**.

### Known gaps vs the agreed stack
- **Local MongoDB by default.** Switch to Atlas through `.env` when deploying.
- **Cloudinary is optional.** Without the `CLOUDINARY_*` values in `.env`, photos are saved in `uploads/`.
- The Assignment 3 APIs still need no login (kept on purpose so the A3 Postman collection works unchanged).

## Module 1 (built)
- **Run:** window 1 `npm install` · `npm run seed` · `npm run dev` (API on 1237). Window 2 `cd client` · `npm install` · `npm run dev` → <http://localhost:5173> (Vite proxies `/api` and `/uploads` to 1237).
- **Login:** `POST /api/auth/login {phone, password}` or `POST /api/auth/google {credential}` (Google ID token checked via Google's tokeninfo, needs `GOOGLE_CLIENT_ID` in `.env`; matches `User.email`) → JWT (7 days).
- **Sign-up** (`/signup`): new members → `/apply`; existing paper members → `POST /api/auth/activate` (member ID + phone + NID must match); branch staff → `POST /api/auth/staff-request` creates a `status: 'pending'` manager that admin approves at `/admin/staff` (`staff.controller.js`). Pending/rejected users get 403 at login.
- **Footer** (`client/src/components/Footer.jsx`): head office Kha-224, Merul Badda, Dhaka 1212; email cse471_group07@gmail.com; social links are placeholders. Roles member / manager / admin. Middleware `requireAuth`, `optionalAuth`, `requireRole` in `src/middleware/auth.js`. Managers only see their own branch (Mirpur or Mohammadpur).
- **Sample logins** (password `kisti1234`): admin 01700000001, manager Mirpur 01700000002, manager Mohammadpur 01700000003, members 01712345678 (Rahima M-1001), 01711000005 (Nasima), 01711000006 (Parvin).
- **Docs:** `README.md` (setup + full endpoint table), `docs/DEMO.md` (5-minute demo), `postman/Kisti_Module1.postman_collection.json` (run folder 0 first; it saves tokens).

| Feature | Backend | Website |
|---|---|---|
| 1 Membership application | `membership.controller.js`, `models/MembershipApplication.js`, `services/storage.js` (Cloudinary or local), `services/validation.js` (NID 10/13/17 digits, BD phone, age ≥ 18) | `pages/public/Apply.jsx`, `ApplicationStatus.jsx`, `pages/manager/Applications.jsx`, `ApplicationReview.jsx` |
| 2 Loan products + calculator | `product.controller.js`, `models/LoanProduct.js`, `services/loanMath.js` (declining EMI, flat→declining, 24% cap at the worst tenure) | `pages/public/Loans.jsx`, `Calculator.jsx`, `pages/admin/Products.jsx`, `ProductEditor.jsx` |
| 3 Samities + collection sheet | `samity.controller.js`, `models/Samity.js`, `CollectionSheet.js`, `Instalment.js`, `services/collection.js`, `services/dates.js` (Dhaka time, Sat–Fri week) | `pages/member/MemberHome.jsx`, `pages/manager/Samities.jsx`, `SamityDetail.jsx`, `CollectionSheet.jsx` |
| 4 Complaints + flag an entry | `complaint.controller.js`, `ledger.controller.js`, `models/Complaint.js`, `LedgerEntry.js`, `services/routing.js` (staff/flagged → admin) | `pages/member/MyTransactions.jsx`, `MyComplaints.jsx`, `pages/shared/ComplaintThread.jsx`, `Inbox.jsx`, `pages/manager/Ledger.jsx` |

**Rules that must stay true**
- Ledger entries are never edited or deleted. Mistakes are fixed with a linked reversal that needs a reason (≥ 10 characters). A recorded collection sheet is locked (one per samity per date).
- A flagged entry is `disputed` until its complaint is Resolved. Staff-behaviour complaints and flagged entries go to admin; branch managers never see them.
- Loan products above 24% a year on a declining balance are refused (422 with `failedRules`). Deactivated products disappear for members but stay in the database.
- Duplicate NID or phone gives 409. Rejecting an application needs a reason (≥ 10 characters). Approving creates the Member (M-1101 onward) and the login.
- Codes: MA-0001 applications, M-1101 members, S-01 samities, R-05xx receipts, C-0101 complaints, KST-A-3400 loan applications.

**Website:** React 19 + Vite 6 + Tailwind v4 (tokens in `client/src/index.css`, light/dark via `kisti.theme` in localStorage), react-router 7, lucide-react icons, Chart.js. API helper `client/src/lib/api.js` (token in `kisti.token`); shared UI in `client/src/components/ui.jsx`. Grey + pink brand (#ff4f8b), Bangla logo in `client/public/brand/`.

## Conventions for changes
- Keep business rules in `src/services/` as pure functions (ladder.js, loanMath.js, collection.js, routing.js, dates.js) and cover them in `test/`. Keep controllers thin, wrapped in `asyncHandler`, and throw `HttpError`.
- After changing routes, update **both** the Postman collection and the report's API list, so the URL, method, headers and body stay identical across code, collection and report.
- Keep the port at **1237**.
- After changing Module 1 routes, update `README.md` and `postman/Kisti_Module1.postman_collection.json` too.
- Run `npm test` after every change.
