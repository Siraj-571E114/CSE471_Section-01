"""
Trains Kisti's repayment-risk model (Module 3, Member-4) and writes the weights to
src/services/riskModel.json, where the Node.js backend uses them (src/services/risk.js).

Model: logistic regression (scikit-learn) on 8 features about the member and the loan.
Label: 1 = the loan missed a payment (an instalment went more than 3 days late), 0 = repaid on time.

Data:
  python ml/train_risk_model.py                  -> synthetic training data (the default; see note)
  python ml/train_risk_model.py history.csv      -> your own history: one row per loan, columns =
                                                    the 8 feature names below + "missed" (0 or 1)

Note: a new NGO has no repayment history yet, so the default run generates realistic synthetic loans
from patterns reported for Bangladeshi microfinance (late history, savings regularity and instalment
burden matter most). Retrain with real rows once the branch has some, and the backend picks up the
new weights on the next restart.
"""
import json
import math
import sys
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler

FEATURES = [
    # name, what it means, the reason shown to a manager when it pushes risk UP, and when it pushes risk DOWN
    ("late_rate", "Share of past instalments paid late or still overdue", "Has paid instalments late before", "Pays instalments on time"),
    ("overdue_now", "Instalments overdue right now", "Has overdue instalments now", "Nothing overdue now"),
    ("days_overdue", "Days the oldest unpaid instalment is overdue (/30)", "An instalment is long overdue", "No long overdue instalment"),
    ("savings_regularity", "Weeks with a savings deposit in the last 12 weeks (0-1)", "Saves irregularly", "Saves regularly every week"),
    ("instalment_to_income", "Monthly instalment / monthly income", "Instalment is a big share of income", "Instalment is small next to income"),
    ("loan_to_savings_log", "log(1 + loan amount / savings)", "Loan is large compared with savings", "Good savings compared with the loan"),
    ("membership_years", "Years as a member", "New member", "Long-standing member"),
    ("clean_loans", "Earlier loans repaid fully on time", "No clean repayment record yet", "Repaid earlier loans on time"),
]
NAMES = [f[0] for f in FEATURES]


def synthetic(n=6000, seed=471):
    rng = np.random.default_rng(seed)
    late_rate = np.clip(rng.beta(1.2, 7, n), 0, 1)
    overdue_now = rng.poisson(np.where(late_rate > 0.25, 1.2, 0.15), n).clip(0, 6)
    days_overdue = np.where(overdue_now > 0, rng.gamma(2.0, 9.0, n), 0).clip(0, 90) / 30
    savings_regularity = np.clip(rng.beta(5, 2, n) - late_rate * 0.3, 0, 1)
    instalment_to_income = np.clip(rng.normal(0.24, 0.09, n), 0.03, 0.75)
    loan_to_savings_log = np.log1p(np.clip(rng.lognormal(1.3, 0.6, n), 0.2, 40))
    membership_years = np.clip(rng.gamma(2.0, 0.9, n), 0.1, 10)
    clean_loans = rng.poisson(np.clip(membership_years * 0.7, 0, 5)).clip(0, 5)
    X = np.column_stack([late_rate, overdue_now, days_overdue, savings_regularity, instalment_to_income,
                         loan_to_savings_log, membership_years, clean_loans])
    logit = (-2.4 + 4.0 * late_rate + 0.55 * overdue_now + 0.9 * days_overdue - 2.2 * (savings_regularity - 0.6)
             + 5.0 * (instalment_to_income - 0.25) + 0.45 * (loan_to_savings_log - 1.6) - 0.18 * membership_years
             - 0.32 * clean_loans)
    y = rng.random(n) < 1 / (1 + np.exp(-logit))
    return X, y.astype(int), "synthetic (%d loans)" % n


def from_csv(path):
    import csv
    rows = list(csv.DictReader(open(path, encoding="utf-8")))
    X = np.array([[float(r[name]) for name in NAMES] for r in rows])
    y = np.array([int(r["missed"]) for r in rows])
    return X, y, "%s (%d loans)" % (Path(path).name, len(rows))


def main():
    X, y, source = from_csv(sys.argv[1]) if len(sys.argv) > 1 else synthetic()
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.25, random_state=7, stratify=y)
    scaler = StandardScaler().fit(X_train)
    model = LogisticRegression(max_iter=1000).fit(scaler.transform(X_train), y_train)
    auc = roc_auc_score(y_test, model.predict_proba(scaler.transform(X_test))[:, 1])

    out = {
        "model": "logistic_regression",
        "trainedWith": "scikit-learn",
        "data": source,
        "testAuc": round(float(auc), 3),
        "missRate": round(float(y.mean()), 3),
        "intercept": float(model.intercept_[0]),
        "thresholds": {"medium": 0.25, "high": 0.5},
        "features": [
            {"name": name, "meaning": meaning, "up": up, "down": down,
             "mean": float(scaler.mean_[i]), "scale": float(scaler.scale_[i]) or 1.0, "weight": float(model.coef_[0][i])}
            for i, (name, meaning, up, down) in enumerate(FEATURES)
        ],
    }
    target = Path(__file__).resolve().parent.parent / "src" / "services" / "riskModel.json"
    target.write_text(json.dumps(out, indent=2), encoding="utf-8")
    print("Trained on", source, "- test AUC", out["testAuc"], "- miss rate", out["missRate"])
    for f in out["features"]:
        print("  %-22s weight %+.3f" % (f["name"], f["weight"]))
    print("Saved", target)


if __name__ == "__main__":
    main()
