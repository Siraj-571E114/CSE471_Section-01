// NID OCR auto-fill (Module 3, Member-1): pure rules, no network.
// The OCR service (services/ocr.js) turns the photo into text; this file finds the name, NID number and
// date of birth in that text, checks each one, and says which fields the applicant must look at closely.
// Works for the old laminated card ("Name: ...", "ID NO: ...") and the smart card (label on one line,
// value on the next).

const SURE = 0.8; // below this a field is highlighted as "please check"
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
const BANGLA_DIGITS = '০১২৩৪৫৬৭৮৯';

const toLatinDigits = (s) => String(s || '').replace(/[০-৯]/g, (d) => String(BANGLA_DIGITS.indexOf(d)));
const hasBangla = (s) => /[ঀ-৿]/.test(s);
const digitsOnly = (s) => toLatinDigits(s).replace(/\D/g, '');
const pad = (n) => String(n).padStart(2, '0');

function titleCase(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/(^|[\s.'-])([a-z])/g, (m, p, c) => p + c.toUpperCase());
}

// "12 Apr 1993", "12-04-1993", "12/04/1993", "1993-04-12" -> "1993-04-12" (or '' if not a real date)
function parseDate(text) {
  const s = toLatinDigits(text).trim();
  let y, m, d;
  let r = s.match(/(\d{1,2})[\s.-]*([A-Za-z]{3,9})[\s.,-]*(\d{4})/);
  if (r) { d = +r[1]; m = MONTHS[r[2].toLowerCase().slice(0, r[2].toLowerCase().startsWith('sept') ? 4 : 3)]; y = +r[3]; }
  else if ((r = s.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/))) { y = +r[1]; m = +r[2]; d = +r[3]; }
  else if ((r = s.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/))) { d = +r[1]; m = +r[2]; y = +r[3]; }
  else return '';
  if (!m || m > 12 || !d || d > 31) return '';
  const iso = y + '-' + pad(m) + '-' + pad(d);
  const date = new Date(iso + 'T00:00:00Z');
  return date.getUTCDate() === d && date.getUTCMonth() + 1 === m ? iso : '';
}

function ageOn(iso, todayIso) {
  const [y, m, d] = iso.split('-').map(Number);
  const [ty, tm, td] = todayIso.split('-').map(Number);
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
}

// Value of a labelled field: on the same line after the label, else on the next line that isn't Bangla.
function labelled(lines, labelRe, valueOk) {
  for (let i = 0; i < lines.length; i++) {
    const hit = lines[i].match(labelRe);
    if (!hit) continue;
    const rest = lines[i].slice(hit.index + hit[0].length).replace(/^[\s:.\-]+/, '').trim();
    if (rest && valueOk(rest)) return { value: rest, how: 'same line' };
    for (let j = i + 1; j < Math.min(lines.length, i + 3); j++) {
      const next = lines[j].trim();
      if (next && !hasBangla(next) && valueOk(next)) return { value: next, how: 'next line' };
    }
  }
  return null;
}

const NAME_OK = (v) => /^[A-Za-z][A-Za-z .'-]{2,60}$/.test(v.trim()) && !/republic|bangladesh|government|national|card|father|mother|date|birth/i.test(v);

// Average OCR confidence of the words that make up a value (1 when the OCR gave none).
function ocrConfidence(value, words) {
  if (!words || !words.length) return 1;
  const parts = toLatinDigits(value).toLowerCase().split(/[\s:]+/).filter(Boolean);
  const scores = parts.map((p) => {
    const w = words.find((x) => toLatinDigits(x.text).toLowerCase().replace(/[^a-z0-9]/g, '') === p.replace(/[^a-z0-9]/g, ''));
    return w && typeof w.confidence === 'number' ? w.confidence : null;
  }).filter((x) => x !== null);
  return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0.9;
}

const HOW = { 'same line': 0.97, 'next line': 0.9, guess: 0.55, model: 1 };

// Checks the three values and builds the reply the website uses.
// confidence: optional starting confidence per field (from Gemini, or OCR word scores).
function finalise({ fullName = '', nid = '', dob = '' }, confidence = {}, todayIso = new Date().toISOString().slice(0, 10)) {
  const fields = { fullName: titleCase(fullName), nid: digitsOnly(nid), dob: dob ? parseDate(dob) || '' : '' };
  const notes = {};
  const conf = {};
  for (const k of ['fullName', 'nid', 'dob']) conf[k] = fields[k] ? Math.max(0, Math.min(1, Number(confidence[k] ?? 0.9))) : 0;

  if (!fields.fullName) notes.fullName = 'Could not read your name. Please type it as on the NID.';
  else if (fields.fullName.split(' ').length < 2) { conf.fullName = Math.min(conf.fullName, 0.6); notes.fullName = 'Only one word was read. Please check your full name.'; }

  if (!fields.nid) notes.nid = 'Could not read the NID number. Please type it.';
  else if (![10, 13, 17].includes(fields.nid.length)) { conf.nid = Math.min(conf.nid, 0.3); notes.nid = 'Read ' + fields.nid.length + ' digits, but an NID has 10, 13 or 17. Please check every digit.'; }

  if (!fields.dob) notes.dob = 'Could not read the date of birth. Please enter it.';
  else {
    const a = ageOn(fields.dob, todayIso);
    if (a < 18 || a > 100) { conf.dob = Math.min(conf.dob, 0.4); notes.dob = 'This date gives an age of ' + a + '. Please check it.'; }
  }
  // A 17-digit NID starts with the birth year: a cross-check between two fields.
  if (fields.nid.length === 17 && fields.dob && fields.nid.slice(0, 4) !== fields.dob.slice(0, 4)) {
    conf.nid = Math.min(conf.nid, 0.6); conf.dob = Math.min(conf.dob, 0.6);
    notes.nid = notes.nid || 'A 17-digit NID starts with the birth year, but these do not match. Please check both.';
    notes.dob = notes.dob || 'The birth year does not match the start of the 17-digit NID. Please check both.';
  }
  for (const k of Object.keys(conf)) {
    conf[k] = Math.round(conf[k] * 100) / 100;
    if (fields[k] && conf[k] < SURE && !notes[k]) notes[k] = 'The photo was not clear here. Please check this carefully.';
  }
  const uncertain = ['fullName', 'nid', 'dob'].filter((k) => !fields[k] || conf[k] < SURE);
  const found = ['fullName', 'nid', 'dob'].filter((k) => fields[k]).length;
  return { fields, confidence: conf, uncertain, notes, found };
}

// text: the full OCR text. words: optional [{ text, confidence }] from the OCR service.
function parseNidText(text, words = [], todayIso) {
  const lines = toLatinDigits(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const name = labelled(lines, /\bname\b/i, NAME_OK);
  const dob = labelled(lines, /date\s*of\s*birth|\bD\.?O\.?B\b|birth/i, (v) => Boolean(parseDate(v)));
  let nid = labelled(lines, /\b(?:NID|ID)\s*(?:No|NO|Number)?\b\.?/i, (v) => digitsOnly(v).length >= 10);
  if (!nid) {
    // No label: any run of 10, 13 or 17 digits (spaces allowed) is a guess.
    const run = lines.map((l) => digitsOnly(l)).find((d) => [10, 13, 17].includes(d.length));
    if (run) nid = { value: run, how: 'guess' };
  }
  const pick = (hit, extract) => (hit ? extract(hit.value) : '');
  const values = {
    fullName: pick(name, (v) => v.replace(/[^A-Za-z .'-]/g, '').trim()),
    nid: pick(nid, (v) => digitsOnly(v.match(/[\d০-৯][\d০-৯ ]{8,}/) ? v.match(/[\d০-৯][\d০-৯ ]{8,}/)[0] : v)),
    dob: pick(dob, (v) => v)
  };
  const confidence = {
    fullName: name ? HOW[name.how] * ocrConfidence(values.fullName, words) : 0,
    nid: nid ? HOW[nid.how] * ocrConfidence(values.nid, words) : 0,
    dob: dob ? HOW[dob.how] * ocrConfidence(dob.value, words) : 0
  };
  return finalise(values, confidence, todayIso);
}

module.exports = { SURE, parseNidText, finalise, parseDate, titleCase, toLatinDigits };
