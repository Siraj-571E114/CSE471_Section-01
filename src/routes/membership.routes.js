const path = require('path');
const multer = require('multer');
const router = require('express').Router();
const c = require('../controllers/membership.controller');
const { requireAuth, requireRole } = require('../middleware/auth');
const { UPLOAD_DIR } = require('../config');
const { HttpError } = require('../utils/http');

// Photos land in uploads/tmp first; the storage service then moves them (or sends them to Cloudinary).
const upload = multer({
  dest: path.join(UPLOAD_DIR, 'tmp'),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    ['image/jpeg', 'image/png'].includes(file.mimetype) ? cb(null, true) : cb(new HttpError(400, 'Photos must be JPG or PNG'))
});
const photos = upload.fields([{ name: 'nidPhoto', maxCount: 1 }, { name: 'selfPhoto', maxCount: 1 }]);
const staff = [requireAuth, requireRole('manager', 'admin')];

router.get('/memberships/nid-check', c.checkNid);
router.get('/memberships/status', c.status);
router.post('/memberships', photos, c.apply);
router.get('/memberships', ...staff, c.list);
router.get('/memberships/:appNo', ...staff, c.getOne);
router.patch('/memberships/:appNo/decision', requireAuth, requireRole('manager'), c.decide);

module.exports = router;
