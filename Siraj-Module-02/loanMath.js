// Pure loan maths for loan products and the calculator (Module 1, Member-2).
// Service charge is calculated on a declining (reducing) balance, the basis of the MRA 24% cap.
const { SERVICE_CHARGE_CAP } = require('../config');

const PERIODS_PER_YEAR = { monthly: 12, weekly: 52 };
const round2 = (x) => Math.round(x * 100) / 100;

function instalmentCount(tenureMonths, frequency) {
  return frequency === 'weekly' ? Math.round((tenureMonths * 52) / 12) : tenureMonths;
}

function periodRate(annualPct, frequency) {
  return annualPct / 100 / PERIODS_PER_YEAR[frequency];
}

// Equal instalment on a reducing balance (not rounded).
function rawInstalment(principal, annualPct, n, frequency) {
  const r = periodRate(annualPct, frequency);
  if (r === 0) return principal / n;
  return (principal * r) / (1 - Math.pow(1 + r, -n));
}

// Full repayment schedule in whole taka. The last instalment absorbs rounding.
function schedule(principal, annualPct, tenureMonths, frequency) {
  const n = instalmentCount(tenureMonths, frequency);
  const r = periodRate(annualPct, frequency);
  const instalment = Math.round(rawInstalment(principal, annualPct, n, frequency));
  let balance = principal;
  let totalPayable = 0;
  let totalServiceCharge = 0;
  const rows = [];
  for (let period = 1; period <= n; period++) {
    const serviceCharge = Math.round(balance * r);
    let principalPart = instalment - serviceCharge;
    if (period === n || principalPart > balance) principalPart = balance;
    const amount = principalPart + serviceCharge;
    balance -= principalPart;
    totalPayable += amount;
    totalServiceCharge += serviceCharge;
    rows.push({ period, instalment: amount, principal: principalPart, serviceCharge, balance });
  }
  return { numberOfInstalments: n, instalment, totalPayable, totalServiceCharge, rows };
}

// Converts a FLAT yearly rate into the equivalent DECLINING-balance yearly rate:
// the declining rate that gives exactly the same instalment.
function flatToDeclining(flatAnnualPct, tenureMonths, frequency) {
  if (flatAnnualPct <= 0) return 0;
  const n = instalmentCount(tenureMonths, frequency);
  const target = (1 + (flatAnnualPct / 100) * (tenureMonths / 12)) / n; // instalment per 1 taka borrowed
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    const f = mid / (1 - Math.pow(1 + mid, -n));
    if (f > target) hi = mid;
    else lo = mid;
  }
  return round2(((lo + hi) / 2) * PERIODS_PER_YEAR[frequency] * 100);
}

// Works out the effective declining-balance rate for every tenure a product offers.
function effectiveRate({ rateType, rate, tenures, frequency }) {
  const perTenure = tenures.map((months) => ({
    months,
    effective: rateType === 'flat' ? flatToDeclining(rate, months, frequency) : round2(rate)
  }));
  const max = perTenure.reduce((m, t) => Math.max(m, t.effective), 0);
  return { perTenure, effectiveAnnualRate: round2(max), cap: SERVICE_CHARGE_CAP, withinCap: max <= SERVICE_CHARGE_CAP };
}

module.exports = { PERIODS_PER_YEAR, instalmentCount, periodRate, rawInstalment, schedule, flatToDeclining, effectiveRate, round2 };
