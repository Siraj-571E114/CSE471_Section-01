# Kisti – Member-4 work, Modules 1, 2 and 3 (CSE471 Group 07)

One folder per module. Inside each, the paths match the original repo (`src/`, `client/src/`, `test/`).
`Shared_reference/` holds other members' files that contain a small part of Member-4 code (not part of the count).

## Module 1 – Feature 4: Complaints and flag a wrong entry
| Layer | Files |
|---|---|
| Backend | `src/controllers/complaint.controller.js`, `src/routes/complaint.routes.js`, `src/models/Complaint.js`, `src/services/routing.js` (who handles a complaint) |
| Screens | `MyComplaints.jsx`, `MyTransactions.jsx` (Flag as wrong), `ComplaintThread.jsx`, `Inbox.jsx` |
| Test / Postman | `test/routing.test.js`, `postman/Module1_Member4.postman_collection.json` |

## Module 2 – Feature 4: SMS notifications and message log (+ free Telegram channel)
| Layer | Files |
|---|---|
| Backend | `sms.js` (gateway + delivery log), `smsTemplates.js`, `sms.controller.js`, `sms.routes.js`, `SmsLog.js` |
| Telegram | `telegram.js`, `telegram.controller.js`, `TelegramLink.js`, `TelegramConnect.jsx` |
| Screens | `Messages.jsx` (member), `SmsLog.jsx` (staff, retry failed), `PhoneMock.jsx` (phone preview of SMS) |
| Test / Postman | `test/sms_telegram.test.js`, `test/smsProvider.test.js`, `postman/Module2_Member4.postman_collection.json` |

## Module 3 – Features 7 and 8
**Feature 7: reminders, risk scoring, overdue list, branch summary (PDF/Excel)**
- Daily job and reminders: `services/jobs.js`, `services/reminders.js`, `models/JobRun.js`
- Risk model: `ml/train_risk_model.py` (scikit-learn), `services/risk.js`, `services/riskModel.json` (trained weights used by Node)
- Reports: `services/statement.js` (branch summary), `services/reports.js`, `controllers/report.controller.js`
- Screens: `manager/RiskBoard.jsx` (overdue + risk board), `admin/Jobs.jsx`

**Feature 8: statements, clearance certificate, Kisti Record**
- Monthly statements and email: `services/statement.js`, `services/email.js`, `models/EmailLog.js`, `member/Statements.jsx`
- Kisti Record (signed, QR, 30-day sharing): `controllers/kistiRecord.controller.js`, `services/kistiRecord.js`, `services/recordStore.js`, `services/signing.js`, `models/KistiRecord.js`, `member/KistiRecord.jsx`, public check page `public/Verify.jsx`
- Routes: `src/routes/module3.member4.routes.extract.js` (only your routes, extracted from the shared file)
- Test / Postman: `test/member4_module3.test.js`, `postman/Module3_Member4.postman_collection.json`

## Member-4 code inside other members' files (see Shared_reference/)
- `loan.controller.js`: `clearance`, `emailClearance`, `verifyClearance` (loan clearance certificate)
- `loanAccount.js`: closes the loan and issues the clearance when the last instalment is paid
- `pdf.js`: `clearancePdf`, `statementPdf`, `branchReportPdf`, `kistiRecordPdf` (receipt PDF is Member-3's)
- `Repayments.jsx`, `LoanAccount.jsx`: clearance download button, risk score on the manager's loan page
- `membership.controller.js` (lines 188-212), `loanReview.controller.js` (lines 197, 234): your SMS calls
- `ledger.controller.js`, `LedgerEntry.js`: ledger used by the flag feature (shared with Member-3)
- `module3.routes.js` (full file), `server.js` (starts your daily scheduler and Telegram polling)

## Notes
- `sms.js`, `smsTemplates.js`, `SmsLog.js` also contain Module 3 SMS events (receipts, reminders); the reminder wording is yours, receipts are Member-3's.
- Run tests inside the full project (`npm test`); they need `node_modules` and other source files.
