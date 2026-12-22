# Kisti – Microfinance Loan and Savings Management

A web system for Bangladeshi microfinance NGOs and their members, **built around the member's money**: every money movement is confirmed by message, records are never edited (only reversed with a reason), and members can download a digitally signed statement.

### 🌐 Live demo: <https://kisti-blush.vercel.app>
Log in with a sample account below (password `kisti1234`). The demo data may be reset at any time.

**BRAC University · CSE471 System Analysis and Design · Lab Section 01 · Group 07 · Fall 2026**

## The idea

- **Problem:** members' savings fund about 40% of what Bangladeshi microfinance NGOs lend (Tk 79,932 crore, 4.4 crore members, MRA 2025), yet many small NGOs still keep them in paper passbooks that members can't check.
- **Customer:** small and mid-sized microfinance NGOs (670+ of them) that can't build their own systems. BRAC, ASA and Grameen already have theirs.
- **Edge:** every money movement is confirmed to the member, records can't be edited, and members keep a signed statement anyone can verify.
- **Business model (proposed):** a monthly fee per active member, a setup and training fee, SMS at cost plus a small markup, and a share of online payment fees.

More in [docs/IDEA.md](docs/IDEA.md).

## Team and features

| Member | Module 1 | Module 2 | Module 3 |
|---|---|---|---|
| **Member-1** · Tasmia Hossain | Membership application | Savings account and passbook | NID OCR auto-fill · Savings withdrawal |
| **Member-2** · Khondkar Nahiyan Karim | Loan products and calculator | Loan application and tracking | Loan ladder and eligibility · Bangla/English help assistant (Gemini) |
| **Member-3** · Md. Manzar Siraj | Samities and collection sheet | Manager loan review, approval and disbursement | Instalments and receipts · Online payment (SSLCommerz) |
| **Member-4** · Md. Irfanur Rahman | Complaints and flag a wrong entry | SMS / Telegram notifications | Reminders, risk and reports · Kisti Record (signed + QR) |

**Also built (faculty suggestions):** save-and-resume for long forms, and an AI-prioritised queue for managers (the AI sorts and explains; the manager decides).

**Stack:** MongoDB (Atlas) · Express · React (Vite, Tailwind) · Node.js · JWT · Gemini · Cloud Vision · SSLCommerz · Telegram Bot API · Cloudinary · Vercel

## Run it locally (Windows)

Install [Node.js LTS](https://nodejs.org) and [MongoDB Community](https://www.mongodb.com/try/download/community) (keep *Install as a Service* ticked). Then, in the project folder:

```
npm install
npm run seed
npm run dev
```
That starts the API on **http://127.0.0.1:1237**. In a second Command Prompt:
```
cd client
npm install
npm run dev
```
Open **http://localhost:5173**. No `.env` is needed: every external service has a labelled fallback (see [docs/SETUP.md](docs/SETUP.md)). `npm run seed` resets all data.

## Sample logins (password `kisti1234`)

| Role | Phone | Try |
|---|---|---|
| Admin (head office) | `01700000001` | Loan products, staff approval, reports |
| Manager, Mirpur | `01700000002` | AI queue, loan review KST-A-3002, collection sheet |
| Member Rahima (M-1001) | `01712345678` | Loan ladder level 4, apply for a loan, Kisti Record |
| Member Jesmin (M-1011) | `01711000011` | Pay the last instalment of L-0701 online |
| Member Parvin (M-1006) | `01711000006` | A flagged ledger entry and complaint |
| Member Nasima (M-1005) | `01711000005` | A disbursed loan and its schedule |

A 5-minute walkthrough of every feature is in [docs/DEMO.md](docs/DEMO.md). Test values and sample NID images are in [test-data/](test-data/TEST_DATA.md).

## Documentation

| | |
|---|---|
| [docs/IDEA.md](docs/IDEA.md) | Problem, customers, what makes Kisti different, business model |
| [docs/SETUP.md](docs/SETUP.md) | Optional keys, Telegram, deploying to Vercel, troubleshooting |
| [docs/requirements.md](docs/requirements.md) | Functional requirements (Assignment 1) |

## Project layout

```
src/         API: models, controllers, routes, services (business rules), seed.js
client/      website (React): pages for public, member, manager and admin
api/         Vercel entry point
test/        automated tests
docs/        idea, setup, demo script, requirements
test-data/   sample values and NID images for the forms
ml/          risk model training script
```

## Tests

```
npm test
```
Checks the business rules (loan ladder, loan maths, collection sheet, payments, messages and more) without a database. GitHub runs them and builds the website on every push.

## License

[MIT](LICENSE) © 2026 CSE471 Group 07, BRAC University.
