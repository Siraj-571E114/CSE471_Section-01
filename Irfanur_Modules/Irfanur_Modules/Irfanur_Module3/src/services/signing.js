// Ed25519 signing key for Kisti Records (Module 3, Member-4).
// The private key comes from KISTI_SIGNING_KEY (a PEM, "\n" allowed) when set; otherwise one is created
// once and kept in the database (collection "keystores"), so every server instance uses the same key.
// Only the public key ever leaves the server: it is shown on the check page.
const crypto = require('crypto');
const KeyStore = require('../models/KeyStore');

let cached = null;

async function loadKey() {
  if (cached) return cached;
  let pem = (process.env.KISTI_SIGNING_KEY || '').replace(/\\n/g, '\n').trim();
  if (!pem) {
    let doc = await KeyStore.findOne({ name: 'kisti-record' }).lean();
    if (!doc) {
      const { privateKey } = crypto.generateKeyPairSync('ed25519');
      const fresh = privateKey.export({ type: 'pkcs8', format: 'pem' });
      // upsert so two servers starting together end up with one key
      await KeyStore.updateOne({ name: 'kisti-record' }, { $setOnInsert: { name: 'kisti-record', privatePem: fresh } }, { upsert: true });
      doc = await KeyStore.findOne({ name: 'kisti-record' }).lean();
    }
    pem = doc.privatePem;
  }
  const privateKey = crypto.createPrivateKey(pem);
  const publicKey = crypto.createPublicKey(privateKey);
  const publicPem = publicKey.export({ type: 'spki', format: 'pem' });
  const keyId = crypto.createHash('sha256').update(publicKey.export({ type: 'spki', format: 'der' })).digest('hex').slice(0, 12).toUpperCase();
  cached = { privateKey, publicKey, publicPem, keyId };
  return cached;
}

async function sign(text) {
  const k = await loadKey();
  return { signature: crypto.sign(null, Buffer.from(text), k.privateKey).toString('base64'), keyId: k.keyId };
}

async function verify(text, signature) {
  const k = await loadKey();
  try { return crypto.verify(null, Buffer.from(text), k.publicKey, Buffer.from(String(signature || ''), 'base64')); } catch { return false; }
}

async function publicInfo() {
  const k = await loadKey();
  return { algorithm: 'Ed25519', keyId: k.keyId, publicKey: k.publicPem };
}

module.exports = { sign, verify, publicInfo, _reset: () => { cached = null; } };
