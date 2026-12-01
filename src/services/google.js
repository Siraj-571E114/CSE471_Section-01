// Checks a Google sign-in "credential" (an ID token from Google Identity Services).
// Google's tokeninfo endpoint verifies the signature and expiry for us, so no extra package is needed.
const { GOOGLE_CLIENT_ID } = require('../config');
const { HttpError } = require('../utils/http');

const ISSUERS = ['accounts.google.com', 'https://accounts.google.com'];

async function verifyGoogleCredential(credential) {
  if (!GOOGLE_CLIENT_ID) throw new HttpError(503, 'Google sign-in is not set up on this server yet');
  if (!credential || typeof credential !== 'string') throw new HttpError(400, 'Missing Google credential');

  let info;
  try {
    const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential));
    info = await r.json();
    if (!r.ok) throw new Error(info.error_description || 'invalid token');
  } catch {
    throw new HttpError(401, 'Google could not confirm this sign-in. Please try again.');
  }
  if (info.aud !== GOOGLE_CLIENT_ID || !ISSUERS.includes(info.iss)) throw new HttpError(401, 'This Google sign-in was not meant for Kisti');
  if (Number(info.exp) * 1000 < Date.now()) throw new HttpError(401, 'This Google sign-in has expired. Please try again.');
  if (String(info.email_verified) !== 'true') throw new HttpError(401, 'Please verify your Google email address first');
  return { email: String(info.email).toLowerCase(), name: info.name || '', picture: info.picture || '' };
}

module.exports = { verifyGoogleCredential };
