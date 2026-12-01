const router = require('express').Router();
const c = require('../controllers/ladder.controller');

router.get('/ladder/levels', c.getLevels);
router.get('/members/:memberCode/ladder', c.getMemberLadder);
router.get('/members/:memberCode/eligibility', c.getEligibility);
router.post('/members/:memberCode/eligibility/check', c.checkEligibility);

module.exports = router;
