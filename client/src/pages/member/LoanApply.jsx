// Feature 02 (Member-2): apply for a loan in 4 steps (Loan · About you · Documents · Review),
// or edit / resubmit an application. Uses the Assignment 3 APIs with the member's login.
// Module 3: a new application is saved as a draft while the member types (answers on the server,
// documents on this device), so they can close the page and continue later, or start over.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, FileText, MessageSquareWarning, Paperclip, Send, Trash2, UploadCloud } from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { useApi } from '../../lib/useApi';
import { api } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { monthlyInstalment, taka } from '../../lib/format';
import { Badge, Button, Card, CountUp, ErrorBox, Field, Input, Modal, Skeleton, Textarea, Tilt, cx } from '../../components/ui';
import { EligibilityList } from './MyLoans';
import { draftFiles, useServerDraft } from '../../lib/drafts';
import { DraftBanner, SaveIndicator } from '../../components/DraftBanner';

const STEPS = ['Loan', 'About you', 'Documents', 'Review'];
const PURPOSES = ['Stock for my shop', 'A sewing machine', 'Livestock (cow, goats, poultry)', 'Seeds and fertiliser', 'Rickshaw or van', 'Repairing my workplace'];
const OK_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];

// A simple line drawing of a sewing machine (the design's signature icon).
function SewingMachine({ className }) {
  return (
    <svg viewBox="0 0 64 48" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M8 40h48" /><path d="M12 40V14a6 6 0 0 1 6-6h28a6 6 0 0 1 6 6v8" /><path d="M52 22v8a4 4 0 0 1-4 4H30" />
      <path d="M30 34v6" /><path d="M24 20h14" /><circle cx="46" cy="15" r="3" /><path d="M30 34l-2 4" /><path d="M18 8V4" />
    </svg>
  );
}

export default function LoanApply() {
  const { appCode } = useParams(); // set when editing
  const editing = Boolean(appCode);
  const { member } = useAuth();
  const code = member && member.memberCode;
  const navigate = useNavigate();
  const toast = useToast();
  const products = useApi('/loan-products');
  const ladder = useApi(code ? '/members/' + code + '/ladder' : null, { skip: !code });
  const existing = useApi(editing ? '/loan-applications/' + appCode : null, { skip: !editing });

  const [step, setStep] = useState(0);
  const [form, setForm] = useState({ productCode: '', amount: 20000, tenureMonths: 12, purpose: '', monthlyIncome: '', monthlyExpenses: '' });
  const [files, setFiles] = useState([]);
  const [fileError, setFileError] = useState('');
  const [check, setCheck] = useState(null);
  const [checking, setChecking] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const filled = useRef(false);
  const touched = useRef(false); // nothing is saved until the member changes something
  const set = (k) => (v) => { touched.current = true; setForm((f) => ({ ...f, [k]: v })); };
  // Save and resume (new applications only)
  const drafts = useServerDraft('loan_application', { enabled: !editing && Boolean(code) });
  const [resume, setResume] = useState(null); // a saved draft waiting for "Continue" or "Start over"
  const [tracking, setTracking] = useState(false); // autosave is on
  const fileKey = 'loan:' + code;

  const list = (products.data || []);
  const product = list.find((p) => p.code === form.productCode);
  const limit = ladder.data ? ladder.data.currentLimit : 0;

  // Start values: the existing application when editing, otherwise the first product and the income on file.
  useEffect(() => {
    if (filled.current || !list.length || !code) return;
    if (editing && !existing.data) return;
    if (!editing && !drafts.loaded) return;
    filled.current = true;
    if (editing) {
      const a = existing.data;
      setForm({ productCode: a.productCode, amount: a.amount, tenureMonths: a.tenureMonths, purpose: a.purpose, monthlyIncome: String(a.monthlyIncome), monthlyExpenses: String(a.monthlyExpenses) });
      return;
    }
    const first = list[0];
    setForm((f) => ({ ...f, productCode: first.code, tenureMonths: first.tenures.includes(12) ? 12 : first.tenures[0], amount: Math.max(first.minAmount, Math.min(20000, first.maxAmount)) }));
    if (drafts.draft && drafts.draft.data && drafts.draft.data.form) setResume(drafts.draft);
    else setTracking(true);
    api('/members/' + code + '/eligibility/check', { method: 'POST', body: { productCode: first.code, amount: first.minAmount, tenureMonths: first.tenures[0] } })
      .then((r) => setForm((f) => (f.monthlyIncome ? f : { ...f, monthlyIncome: r.data.request.monthlyIncome ? String(r.data.request.monthlyIncome) : '' })))
      .catch(() => {});
  }, [list, code, editing, existing.data, drafts.loaded, drafts.draft]);

  // Autosave: answers to the server (debounced), documents to this device.
  useEffect(() => {
    if (tracking && touched.current) drafts.save(step, { form });
  }, [tracking, step, form]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (tracking && touched.current) draftFiles.put(fileKey, { docs: files }); }, [tracking, files, fileKey]);

  const resumeDraft = async () => {
    const d = resume;
    const saved = await draftFiles.get(fileKey);
    setForm((f) => ({ ...f, ...d.data.form }));
    setStep(Math.max(0, Math.min(3, d.step || 0)));
    if (saved && saved.docs) setFiles(saved.docs.filter(Boolean));
    touched.current = true;
    setResume(null);
    setTracking(true);
    toast('Welcome back. Your answers are restored' + (saved && saved.docs && saved.docs.length ? ' with ' + saved.docs.length + ' document' + (saved.docs.length > 1 ? 's' : '') : '') + '.');
  };
  const startOver = async () => {
    await Promise.all([drafts.clear(), draftFiles.clear(fileKey)]);
    setResume(null);
    setTracking(true);
  };

  const maxAmount = product ? Math.max(product.minAmount, Math.min(product.maxAmount, limit || product.maxAmount)) : 0;
  const instalment = product ? monthlyInstalment(Number(form.amount), Number(form.tenureMonths), product.annualRate) : 0;
  const income = Number(form.monthlyIncome) || 0;
  const share = income ? instalment / income : 0;

  const pickProduct = (p) => { touched.current = true; setForm((f) => ({
    ...f, productCode: p.code,
    tenureMonths: p.tenures.includes(f.tenureMonths) ? f.tenureMonths : p.tenures[Math.floor(p.tenures.length / 2)],
    amount: Math.min(Math.max(p.minAmount, f.amount), Math.max(p.minAmount, Math.min(p.maxAmount, limit || p.maxAmount)))
  })); };

  const stepErrors = useMemo(() => {
    const e = {};
    if (!product) e.productCode = 'Choose a loan product';
    else {
      if (form.amount < product.minAmount || form.amount > product.maxAmount) e.amount = product.name + ' loans are ' + taka(product.minAmount) + ' to ' + taka(product.maxAmount);
      if (!product.tenures.includes(Number(form.tenureMonths))) e.tenureMonths = 'Choose a tenure';
    }
    if (form.purpose.trim().length < 5) e.purpose = 'Tell us what the money is for (at least 5 characters)';
    if (!(Number(form.monthlyIncome) > 0)) e.monthlyIncome = 'Enter your monthly income in taka';
    if (form.monthlyExpenses === '' || Number(form.monthlyExpenses) < 0) e.monthlyExpenses = 'Enter your monthly expenses (0 if none)';
    return e;
  }, [form, product]);
  const stepFields = [['productCode', 'amount', 'tenureMonths', 'purpose'], ['monthlyIncome', 'monthlyExpenses'], [], []];
  const stepOk = (i) => stepFields[i].every((k) => !stepErrors[k]);
  const [showErrors, setShowErrors] = useState(false);

  // Live eligibility on the review step
  useEffect(() => {
    if (step !== 3 || !product || !code) return undefined;
    setChecking(true);
    const t = setTimeout(async () => {
      try {
        const r = await api('/members/' + code + '/eligibility/check', { method: 'POST', body: { productCode: form.productCode, amount: Number(form.amount), tenureMonths: Number(form.tenureMonths), monthlyIncome: Number(form.monthlyIncome) } });
        // When editing, this application itself is the "open application"; it does not count against it.
        const rules = r.data.rules.map((x) => (editing && x.rule === 'No other open application' && x.detail === appCode ? { ...x, passed: true, detail: 'This application' } : x));
        setCheck({ ...r.data, rules, eligible: rules.every((x) => x.passed), passed: rules.filter((x) => x.passed).length });
      } catch (e) { setCheck({ error: e }); } finally { setChecking(false); }
    }, 250);
    return () => clearTimeout(t);
  }, [step, form, product, code, editing, appCode]);

  const addFiles = (incoming) => {
    setFileError('');
    touched.current = true;
    const next = [...files];
    for (const f of incoming) {
      if (!OK_TYPES.includes(f.type)) { setFileError(f.name + ': only JPG, PNG or PDF'); continue; }
      if (f.size > 5 * 1024 * 1024) { setFileError(f.name + ' is larger than 5 MB'); continue; }
      if (next.length >= 5) { setFileError('Up to 5 documents'); break; }
      next.push(f);
    }
    setFiles(next);
  };

  const go = (n) => {
    if (n > step && !stepOk(step)) { setShowErrors(true); return; }
    setShowErrors(false);
    touched.current = true;
    setStep(n);
  };

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const body = { productCode: form.productCode, amount: Number(form.amount), tenureMonths: Number(form.tenureMonths), purpose: form.purpose.trim(), monthlyIncome: Number(form.monthlyIncome), monthlyExpenses: Number(form.monthlyExpenses) };
      const r = editing
        ? await api('/loan-applications/' + appCode, { method: 'PUT', body })
        : await api('/loan-applications', { method: 'POST', body: { memberCode: code, ...body } });
      const savedCode = r.data.appCode;
      if (!editing) { setTracking(false); drafts.clear(); draftFiles.clear(fileKey); }
      let uploaded = 0;
      for (const f of files) {
        const fd = new FormData();
        fd.append('document', f);
        try { await api('/loan-applications/' + savedCode + '/documents', { method: 'POST', form: fd }); uploaded++; } catch (e) { toast(f.name + ': ' + e.message, 'bad'); }
      }
      toast(r.message + (uploaded ? ' with ' + uploaded + ' document' + (uploaded > 1 ? 's' : '') : '') + '.');
      navigate('/me/loans/' + savedCode);
    } catch (e) {
      setError(e);
      setConfirm(false);
    } finally { setBusy(false); }
  };

  if (!code || products.loading || ladder.loading || (editing && existing.loading) || (!editing && !drafts.loaded)) return <Skeleton rows={5} />;
  if (products.error || ladder.error || existing.error) return <ErrorBox error={products.error || ladder.error || existing.error} onRetry={() => { products.reload(); ladder.reload(); existing.reload(); }} />;
  const ex = existing.data;
  if (editing && ex && !['Submitted', 'Changes Requested'].includes(ex.status)) {
    return <ErrorBox error={{ message: appCode + ' is ' + ex.status + ' and can no longer be edited.' }} />;
  }
  const err = (k) => (showErrors ? stepErrors[k] : undefined);
  const resubmit = editing && ex && ex.status === 'Changes Requested';
  const lastNote = resubmit ? [...ex.history].reverse().find((h) => h.status === 'Changes Requested') : null;

  return (
    <div>
      <Link to={editing ? '/me/loans/' + appCode : '/me/loans'} className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink"><ArrowLeft className="size-4" /> {editing ? appCode : 'My loans'}</Link>
      <div className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-bold uppercase tracking-[0.16em] text-violet-deep">Step {step + 1} of 4</div>
          {!editing && tracking && <SaveIndicator state={drafts.status.state} at={drafts.status.at} />}
        </div>
        <h1 className="font-display text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">{editing ? (resubmit ? 'Update and resubmit' : 'Edit ' + appCode) : 'New loan'} <span className="font-bn text-xl font-medium text-brand-deep/80">· নতুন ঋণ</span></h1>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-sunk"><div className="h-full rounded-full bg-brand-gradient transition-all duration-700 ease-out" style={{ width: ((step + 1) / 4) * 100 + '%' }} /></div>
        <ol className="mt-4 flex flex-wrap gap-2">
          {STEPS.map((s, i) => (
            <li key={s}>
              <button type="button" onClick={() => (i <= step || STEPS.slice(0, i).every((_, j) => stepOk(j)) ? go(i) : go(step + 1))}
                className={cx('inline-flex h-9 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition', i === step ? 'border-transparent bg-brand-gradient text-white shadow-md shadow-brand/30' : i < step ? 'border-ok/30 bg-ok-soft text-ok' : 'border-line bg-card text-ink-soft')}>
                {i < step ? <Check className="size-4" /> : <span className="tabular">{i + 1}</span>} {s}
              </button>
            </li>
          ))}
        </ol>
      </div>

      {resume && (
        <DraftBanner savedAt={resume.savedAt} step={resume.step} steps={STEPS} onResume={resumeDraft} onRestart={startOver}
          note="Continue where you stopped, or start again. Documents are kept on this device only." />
      )}

      {lastNote && (
        <div className="mb-6 flex gap-3 rounded-2xl border border-orange/30 bg-orange-soft px-5 py-4 text-ink">
          <MessageSquareWarning className="mt-0.5 size-5 shrink-0 text-orange" />
          <div><div className="font-semibold">Your manager asked for changes</div><p className="text-sm">{lastNote.note}{lastNote.by ? ' — ' + lastNote.by : ''}</p></div>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_340px]">
        <Card key={step} className="animate-pop p-6 sm:p-8">
          {step === 0 && (
            <div className="flex flex-col gap-6">
              <Field label="Loan product" bn="ঋণের ধরন" error={err('productCode')}>
                <div className="grid gap-3 sm:grid-cols-2">
                  {list.map((p) => (
                    <button key={p.code} type="button" onClick={() => pickProduct(p)} aria-pressed={p.code === form.productCode}
                      className={cx('lift rounded-2xl border p-4 text-left transition', p.code === form.productCode ? 'border-transparent bg-brand-gradient-soft ring-2 ring-brand' : 'border-line bg-card hover:border-violet/40')}>
                      <div className="flex items-center justify-between gap-2"><span className="font-display text-lg font-bold text-ink">{p.name}</span><Badge tone={p.frequency === 'weekly' ? 'teal' : 'violet'}>{p.frequency}</Badge></div>
                      <div className="text-sm text-ink-soft">{p.annualRate}% a year · {taka(p.minAmount)}–{taka(p.maxAmount)}</div>
                    </button>
                  ))}
                </div>
              </Field>
              {product && (
                <>
                  <Field label="How much?" bn="কত টাকা" error={err('amount')} hint={'Your limit is ' + taka(limit) + '. ' + product.name + ' allows ' + taka(product.minAmount) + ' to ' + taka(product.maxAmount) + '.'}>
                    <div className="flex items-center gap-4">
                      <input type="range" min={product.minAmount} max={maxAmount} step={500} value={Math.min(form.amount, maxAmount)} onChange={(e) => set('amount')(Number(e.target.value))} className="h-2 flex-1 cursor-pointer" aria-label="Loan amount" />
                      <Input type="number" inputMode="numeric" className="w-32 text-right font-semibold tabular" value={form.amount} onChange={(e) => set('amount')(Number(e.target.value))} aria-label="Loan amount in taka" invalid={Boolean(err('amount'))} />
                    </div>
                    {limit < product.minAmount && <p className="text-sm text-warn">Your current limit ({taka(limit)}) is below this product's minimum.</p>}
                  </Field>
                  <Field label="For how long?" bn="মেয়াদ" error={err('tenureMonths')}>
                    <div className="flex flex-wrap gap-2">
                      {product.tenures.map((t) => (
                        <button key={t} type="button" onClick={() => set('tenureMonths')(t)} aria-pressed={t === Number(form.tenureMonths)}
                          className={cx('h-11 min-w-24 rounded-2xl border px-4 font-semibold transition', t === Number(form.tenureMonths) ? 'border-transparent bg-brand-gradient text-white shadow-md shadow-brand/30' : 'btn-3d border-line bg-card text-ink')}>{t} months</button>
                      ))}
                    </div>
                  </Field>
                </>
              )}
              <Field label="What is it for?" bn="উদ্দেশ্য" id="purpose" error={err('purpose')}>
                <Input id="purpose" placeholder="e.g. A second sewing machine for my shop" value={form.purpose} onChange={(e) => set('purpose')(e.target.value)} maxLength={140} invalid={Boolean(err('purpose'))} />
                <div className="flex flex-wrap gap-1.5">{PURPOSES.map((p) => <button key={p} type="button" onClick={() => set('purpose')(p)} className="rounded-full border border-line bg-card px-3 py-1 text-xs font-medium text-ink-soft transition hover:border-brand/50 hover:text-brand-deep">{p}</button>)}</div>
              </Field>
            </div>
          )}

          {step === 1 && (
            <div className="flex flex-col gap-6">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Monthly income" bn="মাসিক আয়" id="income" error={err('monthlyIncome')} hint="From your work and your family's">
                  <Input id="income" type="number" inputMode="numeric" min="0" placeholder="18000" value={form.monthlyIncome} onChange={(e) => set('monthlyIncome')(e.target.value)} invalid={Boolean(err('monthlyIncome'))} />
                </Field>
                <Field label="Monthly expenses" bn="মাসিক খরচ" id="expenses" error={err('monthlyExpenses')} hint="Food, rent, school, other loans">
                  <Input id="expenses" type="number" inputMode="numeric" min="0" placeholder="9000" value={form.monthlyExpenses} onChange={(e) => set('monthlyExpenses')(e.target.value)} invalid={Boolean(err('monthlyExpenses'))} />
                </Field>
              </div>
              <div className="rounded-2xl bg-sunk p-5">
                <div className="flex items-end justify-between gap-3">
                  <div><div className="text-sm font-semibold text-ink">Instalment as a share of income</div><div className="text-xs text-ink-soft">Kisti allows up to 40%</div></div>
                  <div className={cx('font-display text-3xl font-extrabold tabular', share > 0.4 ? 'text-bad' : 'text-ok')}>{income ? Math.round(share * 100) + '%' : '—'}</div>
                </div>
                <div className="relative mt-3 h-3 overflow-hidden rounded-full bg-card">
                  <div className={cx('h-full rounded-full transition-all duration-500', share > 0.4 ? 'bg-bad' : 'bg-gradient-to-r from-teal to-ok')} style={{ width: Math.min(100, share * 100 * 1.25) + '%' }} />
                  <div className="absolute inset-y-0 left-[50%] w-0.5 bg-ink/40" title="40% line" />
                </div>
                {income > 0 && <p className="mt-3 text-sm text-ink-soft">After expenses and the instalment you keep about <strong className="text-ink">{taka(income - Number(form.monthlyExpenses || 0) - instalment)}</strong> a month.</p>}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="flex flex-col gap-4">
              <p className="text-ink-soft">Add anything that supports your application: a trade licence, a quotation for what you will buy, or a photo of your shop. JPG, PNG or PDF, up to 5 MB each. You can also add documents later.</p>
              <label onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files); }}
                className="group flex cursor-pointer flex-col items-center gap-3 rounded-[1.5rem] border-2 border-dashed border-violet/40 bg-violet-soft/40 px-6 py-10 text-center transition hover:border-brand hover:bg-brand-soft/40">
                <span className="grid size-14 place-items-center rounded-2xl bg-brand-gradient text-white shadow-lg shadow-brand/30 transition group-hover:-translate-y-1"><UploadCloud className="size-7" /></span>
                <span className="font-semibold text-ink">Drop files here or click to choose</span>
                <input type="file" multiple accept="image/jpeg,image/png,application/pdf" className="sr-only" onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
              </label>
              {fileError && <p className="text-sm font-medium text-bad">{fileError}</p>}
              {ex && ex.documents && ex.documents.length > 0 && <p className="text-sm text-ink-soft">Already attached: {ex.documents.map((d) => d.originalName).join(', ')}</p>}
              <ul className="stagger flex flex-col gap-2">
                {files.map((f, i) => (
                  <li key={f.name + i} className="flex items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3">
                    <FileText className="size-5 text-violet" />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{f.name}</span>
                    <span className="text-xs text-ink-soft">{Math.round(f.size / 1024)} KB</span>
                    <button type="button" aria-label={'Remove ' + f.name} onClick={() => { touched.current = true; setFiles(files.filter((_, j) => j !== i)); }} className="rounded-full p-1.5 text-ink-soft hover:bg-bad-soft hover:text-bad"><Trash2 className="size-4" /></button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {step === 3 && product && (
            <div className="flex flex-col gap-6">
              <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                {[['Product', product.name + ' (' + product.annualRate + '% a year)'], ['Amount', taka(form.amount)], ['Tenure', form.tenureMonths + ' months'], ['Monthly instalment', taka(instalment)], ['Purpose', form.purpose], ['Income / expenses', taka(form.monthlyIncome) + ' / ' + taka(form.monthlyExpenses)], ['Documents', files.length ? files.length + ' to upload' : 'None added']].map(([k, v]) => (
                  <div key={k} className="border-b border-line pb-2"><dt className="text-xs font-semibold uppercase tracking-wider text-ink-soft">{k}</dt><dd className="font-semibold text-ink">{v}</dd></div>
                ))}
              </dl>
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold text-ink">Eligibility check</h2>
                  {check && !check.error && <Badge tone={check.eligible ? 'ok' : 'bad'}>{check.passed}/{check.rules.length} passed</Badge>}
                </div>
                {checking && !check && <Skeleton rows={3} />}
                {check && check.error && <ErrorBox error={check.error} />}
                {check && !check.error && <EligibilityList rules={check.rules} />}
              </div>
              <ErrorBox error={error} />
            </div>
          )}

          <div className="mt-8 flex flex-wrap justify-between gap-3 border-t border-line pt-6">
            <Button variant="secondary" icon={ArrowLeft} onClick={() => go(step - 1)} disabled={step === 0}>Back</Button>
            {step < 3 ? (
              <Button onClick={() => go(step + 1)}>Continue <ArrowRight className="size-4" /></Button>
            ) : (
              <Button icon={Send} disabled={!check || check.error || !check.eligible || checking} onClick={() => setConfirm(true)}>{resubmit ? 'Resubmit' : editing ? 'Save changes' : 'Submit application'}</Button>
            )}
          </div>
        </Card>

        {/* Live summary */}
        <Tilt max={6} className="sticky top-28 rounded-[1.75rem]">
          <div className="bg-mesh relative overflow-hidden rounded-[1.75rem] p-6 text-white shadow-[0_30px_60px_-24px_rgb(255_61_129/0.7)]">
            <div aria-hidden="true" className="absolute -right-12 -top-12 size-44 rounded-full bg-white/15 blur-xl" />
            <SewingMachine className="relative size-14 text-white/90" />
            <div className="relative mt-4 text-sm font-semibold uppercase tracking-[0.16em] text-white/80">Monthly instalment</div>
            <div className="relative font-display text-5xl font-extrabold tracking-tight">৳<CountUp value={instalment} duration={500} /></div>
            <div className="relative mt-1 text-sm text-white/85">{taka(form.amount)} over {form.tenureMonths} months</div>
            <dl className="relative mt-5 grid grid-cols-2 gap-3 border-t border-white/25 pt-4 text-sm">
              <div><dt className="text-white/70">Total to repay</dt><dd className="font-bold">{taka(instalment * form.tenureMonths)}</dd></div>
              <div><dt className="text-white/70">Your limit</dt><dd className="font-bold">{taka(limit)}</dd></div>
              <div><dt className="text-white/70">Service charge</dt><dd className="font-bold">{taka(instalment * form.tenureMonths - form.amount)}</dd></div>
              <div><dt className="text-white/70">Of income</dt><dd className="font-bold">{income ? Math.round(share * 100) + '%' : '—'}</dd></div>
            </dl>
            {files.length > 0 && <div className="relative mt-4 flex items-center gap-2 text-sm text-white/85"><Paperclip className="size-4" /> {files.length} document{files.length > 1 ? 's' : ''}</div>}
          </div>
        </Tilt>
      </div>

      <Modal open={confirm} onClose={() => setConfirm(false)} title={(resubmit ? 'Resubmit ' : editing ? 'Save ' : 'Submit ') + taka(form.amount) + '?'}
        footer={<><Button variant="secondary" onClick={() => setConfirm(false)}>Not yet</Button><Button icon={Check} loading={busy} onClick={submit}>Yes, {resubmit ? 'resubmit' : editing ? 'save' : 'submit'}</Button></>}>
        <p className="text-ink-soft">{taka(instalment)} a month for {form.tenureMonths} months ({taka(instalment * form.tenureMonths)} in total). Your branch manager will review it, and you will get an SMS when there is a decision.</p>
      </Modal>
    </div>
  );
}
