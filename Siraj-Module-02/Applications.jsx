// Feature 1 (Member-1), staff side: the membership application queue.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Inbox, Search } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { groupNid, timeAgo } from '../../lib/format';
import { Empty, ErrorBox, Input, PageHeader, Skeleton, StatusBadge, Tabs } from '../../components/ui';

export default function Applications({ base = '/manage/applications' }) {
  const [status, setStatus] = useState('Pending');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => { const t = setTimeout(() => setQuery(q.trim()), 300); return () => clearTimeout(t); }, [q]);
  const { data, loading, error, reload } = useApi('/memberships?status=' + status + (query ? '&q=' + encodeURIComponent(query) : ''));
  const counts = (data && data.counts) || {};

  return (
    <div>
      <PageHeader title="Membership applications" bn="সদস্যপদের আবেদন" />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Tabs label="Status" value={status} onChange={setStatus} tabs={['Pending', 'Approved', 'Rejected'].map((s) => ({ value: s, label: s, count: counts[s] || 0 }))} />
        <div className="relative ml-auto w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft" />
          <Input aria-label="Search by name, NID, phone or number" placeholder="Name, NID, phone or MA-…" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      {loading && <Skeleton rows={4} />}
      <ErrorBox error={error} onRetry={reload} />
      {data && !data.applications.length && <Empty icon={Inbox} title={query ? 'Nothing matches' : 'No ' + status.toLowerCase() + ' applications'}>{status === 'Pending' && !query ? 'New applications from your branch appear here.' : null}</Empty>}
      <div className="grid gap-3 sm:grid-cols-2">
        {(data ? data.applications : []).map((a) => (
          <Link key={a.appNo} to={base + '/' + a.appNo} className="flex gap-4 rounded-2xl border border-line bg-card p-4 hover:border-brand/50">
            <img src={a.photos && a.photos.self ? a.photos.self.url : ''} alt="" className="size-16 shrink-0 rounded-xl bg-sunk object-cover" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2"><span className="truncate font-display text-lg font-bold text-ink">{a.fullName}</span><span className="ml-auto"><StatusBadge status={a.status} /></span></div>
              <div className="font-mono text-sm tabular text-ink-soft">{groupNid(a.nid)}</div>
              <div className="text-sm text-ink-soft">{a.appNo} · {a.occupation} · {a.branch} · {timeAgo(a.createdAt)}</div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
