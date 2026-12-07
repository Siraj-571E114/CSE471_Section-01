const router = require('express').Router();
const c = require('../controllers/ladder.controller');
const { optionalAuth } = require('../middleware/auth');

// Public for Assignment 3; a login token (website) limits members to their own ladder.
router.use(['/members/:memberCode/ladder', '/members/:memberCode/eligibility'], optionalAuth);

router.get('/ladder/levels', c.getLevels);
router.get('/members/:memberCode/ladder', c.getMemberLadder);
router.get('/members/:memberCode/eligibility', c.getEligibility);
router.post('/members/:memberCode/eligibility/check', c.checkEligibility);

module.exports = router;
