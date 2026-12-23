const path = require('path');
const multer = require('multer');
const router = require('express').Router();
const c = require('../controllers/membership.controller');
const { requireAuth, requireRole } = require('../middleware/auth');
const { UPLOAD_DIR } = require('../config');
const { HttpError } = require('../utils/http');

// Photos land in uploads/tmp first; the storage service then moves them (or sends them to Cloudinary).
// WebP is accepted too, because the NID reader takes WebP and the website reuses that photo here.
const PHOTO_TYPES = ['image/jpeg', 'image/pjpeg', 'image/png', 'image/webp'];
const PHOTO_NAMES = { nidPhoto: 'The NID photo', selfPhoto: 'Your photo' };
const upload = multer({
  dest: path.join(UPLOAD_DIR, 'tmp'),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    PHOTO_TYPES.includes(file.mimetype) ? cb(null, true) : cb(new HttpError(400, (PHOTO_NAMES[file.fieldname] || 'Photos') + ' must be JPG or PNG'))
});
const photos = upload.fields([{ name: 'nidPhoto', maxCount: 1 }, { name: 'selfPhoto', maxCount: 1 }]);
// NID OCR auto-fill: the photo is read in memory and never saved.
const ocrUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype) ? cb(null, true) : cb(new HttpError(400, 'The NID photo must be JPG, PNG or WebP'))
});
const staff = [requireAuth, requireRole('manager', 'admin')];

router.get('/memberships/nid-check', c.checkNid);
// Module 3 (Member-1): NID OCR auto-fill (Google Cloud Vision)
router.post('/memberships/nid-ocr', ocrUpload.single('nidPhoto'), c.readNidPhoto);
router.get('/memberships/status', c.status);
router.post('/memberships', photos, c.apply);
router.get('/memberships', ...staff, c.list);
router.get('/memberships/:appNo', ...staff, c.getOne);
router.patch('/memberships/:appNo/decision', requireAuth, requireRole('manager'), c.decide);
// Module 3 (Member-1): AI document check
router.put('/memberships/status/nid-photo', upload.fields([{ name: 'nidPhoto', maxCount: 1 }]), c.reuploadNid);
router.post('/memberships/:appNo/ai-check', ...staff, c.recheckNid);

module.exports = router;
