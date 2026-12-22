# The idea behind Kisti

## The problem

Members' savings are the biggest single source of the money Bangladeshi microfinance institutions lend out: about **40% of their funds, Tk 79,932 crore held for 4.4 crore members**, about 90% of them women (MRA, June 2025) [1].

Yet members see the least of that money:
- Many small and mid-sized NGOs still run on **paper passbooks and spreadsheets**. A wrong or missing entry is the member's word against the field officer's.
- MRA has cancelled **207 microcredit licences**, mostly for misuse of funds [1]. When a small NGO closes, members are often left with only a paper passbook.
- About **12,000 low-income people in Tangail lost their savings** to mass fraud schemes, according to a 2024 study of rural households [3].
- A World Bank study estimates that about **26% of microcredit borrowers are over-indebted**, and that borrowing from several NGOs at once rose from **9% (2000) to 31% (2009)** [2].
- Existing microfinance software serves the NGO's staff and the regulator. Nothing is built for the member.

## Who it is for

| | Who | What they get |
|---|---|---|
| **Customer (pays)** | Small and mid-sized microfinance NGOs, the **670+ smaller institutions** that hold about a quarter of the sector's loans | Loans, savings, collections and MRA rules in one system, with no IT team needed |
| **Users** | Members (borrowers and savers) | See every taka they save and owe, apply and pay from a phone, and keep signed proof |
| **Users** | Branch managers and head office | A digital collection sheet, a loan queue sorted by AI, risk alerts and reports |

**Not our customers:** BRAC, ASA and Grameen run their own systems.

## What makes it different: built around the member's money

1. **Nothing happens without the member knowing.** Every deposit, instalment, withdrawal and disbursement is confirmed by SMS or Telegram, on any phone.
2. **No record can be quietly changed.** Entries are never edited or deleted, only reversed with a reason the member is told about. Any member can flag a wrong entry straight to head office.
3. **Proof the member keeps.** The Kisti Record is a digitally signed statement with a QR code that anyone can check. It works as evidence in a dispute, if the NGO closes, or for another lender.
4. **A fair path to bigger loans.** The loan ladder shows the member their limit, every eligibility rule passed or failed, and what's needed for the next level. A loan is refused if its instalment is more than 40% of the member's income, which answers the over-indebtedness problem [2].
5. **AI that explains, never decides.** NID photo reading, a Bangla/English help assistant (Gemini) and an AI loan queue. A repayment-risk model (logistic regression, scikit-learn, 8 features) marks each loan Low, Medium or High risk with plain reasons. It is trained on 6,000 synthetic loans (test AUC 0.81), because a new NGO has no history yet, and can be retrained on real data.

## Why an NGO would switch

- **Members who trust the NGO save more**, and savings are the money the NGO lends out.
- **Less staff fraud.** A collection can't vanish when the member gets a message the moment it's recorded.
- **Easier MRA compliance.** The savings rules (minimum balance, deposit cap, minimum profit) are built in.
- **Less work for managers.** The collection sheet, reminders, the overdue list and monthly reports are automatic.

## Business model (proposed)

| Revenue | How it works |
|---|---|
| **Monthly subscription** | A fee per **active member** per month, so a small NGO pays little and the price grows with it. |
| **Setup and training** | A one-time fee to move paper records in and train branch staff. |
| **Messages** | SMS charged at cost plus a small markup. Telegram messages are free. |
| **Online payments** | A share of the payment gateway's transaction fee, through a partner agreement with the gateway (e.g. SSLCommerz). |

Running costs stay low: it runs as one hosted system (Vercel and MongoDB Atlas). Today it serves one NGO with several branches; offering it to many NGOs would need each NGO's data kept separate.

*These are proposals for the course project. The prices still need to be tested with real NGOs.*

## References

1. Microcredit Regulatory Authority (MRA), Bangladesh. Sector statistics, June 2025: members' savings, number of members and licences cancelled. As quoted in our Assignment 1 requirements ([requirements.md](requirements.md)).
2. Faruqee, R., Khandker, S. R. and Samad, H. A. (2013). *Are Microcredit Borrowers in Bangladesh Over-indebted?* World Bank Policy Research Working Paper 6574. <https://openknowledge.worldbank.org/entities/publication/60ec3eb3-5153-5d62-ae9a-6427a0b646d9/full>. The 9% to 31% figure on multiple borrowing is from Khalily and Faridi (2011), as cited in this paper.
3. *Prevalence of Mass Financial Fraud in Rural Areas: An Exploratory Study in Tangail, Bangladesh* (2024). European Review of Applied Sociology, 17(29), 1–17. DOI 10.2478/eras-2024-0007. <https://reference-global.com/2/v2/download/article/10.2478/eras-2024-0007.pdf>
