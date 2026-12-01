# Feature 3 – Samities and collection sheet (Member-3: Md. Manzar Siraj)

This is your feature in Module 1. The files below are yours to review and change.
**Every other file belongs to a teammate.** If you need a change there, ask the owner.

## What the feature does
- **Managers:**
  - Create samities (name, area, weekly meeting day).
  - Add or remove approved members. A member can be in only one samity, and removing someone keeps their history.
  - Only see samities in their own branch.
- **Collection sheet:**
  - On meeting day, the manager opens the sheet. It shows each member's savings and instalment due, including overdue amounts.
  - The manager marks absences, edits amounts, then clicks **Record and lock**.
  - That writes ledger entries with receipt numbers (R-05xx), adds savings to each member's balance, and locks the sheet. A sheet can't be recorded twice.
- **Members** see their samity, meeting day and manager on their home page.

## Your files

### Backend (`kisti-loans-api/`)
| File | What it is |
|---|---|
| `src/routes/samity.routes.js` | The URLs (`/api/samities/...`) and who may call them |
| `src/controllers/samity.controller.js` | The logic for samities, members and the collection sheet |
| `src/models/Samity.js` | Samity (name, area, meeting day, branch, members with join/leave dates) |
| `src/models/CollectionSheet.js` | One recorded (locked) sheet per samity per date |
| `src/models/Instalment.js` | Instalments due (seeded for now; the full schedule is a later module) |
| `src/services/collection.js` | Pure maths: what's due this week vs overdue, and how a payment is split |
| `src/services/dates.js` | Dhaka-time dates, meeting weekdays, Saturday-to-Friday weeks |

### Website (`kisti-loans-api/client/src/`)
| File | Screen |
|---|---|
| `pages/manager/Samities.jsx` | Samity week board and **New samity** |
| `pages/manager/SamityDetail.jsx` | One samity: add or remove members, edit details |
| `pages/manager/CollectionSheet.jsx` | Collection sheet: Absent, amounts, **Record and lock**, **Print** |
| `pages/member/MemberHome.jsx` (the `MySamity` part) | The member's "My samity" card |

### Tests
- `test/rules.test.js`: the tests "meeting dates are worked out in Bangladesh time" and "collection sheet splits dues into this week and overdue" are yours.

### Shared (used by your feature, owned by others – don't change without asking)
- `src/models/LedgerEntry.js` and `src/controllers/ledger.controller.js` (ledger and reversals, shared with Feature 4)
- `src/models/Member.js`, `src/middleware/auth.js`, `src/utils/http.js`
- `client/src/components/ui.jsx`, `client/src/components/Layout.jsx`

## How to run it on your PC
You need Node.js 20+ and MongoDB running locally.

1. Window 1 (backend):
   ```
   cd kisti-loans-api
   npm install
   npm run seed
   npm run dev
   ```
   You should see `Kisti API running at http://127.0.0.1:1237`.
2. Window 2 (website):
   ```
   cd kisti-loans-api/client
   npm install
   npm run dev
   ```
3. Open http://localhost:5173 and log in as manager Kamal: `01700000002`, password `kisti1234`.

Test steps and sample values are in `test-data/TEST_DATA.md` (Feature 3 section) and `docs/DEMO.md` (section 3).

## Rules that must stay true
- Ledger entries are never edited or deleted. A mistake is fixed with a linked reversal that needs a reason of 10+ characters.
- A recorded collection sheet is locked: one per samity per date.
- A manager only sees their own branch.

## After you change something
1. Run `npm test` in `kisti-loans-api`. All tests must pass.
2. Run `npm run build` in `kisti-loans-api/client`. It must finish with "built".
3. Then commit and push:
   ```
   git checkout -b member3-feature3
   git add -A
   git commit -m "Feature 3: <what you changed>"
   git push -u origin member3-feature3
   ```
4. On GitHub, open a pull request so the group can see the change before it goes into `main`.
