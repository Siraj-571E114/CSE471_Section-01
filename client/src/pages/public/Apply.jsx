// Feature 1 (Member-1): membership application in four steps, with a live NID card preview.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Camera, CheckCircle2, Loader2, Send, XCircle } from 'lucide-react';
import { api } from '../../lib/api';
import { groupNid, initials } from '../../lib/format';
import { Button, Card, ErrorBox, Field, Input, Select, cx } from '../../components/ui';
import CameraCapture from '../../components/CameraCapture';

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
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState(null);
  const [done, setDone] = useState(null);
  const selfUrl = useMemo(() => (files.selfPhoto ? URL.createObjectURL(files.selfPhoto) : null), [files.selfPhoto]);

  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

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
    const e = validate(3, f, files, nidCheck);
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    setServerError(null);
    try {
      const form = new FormData();
      Object.entries(f).forEach(([k, v]) => form.append(k, v));
      form.append('nidPhoto', files.nidPhoto);
      form.append('selfPhoto', files.selfPhoto);
      const r = await api('/memberships', { method: 'POST', form });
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
        <Link to={'/apply/status?appNo=' + done.appNo} className="mt-6 inline-flex h-11 items-center rounded-xl bg-ink px-5 font-semibold text-paper">Check status</Link>
      </Card>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Become a member <span className="font-bn text-lg font-medium text-ink-soft">· সদস্যপদের আবেদন</span></h1>
        <ol className="mt-5 grid grid-cols-4 gap-2" aria-label="Steps">
          {STEPS.map((s, i) => (
            <li key={s} aria-current={i === step ? 'step' : undefined} className="flex flex-col gap-2">
              <span className={cx('h-1.5 rounded-full', i <= step ? 'bg-brand' : 'bg-line')} />
              <span className={cx('hidden text-sm font-semibold sm:block', i === step ? 'text-ink' : 'text-ink-soft')}>{i + 1}. {s}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="grid gap-8 lg:grid-cols-[1.25fr_1fr]">
        <Card className="p-6 sm:p-8">
          <form onSubmit={(e) => { e.preventDefault(); step < 3 ? next() : submit(); }} noValidate className="grid gap-5 sm:grid-cols-2">
            {step === 0 && (
              <>
                <Field className="sm:col-span-2" label="Full name" bn="পূর্ণ নাম" id="fullName" error={errors.fullName}><Input id="fullName" value={f.fullName} onChange={set('fullName')} invalid={errors.fullName} autoComplete="name" /></Field>
                <Field label="NID number" bn="জাতীয় পরিচয়পত্র" id="nid" error={errors.nid || (nidCheck.state === 'taken' ? nidCheck.reason : null)} hint="10, 13 or 17 digits"><Input id="nid" inputMode="numeric" value={f.nid} onChange={set('nid')} invalid={errors.nid || nidCheck.state === 'taken'} /></Field>
                <Field label="Date of birth" id="dob" error={errors.dob}><Input id="dob" type="date" value={f.dob} onChange={set('dob')} invalid={errors.dob} /></Field>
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
                <div className="sm:col-span-2"><PhotoPicker id="nidPhoto" label="Photo of your NID (front)" hint="All four corners visible, no glare" file={files.nidPhoto} error={errors.nidPhoto} onChange={(file) => setFiles((x) => ({ ...x, nidPhoto: file }))} /></div>
                <div className="sm:col-span-2"><PhotoPicker selfie id="selfPhoto" label="Photo of you" hint="Face clearly visible. Upload a photo or take a selfie." file={files.selfPhoto} error={errors.selfPhoto} onChange={(file) => setFiles((x) => ({ ...x, selfPhoto: file }))} /></div>
                <p className="text-sm text-ink-soft sm:col-span-2">Check the card on the right. If anything is wrong, go back and fix it before sending.</p>
              </>
            )}
            {serverError && <div className="sm:col-span-2"><ErrorBox error={serverError} /></div>}
            <div className="flex justify-between gap-3 sm:col-span-2">
              <Button variant="secondary" icon={ArrowLeft} onClick={() => setStep((s) => s - 1)} disabled={step === 0}>Back</Button>
              {step < 3 ? <Button type="submit" variant="dark">Continue <ArrowRight className="size-4" /></Button> : <Button type="submit" icon={Send} loading={busy}>Send application</Button>}
            </div>
          </form>
        </Card>
        <div className="lg:sticky lg:top-28 lg:self-start">
          <NidCard f={f} selfUrl={selfUrl} nidCheck={nidCheck} />
          <p className="mt-3 text-sm text-ink-soft">One membership per NID. Duplicate NIDs are blocked automatically.</p>
        </div>
      </div>
    </div>
  );
}
