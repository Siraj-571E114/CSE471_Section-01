// Database lookups shared by both features.
const Member = require('../models/Member');
const Loan = require('../models/Loan');
const LoanProduct = require('../models/LoanProduct');
const LoanApplication = require('../models/LoanApplication');
const { OPEN_STATUSES } = require('./ladder');
const { HttpError } = require('../utils/http');

async function findMember(memberCode) {
  const member = await Member.findOne({ memberCode });
  if (!member) throw new HttpError(404, 'Member ' + memberCode + ' not found');
  return member;
}

async function findProduct(productCode) {
  const product = await LoanProduct.findOne({ code: productCode });
  if (!product || !product.active) throw new HttpError(400, 'Loan product "' + productCode + '" does not exist or is no longer offered');
  return product;
}

async function memberContext(member, excludeAppId) {
  const loans = await Loan.find({ member: member._id }).lean();
  const filter = { member: member._id, status: { $in: OPEN_STATUSES } };
  if (excludeAppId) filter._id = { $ne: excludeAppId };
  const openApplications = await LoanApplication.find(filter).select('appCode status').lean();
  return { loans, openApplications };
}

async function findApplication(appCode) {
  const app = await LoanApplication.findOne({ appCode }).populate('member', 'memberCode name phone samity branch');
  if (!app) throw new HttpError(404, 'Application ' + appCode + ' not found');
  return app;
}

// The Assignment 3 APIs still work without logging in (Postman). When the website sends a login token,
// a member may only use their own record and a manager only their own branch.
function assertMemberAccess(user, member) {
  if (!user || !member) return;
  if (user.role === 'member' && String(user.member) !== String(member._id)) throw new HttpError(403, 'You can only see and change your own loan records');
  if (user.role === 'manager' && member.branch !== user.branch) throw new HttpError(404, 'Member ' + member.memberCode + ' not found in your branch');
}

module.exports = { findMember, findProduct, memberContext, findApplication, assertMemberAccess };
