# Kisti demo – Module 1 (6 min), Module 2 (6 min) and Module 3 (10 min)

Before you start, run `npm run seed`, `npm run dev` in the project folder and `npm run dev` in `client`, then open <http://localhost:5173>. Every password is **kisti1234**. Open **Demo logins** under the login form to fill an account in one click.

Tip: the moon/sun button at the top right switches dark mode. Show it once.

---

## 0 · Sign up and log in (≈ 1 min)
1. Click **Sign up** at the top right. Show the three choices.
2. Choose **I'm already a member** and enter M-1010, `01711000010`, NID `1984261234576` and a password. Kulsum lands on her member home.
3. Log out. **Sign up → I'm branch staff**, fill it in and send. Then try to log in with that number: it says the account is waiting for head office.
4. Log in as the admin → **Staff** → **Approve**. Now the staff login works.
5. Scroll down on any page to show the footer: head office address, email and social links.

## 1 · Membership application (≈ 1 min)
**As a visitor** (not logged in):
1. Click **Become a member**. Fill the 4 steps. Use NID `1985261234567`: it says the NID is already registered, which is the duplicate check. Change it to a new 13-digit number (e.g. `1995261234590`).
2. Add any two pictures for the NID and self photo, then submit. Note the number, e.g. **MA-0005**.
3. Open **Application status** and enter MA-0004 + `01711000107`. It shows a **Rejected** application with the manager's reason.

**As the manager** (Kamal, `01700000002`):
4. Go to **Applications**, open yours. Zoom the photos and click **Approve**. The applicant is now a member and can log in with the phone and password they chose.
5. Open **MA-0002** and **Reject** it with a reason chip. Show the reason on the status page.

## 2 · Loan products and calculator (≈ 1 min)
**As a visitor:**
1. Open **Loans** to see the active products, then the **Calculator**. Move the sliders and pick a tenure. Show the instalment, count, total, the chart, and the line comparing weekly with monthly payments.

**As the admin** (Nusrat, `01700000001`):
2. Open **Loan products**. Each card shows a cap gauge. *Emergency* is inactive; activate and deactivate it.
3. Click **New product**, choose **Flat**, weekly, rate **15**. The gauge turns red (about 28%, above the 24% cap) and **Save** is disabled. Change it to 12 and it turns green. Save.

## 3 · Samities and collection sheet (≈ 1.5 min)
**As the manager** (Kamal):
1. Open **Samities**. The week board runs Saturday → Friday.
2. Open **Shapla** (S-01). Add *Hasna Hena* from the add-member list, then remove her again. The history is kept.
3. Click **Collection sheet**. Savings and instalments due (including Salma's overdue one) are filled in. Tick **Absent** for one member and change an amount.
4. Click **Record and lock** and confirm. Receipt numbers appear and the sheet is locked. **Print** shows signature lines.

**As a member** (Rahima, `01712345678`):
5. The home page shows her samity, meeting day and manager.

## 4 · Complaints and flag a wrong entry (≈ 1.5 min)
**As a member** (Parvin, `01711000006`):
1. Open **Transactions**. One entry is already marked **Disputed** (complaint C-0101).
2. Flag another entry with a reason. It becomes disputed and a head-office complaint opens.
3. Open **Complaints → New**, choose **Staff behaviour**. Note that it says it goes to head office, not the branch.

**As the manager** (Kamal):
4. Open **Complaints**. Open C-0102 (Rahima's loan question), reply, then **Resolve** with a note. Staff complaints are **not** in this inbox.

**As the admin** (Nusrat):
5. Open **Head-office inbox**. The staff complaint (C-0103) and the flagged entries are here. Open C-0101, reply, and **Resolve**. The entry is no longer disputed in Parvin's transactions.

**As the manager** (Kamal), optional:
6. **Ledger** → reverse an entry with a reason. The original is never edited; a linked reversal entry is added.

---

# Module 2

Run `npm run seed` again first so the sample loans are in their starting states.

## 5 · Savings account (≈ 1 min)
1. Log in as **Rahima** (`01712345678`). Click **Savings**: the 3D savings card (move the mouse over it), the monthly chart and the passbook with a running balance. Click **Print passbook**.
2. Log out. Log in as the manager **Kamal** (`01700000002`) → **Savings** → **Rahima Begum** → **Record a deposit** → 500 → confirm. A receipt number appears and the balance goes up.
3. Log back in as Rahima: the new deposit is at the top of her passbook.

## 6 · Loan application and tracking (≈ 1.5 min)
1. As **Rahima** → **My loans**: the ladder (level 4 of 5, limit ৳39,500) and the 5 eligibility rules, all passed.
2. **Apply for a loan** → choose **Small business**, ৳35,000, 12 months, a purpose → **Continue**. The right-hand card shows the instalment live (৳3,310).
3. **About you**: income 18000, expenses 9000. **Documents**: add any JPG or PDF. **Review**: every rule is checked again.
4. **Submit application** → *Submit ৳35,000?* → **Yes, submit**. The tracker opens at **Submitted** with the history.

## 7 · Manager loan review and disbursement (≈ 2 min)
1. Log in as **Kamal** → **Today** shows loans to review and loans to pay out. Click **Loans**.
2. Open **Rokeya Khatun – KST-A-3002**. Show the one screen: membership, savings, past loans, "can they afford it?" and eligibility.
3. **Start review**, then **Request changes** and type a reason (at least 10 characters). Try it with no reason first: the button stays off.
4. Back to **Loans** → open Rahima's new application → **Approve** with a reason.
5. Open **Kulsum Begum – KST-A-3004** (Approved) → **Mark as disbursed** → method **bKash**, a reference → confirm. A loan number (L-1001) is created.
6. Click **Audit log** at the top of the Loans page: every step with who, when and the reason.

## 8 · SMS notifications (≈ 1.5 min)
0. With `TELEGRAM_BOT_TOKEN` set (docs/SETUP.md > Telegram): log in as **Rahima** → **More** → **Messages** → **Connect Telegram** → press **Start** in Telegram. Every message below then arrives in her Telegram chat.
1. As **Kamal** → **SMS**: every message (membership, loan and complaint), with its status. One has **failed**: click **Send again**.
2. Log in as **Rokeya** (`01711000007`) → **Messages**: the "changes requested" SMS from step 7, shown on a phone. **My loans** shows the tracker at *Changes Requested* with an **Update and resubmit** button.
3. Log in as the **admin** (`01700000001`) → **SMS** → **Send a test SMS** to any number. With no SMS keys in `.env` it is logged as *simulated*. Add BulkSMSBD or Twilio keys to send real messages (see README).

---

# Module 3

Run `npm run seed` again first.

## 9 · Save and resume a half-filled form (faculty suggestion, ≈ 1.5 min)
1. Log in as **Rahima** → **My loans** → **Apply for a loan**. Pick a product, type an amount and a purpose, go to step 2 and type income **18000** and expenses **9000**. A small "Saved" note appears.
2. Close the tab. Open <http://localhost:5173>, log in as Rahima again and open **Apply for a loan**: a banner says the application was saved, with **Continue** and **Start over**. Click **Continue**: the same step and answers come back.
3. Log out. Open **Become a member**, fill in a few fields (name, phone), then click **Save and continue later**. Note the 6-letter resume code.
4. Open the page in an InPrivate window (a "new device") → **I have a resume code** → phone + code. The answers come back. The password is never saved, so it must be typed again.

## 10 · AI queue for managers (faculty suggestion, ≈ 1.5 min)
1. Log in as **Kamal** (`01700000002`) → **AI queue**. Loan applications, new members and withdrawals are in one list, most urgent first, each with a priority dial, the reasons and a suggestion (*Likely approve*, *Needs a closer look*, *Likely reject*, *Pay out now*).
2. Click **AI brief** on one item: a short summary. Without a Gemini key it says *Brief (from the rules)*.
3. Click **Open** on an item to go to its review page. The manager still makes the decision; the AI only sorts and explains.

## 11 · NID OCR auto-fill, AI document check and savings withdrawal (≈ 2 min)
1. Log out → **Become a member** → **Choose NID photo** in *Fill from my NID photo* and pick a photo of the front of an NID. The name, NID number and date of birth are filled in; any field the system is unsure of is highlighted in amber with the reason. On the last step, the applicant must tick *I checked my name, NID number and date of birth* before sending. (Works with no key: Tesseract reads the photo on the server, which takes a few seconds the first time. A Cloud Vision or OCR.space key is used first if set.)
2. Log in as **Farzana** (`01700000003`, Mohammadpur) → **Loans** → **KST-A-3003**: one document is **flagged** by the AI with the reason. Click **Check again** to re-run it.
3. Log in as **Nasima** (`01711000005`) → **Savings**: she has an active loan, so the box says how much stays locked (minimum balance + 10% of what she still owes). Then log in as **Rahima** (no active loan: everything above the ৳200 minimum balance is free) → **Savings** → **Request a withdrawal** → 1000 and a reason → **Send to manager**. (Close the box halfway and reopen it: the request is restored.)
4. As **Kamal** → **Withdrawals** → open Rahima's request → **Approve and pay out** with a reason. Her balance drops and an SMS is logged.

## 12 · Help assistant (≈ 1 min)
1. Log out. Click the **Help** bubble at the bottom right and ask *"What documents do I need for a loan?"*. Switch to **বাংলা** and ask *"শাখা কখন খোলা থাকে?"*.
2. Log in as **Rahima** and ask *"How much savings do I have?"*: it answers from her own account.
3. Ask something it can't know: it offers **Ask your branch (complaint form)**. As **Kamal** → **More** → **Help answers**, the question is listed; turn it into an FAQ.

## 13 · Instalments and online payment (≈ 1.5 min)
1. Log in as **Jesmin** (`01711000011`) → **Instalments**: the schedule shows 5 paid and 1 left.
2. **Pay online** → **Pay it all off** → the **Test checkout** opens (with SSLCommerz keys it is the real sandbox page). Choose bKash and pay.
3. *Payment received* → **Download receipt**. The loan is now **Fully repaid** and the **Clearance certificate** can be downloaded. Its QR code opens the public check page.

## 14 · Reminders, overdue list, risk and reports (≈ 1.5 min)
1. As **Kamal** → **Overdue** → **Overdue today**: Parvin (19 days) and Salma (10 days) are flagged **Visit**, Nasima (5 days) **Call**. **Needs attention** shows high-risk loans with the reasons; open **About the model**.
2. Click **Run today's check**: reminders are sent (simulated) and scores are updated. Export the branch summary as **PDF** or **Excel**.
3. As **Kamal** → **More** → **Ledger** → reverse any entry with a reason: the member gets an SMS about it (see **More** → **SMS**).
4. Log in as the **admin** → **More** → **Jobs and emails** → run the monthly job: members with an email get last month's statement as a PDF.

## 15 · Kisti Record (≈ 1.5 min)
1. Log in as **Rahima** → **Kisti Record**: savings balance, 12-month savings chart, loans, amount owed and on-time rate.
2. **Download a signed record**: the PDF has the fingerprint, the Ed25519 signature details and a QR code.
3. On **KR-2026-0001** (already shared) click **Sharing and checks**: the QR code, the link, and *Checked: genuine* from a bank's phone. Copy the link and open it in an InPrivate window: **Genuine and unchanged**.
4. Back in the box, click **Stop sharing now**, then reload the InPrivate window: *The member stopped sharing*. The check list shows that attempt too.
5. On a new record, click **Share** → **Share for 30 days** to start sharing it.

---

### To reset everything
Press Ctrl + C in the backend window, then run `npm run seed` and `npm run dev`.
