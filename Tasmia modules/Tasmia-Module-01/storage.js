// Saves uploaded photos to Cloudinary (External API, Member-1), otherwise to the local "uploads" folder.
// Two ways to use Cloudinary (set in .env):
//   signed:   CLOUDINARY_CLOUD_NAME + CLOUDINARY_API_KEY + CLOUDINARY_API_SECRET (or CLOUDINARY_URL)
//   unsigned: CLOUDINARY_CLOUD_NAME + CLOUDINARY_UPLOAD_PRESET (an "Unsigned" upload preset; no secret needed)
// If Cloudinary refuses an upload (wrong key, network), the photo is kept locally so the application still goes through.
const fs = require('fs');
const path = require('path');
const { CLOUDINARY, UPLOAD_DIR } = require('../config');

const preset = (process.env.CLOUDINARY_UPLOAD_PRESET || '').trim();
const hasSecret = Boolean(CLOUDINARY.api_secret) && !/[•*]/.test(CLOUDINARY.api_secret); // a copied "••••" mask is not a secret
const mode = !CLOUDINARY.cloud_name ? 'local'
  : CLOUDINARY.api_key && hasSecret ? 'signed'
  : preset ? 'unsigned'
  : 'local';
const useCloudinary = mode !== 'local';

let cloudinary = null;
if (useCloudinary) {
  cloudinary = require('cloudinary').v2;
  cloudinary.config(mode === 'signed' ? { ...CLOUDINARY, secure: true } : { cloud_name: CLOUDINARY.cloud_name, secure: true });
}

function saveLocally(file, folder) {
  const dir = path.join(UPLOAD_DIR, folder);
  fs.mkdirSync(dir, { recursive: true });
  const name = path.basename(file.path) + path.extname(file.originalname).toLowerCase();
  fs.copyFileSync(file.path, path.join(dir, name));
  return { url: '/uploads/' + folder + '/' + name, key: folder + '/' + name };
}

// file = a multer file saved in uploads/tmp. Returns { url, key }.
async function save(file, folder) {
  try {
    if (useCloudinary) {
      try {
        const options = { folder: 'kisti/' + folder, resource_type: 'image' };
        const r = mode === 'signed'
          ? await cloudinary.uploader.upload(file.path, options)
          : await cloudinary.uploader.unsigned_upload(file.path, preset, options);
        return { url: r.secure_url, key: r.public_id };
      } catch (err) {
        console.warn('[storage] Cloudinary upload failed, saving locally instead: ' + ((err.error && err.error.message) || err.message));
      }
    }
    return saveLocally(file, folder);
  } finally {
    fs.rmSync(file.path, { force: true });
  }
}

// Deletes temp files multer saved, e.g. when validation fails.
function discard(files) {
  for (const f of files || []) if (f && f.path) fs.rmSync(f.path, { force: true });
}

module.exports = { save, discard, useCloudinary, mode };
