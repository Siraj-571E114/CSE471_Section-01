const fs = require('fs');
const path = require('path');
const multer = require('multer');
const router = require('express').Router();
const c = require('../controllers/application.controller');
const { UPLOAD_DIR } = require('../config');
const { HttpError } = require('../utils/http');
const { optionalAuth } = require('../middleware/auth');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    // Only safe characters, so a crafted URL cannot write outside the uploads folder.
    filename: (req, file, cb) => cb(null, String(req.params.appCode).replace(/[^A-Za-z0-9-]/g, '') + '-' + Date.now() + (path.extname(file.originalname).toLowerCase().match(/^\.(jpe?g|png|pdf)$/) ? path.extname(file.originalname).toLowerCase() : ''))
  }),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (req, file, cb) =>
    ['image/jpeg', 'image/png', 'application/pdf'].includes(file.mimetype)
      ? cb(null, true)
      : cb(new HttpError(400, 'Only JPG, PNG or PDF files are allowed'))
});

// Public for Assignment 3 (Postman, no login). With a login token (website) the checks in the controller apply.
router.use('/loan-applications', optionalAuth);
router.post('/loan-applications', c.createApplication);
router.get('/loan-applications', c.listApplications);
router.get('/loan-applications/:appCode', c.getApplication);
router.get('/loan-applications/:appCode/tracking', c.trackApplication);
router.put('/loan-applications/:appCode', c.updateApplication);
router.post('/loan-applications/:appCode/documents', upload.single('document'), c.uploadDocument);
router.delete('/loan-applications/:appCode', c.deleteApplication);

module.exports = router;
