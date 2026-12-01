// Feature 2 (Member-2): browse active loan products.
import { Link } from 'react-router-dom';
import { ArrowRight, Package } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { taka } from '../../lib/format';
import { Badge, Empty, ErrorBox, PageHeader, Skeleton } from '../../components/ui';

export default function Loans() {
  const { data, loading, error, reload } = useApi('/loan-products');
  return (
    <div>
      <PageHeader title="Loan products" bn="ঋণের ধরন" subtitle="Service charge is shown as a yearly rate on a declining balance, the way the 24% MRA cap is measured." actions={<Link to="/loans/calculator" className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white">Open calculator <ArrowRight className="size-4" /></Link>} />
      {loading && <Skeleton rows={3} />}
      <ErrorBox error={error} onRetry={reload} />
      {data && !data.length && <Empty icon={Package} title="No loan products yet">Head office has not published any products.</Empty>}
      <div className="grid gap-4 md:grid-cols-2">
        {(data || []).map((p) => (
          <article key={p.code} className="flex flex-col rounded-2xl border border-line bg-card p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-bold text-ink">{p.name}</h2>
                <p className="text-sm text-ink-soft">{p.description}</p>
              </div>
              <Badge tone="brand">{p.frequency === 'weekly' ? 'Weekly' : 'Monthly'}</Badge>
            </div>
            <div className="mt-5 flex items-end gap-2">
              <span className="font-display text-5xl font-extrabold tabular text-ink">{p.annualRate}%</span>
              <span className="pb-2 text-sm text-ink-soft">a year, declining balance</span>
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4 text-sm">
              <div><dt className="text-ink-soft">Amount</dt><dd className="font-semibold tabular text-ink">{taka(p.minAmount)} – {taka(p.maxAmount)}</dd></div>
              <div><dt className="text-ink-soft">Tenure</dt><dd className="font-semibold text-ink">{p.tenures.join(', ')} months</dd></div>
            </dl>
            <Link to={'/loans/calculator?product=' + p.code} className="mt-5 inline-flex items-center gap-1 self-start text-sm font-semibold text-brand-deep hover:underline">Calculate instalments <ArrowRight className="size-4" /></Link>
          </article>
        ))}
      </div>
    </div>
  );
}
