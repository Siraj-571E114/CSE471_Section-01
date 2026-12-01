# Kisti Module 1 – test data

Everything here is **made up for testing**. The images in `images/` are drawings marked "SAMPLE", not real people or real NIDs.
None of these NIDs or phone numbers exist in the seeded database, so they work right after `npm run seed`.

Every seeded account uses the password **kisti1234**.

| Who | Phone |
|---|---|
| Admin (Nusrat) | 01700000001 |
| Manager, Mirpur (Kamal) | 01700000002 |
| Manager, Mohammadpur (Farzana) | 01700000003 |
| Member (Rahima, M-1001) | 01712345678 |
| Member (Parvin, M-1006) | 01711000006 |

---

## Images (`images/`)

| File | Use it for |
|---|---|
| `nid-front-shirin.png` | Applicant A → "NID photo" |
| `face-shirin.png` | Applicant A → "Photo of your face" |
| `nid-front-nazma.png` | Applicant B → "NID photo" |
| `face-nazma.png` | Applicant B → "Photo of your face" |

---

## Feature 1 – Membership application (Become a member)

### Valid applicants (should submit successfully)

| Field | Applicant A | Applicant B | Applicant C |
|---|---|---|---|
| Full name | Shirin Akter | Nazma Begum | Rumana Khatun |
| NID | 1997261234601 (13 digits) | 4612345678 (10 digits) | 19932612345678901 (17 digits) |
| Date of birth | 1997-03-14 | 1990-11-02 | 1993-06-20 |
| Mobile | 01711000201 | 01811000301 | 01911000401 |
| Password | shirin123 | nazma123 | rumana123 |
| Email (optional) | leave empty | nazma.test@example.com | leave empty |
| Address | House 12, Road 3, Mirpur 10 | Block C, Road 5 | Village Baliapara |
| Upazila | Mirpur | Mohammadpur | Savar |
| District | Dhaka | Dhaka | Dhaka |
| Occupation | Tailor | Vegetable seller | Poultry farmer |
| Monthly income | 15000 | 12000 | 9000 |
| Branch | Mirpur | Mohammadpur | Mirpur |
| Nominee name | Abdul Karim | Rafiq Islam | Selina Khatun |
| Nominee relation | Husband | Son | Sister |
| Nominee phone | 01711000202 | 01811000302 | 01911000402 |
| Nominee NID | leave empty | 1995261234602 | leave empty |
| NID photo | nid-front-shirin.png | nid-front-nazma.png | nid-front-shirin.png ⚠ |
| Face photo | face-shirin.png | face-nazma.png | face-shirin.png ⚠ |

- **A**: manager **Kamal** approves it. Then log in as 01711000201 / shirin123.
- **B**: goes to the **Mohammadpur** branch, so only **Farzana** (01700000003) sees it. Kamal does not. This shows that each manager only sees their own branch.
- **C**: ⚠ the photos are Shirin's, not Rumana's. Kamal should **Reject** it with a reason such as *"NID photo does not match the applicant's name"*. Then check it on **Application status** with C's application number + 01911000401.

### Invalid inputs (each should show an error)

| Step | Field | Enter | Expected message |
|---|---|---|---|
| 1 | NID | 1985261234567 | This NID already belongs to a Kisti member (Rahima's NID) |
| 1 | NID | 123456789012 | An NID has 10, 13 or 17 digits |
| 1 | Date of birth | 2010-01-01 | Applicants must be at least 18 |
| 1 | Mobile | 01712345678 | On submit: This phone number already has a Kisti account (Rahima's phone) |
| 1 | Mobile | 0171234 | Use an 11-digit mobile number like 01712345678 |
| 1 | Password | abc | At least 6 characters. You will log in with this. |
| 2 | Monthly income | 12000.50 | Whole taka, e.g. 12000 |
| 3 | Nominee phone | 12345 | 11-digit mobile number |
| 4 | (no photos) | – | Add a clear photo of the front of your NID |

### Application status (seeded)
- MA-0004 + 01711000107 → **Rejected**, with the manager's reason
- MA-0001 + 01711000101 → **Pending**

---

## Feature 2 – Loan products and calculator

### Calculator (Loans → Calculator)

| Amount | Tenure | Try |
|---|---|---|
| 35,000 | 12 months | Small business: the monthly instalment is about ৳3,310 |
| 20,000 | 6 months | Agriculture (weekly): compare weekly and monthly |
| 60,000 | 18 months | The maximum for Small business |

### New product (admin → Loan products → New product)

| Name | Code | Rate type | Instalments | Rate | Expected |
|---|---|---|---|---|---|
| Test Flat High | testhigh | Flat | Weekly | 15 | ❌ Red gauge (about 28%), Save disabled: above the 24% cap |
| Test Flat OK | testok | Flat | Weekly | 12 | ✅ Green gauge, saves |
| Test Declining | testdec | Declining | Monthly | 20 | ✅ Saves (under 24%) |

Leave the other fields at their defaults (tenures 6, 12, amounts ৳5,000–30,000). Then deactivate **Test Flat OK**. It disappears from the public Loans page but stays in the admin list.

---

## Feature 3 – Samities and collection sheet (manager Kamal)

- **Samities:** S-01 Shapla (Saturday), S-02 Kodom (Tuesday). Both are Mirpur.
- **Add member:** open Shapla, add *Hasna Hena*, then remove her. The history stays.
- **Collection sheet:** on Shapla's sheet:
  - Mark **one member Absent**.
  - Change **one savings amount to 150**.
  - Leave Salma's overdue instalment as it is.
  - Click **Record and lock**.
- **Second try:** open the same sheet again. It is locked and shows receipt numbers.

---

## Feature 4 – Complaints and flag a wrong entry

### Flag an entry (member Parvin → Transactions → Flag)
Reason: `I paid 500 taka but it shows 200 taka.`

### New complaints (member Rahima → Complaints → New)

| Category | Subject | Message | Goes to |
|---|---|---|---|
| Loan | When can I apply again? | I finished my last loan. When can I apply for the next one? | Branch manager |
| Staff behaviour | Rude behaviour at meeting | The field officer shouted at members during Saturday's meeting. | **Head office only** |
| Other | Meeting time | Can our samity meet at 11 am instead of 10 am? | Branch manager |

### Replies and resolving

| Who | Ticket | Reply | Resolve note |
|---|---|---|---|
| Kamal | C-0102 | Your limit goes up after this loan is repaid on time. | Explained the loan ladder to the member. |
| Nusrat | C-0101 | We checked the collection sheet. The entry will be reversed. | Reversed R-0527 and recorded the correct amount. |

### Ledger reversal (manager Kamal → Ledger → Reverse)
Reason (10+ characters): `Entered twice by mistake at the meeting.`

### Sign-up tests (not one of the 4 features)
- **I'm already a member:**
  - Member ID M-1010
  - Phone 01711000010
  - NID 1984261234576
  - Password kulsum123
- **I'm branch staff:**
  - Name Test Officer
  - Phone 01711000501
  - Password staff1234 (8+ characters)
  - Admin approves it at **Staff**.

---

To reset all data afterwards: stop the backend (Ctrl + C), run `npm run seed`, then `npm run dev`.
