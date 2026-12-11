// Repayment-risk scoring (Module 3, Member-4). Pure: features in, score out.
// The weights come from ml/train_risk_model.py (scikit-learn logistic regression) via riskModel.json.
const MODEL = require('./riskModel.json');
const { isCleanClosedLoan } = require('./ladder');
const { addDays, daysBetween, dhakaDate } = require('./dates');

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const PERIODS = { weekly: 52 / 12, monthly: 1 };

// Builds the 8 model features from plain records.
//  member: { joinedAt, savingsBalance, monthlyIncome }
//  loans: all the member's loans (counters instalmentsPaidOnTime / PaidLate / Overdue)
//  stats: loanStats() of the loan being scored (or null for a new application)
//  loan: { amount, instalmentAmount, frequency } of the loan being scored or asked for
//  depositDates: dates of the member's savings deposits (any range; the last 12 weeks are used)
function riskFeatures({ member, loans = [], stats = null, loan, depositDates = [], todayIso }) {
  let onTime = 0, late = 0;
  for (const l of loans) {
    onTime += l.instalmentsPaidOnTime || 0;
    late += (l.instalmentsPaidLate || 0) + (l.instalmentsOverdue || 0);
  }
  const lateRate = onTime + late ? late / (onTime + late) : 0;
  const overdueNow = stats ? stats.overdueCount : loans.reduce((s, l) => s + (l.status === 'active' ? l.instalmentsOverdue || 0 : 0), 0);
  const daysOverdue = stats ? stats.oldestOverdueDays : 0;

  const since = addDays(todayIso, -84);
  const weeks = new Set();
  for (const d of depositDates) {
    const iso = dhakaDate(d);
    if (iso > since && iso <= todayIso) weeks.add(Math.floor(daysBetween(since, iso) / 7));
  }
  const monthlyInstalment = (loan.instalmentAmount || 0) * (PERIODS[loan.frequency] || 1);
  const income = member.monthlyIncome || 0;
  return {
    late_rate: clamp(lateRate, 0, 1),
    overdue_now: clamp(overdueNow, 0, 6),
    days_overdue: clamp(daysOverdue, 0, 90) / 30,
    savings_regularity: clamp(weeks.size / 12, 0, 1),
    instalment_to_income: income > 0 ? clamp(monthlyInstalment / income, 0, 1.5) : 0.75,
    loan_to_savings_log: Math.log1p(clamp((loan.amount || 0) / Math.max(member.savingsBalance || 0, 100), 0, 60)),
    membership_years: clamp(daysBetween(dhakaDate(member.joinedAt), todayIso) / 365, 0, 15),
    clean_loans: clamp(loans.filter(isCleanClosedLoan).length, 0, 5)
  };
}

// Logistic regression: probability of a missed payment, a Low/Medium/High level and the top reasons
// (the features that push this member's score up the most, or down if nothing pushes it up).
function scoreRisk(features, model = MODEL) {
  let z = model.intercept;
  const parts = model.features.map((f) => {
    const v = features[f.name];
    const contribution = f.weight * ((v - f.mean) / f.scale);
    z += contribution;
    return { name: f.name, value: v, contribution, up: f.up, down: f.down };
  });
  const probability = 1 / (1 + Math.exp(-z));
  const level = probability >= model.thresholds.high ? 'High' : probability >= model.thresholds.medium ? 'Medium' : 'Low';
  const sorted = [...parts].sort((a, b) => b.contribution - a.contribution);
  const ups = sorted.filter((p) => p.contribution > 0.15).slice(0, 3);
  const reasons = (ups.length ? ups : [...sorted].reverse().slice(0, 2)).map((p) => ({
    text: p.contribution > 0 ? p.up : p.down,
    direction: p.contribution > 0 ? 'up' : 'down',
    weight: Math.round(Math.abs(p.contribution) * 100) / 100
  }));
  return { probability: Math.round(probability * 1000) / 1000, score: Math.round(probability * 100), level, reasons };
}

const LEVEL_ORDER = { High: 0, Medium: 1, Low: 2 };

module.exports = { MODEL, riskFeatures, scoreRisk, LEVEL_ORDER };
