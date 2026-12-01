# Build brief: Kisti, Module 1 (all four features)

You are building **Module 1** of Kisti, end to end (backend + frontend), today. Read `CLAUDE.md` and `docs/requirements.md` first; they are the source of truth. This brief adds the detail and the quality bar.

---

## 0. How to work
1. **Explore before you write.** Read the existing code (Express + Mongoose, port 1237, the Assignment 3 APIs). Reuse its patterns: `asyncHandler`, `HttpError`, `{ success, data }` responses, pure business rules in `services/`.
2. **Post a short plan** (folders, models, routes, pages, build order), then start building straight away. Don't wait for approval unless something in this brief contradicts the repo.
3. **Don't break Assignment 3.** All 12 existing endpoints and the Postman collection must still work. If you change a shared model (for example `LoanProduct`), migrate the old endpoints and the seed data with it, and re-run their tests.
4. **Build one feature at a time, each on its own git branch** (`feat/m1-membership`, `feat/m1-loan-products`, `feat/m1-samities`, `feat/m1-complaints`), with small, clearly named commits. Don't change git author settings.
5. **When you finish each feature:** run its tests, start the app, click through its flow, and tell me what to check in the browser.
6. **I'm on Windows and a beginner.** Every command you give me must be copy-pasteable for Command Prompt, with what I should see after it.

## 1. Stack and structure (from the agreed requirements)
- **Backend:** Node + Express + Mongoose (this repo). Database: MongoDB, local by default, Atlas via `MONGO_URI` in `.env`.
- **Frontend:** create `client/` with **React (Vite) + React Router + TailwindCSS**. Proxy `/api` to `http://127.0.0.1:1237` in the Vite config.
- **Auth (shared groundwork, not a graded feature):**
  - JWT + bcrypt, three roles: `member`, `manager`, `admin`.
  - `POST /api/auth/login`, `GET /api/auth/me`.
  - Middleware: `requireAuth`, `requireRole(...roles)`.
  - Phone number + password login.
  - Keep the Assignment 3 endpoints public, so the Postman collection keeps working.
- **Uploads (Feature 1):** Cloudinary when `CLOUDINARY_*` env vars are set. Otherwise fall back to local disk (`uploads/`) so it runs with no keys. Hide this behind one `storage` service.
- **Seed (`npm run seed`):**
  - 1 admin, 2 managers (Mirpur and Mohammadpur branches), about 8 members in different states, 2–3 samities.
  - A few ledger entries and instalments, a few complaints, and some loan products (one deliberately above the cap, to show the rejection).
  - Print the demo login details to the console after seeding. Use clearly fake numbers such as `01700000001`.

## 2. The four features (exact scope + acceptance criteria)

### Feature 1 – Membership application (Member-1)
People apply with **NID number, date of birth, address, occupation, monthly income and a nominee** (name, relation, phone, NID), plus a **photo of their NID and of themselves**. Managers approve or reject **with a reason**, and the applicant sees **Pending / Approved / Rejected**. A **second membership with the same NID is blocked**.
- **Validation:**
  - Bangladeshi NID is 10, 13 or 17 digits; normalise by stripping spaces and dashes before checking uniqueness. Use a unique index on the normalised NID.
  - Applicant must be 18 or older. Phone must be `01XXXXXXXXX`. Income must be positive.
  - Photos: JPG or PNG, 5 MB maximum.
  - The duplicate-NID check also runs live, through a debounced `GET /api/memberships/nid-check?nid=`.
- **Rejection reason is required** (minimum 10 characters). Offer quick-pick chips such as "NID photo unclear", "Details don't match NID" and "Outside branch area", which can be edited.
- **Approval** creates the member account (role `member`, memberCode `M-xxxx`) and records who decided and when.
- **Statuses are append-only history**, never overwritten.
- **Screens:**
  - Applicant: a 4-step form (Personal → Address & work → Nominee → Photos). Inline errors, a photo preview, and a review step before submitting.
  - Applicant: a status page with a timeline.
  - Manager: a queue with filters (Pending, Approved, Rejected) and search by name or NID.
  - Manager: a review screen with the photos beside the typed details, and decision buttons.

### Feature 2 – Loan products and calculator (Member-2, mine)
Admins **create, update and deactivate** loan products: name, amount range, tenure options, **service charge rate**, and instalment frequency (**weekly or monthly**). **Reject any product above the 24% regulatory cap, calculated on a declining-balance basis.** Members and managers **browse active products** and use a **loan calculator** (instalment amount, number of instalments, total payable).
- **Store the rate as an annual declining-balance rate (%).** If the admin enters a **flat** rate, convert it to the equivalent declining-balance rate by solving for the rate that gives the same instalment, and show both. Reject with a clear message if the result is above 24%. Put this in pure functions with unit tests (include known values).
- **Instalment:** equal instalments on a reducing balance. The period rate is annual/12 for monthly and annual/52 for weekly; the number of instalments is months, or weeks for weekly products.
- **Deactivate is a soft delete** (`active:false`). Inactive products disappear for members but stay visible to admins. Keep an `updatedBy` history.
- **Calculator output:** instalment, number of instalments, total payable, total service charge, and a full **repayment schedule** (period, instalment, principal, service charge, balance).
- **Screens:**
  - Admin: product list plus an editor with a live "effective rate vs 24% cap" bar that turns red above the cap.
  - Public/member: a product catalogue.
  - Calculator: amount and tenure sliders, a frequency toggle, and a Chart.js stacked bar showing principal vs service charge per period.
  - A "Compare weekly vs monthly" toggle.
- **Keep my Assignment 3 rules working.** The loan ladder uses product rate, tenure and range, so update `services/ladder.js` and `seed.js` to read the new fields, and keep `biz`/`agri` as product codes.

### Feature 3 – Samities and collection sheet (Member-3)
Managers **create and manage samities** (name, area, **weekly meeting day**) and **add or remove approved members**. Members see **their samity, its meeting day and their assigned manager**. On each meeting day the manager gets the samity's **collection sheet**, listing every member's **savings deposit** and **instalment due**, and **records the day's collections** from it.
- **Rules:**
  - A member belongs to at most one samity. Only approved members can be added.
  - Removing a member keeps history (`leftAt`).
  - Manager-only, and only for samities in their branch.
- **Collection sheet:** `GET /api/samities/:id/collection-sheet?date=YYYY-MM-DD`.
  - One row per member: expected weekly savings, instalment due (from a minimal `Instalment` collection, seeded for now; the full schedule is a Module 3 feature), and overdue carried forward.
  - Totals expected vs collected.
- **Recording collections:** one `POST` per sheet, with an amount for each member's savings and instalment. It writes **append-only `LedgerEntry` documents** (type `savings_deposit` or `instalment_payment`, with amount, receipt number `R-xxxx`, recordedBy and sheetId).
  - Recording the same sheet twice is blocked.
  - **No edits or deletes.** Mistakes are fixed with a **reversal** entry that has a reason (`POST /api/ledger/:id/reverse`).
- **Screens:**
  - Manager: a samity board grouped by meeting day, with member chips you can add or remove.
  - Collection sheet with keyboard-friendly number inputs, running totals, highlighted under- or over-payments, a "Submit and lock" button, and a **print-friendly layout** (print CSS) for paper backup.
  - Member: a "My samity" card.

### Feature 4 – Complaints and flag a wrong entry (Member-4)
Members submit complaints or queries by **category (loan, payment, staff behaviour, other)** and track **Open / In Progress / Resolved**.
- Managers reply and resolve. **Staff-behaviour complaints go to an Admin instead.**
- The **full conversation** is kept in the complaint's history.
- Members can **flag any entry in their transaction history as wrong.** This opens a complaint linked to that `LedgerEntry` that **goes straight to an Admin**, and the entry shows **Disputed** until it's resolved.
- **Routing is a pure function** (`routeComplaint(category, linkedEntry)` → `manager` or `admin`) with tests. A manager must never see staff-behaviour complaints or flagged entries.
- **Messages are append-only** (author, role, text, at), and every status change is logged in the same thread. Only the assigned role can resolve. Resolving needs a resolution note.
- **Flag rules:**
  - One open dispute per entry. The member can only flag their own entries.
  - The ledger entry gets `disputed:true` plus a complaint reference.
  - On resolution, disputed is cleared; the entry itself is never edited.
- **Screens:**
  - Member: "My complaints" list, a new-complaint form, and a chat-style thread with a status pipeline.
  - Member: "My transactions" ledger with a **Flag** action on each row and a Disputed badge.
  - Manager and admin: inbox with filters by status and category, plus the thread view. The admin inbox highlights flagged entries.

## 3. Design: make it look like a real product, not a template
- **Identity:**
  - Use the Kisti logo (`docs/brand/kisti-logo.png`, `docs/brand/kisti-mark-*.png`).
  - Base palette: **grey + pink** from the logo. Charcoal `#2E2F33`, soft grey surfaces, accent pink `#FF4F8B`, deeper pink `#E8336F` for text on light backgrounds.
  - **Light and dark mode** with a toggle in the header, saved in localStorage.
  - Headings in a characterful grotesk (e.g. *Bricolage Grotesque*), body in *Inter*, and **Hind Siliguri** for Bangla.
- **Bangla touches:** show amounts as `৳12,450` (en-IN grouping) and give key labels a small Bangla subtitle (e.g. "Membership · সদস্যপদ"). Don't translate the whole UI.
- **Each feature gets one signature element**, so the screens don't look copy-pasted:
  - Membership: an NID card preview that fills in as you type.
  - Loan products: the live 24%-cap gauge and the repayment chart.
  - Samities: the meeting-day board and the printable ledger-style sheet.
  - Complaints: the chat thread with a visible "Goes to head office" routing badge.
- **Avoid template tells:**
  - No identical KPI-card rows on every page and no gradient-everything.
  - No emoji icons (use lucide-react).
  - No lorem ipsum.
  - Realistic Bangladeshi names, places and amounts.
- **States:** every list has an **empty state**, a **loading skeleton** and an **error state with retry**. Every form shows inline errors and disables submit while saving. Show toast confirmations.
- **Layout:**
  - Responsive down to 360 px (managers use phones in the field).
  - Visible focus rings, proper `<label>`s, and buttons at least 44 px.
  - Role-based navigation: members, managers and admins each see only their own pages.

## 4. Code quality
- **Thin controllers, pure services, Mongoose models with indexes.** Validate every input on the server (zod or hand-written; be consistent). Never trust the client.
- **Role checks on every route.** Members can only read their own data. Managers can only act on their own branch.
- **Money stored as integers (taka).** Dates in UTC, displayed in Asia/Dhaka.
- **Tests:** `node:test` (or Jest) + supertest + mongodb-memory-server.
  - Unit tests for the pure rules: 24% cap and flat→declining conversion, the instalment schedule, NID normalisation, complaint routing.
  - At least one API test for each feature's main flow and its main rejection case.
  - `npm test` must pass.
- **Update `README.md` and `CLAUDE.md`:** new env vars, commands, demo logins, and the new endpoints table.
- **Add the new endpoints to a second Postman collection** (`postman/Kisti_Module1.postman_collection.json`) with a login request that saves the token.

## 5. Build order (we're short on time)
1. **Auth + roles + seed:** the base everything else needs.
2. **Feature 2, Loan products + calculator:** mine, and self-contained.
3. **Feature 1, Membership application.**
4. **Feature 3, Samities + collection sheet:** creates the ledger entries.
5. **Feature 4, Complaints + flag entry:** uses the ledger entries.
6. **Polish:** dark mode, empty states, the print view, the README.

After each step: tests green, app running, and a short "what to click" checklist for me. If time runs short, finish features fully before polishing. A complete, working flow beats four half-done ones.

## 6. Done means
- `npm run seed` then `npm run dev` (backend) and `npm run dev` in `client/` gives me a working app at `http://localhost:5173`.
- I can log in as **member, manager and admin** and complete every flow above without errors.
- The Assignment 3 Postman collection still passes.
- `npm test` passes, with no console errors in the browser.
- A **5-minute demo script** (who logs in, what to click, what to say) is written in `docs/DEMO.md`.
