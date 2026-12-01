const router = require('express').Router();
const c = require('../controllers/product.controller');
const { requireAuth, optionalAuth, requireRole } = require('../middleware/auth');

const admin = [requireAuth, requireRole('admin')];

router.get('/loan-products', optionalAuth, c.list); // also Assignment 3 API 5
router.post('/loan-products/rate-check', ...admin, c.rateCheck);
router.post('/loan-products', ...admin, c.create);
router.get('/loan-products/:code', optionalAuth, c.getOne);
router.put('/loan-products/:code', ...admin, c.update);
router.patch('/loan-products/:code/status', ...admin, c.setStatus);
router.post('/loan-calculator', c.calculate);

module.exports = router;
