// Makes a photo safe to upload: JPG or PNG under the 5 MB limit.
// WebP, HEIC (where the browser can open it) and files with a missing or odd type are redrawn as JPG;
// very large photos are shrunk. JPG/PNG files that are small enough are sent unchanged.
const OK_TYPES = ['image/jpeg', 'image/png'];
const MAX_BYTES = 4.5 * 1024 * 1024; // the server allows 5 MB
const MAX_SIDE = 2000;

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('unreadable')); };
    img.src = url;
  });
}

export async function uploadablePhoto(file) {
  if (!file) return file;
  if (OK_TYPES.includes(file.type) && file.size <= MAX_BYTES) return file;
  let img;
  try {
    img = await loadImage(file);
  } catch {
    throw new Error('This photo type can\'t be used (' + (file.name || 'photo') + '). Please choose a JPG or PNG photo.');
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; // transparent areas become white, not black
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
  if (!blob) throw new Error('Could not prepare the photo. Please choose a JPG or PNG photo.');
  const name = (file.name || 'photo').replace(/\.[^.]+$/, '') + '.jpg';
  return new File([blob], name, { type: 'image/jpeg' });
}
