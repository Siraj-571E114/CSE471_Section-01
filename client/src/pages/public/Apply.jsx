// Feature 1 (Member-1): membership application in four steps, with a live NID card preview.
// Module 3 (Member-1): NID OCR auto-fill. A photo of the NID fills name, NID number and date of birth
// (Google Cloud Vision); unsure fields are highlighted and the applicant confirms every detail before sending.
// Module 3 (save and resume): answers are saved on this device as the applicant types (photos in
// IndexedDB), and "Save and continue later" gives a 6-letter code to continue on any device.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, ArrowRight, Camera, CheckCircle2, KeyRound, Loader2, Save, ScanLine, Send, ShieldCheck, XCircle } from 'lucide-react';
import { api } from '../../lib/api';
import { groupNid, initials } from '../../lib/format';
import { useToast } from '../../lib/toast';
import { draftFiles, localDraft } from '../../lib/drafts';
import { uploadablePhoto } from '../../lib/photo';
import { Button, Card, ErrorBox, Field, Input, Modal, Select, cx } from '../../components/ui';
import CameraCapture from '../../components/CameraCapture';
import { DraftBanner, SaveIndicator } from '../../components/DraftBanner';
import { TelegramHint } from '../../components/TelegramConnect';

const DRAFT = 'membership';
const OCR_LABEL = { fullName: 'Name', nid: 'NID number', dob: 'Date of birth' };

// "Fill from my NID photo": sends the photo to /memberships/nid-ocr and shows what was read.
const OCR_NAMES = { 'google-vision': 'Google Cloud Vision', 'ocr-space': 'OCR.space', gemini: 'Gemini', tesseract: 'Tesseract OCR' };

function OcrBox({ ocr, onPick }) {
  const input = useRef(null);
  const reading = ocr.state === 'reading';
  return (
    <div className="rounded-[1.5rem] border border-dashed border-violet/50 bg-violet-soft/40 p-4 sm:col-span-2">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-brand to-violet text-white"><ScanLine className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <div className="font-display font-bold text-ink">Fill from my NID photo <span className="font-bn text-sm font-medium text-ink-soft">· এনআইডি থেকে পূরণ</span></div>
          <p className="text-sm text-ink-soft">Take or choose a photo of the front of your NID. We read your name, NID number and date of birth. You check everything.</p>
        </div>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden" aria-label="NID photo to read"
          onChange={(e) => { const file = e.target.files && e.target.files[0]; e.target.value = ''; if (file) onPick(file); }} />
        <Button type="button" variant="secondary" icon={reading ? Loader2 : Camera} disabled={reading} onClick={() => input.current && input.current.click()}>{reading ? 'Reading…' : ocr.state === 'done' ? 'Read another photo' : 'Choose NID photo'}</Button>
      </div>
      {ocr.state === 'done' && (
        <div className="mt-3 rounded-2xl bg-card p-3 text-sm" role="status">
          <div className="font-semibold text-ink">Read {ocr.found} of 3 details from your NID{OCR_NAMES[ocr.provider] ? ' (' + OCR_NAMES[ocr.provider] + ')' : ''}.</div>
          {ocr.warning && <p className="mt-1 font-semibold text-bad">{ocr.warning}</p>}
          <ul className="mt-1.5 flex flex-wrap gap-2">
            {Object.keys(OCR_LABEL).map((k) => (
              <li key={k} className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold', ocr.uncertain.includes(k) ? 'bg-warn-soft text-warn' : 'bg-ok-soft text-ok')}>
                {ocr.uncertain.includes(k) ? <AlertTriangle className="size-3.5" /> : <CheckCircle2 className="size-3.5" />}{OCR_LABEL[k]}{ocr.uncertain.includes(k) ? ': please check' : ''}
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-ink-soft">Highlighted fields were hard to read. Check <strong>every</strong> field against your card and correct anything wrong.</p>
        </div>
      )}
      {ocr.state === 'failed' && <p className="mt-3 text-sm font-semibold text-warn" role="status">{ocr.message}</p>}
    </div>
  );
}

const STEPS = ['You', 'Address & work', 'Nominee', 'Photos & check'];
const EMPTY = { fullName: '', phone: '', password: '', email: '', nid: '', dob: '', addressLine: '', upazila: '', district: 'Dhaka', occupation: '', monthlyIncome: '', branch: 'Mirpur', nomineeName: '', nomineeRelation: '', nomineePhone: '', nomineeNid: '' };
const phoneOk = (p) => /^01[3-9]\d{8}$/.test(String(p).replace(/\D/g, '').replace(/^880/, '0'));
const nidDigits = (n) => String(n).replace(/\D/g, '');
const age = (dob) => { if (!dob) return 0; const b = new Date(dob); const n = new Date(); let a = n.getFullYear() - b.getFullYear(); if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--; return a; };

function validate(step, f, files, nidCheck) {
  const e = {};
  if (step === 0) {
    if (f.fullName.trim().length < 3) e.fullName = 'Write your full name as on the NID';
    if (!phoneOk(f.phone)) e.phone = 'Use an 11-digit mobile number like 01712345678';
    if (f.password.length < 6) e.password = 'At least 6 characters. You will log in with this.';
    if (f.email && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(f.email)) e.email = 'Enter a valid email, e.g. name@gmail.com';
    if (![10, 13, 17].includes(nidDigits(f.nid).length)) e.nid = 'An NID has 10, 13 or 17 digits';
    else if (nidCheck.state === 'taken') e.nid = nidCheck.reason;
    if (!f.dob) e.dob = 'Enter your date of birth';
    else if (age(f.dob) < 18) e.dob = 'Applicants must be at least 18';
  }
  if (step === 1) {
    if (!f.addressLine.trim()) e.addressLine = 'House, road or village';
    if (!f.upazila.trim()) e.upazila = 'Upazila or thana';
    if (!f.district.trim()) e.district = 'District';
    if (!f.occupation.trim()) e.occupation = 'What do you do for a living?';
    if (!(Number(f.monthlyIncome) > 0) || !Number.isInteger(Number(f.monthlyIncome))) e.monthlyIncome = 'Whole taka, e.g. 12000';
  }
  if (step === 2) {
    if (f.nomineeName.trim().length < 3) e.nomineeName = "Nominee's full name";
    if (!f.nomineeRelation.trim()) e.nomineeRelation = 'e.g. Husband, Son, Sister';
    if (!phoneOk(f.nomineePhone)) e.nomineePhone = '11-digit mobile number';
    if (f.nomineeNid && ![10, 13, 17].includes(nidDigits(f.nomineeNid).length)) e.nomineeNid = '10, 13 or 17 digits, or leave empty';
  }
  if (step === 3) {
    if (!files.nidPhoto) e.nidPhoto = 'Add a clear photo of the front of your NID';
    if (!files.selfPhoto) e.selfPhoto = 'Add a photo of your face';
  }
  return e;
}

// Live preview of an NID-style card that fills in as the applicant types.
function NidCard({ f, selfUrl, nidCheck }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-line bg-card shadow-lg shadow-black/5">
      <div className="flex items-center justify-between bg-ink px-5 py-3 text-paper">
        <span className="text-xs font-semibold uppercase tracking-[0.16em]">Membership card · draft</span>
        <span className="font-bn text-sm">কিস্তি</span>
      </div>
      <div className="flex gap-4 p-5">
        <div className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-xl bg-sunk font-display text-2xl font-bold text-ink-soft">
          {selfUrl ? <img src={selfUrl} alt="" className="size-full object-cover" /> : initials(f.fullName) || '?'}
        </div>
        <dl className="min-w-0 flex-1 space-y-2 text-sm">
          <div><dt className="text-xs text-ink-soft">Name</dt><dd className="truncate font-display text-lg font-bold text-ink">{f.fullName || 'Your name'}</dd></div>
          <div>
            <dt className="text-xs text-ink-soft">NID</dt>
            <dd className="flex items-center gap-2 font-mono tabular text-ink">
              {groupNid(f.nid) || '•••• ••• ••• •••'}
              {nidCheck.state === 'checking' && <Loader2 className="size-4 animate-spin text-ink-soft" />}
              {nidCheck.state === 'free' && <CheckCircle2 className="size-4 text-ok" aria-label="NID available" />}
              {nidCheck.state === 'taken' && <XCircle className="size-4 text-bad" aria-label="NID already used" />}
            </dd>
          </div>
          <div className="flex gap-6">
            <div><dt className="text-xs text-ink-soft">Born</dt><dd className="text-ink">{f.dob || '—'}</dd></div>
            <div><dt className="text-xs text-ink-soft">Branch</dt><dd className="text-ink">{f.branch}</dd></div>
          </div>
        </dl>
      </div>
      <div className="border-t border-dashed border-line px-5 py-3 text-sm text-ink-soft">
        Nominee: <span className="font-medium text-ink">{f.nomineeName || '—'}</span>{f.nomineeRelation && ' (' + f.nomineeRelation + ')'}
      </div>
    </div>
  );
}

// selfie: also offer "Take a selfie" with the front camera.
function PhotoPicker({ id, label, hint, file, onChange, error, selfie = false }) {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => url && URL.revokeObjectURL(url), [url]);
  const [cameraOpen, setCameraOpen] = useState(false);
  return (
    <Field label={label} error={error} hint={hint} id={id}>
      <div className={cx('flex flex-col gap-3 rounded-2xl border-2 border-dashed p-4 transition sm:flex-row sm:items-center', error ? 'border-bad/50' : 'border-line hover:border-brand/60')}>
        <label htmlFor={id} className="flex min-w-0 flex-1 cursor-pointer items-center gap-4">
          <span className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-xl bg-sunk text-ink-soft">
            {url ? <img src={url} alt="" className="size-full object-cover" /> : <Camera className="size-7" />}
          </span>
          <span className="min-w-0 text-sm">
            <span className="block truncate font-semibold text-ink">{file ? file.name : 'Choose a photo'}</span>
            <span className="block text-ink-soft">JPG or PNG, up to 5 MB</span>
          </span>
        </label>
        {selfie && (
          <Button variant="secondary" size="sm" icon={Camera} onClick={() => setCameraOpen(true)} className="self-start sm:self-center">
            {file ? 'Retake selfie' : 'Take a selfie'}
          </Button>
        )}
      </div>
      <input id={id} type="file" accept="image/jpeg,image/png" className="sr-only" onChange={(e) => onChange(e.target.files[0] || null)} />
      {selfie && <CameraCapture open={cameraOpen} onClose={() => setCameraOpen(false)} onCapture={onChange} facing="user" title="Take a selfie" />}
    </Field>
  );
}

export default function Apply() {
  const [step, setStep] = useState(0);
  const [f, setF] = useState(EMPTY);
  const [files, setFiles] = useState({ nidPhoto: null, selfPhoto: null });
  const [errors, setErrors] = useState({});
  const [nidCheck, setNidCheck] = useState({ state: 'idle' });
  const [ocr, setOcr] = useState({ state: 'idle', uncertain: [], notes: {}, filled: [] });
  const [ocrConfirmed, setOcrConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState(null);
  const [done, setDone] = useState(null);
  const selfUrl = useMemo(() => (files.selfPhoto ? URL.createObjectURL(files.selfPhoto) : null), [files.selfPhoto]);
  const toast = useToast();

  // ---------- Save and resume ----------
  const [resume, setResume] = useState(() => localDraft.get(DRAFT)); // a draft on this device waiting for a choice
  const [tracking, setTracking] = useState(() => !localDraft.get(DRAFT));
  const [resumeCode, setResumeCode] = useState('');
  const [saved, setSaved] = useState({ state: 'idle', at: null });
  const [codeModal, setCodeModal] = useState(null); // { code } after "Save and continue later"
  const [codeForm, setCodeForm] = useState({ open: false, code: '', phone: '', busy: false, error: null });
  const [askPassword, setAskPassword] = useState(false);
  const touched = useRef(false);
  const serverTimer = useRef(null);

  const set = (k) => (e) => {
    touched.current = true;
    setF((x) => ({ ...x, [k]: e.target.value }));
    if (OCR_LABEL[k]) setOcr((o) => (o.uncertain.includes(k) ? { ...o, uncertain: o.uncertain.filter((u) => u !== k), corrected: [...(o.corrected || []), k] } : o));
  };
  const readNidPhoto = async (file) => {
    touched.current = true;
    setFiles((x) => ({ ...x, nidPhoto: file })); // the same photo is used on step 4
    setOcr((o) => ({ ...o, state: 'reading' }));
    try {
      const form = new FormData();
      form.append('nidPhoto', file);
      const r = await api('/memberships/nid-ocr', { method: 'POST', form });
      const d = r.data;
      if (!d.ok) { setOcr({ state: 'failed', message: d.message, uncertain: [], notes: {}, filled: [] }); return; }
      const filled = Object.keys(OCR_LABEL).filter((k) => d.fields[k]);
      setF((x) => ({ ...x, ...Object.fromEntries(filled.map((k) => [k, d.fields[k]])) }));
      setOcr({ state: 'done', provider: d.provider, found: d.found, uncertain: d.uncertain, notes: d.notes || {}, filled, warning: d.warning });
      setOcrConfirmed(false);
      setErrors((e) => { const n = { ...e }; filled.forEach((k) => delete n[k]); return n; });
      toast(d.uncertain.length ? 'Filled from your NID. Please check the highlighted fields.' : 'Filled from your NID. Please check every field.');
    } catch (err) {
      //setOcr({ state: 'failed', message: err.message || 'The photo could not be read. Please type your details.', uncertain: [], notes: {}, filled: [] });
      setOcr({ state: 'failed', message: err.status === 0 ? 'This photo could not be read in time. Please type your details, or try a clearer photo.' : err.message || 'The photo could not be read. Please type your details.', uncertain: [], notes: {}, filled: [] });
    }
  };
  const ocrFlag = (k) => ocr.state === 'done' && ocr.uncertain.includes(k);
  const ocrHint = (k, normal) => (ocrFlag(k) ? ocr.notes[k] || 'Hard to read: please check' : ocr.state === 'done' && ocr.filled.includes(k) ? 'Read from your NID photo. Check it matches your card.' : normal);
  const ocrClass = (k) => (ocrFlag(k) ? 'border-warn bg-warn-soft/40 ring-4 ring-warn/25' : '');
  const setFile = (k) => (file) => { touched.current = true; setFiles((x) => ({ ...x, [k]: file })); };

  // Autosave on this device; also to the server once the applicant has a resume code.
  useEffect(() => {
    if (!tracking || !touched.current) return undefined;
    localDraft.set(DRAFT, { step, data: f, resumeCode });
    setSaved({ state: 'saved', at: new Date().toISOString() });
    if (!resumeCode || !phoneOk(f.phone)) return undefined;
    clearTimeout(serverTimer.current);
    serverTimer.current = setTimeout(() => { api('/drafts/membership', { method: 'POST', body: { phone: f.phone, step, data: f, resumeCode } }).catch(() => {}); }, 1500);
    return () => clearTimeout(serverTimer.current);
  }, [tracking, step, f, resumeCode]);
  useEffect(() => { if (tracking && touched.current) draftFiles.put(DRAFT, files); }, [tracking, files]);

  const restore = (data, savedStep, code) => {
    setF({ ...EMPTY, ...data, password: '' });
    setStep(Math.max(0, Math.min(3, savedStep || 0)));
    if (code) setResumeCode(code);
    setAskPassword(true);
    touched.current = true;
    setTracking(true);
  };
  const resumeLocal = async () => {
    const photos = await draftFiles.get(DRAFT);
    restore(resume.data, resume.step, resume.resumeCode);
    if (photos) setFiles({ nidPhoto: photos.nidPhoto || null, selfPhoto: photos.selfPhoto || null });
    setResume(null);
    toast('Welcome back. Your answers are restored.');
  };
  const startOver = async () => {
    if (resume && resume.resumeCode && resume.data && resume.data.phone) api('/drafts/membership/discard', { method: 'POST', body: { resumeCode: resume.resumeCode, phone: resume.data.phone } }).catch(() => {});
    localDraft.clear(DRAFT);
    await draftFiles.clear(DRAFT);
    setResume(null);
    setResumeCode('');
    setF(EMPTY);
    setFiles({ nidPhoto: null, selfPhoto: null });
    setStep(0);
    touched.current = false;
    setTracking(true);
  };
  const saveForLater = async () => {
    if (!phoneOk(f.phone)) { setErrors({ phone: 'Enter your mobile number first: you need it with the code to continue later' }); setStep(0); return; }
    try {
      const r = await api('/drafts/membership', { method: 'POST', body: { phone: f.phone, step, data: f, resumeCode: resumeCode || undefined } });
      setResumeCode(r.data.resumeCode);
      localDraft.set(DRAFT, { step, data: f, resumeCode: r.data.resumeCode });
      setCodeModal({ code: r.data.resumeCode, expiresAt: r.data.expiresAt });
    } catch (err) { toast(err.message, 'bad'); }
  };
  const resumeWithCode = async (e) => {
    e.preventDefault();
    setCodeForm((c) => ({ ...c, busy: true, error: null }));
    try {
      const r = await api('/drafts/membership/resume', { method: 'POST', body: { resumeCode: codeForm.code.trim(), phone: codeForm.phone } });
      const photos = await draftFiles.get(DRAFT);
      restore(r.data.data, r.data.step, r.data.resumeCode);
      if (photos && localDraft.get(DRAFT) && localDraft.get(DRAFT).resumeCode === r.data.resumeCode) setFiles({ nidPhoto: photos.nidPhoto || null, selfPhoto: photos.selfPhoto || null });
      setResume(null);
      setCodeForm({ open: false, code: '', phone: '', busy: false, error: null });
      toast(r.message);
    } catch (err) {
      setCodeForm((c) => ({ ...c, busy: false, error: err }));
    }
  };

  // Live duplicate-NID check, 500 ms after the applicant stops typing.
  useEffect(() => {
    const nid = nidDigits(f.nid);
    if (![10, 13, 17].includes(nid.length)) { setNidCheck({ state: 'idle' }); return undefined; }
    setNidCheck({ state: 'checking' });
    const t = setTimeout(async () => {
      try {
        const r = await api('/memberships/nid-check?nid=' + nid);
        setNidCheck(r.data.available ? { state: 'free' } : { state: 'taken', reason: r.data.reason });
      } catch { setNidCheck({ state: 'idle' }); }
    }, 500);
    return () => clearTimeout(t);
  }, [f.nid]);

  const next = () => {
    const e = validate(step, f, files, nidCheck);
    setErrors(e);
    if (!Object.keys(e).length) setStep((s) => s + 1);
  };

  const submit = async () => {
    // Check every step (a restored draft may skip some, and passwords are never saved).
    for (let i = 0; i < 4; i++) {
      const e = validate(i, f, files, nidCheck);
      if (Object.keys(e).length) { setErrors(e); setStep(i); return; }
    }
    if (ocr.state === 'done' && !ocrConfirmed) { setErrors({ ocrConfirm: 'Tick the box to confirm you checked every detail read from your NID' }); setStep(3); return; }
    setErrors({});
    setBusy(true);
    setServerError(null);
    try {
      const form = new FormData();
      Object.entries(f).forEach(([k, v]) => form.append(k, v));
      // WebP, HEIC or untyped photos are turned into JPG first (the server takes JPG or PNG).
      form.append('nidPhoto', await uploadablePhoto(files.nidPhoto));
      form.append('selfPhoto', await uploadablePhoto(files.selfPhoto));
      const r = await api('/memberships', { method: 'POST', form });
      setTracking(false);
      localDraft.clear(DRAFT);
      draftFiles.clear(DRAFT);
      if (resumeCode) api('/drafts/membership/discard', { method: 'POST', body: { resumeCode, phone: f.phone } }).catch(() => {});
      setDone(r.data);
    } catch (err) {
      setServerError(err);
      const fe = err.fieldErrors();
      setErrors(fe);
      const firstStep = Object.keys(fe).map((k) => (['fullName', 'phone', 'password', 'email', 'nid', 'dob'].includes(k) ? 0 : ['nomineeName', 'nomineeRelation', 'nomineePhone', 'nomineeNid'].includes(k) ? 2 : ['nidPhoto', 'selfPhoto'].includes(k) ? 3 : 1));
      if (firstStep.length) setStep(Math.min(...firstStep));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <Card className="mx-auto max-w-xl p-8 text-center">
        <CheckCircle2 className="mx-auto size-12 text-ok" />
        <h1 className="mt-4 font-display text-3xl font-extrabold text-ink">Application sent</h1>
        <p className="mt-2 text-ink-soft">Your branch manager in {done.branch} will review it. Keep this number:</p>
        <div className="mx-auto mt-5 w-fit rounded-2xl border-2 border-dashed border-brand/60 px-8 py-4 font-display text-4xl font-extrabold tracking-wider text-ink">{done.appNo}</div>
        <p className="mt-5 text-sm text-ink-soft">Once approved, you log in with your phone number and the password you chose.</p>
        <TelegramHint phone={f.phone} className="mt-5" />
        <Link to={'/apply/status?appNo=' + done.appNo} className="mt-6 inline-flex h-11 items-center rounded-xl bg-ink px-5 font-semibold text-paper">Check status</Link>
      </Card>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Become a member <span className="font-bn text-lg font-medium text-ink-soft">· সদস্যপদের আবেদন</span></h1>
          <div className="flex items-center gap-3">
            {tracking && <SaveIndicator state={saved.state} at={saved.at} local />}
            {!resumeCode && <button type="button" onClick={() => setCodeForm((c) => ({ ...c, open: !c.open }))} className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-deep hover:underline"><KeyRound className="size-4" /> I have a resume code</button>}
          </div>
        </div>
        {codeForm.open && (
          <form onSubmit={resumeWithCode} className="animate-pop mt-4 grid gap-3 rounded-[1.5rem] border border-line bg-card p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Field label="Resume code" id="resumeCode" hint="6 letters, e.g. K7Q2M9"><Input id="resumeCode" value={codeForm.code} maxLength={6} className="font-mono uppercase tracking-widest" onChange={(e) => setCodeForm((c) => ({ ...c, code: e.target.value.toUpperCase() }))} /></Field>
            <Field label="Mobile number" id="resumePhone"><Input id="resumePhone" type="tel" value={codeForm.phone} placeholder="01712345678" onChange={(e) => setCodeForm((c) => ({ ...c, phone: e.target.value }))} /></Field>
            <Button type="submit" loading={codeForm.busy} disabled={codeForm.code.length < 6 || !phoneOk(codeForm.phone)}>Continue</Button>
            {codeForm.error && <div className="sm:col-span-3"><ErrorBox error={codeForm.error} /></div>}
          </form>
        )}
        <ol className="mt-5 grid grid-cols-4 gap-2" aria-label="Steps">
          {STEPS.map((s, i) => (
            <li key={s} aria-current={i === step ? 'step' : undefined} className="flex flex-col gap-2">
              <span className={cx('h-1.5 rounded-full', i <= step ? 'bg-brand' : 'bg-line')} />
              <span className={cx('hidden text-sm font-semibold sm:block', i === step ? 'text-ink' : 'text-ink-soft')}>{i + 1}. {s}</span>
            </li>
          ))}
        </ol>
      </div>
      {resume && <DraftBanner savedAt={resume.savedAt} step={resume.step} steps={STEPS} onResume={resumeLocal} onRestart={startOver} note="Continue where you stopped, or start again with an empty form. Your photos were kept on this device." />}
      {askPassword && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-sky/30 bg-sky-soft px-5 py-4 text-sm text-ink">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-sky" />
          <div className="flex-1">For your safety, passwords are never saved. Please type your password again on step 1 before sending.</div>
          <button type="button" onClick={() => setAskPassword(false)} className="font-semibold text-ink-soft hover:text-ink">OK</button>
        </div>
      )}
      <div className="grid gap-8 lg:grid-cols-[1.25fr_1fr]">
        <Card className="p-6 sm:p-8">
          <form onSubmit={(e) => { e.preventDefault(); step < 3 ? next() : submit(); }} noValidate className="grid gap-5 sm:grid-cols-2">
            {step === 0 && (
              <>
                <OcrBox ocr={ocr} onPick={readNidPhoto} />
                <Field className="sm:col-span-2" label="Full name" bn="পূর্ণ নাম" id="fullName" error={errors.fullName} hint={ocrHint('fullName')}><Input id="fullName" value={f.fullName} onChange={set('fullName')} invalid={errors.fullName} autoComplete="name" className={ocrClass('fullName')} /></Field>
                <Field label="NID number" bn="জাতীয় পরিচয়পত্র" id="nid" error={errors.nid || (nidCheck.state === 'taken' ? nidCheck.reason : null)} hint={ocrHint('nid', '10, 13 or 17 digits')}><Input id="nid" inputMode="numeric" value={f.nid} onChange={set('nid')} invalid={errors.nid || nidCheck.state === 'taken'} className={ocrClass('nid')} /></Field>
                <Field label="Date of birth" id="dob" error={errors.dob} hint={ocrHint('dob')}><Input id="dob" type="date" value={f.dob} onChange={set('dob')} invalid={errors.dob} className={ocrClass('dob')} /></Field>
                <Field label="Mobile number" id="phone" error={errors.phone} hint="You log in with this"><Input id="phone" type="tel" inputMode="tel" placeholder="01712345678" value={f.phone} onChange={set('phone')} invalid={errors.phone} /></Field>
                <Field label="Choose a password" id="password" error={errors.password}><Input id="password" type="password" autoComplete="new-password" value={f.password} onChange={set('password')} invalid={errors.password} /></Field>
                <Field className="sm:col-span-2" label="Gmail (optional)" id="email" error={errors.email} hint="Add it to also log in with Google once you are approved"><Input id="email" type="email" autoComplete="email" placeholder="name@gmail.com" value={f.email} onChange={set('email')} invalid={errors.email} /></Field>
              </>
            )}
            {step === 1 && (
              <>
                <Field className="sm:col-span-2" label="House, road or village" id="addressLine" error={errors.addressLine}><Input id="addressLine" value={f.addressLine} onChange={set('addressLine')} invalid={errors.addressLine} /></Field>
                <Field label="Upazila / thana" id="upazila" error={errors.upazila}><Input id="upazila" value={f.upazila} onChange={set('upazila')} invalid={errors.upazila} /></Field>
                <Field label="District" id="district" error={errors.district}><Input id="district" value={f.district} onChange={set('district')} invalid={errors.district} /></Field>
                <Field label="Occupation" bn="পেশা" id="occupation" error={errors.occupation}><Input id="occupation" placeholder="e.g. Tailor" value={f.occupation} onChange={set('occupation')} invalid={errors.occupation} /></Field>
                <Field label="Monthly income (৳)" id="monthlyIncome" error={errors.monthlyIncome}><Input id="monthlyIncome" inputMode="numeric" value={f.monthlyIncome} onChange={set('monthlyIncome')} invalid={errors.monthlyIncome} /></Field>
                <Field className="sm:col-span-2" label="Branch" id="branch"><Select id="branch" value={f.branch} onChange={set('branch')}><option>Mirpur</option><option>Mohammadpur</option></Select></Field>
              </>
            )}
            {step === 2 && (
              <>
                <p className="text-sm text-ink-soft sm:col-span-2">Your nominee receives your savings if something happens to you.</p>
                <Field label="Nominee's name" bn="নমিনি" id="nomineeName" error={errors.nomineeName}><Input id="nomineeName" value={f.nomineeName} onChange={set('nomineeName')} invalid={errors.nomineeName} /></Field>
                <Field label="Relation to you" id="nomineeRelation" error={errors.nomineeRelation}><Input id="nomineeRelation" placeholder="e.g. Husband" value={f.nomineeRelation} onChange={set('nomineeRelation')} invalid={errors.nomineeRelation} /></Field>
                <Field label="Nominee's mobile" id="nomineePhone" error={errors.nomineePhone}><Input id="nomineePhone" type="tel" value={f.nomineePhone} onChange={set('nomineePhone')} invalid={errors.nomineePhone} /></Field>
                <Field label="Nominee's NID (optional)" id="nomineeNid" error={errors.nomineeNid}><Input id="nomineeNid" inputMode="numeric" value={f.nomineeNid} onChange={set('nomineeNid')} invalid={errors.nomineeNid} /></Field>
              </>
            )}
            {step === 3 && (
              <>
                <div className="sm:col-span-2"><PhotoPicker id="nidPhoto" label="Photo of your NID (front)" hint="All four corners visible, no glare" file={files.nidPhoto} error={errors.nidPhoto} onChange={setFile('nidPhoto')} /></div>
                <div className="sm:col-span-2"><PhotoPicker selfie id="selfPhoto" label="Photo of you" hint="Face clearly visible. Upload a photo or take a selfie." file={files.selfPhoto} error={errors.selfPhoto} onChange={setFile('selfPhoto')} /></div>
                <p className="text-sm text-ink-soft sm:col-span-2">Check the card on the right. If anything is wrong, go back and fix it before sending.</p>
                {ocr.state === 'done' && (
                  <div className="sm:col-span-2">
                    <label className={cx('flex items-start gap-3 rounded-2xl border p-3 text-sm', errors.ocrConfirm ? 'border-bad bg-bad-soft/40' : 'border-line bg-sunk/60')}>
                      <input type="checkbox" className="mt-0.5 size-4 accent-[var(--color-violet)]" checked={ocrConfirmed} onChange={(e) => { setOcrConfirmed(e.target.checked); setErrors((x) => { const n = { ...x }; delete n.ocrConfirm; return n; }); }} />
                      <span className="text-ink">I checked my name, NID number and date of birth against my NID card and corrected anything that was read wrongly.{ocr.uncertain.length ? <span className="font-semibold text-warn"> {ocr.uncertain.length} field{ocr.uncertain.length === 1 ? ' is' : 's are'} still highlighted.</span> : ''}</span>
                    </label>
                    {errors.ocrConfirm && <p className="mt-1 text-sm font-medium text-bad">{errors.ocrConfirm}</p>}
                  </div>
                )}
              </>
            )}
            {serverError && <div className="sm:col-span-2"><ErrorBox error={serverError} /></div>}
            <div className="flex flex-wrap justify-between gap-3 sm:col-span-2">
              <Button variant="secondary" icon={ArrowLeft} onClick={() => { touched.current = true; setStep((s) => s - 1); }} disabled={step === 0}>Back</Button>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" icon={Save} onClick={saveForLater}>Save and continue later</Button>
                {step < 3 ? <Button type="submit" variant="dark">Continue <ArrowRight className="size-4" /></Button> : <Button type="submit" icon={Send} loading={busy}>Send application</Button>}
              </div>
            </div>
          </form>
        </Card>
        <div className="lg:sticky lg:top-28 lg:self-start">
          <NidCard f={f} selfUrl={selfUrl} nidCheck={nidCheck} />
          <p className="mt-3 text-sm text-ink-soft">One membership per NID. Duplicate NIDs are blocked automatically.</p>
          <p className="mt-2 text-sm text-ink-soft">You can stop at any time: your answers are saved on this device as you type.</p>
        </div>
      </div>

      <Modal open={Boolean(codeModal)} onClose={() => setCodeModal(null)} title="Saved. Continue any time"
        footer={<Button onClick={() => setCodeModal(null)}>Got it</Button>}>
        {codeModal && (
          <div className="text-center">
            <p className="text-ink-soft">Write down this code. To continue later, on this or another phone, open <strong className="text-ink">Become a member</strong>, press <strong className="text-ink">I have a resume code</strong>, and enter it with your mobile number {f.phone}.</p>
            <div className="mx-auto mt-5 w-fit rounded-2xl border-2 border-dashed border-brand/60 px-8 py-4 font-mono text-4xl font-extrabold tracking-[0.3em] text-ink">{codeModal.code}</div>
            <p className="mt-4 text-xs text-ink-soft">Kept for 30 days. Photos and your password are not saved with the code: on another device you add the photos again.</p>
          </div>
        )}
      </Modal>
    </div>
  );
}
