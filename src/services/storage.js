// Saves uploaded photos. Uses Cloudinary when its keys are set in .env, otherwise the local "uploads" folder.
const fs = require('fs');
const path = require('path');
const { CLOUDINARY, UPLOAD_DIR } = require('../config');

const useCloudinary = Boolean(CLOUDINARY.cloud_name && CLOUDINARY.api_key && CLOUDINARY.api_secret);
let cloudinary = null;
if (useCloudinary) {
  cloudinary = require('cloudinary').v2;
  cloudinary.config({ ...CLOUDINARY, secure: true });
}

// file = a multer file saved in uploads/tmp. Returns { url, key }.
async function save(file, folder) {
  try {
    if (useCloudinary) {
      const r = await cloudinary.uploader.upload(file.path, { folder: 'kisti/' + folder, resource_type: 'image' });
      return { url: r.secure_url, key: r.public_id };
    }
    const dir = path.join(UPLOAD_DIR, folder);
    fs.mkdirSync(dir, { recursive: true });
    const name = path.basename(file.path) + path.extname(file.originalname).toLowerCase();
    fs.copyFileSync(file.path, path.join(dir, name));
    return { url: '/uploads/' + folder + '/' + name, key: folder + '/' + name };
  } finally {
    fs.rmSync(file.path, { force: true });
  }
}

// Deletes temp files multer saved, e.g. when validation fails.
function discard(files) {
  for (const f of files || []) if (f && f.path) fs.rmSync(f.path, { force: true });
}

module.exports = { save, discard, useCloudinary };
