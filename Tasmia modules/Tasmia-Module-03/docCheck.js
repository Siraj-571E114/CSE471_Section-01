// AI document check rules (Module 3, Member-1). Pure: Gemini reads the picture and reports what it saw
// (see services/gemini.js); this file decides pass or flag and writes the reasons a manager and member see.

const LOAN_DOC_TYPES = ['trade_licence', 'quotation_or_invoice', 'bank_or_mobile_statement', 'utility_bill', 'salary_slip', 'business_photo', 'land_or_lease_paper', 'nid', 'other_supporting'];
const TYPE_LABEL = {
  nid: 'NID card', trade_licence: 'trade licence', quotation_or_invoice: 'quotation or invoice', bank_or_mobile_statement: 'bank or bKash statement',
  utility_bill: 'utility bill', salary_slip: 'salary slip', business_photo: 'photo of the business', land_or_lease_paper: 'land or lease paper',
  other_supporting: 'supporting document', selfie_or_person: 'photo of a person', blank_or_unrelated: 'unrelated picture', unknown: 'unknown document'
};

// The question Gemini answers about one image. It must reply with this JSON only.
function extractionPrompt(kind) {
  return [
    'You check documents uploaded to Kisti, a microfinance system in Bangladesh.',
    kind === 'nid' ? 'The member says this is a photo of their Bangladesh National ID (NID) card (front side).' : 'The member uploaded this as a supporting document for a loan application.',
    'Look at the image and answer with JSON only, no other text:',
    '{"documentType": one of ' + JSON.stringify(['nid', ...LOAN_DOC_TYPES.filter((t) => t !== 'nid'), 'selfie_or_person', 'blank_or_unrelated', 'unknown']) + ',',
    ' "readable": true if the important text is sharp and fully visible, false if blurry, dark, cut off or covered,',
    ' "clarityIssue": short reason if not readable, else "",',
    ' "nameOnDocument": the English name of the person or business owner exactly as printed, or "" if none,',
    ' "nidNumber": the NID number digits as printed (10, 13 or 17 digits), or "" if none}'
  ].join('\n');
}

const digits = (s) => String(s || '').replace(/\D/g, '');
const words = (s) => String(s || '').toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter((w) => w.length > 1 && !['md', 'mst', 'mrs', 'mr', 'mosammat', 'mohammad', 'mohammed', 'muhammad'].includes(w));

// 0..1: share of the expected name's words that appear on the document (titles like Md. / Mst. ignored).
function nameSimilarity(expected, found) {
  const a = words(expected);
  const b = new Set(words(found));
  if (!a.length || !b.size) return 0;
  return a.filter((w) => b.has(w) || [...b].some((x) => x.length > 3 && (x.startsWith(w.slice(0, 4)) || w.startsWith(x.slice(0, 4))))).length / a.length;
}

// Old 17-digit NIDs are the 13-digit number with the birth year in front, so compare the ends too.
function nidMatches(expected, found) {
  const e = digits(expected);
  const f = digits(found);
  if (!e || !f) return false;
  return e === f || (e.length >= 10 && f.length >= 10 && (e.endsWith(f) || f.endsWith(e)));
}

// How a failed check reads in the reasons (the check names above read as passes).
const FAILED = {
  'Is an NID card': 'Not an NID card',
  'Is a supporting document': 'Not a supporting document',
  'Clear and readable': 'Not clear enough',
  'Name matches the member': 'Name does not match the member',
  'NID number matches': 'NID number does not match'
};

// extraction: what Gemini saw. expected: { kind: 'nid' | 'loan_document', name, nid }.
function judgeDocument(extraction, expected) {
  const x = extraction || {};
  const type = x.documentType || 'unknown';
  const checks = [];
  if (expected.kind === 'nid') checks.push({ check: 'Is an NID card', passed: type === 'nid', detail: 'Looks like: ' + (TYPE_LABEL[type] || type) });
  else checks.push({ check: 'Is a supporting document', passed: LOAN_DOC_TYPES.includes(type), detail: 'Looks like: ' + (TYPE_LABEL[type] || type) });
  checks.push({ check: 'Clear and readable', passed: x.readable === true, detail: x.readable === true ? 'Text is clear' : x.clarityIssue || 'Text could not be read' });

  const nameFound = String(x.nameOnDocument || '').trim();
  if (expected.kind === 'nid' || nameFound) {
    const sim = nameSimilarity(expected.name, nameFound);
    checks.push({ check: 'Name matches the member', passed: sim >= 0.5, detail: nameFound ? 'Document says "' + nameFound + '"' : 'No name found on the document' });
  }
  if (expected.kind === 'nid') {
    checks.push({ check: 'NID number matches', passed: nidMatches(expected.nid, x.nidNumber), detail: x.nidNumber ? 'Document shows ' + digits(x.nidNumber) : 'No NID number could be read' });
  }
  const failed = checks.filter((c) => !c.passed);
  return { status: failed.length ? 'flagged' : 'passed', checks, reasons: failed.map((c) => (FAILED[c.check] || c.check) + ': ' + c.detail), documentType: type };
}

// The message shown to the member when a document is flagged.
function memberAdvice(result) {
  if (!result || result.status !== 'flagged') return '';
  const unreadable = result.checks.some((c) => c.check === 'Clear and readable' && !c.passed);
  return unreadable ? 'Please upload a clearer photo: good light, the whole document in the frame, no glare.' : 'Please upload the correct document. ' + result.reasons[0];
}

module.exports = { LOAN_DOC_TYPES, TYPE_LABEL, extractionPrompt, nameSimilarity, nidMatches, judgeDocument, memberAdvice };
