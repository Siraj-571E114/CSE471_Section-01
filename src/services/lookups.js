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
  const app = await LoanApplication.findOne({ appCode }).populate('member', 'memberCode name phone samity');
  if (!app) throw new HttpError(404, 'Application ' + appCode + ' not found');
  return app;
}

module.exports = { findMember, findProduct, memberContext, findApplication };
