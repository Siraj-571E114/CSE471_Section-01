const express = require('express');
const multer = require('multer');
const { HttpError } = require('./utils/http');
const { UPLOAD_DIR } = require('./config');

const app = express();
app.use(express.json({ limit: '1mb' }));

// Logs each request, e.g. "GET /api/members/M-1001/ladder 200 - 12 ms"
app.use((req, res, next) => {
  const t = Date.now();
  res.on('finish', () => console.log(req.method, req.originalUrl, res.statusCode, '-', Date.now() - t, 'ms'));
  next();
});

app.get('/', (req, res) => res.json({ success: true, message: 'Kisti API is running' }));
app.use('/uploads', express.static(UPLOAD_DIR, { index: false }));

// Module 1 (all members) + shared login
app.use('/api', require('./routes/auth.routes'));
app.use('/api', require('./routes/membership.routes'));
app.use('/api', require('./routes/product.routes'));
app.use('/api', require('./routes/samity.routes'));
app.use('/api', require('./routes/complaint.routes'));
// Module 2 (all members)
app.use('/api', require('./routes/savings.routes'));
app.use('/api', require('./routes/loanReview.routes'));
app.use('/api', require('./routes/sms.routes'));
// Module 3 (all members) + faculty suggestions
app.use('/api', require('./routes/module3.routes'));
// Assignment 3 (Member-2): loan ladder and loan applications (Module 2 website uses these too)
app.use('/api', require('./routes/ladder.routes'));
app.use('/api', require('./routes/application.routes'));

app.use((req, res) => res.status(404).json({ success: false, message: 'Route not found: ' + req.method + ' ' + req.originalUrl }));

// One place that turns every error into a clear JSON response.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  let status = 500, message = 'Something went wrong on the server', details;
  if (err instanceof HttpError) ({ status, message, details } = err);
  else if (err instanceof multer.MulterError) { status = 400; message = err.code === 'LIMIT_FILE_SIZE' ? 'File is larger than 5 MB' : err.message; }
  else if (err.type === 'entity.parse.failed') { status = 400; message = 'Body is not valid JSON'; }
  else if (err.name === 'ValidationError' || err.name === 'CastError') { status = 400; message = err.message; }
  else if (err.code === 11000) { status = 409; message = 'That already exists'; }
  if (status === 500) console.error(err);
  // "failedRules" (Assignment 3) and "errors" (form field errors) carry the details.
  const extra = details ? (details[0] && details[0].field ? { errors: details } : { failedRules: details }) : {};
  res.status(status).json({ success: false, message, ...extra });
});

module.exports = app;
