// Feature 2 (Member-2), head office: create or edit a loan product with a live "vs 24% cap" gauge.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { api } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { useToast } from '../../lib/toast';
import { Button, Card, ErrorBox, Field, Input, PageHeader, Select, Skeleton, Tabs, Textarea, cx } from '../../components/ui';

const CAP = 24;
const MAX_SCALE = 32;

// Horizontal gauge: the effective declining-balance rate against the MRA cap.
export function CapGauge({ value, compact = false }) {
  const v = Number(value) || 0;
  const tone = v > CAP ? 'bg-bad' : v > CAP - 2 ? 'bg-warn' : 'bg-ok';
  return (
    <div className={compact ? '' : 'rounded-2xl border border-line p-5'}>
      <div className="flex items-baseline justify-between gap-3">
        <span className={cx('font-display font-extrabold tabular', compact ? 'text-2xl' : 'text-5xl', v > CAP ? 'text-bad' : 'text-ink')}>{v.toFixed(2)}%</span>
        <span className="text-xs font-semibold text-ink-soft">a year, declining</span>
      </div>
      <div className="relative mt-3 h-3 rounded-full bg-sunk" role="meter" aria-valuemin={0} aria-valuemax={MAX_SCALE} aria-valuenow={v} aria-label="Effective rate against the 24% cap">
        <div className={cx('h-full rounded-full transition-all', tone)} style={{ width: Math.min(100, (v / MAX_SCALE) * 100) + '%' }} />
        <div className="absolute -top-1 h-5 w-0.5 bg-ink" style={{ left: (CAP / MAX_SCALE) * 100 + '%' }} />
      </div>
      <div className="relative mt-1 h-4 text-[11px] font-semibold text-ink-soft"><span className="absolute -translate-x-1/2" style={{ left: (CAP / MAX_SCALE) * 100 + '%' }}>MRA cap {CAP}%</span></div>
    </div>
  );
}

const BLANK = { code: '', name: '', description: '', frequency: 'monthly', rateType: 'declining', rate: '20', minAmount: '5000', maxAmount: '30000', tenures: '6, 12' };

export default function ProductEditor() {
  const { code } = useParams();
  const isNew = !code;
  const navigate = useNavigate();
  const toast = useToast();
  const existing = useApi(isNew ? null : '/loan-products/' + code, { skip: isNew });
  const [f, setF] = useState(BLANK);
  const [check, setCheck] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const p = existing.data;
    if (!p) return;
    setF({ code: p.code, name: p.name, description: p.description || '', frequency: p.frequency, rateType: p.rateInput ? p.rateInput.type : 'declining', rate: String(p.rateInput ? p.rateInput.value : p.annualRate), minAmount: String(p.minAmount), maxAmount: String(p.maxAmount), tenures: p.tenures.join(', ') });
  }, [existing.data]);

  const tenures = f.tenures.split(/[,\s]+/).map(Number).filter((t) => Number.isInteger(t) && t > 0 && t <= 60);

  // Live check against the cap while the admin types.
  useEffect(() => {
    if (!(Number(f.rate) >= 0) || !tenures.length) { setCheck(null); return undefined; }
    const t = setTimeout(async () => {
      try { const r = await api('/loan-products/rate-check', { method: 'POST', body: { rateType: f.rateType, rate: Number(f.rate), frequency: f.frequency, tenures } }); setCheck(r.data); }
      catch { setCheck(null); }
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.rate, f.rateType, f.frequency, f.tenures]);

  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const body = { name: f.name, description: f.description, frequency: f.frequency, rateType: f.rateType, rate: Number(f.rate), minAmount: Number(f.minAmount), maxAmount: Number(f.maxAmount), tenures };
    try {
      const r = isNew ? await api('/loan-products', { method: 'POST', body: { ...body, code: f.code } }) : await api('/loan-products/' + code, { method: 'PUT', body });
      toast(r.message);
      navigate('/admin');
    } catch (err) { setError(err); } finally { setBusy(false); }
  };

  if (!isNew && existing.loading) return <Skeleton rows={5} />;
  if (!isNew && existing.error) return <ErrorBox error={existing.error} onRetry={existing.reload} />;

  return (
    <div>
      <Link to="/admin" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink"><ArrowLeft className="size-4" /> Loan products</Link>
      <PageHeader title={isNew ? 'New loan product' : 'Edit ' + f.name} />
      <form onSubmit={save} className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Card className="grid gap-5 p-6 sm:grid-cols-2">
          <Field label="Name" id="name"><Input id="name" value={f.name} onChange={set('name')} /></Field>
          <Field label="Code" id="code" hint={isNew ? 'Short, lowercase, e.g. biz' : 'Cannot be changed'}><Input id="code" value={f.code} disabled={!isNew} onChange={(e) => setF((x) => ({ ...x, code: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') }))} /></Field>
          <Field className="sm:col-span-2" label="Description" id="description"><Textarea id="description" className="min-h-20" value={f.description} onChange={set('description')} /></Field>
          <Field label="Instalments" id="frequency"><Select id="frequency" value={f.frequency} onChange={set('frequency')}><option value="monthly">Monthly</option><option value="weekly">Weekly</option></Select></Field>
          <Field label="Tenures (months)" id="tenures" hint="Separate with commas, e.g. 6, 12, 18"><Input id="tenures" value={f.tenures} onChange={set('tenures')} /></Field>
          <Field label="Minimum amount (৳)" id="minAmount"><Input id="minAmount" inputMode="numeric" value={f.minAmount} onChange={set('minAmount')} /></Field>
          <Field label="Maximum amount (৳)" id="maxAmount"><Input id="maxAmount" inputMode="numeric" value={f.maxAmount} onChange={set('maxAmount')} /></Field>
          <div className="sm:col-span-2">
            <div className="mb-2 text-sm font-semibold text-ink">Service charge rate</div>
            <div className="flex flex-wrap items-center gap-3">
              <Tabs label="Rate type" value={f.rateType} onChange={(v) => setF((x) => ({ ...x, rateType: v }))} tabs={[{ value: 'declining', label: 'Declining balance' }, { value: 'flat', label: 'Flat' }]} />
              <div className="relative w-32"><Input aria-label="Rate per year" inputMode="decimal" className="pr-14" value={f.rate} onChange={set('rate')} /><span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-ink-soft">% / yr</span></div>
            </div>
            {f.rateType === 'flat' && <p className="mt-2 text-sm text-ink-soft">A flat rate looks lower than it is. Kisti converts it to the equivalent declining-balance rate for each tenure and checks the worst one.</p>}
          </div>
          <div className="sm:col-span-2"><ErrorBox error={error} /></div>
          <div className="flex justify-end sm:col-span-2"><Button type="submit" size="lg" icon={Save} loading={busy} disabled={check ? !check.withinCap : false}>{isNew ? 'Create product' : 'Save changes'}</Button></div>
        </Card>
        <div className="flex flex-col gap-4 lg:sticky lg:top-28 lg:self-start">
          <CapGauge value={check ? check.effectiveAnnualRate : Number(f.rate)} />
          {check && (
            <Card className="p-5">
              <div className="mb-2 text-sm font-semibold text-ink">Effective rate per tenure</div>
              <ul className="flex flex-col gap-1.5 text-sm tabular">
                {check.perTenure.map((t) => <li key={t.months} className="flex justify-between"><span className="text-ink-soft">{t.months} months</span><span className={cx('font-semibold', t.effective > CAP ? 'text-bad' : 'text-ink')}>{t.effective}%</span></li>)}
              </ul>
              {!check.withinCap && <p className="mt-3 text-sm font-semibold text-bad">Above the {CAP}% cap. Lower the rate or remove the longest tenure.</p>}
            </Card>
          )}
        </div>
      </form>
    </div>
  );
}
