// Feature 4 (Member-4), staff side. Managers only ever see their own branch's manager complaints;
// staff-behaviour complaints and flagged entries live in the head-office inbox.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Inbox as InboxIcon, ReceiptText } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { useAuth } from '../../lib/auth';
import { CATEGORY_LABEL, timeAgo } from '../../lib/format';
import { Badge, Empty, ErrorBox, PageHeader, Select, Skeleton, StatusBadge, Tabs } from '../../components/ui';

export default function Inbox() {
  const { user } = useAuth();
  const [status, setStatus] = useState('Open');
  const [category, setCategory] = useState('');
  const { data, loading, error, reload } = useApi('/complaints?status=' + encodeURIComponent(status) + (category ? '&category=' + category : ''));
  const all = useApi('/complaints' + (category ? '?category=' + category : ''));
  const counts = (all.data && all.data.counts) || {};
  const isAdmin = user.role === 'admin';

  return (
    <div>
      <PageHeader
        title={isAdmin ? 'Head-office inbox' : 'Complaints'}
        bn="অভিযোগ"
        subtitle={isAdmin ? 'Staff-behaviour complaints and flagged entries come here, never to a branch.' : 'Questions and complaints from members of the ' + user.branch + ' branch.'}
      />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Tabs label="Status" value={status} onChange={setStatus} tabs={['Open', 'In Progress', 'Resolved'].map((s) => ({ value: s, label: s, count: counts[s] || 0 }))} />
        <Select aria-label="Category" className="ml-auto w-48" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {Object.entries(CATEGORY_LABEL).filter(([k]) => isAdmin || k !== 'staff').map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </div>
      {loading && <Skeleton rows={4} />}
      <ErrorBox error={error} onRetry={reload} />
      {data && !data.complaints.length && <Empty icon={InboxIcon} title={'Nothing ' + status.toLowerCase()}>When members write in, their complaints show up here.</Empty>}
      <div className="flex flex-col gap-3">
        {(data ? data.complaints : []).map((c) => (
          <Link key={c.ticketNo} to={'/complaints/' + c.ticketNo} className="flex flex-wrap items-start gap-4 rounded-2xl border border-line bg-card p-5 hover:border-brand/50">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-sunk text-ink-soft">{c.flaggedEntry ? <ReceiptText className="size-5 text-warn" /> : <Building2 className="size-5" />}</span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm tabular text-ink-soft">{c.ticketNo}</span>
                <Badge>{CATEGORY_LABEL[c.category]}</Badge>
                {c.flaggedEntry && <Badge tone="warn">Flagged {c.flaggedEntry}</Badge>}
                {isAdmin && <Badge>{c.branch}</Badge>}
              </div>
              <div className="mt-1 font-display text-lg font-bold text-ink">{c.subject}</div>
              <div className="text-sm text-ink-soft">{c.member ? c.member.name + ' (' + c.member.memberCode + ')' : ''} · {c.messageCount} message{c.messageCount === 1 ? '' : 's'} · updated {timeAgo(c.updatedAt)}</div>
            </div>
            <StatusBadge status={c.status} />
          </Link>
        ))}
      </div>
    </div>
  );
}
