// Reads an NID photo (Module 3, Member-1). Readers, tried in this order:
//   1. Google Cloud Vision OCR   (GOOGLE_VISION_API_KEY; needs a Google billing account)
//   2. OCR.space                 (OCRSPACE_API_KEY; free key by email, no card)
//   3. Gemini                    (GEMINI_API_KEY)
//   4. Tesseract.js              (runs on this server, no key; downloads its English data once)
// A reader that fails (bad key, no billing, network) hands over to the next one, so one broken key never
// stops photo reading. If none is available, { provider: 'none' } and the applicant types the details.
// The photo is never stored here.
const fs = require('fs');
const { VISION, OCRSPACE, TESSERACT } = require('../config');
const gemini = require('./gemini');
const { parseNidText, finalise } = require('./nidOcr');
const { dhakaToday } = require('./dates');

let tesseract;
const tesseractInstalled = () => {
  if (tesseract === undefined) { try { tesseract = require('tesseract.js'); } catch { tesseract = null; } }
  return Boolean(tesseract);
};

// Pure: which readers to try, in order.
function providerOrder({ vision, ocrspace, gemini: g, tesseract: t }) {
  return [vision && 'google-vision', ocrspace && 'ocr-space', g && 'gemini', t && 'tesseract'].filter(Boolean);
}
const available = () => providerOrder({ vision: Boolean(VISION.apiKey), ocrspace: Boolean(OCRSPACE.apiKey), gemini: gemini.enabled(), tesseract: TESSERACT.enabled && tesseractInstalled() });
const enabled = () => available().length > 0;
const providerName = () => available()[0] || 'none';

// Every word Vision found, with its confidence (0..1).
function visionWords(annotation) {
  const out = [];
  for (const page of (annotation && annotation.pages) || []) {
    for (const block of page.blocks || []) {
      for (const para of block.paragraphs || []) {
        for (const word of para.words || []) {
          out.push({ text: (word.symbols || []).map((s) => s.text).join(''), confidence: word.confidence });
        }
      }
    }
  }
  return out;
}

async function withVision(file) {
  const res = await fetch('https://vision.googleapis.com/v1/images:annotate?key=' + encodeURIComponent(VISION.apiKey), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      requests: [{
        image: { content: Buffer.from(file.buffer).toString('base64') },
        features: [{ type: 'DOCUMENT_TEXT_DETECTION' }],
        imageContext: { languageHints: ['en', 'bn'] }
      }]
    }),
    signal: AbortSignal.timeout(20000)
  });
  const body = await res.json().catch(() => ({}));
  const r = body.responses && body.responses[0];
  if (!res.ok || !r || r.error) throw new Error((r && r.error && r.error.message) || (body.error && body.error.message) || 'Cloud Vision error ' + res.status);
  const text = (r.fullTextAnnotation && r.fullTextAnnotation.text) || '';
  return { text, result: parseNidText(text, visionWords(r.fullTextAnnotation), dhakaToday()) };
}

// Pure: the text from an OCR.space reply, or an error.
function ocrSpaceText(body) {
  if (!body || typeof body !== 'object' || body.IsErroredOnProcessing || !Array.isArray(body.ParsedResults) || !body.ParsedResults.length) {
    const msg = body && typeof body === 'object' ? (Array.isArray(body.ErrorMessage) ? body.ErrorMessage.join(' ') : body.ErrorMessage) : body;
    throw new Error('OCR.space: ' + (msg || 'no text returned'));
  }
  return body.ParsedResults.map((p) => p.ParsedText || '').join('\n');
}

async function withOcrSpace(file) {
  const form = new FormData();
  form.append('apikey', OCRSPACE.apiKey);
  form.append('language', 'eng');
  form.append('OCREngine', '2');
  form.append('scale', 'true');
  form.append('base64Image', 'data:' + (file.mimeType || 'image/jpeg') + ';base64,' + Buffer.from(file.buffer).toString('base64'));
  const res = await fetch('https://api.ocr.space/parse/image', { method: 'POST', body: form, signal: AbortSignal.timeout(30000) });
  const raw = await res.text();
  let body;
  try { body = JSON.parse(raw); } catch { body = raw.slice(0, 200); }
  const text = ocrSpaceText(body);
  // OCR.space gives no per-word confidence, so the parser scores by where each value was found.
  return { text, result: parseNidText(text, [], dhakaToday()) };
}

const GEMINI_PROMPT = [
  'This is a photo of the front of a Bangladesh National ID (NID) card. Read it like an OCR system.',
  'Answer with JSON only:',
  '{"fullName": the English name exactly as printed (not the Bangla name), or "",',
  ' "nid": the NID / ID number digits as printed, or "",',
  ' "dob": the date of birth as YYYY-MM-DD, or "",',
  ' "confidence": {"fullName": 0..1, "nid": 0..1, "dob": 0..1} (how sure you are each value is read exactly right; use low numbers for blurry or covered text),',
  ' "isNid": true if this really is an NID card}'
].join('\n');

async function withGemini(file) {
  const text = await gemini.generate({ prompt: GEMINI_PROMPT, file, timeoutMs: 25000, temperature: 0 });
  const j = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  const conf = j.confidence || {};
  if (j.isNid === false) for (const k of ['fullName', 'nid', 'dob']) conf[k] = Math.min(Number(conf[k] ?? 0.5), 0.3);
  return { text: '', result: finalise({ fullName: j.fullName, nid: j.nid, dob: j.dob }, conf, dhakaToday()), isNid: j.isNid !== false };
}

// One Tesseract worker is kept and reused (starting one takes a second or two).
let workerPromise = null;
function tesseractWorker() {
  if (!workerPromise) {
    fs.mkdirSync(TESSERACT.cachePath, { recursive: true });
    //workerPromise = tesseract.createWorker('eng', 1, { cachePath: TESSERACT.cachePath }).catch((err) => { workerPromise = null; throw err; });
    workerPromise = tesseract.createWorker('eng', 1, { cachePath: TESSERACT.cachePath, errorHandler: () => {} }).catch((err) => { workerPromise = null; throw err; });
  }
  return workerPromise;
}

async function withTesseract(file) {
  const worker = await tesseractWorker();
  const { data } = await worker.recognize(Buffer.from(file.buffer), {}, { text: true, blocks: true });
  const words = [];
  for (const b of data.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) for (const w of l.words || []) {
    words.push({ text: w.text, confidence: (w.confidence || 0) / 100 });
  }
  return { text: data.text || '', result: parseNidText(data.text || '', words, dhakaToday()) };
}

const READERS = { 'google-vision': withVision, 'ocr-space': withOcrSpace, gemini: withGemini, tesseract: withTesseract };

// file: { buffer, mimeType }. Never throws: on any failure returns ok:false with a plain message.
async function readNid(file) {
  const order = available();
  if (!order.length) {
    return { ok: false, provider: 'none', message: 'Reading the NID automatically is not set up on this server. Please type your details.' };
  }
  let lastTried = order[0];
  let readButEmpty = null;
  for (const provider of order) {
    lastTried = provider;
    try {
      const { result, isNid } = await READERS[provider](file);
      if (!result.found) { readButEmpty = readButEmpty || provider; continue; }
      return { ok: true, provider, ...result, warning: isNid === false ? 'This does not look like an NID card. Please check the photo.' : null };
    } catch (err) {
      console.warn('[ocr] ' + provider + ' failed, trying the next reader: ' + err.message);
    }
  }
  if (readButEmpty) return { ok: false, provider: readButEmpty, message: 'Nothing could be read from this photo. Try a sharper photo with all four corners visible, or type your details.' };
  return { ok: false, provider: lastTried, message: 'The photo could not be read just now. Please type your details, or try again.' };
}

module.exports = { readNid, enabled, providerName, providerOrder, available, visionWords, ocrSpaceText };
