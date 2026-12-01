// Pure business rules for the loan ladder, eligibility and instalments.
// No database code here, so these can be tested on their own.

const LEVELS = [
  { level: 1, limit: 20000 },
  { level: 2, limit: 25000 },
  { level: 3, limit: 31500 },
  { level: 4, limit: 39500 },
  { level: 5, limit: 46000 }
];
const SAVINGS_MULTIPLIER = 5; // limit can be at most 5 x savings
const MIN_MEMBERSHIP_MONTHS = 6;
const MAX_INSTALMENT_SHARE = 0.4; // instalment must be <= 40% of monthly income
const OPEN_STATUSES = ['Submitted', 'Under Review', 'Changes Requested', 'Approved'];

function monthsBetween(from, to) {
  const a = new Date(from), b = new Date(to);
  let m = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  if (b.getDate() < a.getDate()) m -= 1;
  return Math.max(0, m);
}

// Equal monthly instalment on a reducing balance.
function monthlyInstalment(amount, months, monthlyRate) {
  if (!monthlyRate) return Math.round(amount / months);
  return Math.round((amount * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -months)));
}

// A loan counts as a "clean" step up the ladder if it is closed with nothing late or overdue.
function isCleanClosedLoan(loan) {
  return loan.status === 'closed' && (loan.instalmentsPaidLate || 0) === 0 && (loan.instalmentsOverdue || 0) === 0;
}

function computeLadder(member, loans) {
  const cleanLoans = loans.filter(isCleanClosedLoan).length;
  const level = Math.min(LEVELS.length, cleanLoans + 1);
  const ladderLimit = LEVELS[level - 1].limit;
  const savingsCap = (member.savingsBalance || 0) * SAVINGS_MULTIPLIER;
  const currentLimit = Math.min(ladderLimit, savingsCap);

  const paid = loans.reduce((s, l) => s + (l.instalmentsPaidOnTime || 0) + (l.instalmentsPaidLate || 0), 0);
  const onTime = loans.reduce((s, l) => s + (l.instalmentsPaidOnTime || 0), 0);

  let next = null;
  if (level < LEVELS.length) {
    const nextLimit = LEVELS[level].limit;
    next = {
      level: level + 1,
      limit: nextLimit,
      requirements: [
        'Repay your next loan fully on time (no instalment more than 3 days late)',
        'Keep at least ' + Math.ceil(nextLimit / SAVINGS_MULTIPLIER) + ' taka in savings (limit is at most 5x savings)'
      ]
    };
  }

  return {
    level,
    totalLevels: LEVELS.length,
    ladderLimit,
    savingsCap,
    currentLimit,
    limitedBySavings: savingsCap < ladderLimit,
    trackRecord: { instalmentsOnTime: onTime, instalmentsPaid: paid, loansCompletedCleanly: cleanLoans },
    next,
    levels: LEVELS.map((l) => ({ ...l, reached: l.level <= level, current: l.level === level }))
  };
}

// Rules that apply to every member, before an amount is chosen.
function baseRules(member, loans, openApplications, now = new Date()) {
  const months = monthsBetween(member.joinedAt, now);
  const overdue = loans.reduce((s, l) => s + (l.instalmentsOverdue || 0), 0);
  const active = loans.filter((l) => l.status === 'active').length;
  const open = openApplications.length;
  return [
    { rule: 'Membership approved', passed: member.membershipStatus === 'approved', detail: 'Status: ' + member.membershipStatus },
    { rule: 'Member for at least ' + MIN_MEMBERSHIP_MONTHS + ' months', passed: months >= MIN_MEMBERSHIP_MONTHS, detail: months + ' months' },
    { rule: 'No overdue instalments', passed: overdue === 0, detail: overdue === 0 ? 'Clear' : overdue + ' overdue' },
    { rule: 'No other active loan', passed: active === 0, detail: active === 0 ? 'None' : active + ' active' },
    { rule: 'No other open application', passed: open === 0, detail: open === 0 ? 'None' : openApplications.map((a) => a.appCode).join(', ') }
  ];
}

// Rules that depend on the amount, tenure and product being asked for.
function amountRules({ amount, tenureMonths, product, monthlyIncome, currentLimit }) {
  const instalment = monthlyInstalment(amount, tenureMonths, product.monthlyRate);
  const share = monthlyIncome > 0 ? instalment / monthlyIncome : 1;
  return {
    instalment,
    rules: [
      { rule: 'Amount within your ladder limit', passed: amount <= currentLimit, detail: amount + ' of ' + currentLimit },
      { rule: 'Amount allowed for ' + product.name, passed: amount >= product.minAmount && amount <= product.maxAmount, detail: product.minAmount + ' to ' + product.maxAmount },
      { rule: 'Tenure offered for ' + product.name, passed: product.tenures.includes(tenureMonths), detail: 'Allowed: ' + product.tenures.join(', ') + ' months' },
      { rule: 'Instalment at most 40% of monthly income', passed: share <= MAX_INSTALMENT_SHARE, detail: Math.round(share * 100) + '% (' + instalment + ' of ' + monthlyIncome + ')' }
    ]
  };
}

function summarise(rules) {
  const passed = rules.filter((r) => r.passed).length;
  return { eligible: passed === rules.length, passed, total: rules.length, rules };
}

module.exports = {
  LEVELS, OPEN_STATUSES, SAVINGS_MULTIPLIER, MIN_MEMBERSHIP_MONTHS, MAX_INSTALMENT_SHARE,
  monthsBetween, monthlyInstalment, isCleanClosedLoan, computeLadder, baseRules, amountRules, summarise
};
