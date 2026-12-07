// Feature 01 - Loan ladder and eligibility
const { LEVELS, SAVINGS_MULTIPLIER, MIN_MEMBERSHIP_MONTHS, MAX_INSTALMENT_SHARE, computeLadder, baseRules, amountRules, summarise } = require('../services/ladder');
const { findMember: lookupMember, findProduct, memberContext, assertMemberAccess } = require('../services/lookups');
const { asyncHandler, ok, requireNumber, requireString } = require('../utils/http');

// Finds the member and, when the request carries a login token, checks it is allowed to see them.
async function findMember(code, req) {
  const member = await lookupMember(code);
  assertMemberAccess(req.user, member);
  return member;
}

// GET /api/ladder/levels
exports.getLevels = asyncHandler(async (req, res) => {
  ok(res, {
    levels: LEVELS,
    rules: {
      savingsMultiplier: SAVINGS_MULTIPLIER,
      minMembershipMonths: MIN_MEMBERSHIP_MONTHS,
      maxInstalmentShareOfIncome: MAX_INSTALMENT_SHARE,
      moveUpWhen: 'A loan is closed with no instalment more than 3 days late'
    }
  });
});

// GET /api/members/:memberCode/ladder
exports.getMemberLadder = asyncHandler(async (req, res) => {
  const member = await findMember(req.params.memberCode, req);
  const { loans } = await memberContext(member);
  ok(res, { member: { memberCode: member.memberCode, name: member.name, savingsBalance: member.savingsBalance }, ...computeLadder(member, loans) });
});

// GET /api/members/:memberCode/eligibility
exports.getEligibility = asyncHandler(async (req, res) => {
  const member = await findMember(req.params.memberCode, req);
  const { loans, openApplications } = await memberContext(member);
  const ladder = computeLadder(member, loans);
  ok(res, {
    memberCode: member.memberCode,
    name: member.name,
    currentLimit: ladder.currentLimit,
    ...summarise(baseRules(member, loans, openApplications))
  });
});

// POST /api/members/:memberCode/eligibility/check
// Body: { "productCode": "biz", "amount": 35000, "tenureMonths": 12 }
exports.checkEligibility = asyncHandler(async (req, res) => {
  const member = await findMember(req.params.memberCode, req);
  const productCode = requireString(req.body, 'productCode');
  const amount = requireNumber(req.body, 'amount');
  const tenureMonths = requireNumber(req.body, 'tenureMonths');
  const monthlyIncome = req.body.monthlyIncome !== undefined ? requireNumber(req.body, 'monthlyIncome') : member.monthlyIncome;

  const product = await findProduct(productCode);
  const { loans, openApplications } = await memberContext(member);
  const ladder = computeLadder(member, loans);
  const amountCheck = amountRules({ amount, tenureMonths, product, monthlyIncome, currentLimit: ladder.currentLimit });

  ok(res, {
    memberCode: member.memberCode,
    request: { productCode, amount, tenureMonths, monthlyIncome },
    monthlyInstalment: amountCheck.instalment,
    totalRepayable: amountCheck.instalment * tenureMonths,
    currentLimit: ladder.currentLimit,
    ...summarise([...baseRules(member, loans, openApplications), ...amountCheck.rules])
  });
});
