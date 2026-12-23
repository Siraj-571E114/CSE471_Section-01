// Feature 3 (Member-3): the branch's loan applications, waiting ones first.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, History, Inbox, Paperclip, Search } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { initials, taka, timeAgo } from '../../lib/format';
import { Card, Empty, ErrorBox, Input, PageHeader, Skeleton, StatusBadge, Tabs } from '../../components/ui';

const FILTERS = [
  { value: 'Submitted,Under Review', label: 'Waiting', key: 'waiting' },
  { value: 'Approved', label: 'To disburse' },
  { value: 'Changes Requested', label: 'Changes asked' },
  { value: 'Disbursed', label: 'Disbursed' },
  { value: 'Rejected', label: 'Rejected' },
  { value: '', label: 'All' }
];

export default function LoanQueue({ base = '/manage/loans' }) {
  const [status, setStatus] = useState(FILTERS[0].value);
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => { const t = setTimeout(() => setQuery(q.trim()), 300); return () => clearTimeout(t); }, [q]);
  const { data, loading, error, reload } = useApi('/loan-reviews?status=' + encodeURIComponent(status) + (query ? '&q=' + encodeURIComponent(query) : ''));
  const c = data ? data.counts : null;
  const count = (f) => (!c ? undefined : f.key === 'waiting' ? c.Submitted + c['Under Review'] : f.value ? f.value.split(',').reduce((s, x) => s + (c[x] || 0), 0) : Object.values(c).reduce((a, b) => a + b, 0));

  return (
    <div>
      <PageHeader eyebrow="Loan review" title="Loan applications" bn="ঋণের আবেদন" subtitle="Open one to see the member's savings, past loans and eligibility on a single screen."
        actions={<Link to={base.replace('loans', 'audit')} className="btn-3d inline-flex h-11 items-center gap-2 rounded-full border border-line bg-card px-5 text-sm font-semibold text-ink"><History className="size-4" /> Audit log</Link>} />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Tabs label="Status" value={status} onChange={setStatus} tabs={FILTERS.map((f) => ({ value: f.value, label: f.label, count: count(f) }))} />
        <div className="relative ml-auto w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft" />
          <Input aria-label="Search by member or application number" placeholder="Member name, M-… or KST-A-…" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      {loading && <Skeleton rows={4} />}
      <ErrorBox error={error} onRetry={reload} />
      {data && !data.applications.length && <Empty icon={Inbox} title={query ? 'Nothing matches' : 'Nothing here'}>{status.startsWith('Submitted') && !query ? 'New loan applications from your branch appear here.' : null}</Empty>}
      <div className="stagger grid gap-3 md:grid-cols-2">
        {(data ? data.applications : []).map((a) => (
          <Link key={a.appCode} to={base + '/' + a.appCode}>
            <Card interactive className="flex h-full gap-4 p-5">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-gradient font-display font-bold text-white shadow-lg shadow-brand/30">{initials(a.member && a.member.name)}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-start gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-display text-lg font-bold text-ink">{a.member ? a.member.name : '—'}</div>
                    <div className="text-sm text-ink-soft">{a.member && a.member.memberCode} · {a.appCode}{a.member && a.member.samity ? ' · ' + a.member.samity : ''}</div>
                  </div>
                  <span className="ml-auto"><StatusBadge status={a.status} /></span>
                </div>
                <div className="mt-2 flex flex-wrap items-baseline gap-x-3">
                  <span className="font-display text-2xl font-extrabold text-ink">{taka(a.amount)}</span>
                  <span className="text-sm text-ink-soft">{a.productCode} · {a.tenureMonths} mo · {taka(a.monthlyInstalment)}/mo</span>
                </div>
                <div className="mt-1 flex items-center gap-3 text-xs text-ink-soft">
                  <span className="truncate">{a.purpose}</span>
                  {a.documents > 0 && <span className="inline-flex shrink-0 items-center gap-1"><Paperclip className="size-3" />{a.documents}</span>}
                  <span className="ml-auto shrink-0">{timeAgo(a.updatedAt)}</span>
                  <ArrowRight className="size-4 shrink-0" />
                </div>
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
