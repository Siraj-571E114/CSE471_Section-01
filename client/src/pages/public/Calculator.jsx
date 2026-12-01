// Feature 2 (Member-2): loan calculator with the full repayment schedule and a principal vs service-charge chart.
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS, BarElement, CategoryScale, LinearScale, Tooltip, Legend } from 'chart.js';
import { useApi } from '../../lib/useApi';
import { api } from '../../lib/api';
import { taka } from '../../lib/format';
import { Card, ErrorBox, Field, PageHeader, Select, Skeleton, Tabs } from '../../components/ui';

ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip, Legend);

const css = (name) => (typeof window === 'undefined' ? '#888' : getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#888');

export default function Calculator() {
  const [params, setParams] = useSearchParams();
  const products = useApi('/loan-products');
  const list = products.data || [];
  const code = params.get('product') || (list[0] && list[0].code) || '';
  const product = list.find((p) => p.code === code);
  const [amount, setAmount] = useState(20000);
  const [tenure, setTenure] = useState(12);
  const [view, setView] = useState('chart');
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  // Keep amount and tenure inside the chosen product's limits.
  useEffect(() => {
    if (!product) return;
    setAmount((a) => Math.min(product.maxAmount, Math.max(product.minAmount, a)));
    setTenure((t) => (product.tenures.includes(t) ? t : product.tenures[Math.floor(product.tenures.length / 2)]));
  }, [product]);

  useEffect(() => {
    if (!product || amount < product.minAmount || amount > product.maxAmount || !product.tenures.includes(tenure)) return undefined;
    const t = setTimeout(async () => {
      try {
        const r = await api('/loan-calculator', { method: 'POST', body: { productCode: product.code, amount, tenureMonths: tenure, compare: true } });
        setResult(r.data);
        setError(null);
      } catch (e) { setError(e); }
    }, 200);
    return () => clearTimeout(t);
  }, [product, amount, tenure]);

  const chart = useMemo(() => {
    if (!result) return null;
    const rows = result.schedule;
    return {
      data: {
        labels: rows.map((r) => r.period),
        datasets: [
          { label: 'Principal', data: rows.map((r) => r.principal), backgroundColor: css('--ink-soft'), stack: 's', borderRadius: 2 },
          { label: 'Service charge', data: rows.map((r) => r.serviceCharge), backgroundColor: css('--brand'), stack: 's', borderRadius: 2 }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false, animation: false,
        plugins: { legend: { labels: { color: css('--ink-soft'), boxWidth: 12 } }, tooltip: { callbacks: { label: (c) => c.dataset.label + ': ' + taka(c.raw) } } },
        scales: {
          x: { stacked: true, ticks: { color: css('--ink-soft'), maxTicksLimit: 13 }, grid: { display: false }, title: { display: true, text: result.frequency === 'weekly' ? 'Week' : 'Month', color: css('--ink-soft') } },
          y: { stacked: true, ticks: { color: css('--ink-soft'), callback: (v) => '৳' + v }, grid: { color: css('--line') } }
        }
      }
    };
  }, [result]);

  if (products.loading) return <Skeleton rows={4} />;
  if (products.error) return <ErrorBox error={products.error} onRetry={products.reload} />;

  return (
    <div>
      <PageHeader title="Loan calculator" bn="কিস্তি হিসাব" subtitle="Equal instalments. Service charge is worked out on what you still owe, so it shrinks every period." />
      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <Card className="flex flex-col gap-6 p-6 lg:self-start">
          <Field label="Loan product" id="product">
            <Select id="product" value={code} onChange={(e) => setParams({ product: e.target.value })}>
              {list.map((p) => <option key={p.code} value={p.code}>{p.name} · {p.annualRate}%</option>)}
            </Select>
          </Field>
          {product && (
            <>
              <Field label={'Amount: ' + taka(amount)} id="amount" hint={taka(product.minAmount) + ' to ' + taka(product.maxAmount)}>
                <input id="amount" type="range" min={product.minAmount} max={product.maxAmount} step={500} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="w-full accent-[var(--brand)]" />
              </Field>
              <Field label="Tenure" id="tenure">
                <div id="tenure" role="radiogroup" className="flex flex-wrap gap-2">
                  {product.tenures.map((t) => (
                    <button key={t} type="button" role="radio" aria-checked={t === tenure} onClick={() => setTenure(t)} className={'h-10 rounded-xl px-4 text-sm font-semibold ' + (t === tenure ? 'bg-ink text-paper' : 'border border-line text-ink-soft hover:text-ink')}>{t} months</button>
                  ))}
                </div>
              </Field>
            </>
          )}
        </Card>

        <div className="flex min-w-0 flex-col gap-6">
          <ErrorBox error={error} />
          {result && (
            <Card className="p-6">
              <div className="flex flex-wrap items-end justify-between gap-6">
                <div>
                  <div className="text-sm font-semibold text-ink-soft">{result.numberOfInstalments} {result.frequency === 'weekly' ? 'weekly' : 'monthly'} instalments of</div>
                  <div className="font-display text-6xl font-extrabold tabular tracking-tight text-ink">{taka(result.instalment)}</div>
                </div>
                <dl className="grid grid-cols-2 gap-x-8 gap-y-1 text-sm">
                  <dt className="text-ink-soft">Total payable</dt><dd className="text-right font-semibold tabular text-ink">{taka(result.totalPayable)}</dd>
                  <dt className="text-ink-soft">Service charge</dt><dd className="text-right font-semibold tabular text-brand-deep">{taka(result.totalServiceCharge)}</dd>
                </dl>
              </div>
              {result.compare && (
                <p className="mt-4 rounded-xl bg-sunk px-4 py-3 text-sm text-ink-soft">
                  Paid {result.compare.frequency} instead: {result.compare.numberOfInstalments} × <strong className="text-ink">{taka(result.compare.instalment)}</strong>, total {taka(result.compare.totalPayable)} ({result.compare.totalPayable < result.totalPayable ? taka(result.totalPayable - result.compare.totalPayable) + ' less' : taka(result.compare.totalPayable - result.totalPayable) + ' more'}).
                </p>
              )}
            </Card>
          )}
          {result && (
            <Card className="p-6">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold text-ink">Repayment schedule</h2>
                <Tabs label="Schedule view" value={view} onChange={setView} tabs={[{ value: 'chart', label: 'Chart' }, { value: 'table', label: 'Table' }]} />
              </div>
              {view === 'chart' ? (
                <div className="h-72">{chart && <Bar data={chart.data} options={chart.options} />}</div>
              ) : (
                <div className="max-h-96 overflow-auto rounded-xl border border-line">
                  <table className="w-full text-sm tabular">
                    <thead className="sticky top-0 bg-sunk text-left text-ink-soft"><tr><th className="px-3 py-2">#</th><th className="px-3 py-2 text-right">Instalment</th><th className="px-3 py-2 text-right">Principal</th><th className="px-3 py-2 text-right">Service charge</th><th className="px-3 py-2 text-right">Still owed</th></tr></thead>
                    <tbody>
                      {result.schedule.map((r) => (
                        <tr key={r.period} className="border-t border-line text-ink"><td className="px-3 py-2 text-ink-soft">{r.period}</td><td className="px-3 py-2 text-right font-semibold">{taka(r.instalment)}</td><td className="px-3 py-2 text-right">{taka(r.principal)}</td><td className="px-3 py-2 text-right text-brand-deep">{taka(r.serviceCharge)}</td><td className="px-3 py-2 text-right">{taka(r.balance)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
