// Feature 2 (Member-2), head office: all loan products, including deactivated ones.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, Plus, Power } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { api } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { taka, fmtDate } from '../../lib/format';
import { Badge, Button, Card, Empty, ErrorBox, PageHeader, Skeleton, cx } from '../../components/ui';
import { CapGauge } from './ProductEditor';

export default function Products() {
  const { data, loading, error, reload } = useApi('/loan-products?all=true');
  const toast = useToast();
  const [busy, setBusy] = useState('');
  const toggle = async (p) => {
    setBusy(p.code);
    try { const r = await api('/loan-products/' + p.code + '/status', { method: 'PATCH', body: { active: !p.active } }); toast(r.message); reload(); }
    catch (e) { toast(e.message, 'bad'); } finally { setBusy(''); }
  };
  return (
    <div>
      <PageHeader title="Loan products" bn="ঋণ পণ্য" subtitle="Rates are checked against the 24% yearly cap on a declining balance before a product can be saved." actions={<Link to="/admin/products/new" className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white"><Plus className="size-4" /> New product</Link>} />
      {loading && <Skeleton rows={4} />}
      <ErrorBox error={error} onRetry={reload} />
      {data && !data.length && <Empty icon={Package} title="No products yet" />}
      <div className="flex flex-col gap-3">
        {(data || []).map((p) => (
          <Card key={p.code} className={cx('grid items-center gap-5 p-5 md:grid-cols-[1.3fr_1fr_auto]', !p.active && 'opacity-60')}>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Link to={'/admin/products/' + p.code} className="font-display text-xl font-bold text-ink hover:underline">{p.name}</Link>
                <Badge>{p.code}</Badge>
                <Badge tone="brand">{p.frequency}</Badge>
                {!p.active && <Badge tone="bad">Inactive</Badge>}
              </div>
              <div className="mt-1 text-sm text-ink-soft">{taka(p.minAmount)} – {taka(p.maxAmount)} · {p.tenures.join(', ')} months · {p.rateInput && p.rateInput.type === 'flat' ? p.rateInput.value + '% flat entered' : 'declining rate entered'} · updated {fmtDate(p.updatedAt)}</div>
            </div>
            <CapGauge value={p.annualRate} compact />
            <div className="flex gap-2">
              <Link to={'/admin/products/' + p.code} className="inline-flex h-9 items-center rounded-xl border border-line px-3 text-sm font-semibold text-ink hover:bg-sunk">Edit</Link>
              <Button size="sm" variant={p.active ? 'ghost' : 'secondary'} icon={Power} loading={busy === p.code} onClick={() => toggle(p)}>{p.active ? 'Deactivate' : 'Activate'}</Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
