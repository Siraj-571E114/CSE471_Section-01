// Server-side keys (Module 3): the Ed25519 key that signs Kisti Records, when KISTI_SIGNING_KEY is not set.
const mongoose = require('mongoose');

const keyStoreSchema = new mongoose.Schema(
  { name: { type: String, required: true, unique: true }, privatePem: { type: String, required: true } },
  { timestamps: true }
);

module.exports = mongoose.model('KeyStore', keyStoreSchema);
