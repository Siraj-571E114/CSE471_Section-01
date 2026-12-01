# Kisti Module 1 – 6-minute demo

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

### To reset everything
Press Ctrl + C in the backend window, then run `npm run seed` and `npm run dev`.
