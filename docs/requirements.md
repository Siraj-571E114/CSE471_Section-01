# Kisti – Functional Requirements (Assignment 1, final "v2")

Copied word for word from `Assignment_01_Functional_Requirements_Group-07_Revised_v2.docx`. This is the agreed scope for the whole group project.

CSE471: System Analysis and Design
Assignment on Functional Requirements
Proposed Project Title: Kisti: Microfinance Loan and Savings Management System
Submission Date:

## Project Overview

Kisti is a web system for microfinance NGOs and their members. Members apply for membership, keep savings, apply for loans, pay instalments and track their accounts, while branch managers verify members, review loans and record collections. Managers can also complete member tasks at the branch for members who do not have a smartphone, with the member confirming by an SMS code, and every member gets important updates by SMS on any basic phone.
Selling point: built around the member’s money
Members’ savings are the largest single source of the money Bangladeshi MFIs lend out: about 40% of their total funds, or Tk 79,932 crore held for 4.4 crore members, about 90% of them women (MRA, June 2025). Yet members have the least visibility over that money. MRA has cancelled 207 microcredit licences, mostly for misuse of funds, and when a small NGO closes or a staff member pockets a collection, members are often left with only a paper passbook. Existing microfinance software mainly serves the NGO’s staff and the regulator, and the microfinance credit bureau serves lenders. Kisti puts the member’s own view of their money at the centre:
Nothing happens without the member knowing: every deposit, instalment, withdrawal and disbursement is confirmed by SMS on any basic phone, and no loan or withdrawal can be made in a member’s name without their SMS code.
No record can be quietly changed: entries are never edited or deleted, only reversed with a reason the member is told about, and any member can flag a wrong entry straight to head office.
Proof the member keeps: members can download a digitally signed statement of their savings, loans and repayment history at any time, as evidence in a dispute, if the NGO closes, or to share with another lender.
Savings rules built in: the system applies MRA’s savings rules, such as the liquidity fund, the cap on total deposits and the minimum profit on savings, so small NGOs stay compliant without extra staff.
Why NGOs adopt it: members’ savings are their main source of lending money, so members who trust the NGO save more. Kisti also protects the NGO from staff fraud and makes MRA compliance easier for the 670+ smaller institutions that together hold about a quarter of the sector’s loans and cannot build systems like the largest NGOs.

## Tech Stack

Stack: MERN (MongoDB, Express.js, React, Node.js)
Language: JavaScript
Frontend: React (Vite), React Router
Backend: Node.js, Express.js (REST API)
Styling: TailwindCSS (responsive, mobile-friendly layout)
Database: MongoDB Atlas
ODM: Mongoose
Authentication: JWT with bcrypt password hashing (role-based: Member, Manager, Admin)
AI Services: Google Gemini API via the official @google/genai SDK, Google Cloud Vision API (OCR)
Payments: SSLCommerz Sandbox (supports bKash, Nagad and cards) / bKash Tokenized Checkout Sandbox
SMS: BulkSMSBD or Twilio SMS API
Email: Resend or SendGrid Email API
File Storage: Cloudinary (NID photos, member photos and loan documents)
Scheduled Jobs: Vercel Cron Jobs (daily instalment reminders and overdue checks)
Charts & Reports: Chart.js (react-chartjs-2), PDFKit and ExcelJS for exports, qrcode for Kisti Record QR codes
Deployment: Vercel (React frontend and Express API as serverless functions)
Version Control: GitHub (individual commit history per member)

## User Roles

Member (borrower): applies for membership and loans, keeps savings, pays instalments, tracks their accounts and raises complaints.
Manager (branch staff): verifies members, manages samities, reviews and disburses loans, records collections, approves withdrawals, handles complaints, and can complete member tasks at the branch on a member’s behalf (confirmed by the member’s SMS code).
Admin: head office staff who create staff accounts and assign roles (common workflow, not counted as a feature), set loan products, approve loans above a branch manager’s limit, and handle complaints about staff and transactions members flag as wrong.

## External API Integration


## Functional requirements


## Module 1

- [Member-1] People can apply for membership by submitting their NID number, date of birth, address, occupation, monthly income and a nominee, along with photos of their NID and themselves. Managers review each application and approve or reject it with a reason, and the applicant can see the status (Pending, Approved or Rejected). The system blocks a second membership with the same NID. (External API: Cloudinary)
- [Member-2] Admins (head office) can create, update and deactivate loan products with a name, amount range, tenure, service charge rate and instalment frequency (weekly or monthly). The system rejects any product whose service charge is above the 24% regulatory cap, calculated on a declining-balance basis. Members and managers can browse active products and use a loan calculator that shows the instalment amount, number of instalments and total payable.
- [Member-3] Managers can create and manage samities (member groups) with a name, area and weekly meeting day, and can add or remove approved members. Members can see their samity, its meeting day and their assigned manager. On each meeting day, the manager gets the samity’s collection sheet listing every member’s savings deposit and instalment due, and records the day’s collections from it.
- [Member-4] Members can submit complaints or queries by category (loan, payment, staff behaviour or other) and track their status (Open, In Progress or Resolved). Managers can reply to and resolve each complaint, while complaints about staff behaviour go to an Admin instead, and the full conversation is kept in the complaint’s history. Members can also flag any entry in their transaction history as wrong; this opens a complaint linked to that entry that goes straight to an Admin, and the entry stays marked as disputed until it is resolved.

## Module 2

- [Member-1] Each approved member has a savings account. Managers record savings deposits, usually collected at the weekly samity meeting, and members can see their current balance and full transaction history. Entries can never be edited or deleted, only reversed with a reason. The system posts profit on savings at a set yearly rate no lower than the MRA minimum, and tracks the NGO’s liquidity fund and total-deposit cap, warning the Admin before either rule is breached.
- [Member-2] Approved members can apply for a loan by choosing a product, amount, tenure and purpose, entering their monthly income and expenses, and uploading supporting documents. They can track the application through the statuses Submitted, Under Review, Changes Requested, Approved, Rejected, Disbursed and Closed.
- [Member-3] Managers can review submitted loan applications with the member’s membership details, savings and past loan history on one screen, and approve, reject or request changes with a mandatory reason. Loans above the branch manager’s limit also need an Admin’s approval. Approved loans are then marked as disbursed with the amount, date and method. Every decision is saved in an audit log.
- [Member-4] Members receive an SMS whenever money moves or a decision is made: savings deposits and withdrawals, loan approval, rejection and disbursement, membership decisions and complaint replies. Any loan application or withdrawal request a manager submits on a member’s behalf is held until the member confirms it with a one-time SMS code. Every message is logged with its delivery status. (External API: SMS Gateway, e.g. BulkSMSBD or Twilio)

## Module 3

- [Member-1] When applying for membership, the applicant can upload a photo of their NID, and the system reads the name, NID number and date of birth from it to fill the form automatically. Fields the system is unsure about are highlighted, and the applicant checks and corrects every detail before submitting. (External API: Google Cloud Vision OCR)
- [Member-1] Members can request a savings withdrawal by entering an amount and reason. The system checks the available balance and the minimum balance rule, and while the member has an active loan, a set share of the outstanding amount stays locked in savings, while a member with no active loan can withdraw their full balance. The manager approves or rejects the request with a reason. Approved withdrawals update the balance automatically.
- [Member-2] Each member has a loan limit that grows with their record (a loan ladder). The first loan is capped at a set amount, and each loan repaid on time (no instalment more than a set number of days late) raises the next limit by a set percentage, up to a maximum tied to the member’s savings. Before applying, the system checks eligibility and shows each rule as passed or failed with a reason (membership approved, minimum membership period, no overdue instalments, no other active loan, instalment within a set share of monthly income), along with the member’s current limit and what they need to reach the next level. Managers see the same result while reviewing.
- [Member-2] Members can ask questions about loan rules, fees and their own loan or savings in Bangla or English through a help assistant. Managers add and update the FAQ entries in the system, and the assistant answers only from these entries and the member’s own account data. When it cannot answer, it directs the member to the complaint form, and managers see these unanswered questions so they can add new FAQ entries. (External API: Google Gemini API)
- [Member-3] When a loan is disbursed, the system generates its instalment schedule automatically. When a manager records a cash collection, the member instantly receives an SMS receipt with the amount and a receipt number, so they know right away that their payment was recorded. A wrong entry can only be fixed by a reversal with a reason, and the member is told about it by SMS. Members can see each instalment as paid, due or overdue, along with the remaining balance. (External API: SMS Gateway)
- [Member-3] Members can pay instalments online. Once the payment is confirmed with the payment gateway, the schedule updates automatically and a downloadable receipt is generated. (External API: SSLCommerz Sandbox / bKash Tokenized Checkout Sandbox)
- [Member-4] The system automatically sends an SMS reminder the day before an instalment is due, and overdue notices 1 day and 7 days after a missed instalment. Managers can see a daily list of overdue members, with those 7 or more days late flagged for a visit, and a branch summary for a selected period (total disbursed, outstanding balance, collections and portfolio at risk), and export it as PDF or Excel. (External API: SMS Gateway)
- [Member-4] Members can download a Kisti Record at any time: a digitally signed statement of their current savings balance, savings history, loans taken, amount still owed and on-time repayment rate, with a QR code. It serves as the member’s proof of what they have saved and owe, in a dispute or if the NGO closes. When the member chooses to share it, another NGO or bank can scan the QR code to open a verification page that confirms the record is genuine and unchanged. A shared record stays valid for 30 days, and the member can see every time it was verified and cancel it early. Members who have added an email address receive their updated Kisti Record every month. (External API: Resend / SendGrid Email API)

## Team (Group 07, CSE471 Lab Section 01, Fall 2026)

| ID | Name | Role |
|---|---|---|
| 22201742 | Tasmia Hossain | Member-1 |
| 23101237 | Khondkar Nahiyan Karim | Member-2 |
| 21301273 | Md. Manzar Siraj | Member-3 |
| 22301088 | Md. Irfanur Rahman | Member-4 |

## External APIs

| External API | Used for | Member |
|---|---|---|
| Cloudinary | Storing NID, photo and loan document uploads | Member-1 |
| Google Cloud Vision (OCR) | Reading NID details into the membership form | Member-1 |
| Google Gemini API | Member help assistant | Member-2 |
| SSLCommerz / bKash (sandbox) | Online instalment payment | Member-3 |
| SMS Gateway (BulkSMSBD / Twilio) | Notifications, receipts and reminders | Member-3, Member-4 |
| Email API (Resend / SendGrid) | Monthly Kisti Record by email | Member-4 |
