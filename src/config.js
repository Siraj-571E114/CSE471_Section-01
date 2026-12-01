// Loads settings. A ".env" file is optional; defaults are used if it is missing.
const fs = require('fs');
const path = require('path');

const envFile = path.join(__dirname, '..', '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

module.exports = {
  // Port = last four digits of student ID 23101237
  PORT: Number(process.env.PORT) || 1237,
  MONGO_URI: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kisti',
  JWT_SECRET: process.env.JWT_SECRET || 'kisti-dev-secret-change-me',
  JWT_EXPIRES_IN: '7d',
  UPLOAD_DIR: path.join(__dirname, '..', 'uploads'),
  CLOUDINARY: {
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME || '',
    api_key: process.env.CLOUDINARY_API_KEY || '',
    api_secret: process.env.CLOUDINARY_API_SECRET || ''
  },
  // Google sign-in (optional). Create a "Web application" OAuth client ID in Google Cloud Console.
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || '',
  BRANCHES: ['Mirpur', 'Mohammadpur'],
  WEEKDAYS: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  SERVICE_CHARGE_CAP: 24 // % a year, declining balance (MRA cap)
};
