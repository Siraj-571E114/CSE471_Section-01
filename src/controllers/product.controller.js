// Feature: Loan products and calculator (Module 1, Member-2).
const LoanProduct = require('../models/LoanProduct');
const { schedule, effectiveRate, instalmentCount } = require('../services/loanMath');
const { SERVICE_CHARGE_CAP } = require('../config');
const { HttpError, asyncHandler, ok, requireString } = require('../utils/http');

const view = (p) => ({
  code: p.code, name: p.name, description: p.description, frequency: p.frequency,
  annualRate: p.annualRate, monthlyRate: Math.round((p.annualRate / 1200) * 1e6) / 1e6,
  rateInput: p.rateInput, minAmount: p.minAmount, maxAmount: p.maxAmount, tenures: p.tenures, active: p.active,
  ...(p.history ? { history: p.history } : {}), updatedAt: p.updatedAt
});

// Validates the product fields and works out the declining-balance rate. Throws 422 above the 24% cap.
function readProduct(body, existing = {}) {
  const pick = (k) => (body[k] !== undefined ? body[k] : existing[k]);
  const name = String(pick('name') || '').trim();
  const frequency = pick('frequency');
  const rateType = body.rateType || (existing.rateInput && existing.rateInput.type) || 'declining';
  const rate = Number(body.rate !== undefined ? body.rate : existing.rateInput ? existing.rateInput.value : existing.annualRate);
  const minAmount = Number(pick('minAmount'));
  const maxAmount = Number(pick('maxAmount'));
  const tenures = [...new Set((pick('tenures') || []).map(Number))].sort((a, b) => a - b);

  if (name.length < 3) throw new HttpError(400, 'Give the product a name (at least 3 characters)');
  if (!['weekly', 'monthly'].includes(frequency)) throw new HttpError(400, 'Instalment frequency must be weekly or monthly');
  if (!['flat', 'declining'].includes(rateType)) throw new HttpError(400, 'Rate type must be flat or declining');
  if (!Number.isFinite(rate) || rate <= 0 || rate > 100) throw new HttpError(400, 'Service charge rate must be a percentage above 0');
  if (!Number.isInteger(minAmount) || minAmount < 1000) throw new HttpError(400, 'Minimum amount must be at least 1,000 taka');
  if (!Number.isInteger(maxAmount) || maxAmount < minAmount) throw new HttpError(400, 'Maximum amount must be at least the minimum amount');
  if (!tenures.length || tenures.some((t) => !Number.isInteger(t) || t < 1 || t > 60)) throw new HttpError(400, 'Tenures must be whole months between 1 and 60');

  const eff = effectiveRate({ rateType, rate, tenures, frequency });
  if (!eff.withinCap) {
    throw new HttpError(422, 'Service charge works out to ' + eff.effectiveAnnualRate + '% a year on a declining balance, above the ' + SERVICE_CHARGE_CAP + '% regulatory cap', eff.perTenure.filter((t) => t.effective > SERVICE_CHARGE_CAP).map((t) => ({ rule: t.months + ' months', detail: t.effective + '%' })));
  }
  return {
    name, frequency, minAmount, maxAmount, tenures, description: String(pick('description') || ''),
    annualRate: eff.effectiveAnnualRate, rateInput: { type: rateType, value: rate }, _effective: eff
  };
}

async function findProduct(code) {
  const p = await LoanProduct.findOne({ code: String(code).toLowerCase() });
  if (!p) throw new HttpError(404, 'Loan product "' + code + '" not found');
  return p;
}

// GET /api/loan-products   (public: active products; admin with ?all=true also sees inactive ones)
// Also used by Assignment 3 (API 5).
exports.list = asyncHandler(async (req, res) => {
  const showAll = req.user && req.user.role === 'admin' && req.query.all === 'true';
  const products = await LoanProduct.find(showAll ? {} : { active: true }).sort('code').lean();
  ok(res, products.map(view));
});

// GET /api/loan-products/:code
exports.getOne = asyncHandler(async (req, res) => {
  const p = await findProduct(req.params.code);
  if (!p.active && !(req.user && req.user.role === 'admin')) throw new HttpError(404, 'Loan product "' + req.params.code + '" not found');
  ok(res, view(p.toObject()));
});

// POST /api/loan-products/rate-check   (admin; powers the live "vs 24% cap" bar in the editor)
exports.rateCheck = asyncHandler(async (req, res) => {
  const rateType = req.body.rateType === 'flat' ? 'flat' : 'declining';
  const rate = Number(req.body.rate);
  const frequency = req.body.frequency === 'weekly' ? 'weekly' : 'monthly';
  const tenures = (req.body.tenures || []).map(Number).filter((t) => Number.isInteger(t) && t > 0 && t <= 60);
  if (!Number.isFinite(rate) || rate < 0 || !tenures.length) throw new HttpError(400, 'Send rate, rateType, frequency and at least one tenure');
  ok(res, effectiveRate({ rateType, rate, tenures, frequency }));
});

// POST /api/loan-products   (admin)
exports.create = asyncHandler(async (req, res) => {
  const code = requireString(req.body, 'code').toLowerCase();
  if (!/^[a-z0-9-]{2,20}$/.test(code)) throw new HttpError(400, 'Code must be 2-20 lowercase letters, numbers or dashes, e.g. "biz"');
  if (await LoanProduct.exists({ code })) throw new HttpError(409, 'A product with code "' + code + '" already exists');
  const { _effective, ...fields } = readProduct(req.body);
  const p = await LoanProduct.create({ code, ...fields, active: true, updatedBy: req.user.id, history: [{ by: req.user.name, change: 'Created at ' + fields.annualRate + '% (declining)' }] });
  ok(res, { product: view(p.toObject()), rateCheck: _effective }, 201, 'Product "' + p.name + '" created');
});

// PUT /api/loan-products/:code   (admin)
exports.update = asyncHandler(async (req, res) => {
  const p = await findProduct(req.params.code);
  const { _effective, ...fields } = readProduct(req.body, p.toObject());
  const changed = Object.keys(fields).filter((k) => JSON.stringify(fields[k]) !== JSON.stringify(p[k] && p[k].toObject ? p[k].toObject() : p[k]));
  Object.assign(p, fields, { updatedBy: req.user.id });
  p.history.push({ by: req.user.name, change: changed.length ? 'Changed ' + changed.join(', ') : 'Saved with no changes' });
  await p.save();
  ok(res, { product: view(p.toObject()), rateCheck: _effective }, 200, 'Product updated');
});

// PATCH /api/loan-products/:code/status   { "active": false }   (admin; deactivate is a soft delete)
exports.setStatus = asyncHandler(async (req, res) => {
  const p = await findProduct(req.params.code);
  if (typeof req.body.active !== 'boolean') throw new HttpError(400, '"active" must be true or false');
  p.active = req.body.active;
  p.updatedBy = req.user.id;
  p.history.push({ by: req.user.name, change: p.active ? 'Reactivated' : 'Deactivated' });
  await p.save();
  ok(res, view(p.toObject()), 200, p.active ? 'Product is active again' : 'Product deactivated. Members no longer see it.');
});

// POST /api/loan-calculator   (public)
// { "productCode": "biz", "amount": 35000, "tenureMonths": 12, "compare": true }
// or without a product: { "annualRate": 22, "frequency": "weekly", "amount": 25000, "tenureMonths": 12 }
exports.calculate = asyncHandler(async (req, res) => {
  const amount = Number(req.body.amount);
  const tenureMonths = Number(req.body.tenureMonths);
  if (!Number.isInteger(amount) || amount < 1000) throw new HttpError(400, 'Amount must be a whole number of at least 1,000 taka');
  if (!Number.isInteger(tenureMonths) || tenureMonths < 1 || tenureMonths > 60) throw new HttpError(400, 'Tenure must be between 1 and 60 months');

  let product = null;
  let annualRate = Number(req.body.annualRate);
  let frequency = req.body.frequency;
  if (req.body.productCode) {
    product = await findProduct(req.body.productCode);
    if (!product.active) throw new HttpError(400, 'This product is no longer offered');
    if (amount < product.minAmount || amount > product.maxAmount) throw new HttpError(400, product.name + ' loans are between ' + product.minAmount + ' and ' + product.maxAmount + ' taka');
    if (!product.tenures.includes(tenureMonths)) throw new HttpError(400, product.name + ' is offered for ' + product.tenures.join(', ') + ' months');
    annualRate = product.annualRate;
    frequency = product.frequency;
  }
  if (!['weekly', 'monthly'].includes(frequency)) throw new HttpError(400, 'Frequency must be weekly or monthly');
  if (!Number.isFinite(annualRate) || annualRate < 0 || annualRate > SERVICE_CHARGE_CAP) throw new HttpError(400, 'Rate must be between 0 and ' + SERVICE_CHARGE_CAP + '% a year');

  const build = (freq) => {
    const s = schedule(amount, annualRate, tenureMonths, freq);
    return { frequency: freq, numberOfInstalments: s.numberOfInstalments, instalment: s.instalment, totalPayable: s.totalPayable, totalServiceCharge: s.totalServiceCharge, schedule: s.rows };
  };
  const main = build(frequency);
  const result = {
    product: product ? { code: product.code, name: product.name } : null,
    amount, tenureMonths, annualRate, basis: 'declining balance', ...main
  };
  if (req.body.compare) {
    const other = build(frequency === 'weekly' ? 'monthly' : 'weekly');
    delete other.schedule;
    result.compare = other;
  }
  ok(res, result);
});

exports._readProduct = readProduct; // for tests
exports._instalmentCount = instalmentCount;
