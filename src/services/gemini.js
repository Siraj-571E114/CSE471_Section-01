// Google Gemini through the official @google/genai SDK (Module 3: document check, help assistant,
// AI briefs). Every caller has a non-AI fallback, so Kisti keeps working without GEMINI_API_KEY.
const { GEMINI } = require('../config');

let client = null;
const enabled = () => Boolean(GEMINI.apiKey);

function getClient() {
  if (!client) {
    const { GoogleGenAI } = require('@google/genai');
    client = new GoogleGenAI({ apiKey: GEMINI.apiKey });
  }
  return client;
}

// Sends a prompt (and optionally one image or PDF) and returns the reply text.
// Throws on errors or after `timeoutMs`; callers catch and fall back.
async function generate({ prompt, file, json = true, timeoutMs = 30000, temperature = 0.2 }) {
  if (!enabled()) throw new Error('GEMINI_API_KEY is not set');
  const parts = [{ text: prompt }];
  if (file) parts.push({ inlineData: { mimeType: file.mimeType, data: Buffer.from(file.buffer).toString('base64') } });
  const call = getClient().models.generateContent({
    model: GEMINI.model,
    contents: [{ role: 'user', parts }],
    config: { temperature, ...(json ? { responseMimeType: 'application/json' } : {}) }
  });
  let timer;
  const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Gemini did not answer in ' + timeoutMs / 1000 + ' s')), timeoutMs); });
  try {
    const r = await Promise.race([call, timeout]);
    return String(r.text || '');
  } finally {
    clearTimeout(timer);
  }
}

// Gemini can read these file types inline.
const READABLE = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

module.exports = { enabled, generate, READABLE, model: () => GEMINI.model };
