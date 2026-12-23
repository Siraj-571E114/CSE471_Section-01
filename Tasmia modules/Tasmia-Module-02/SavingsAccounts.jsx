// Feature 1 (Member-1), staff side: every member's savings account in the branch (admin: all branches).
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, PiggyBank, Search } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { initials, taka, timeAgo } from '../../lib/format';
import { Card, CountUp, Empty, ErrorBox, Input, PageHeader, Skeleton } from '../../components/ui';

export default function SavingsAccounts({ base = '/manage/savings' }) {
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => { const t = setTimeout(() => setQuery(q.trim()), 300); return () => clearTimeout(t); }, [q]);
  const { data, loading, error, reload } = useApi('/savings/accounts' + (query ? '?q=' + encodeURIComponent(query) : ''));
  const max = data ? Math.max(1, ...data.accounts.map((a) => a.balance)) : 1;

  return (
    <div>
      <PageHeader eyebrow="Savings accounts" title="Members' savings" bn="সদস্যদের সঞ্চয়" subtitle="Open an account to see the passbook or record a deposit made at the branch. Meeting deposits come in through the collection sheet." />
      {data && (
        <div className="bg-mesh relative mb-6 overflow-hidden rounded-[1.75rem] p-6 text-white shadow-[0_30px_60px_-24px_rgb(139_92_246/0.6)] sm:p-8">
          <div aria-hidden="true" className="animate-spin-slow absolute -right-16 -top-20 size-64 rounded-full border-[18px] border-white/15" />
          <div className="relative flex flex-wrap items-end gap-8">
            <div><div className="text-sm font-semibold uppercase tracking-[0.16em] text-white/80">Total savings held</div><div className="font-display text-5xl font-extrabold tracking-tight sm:text-6xl">৳<CountUp value={data.totalBalance} /></div></div>
            <div><div className="text-sm text-white/80">Accounts</div><div className="font-display text-3xl font-bold"><CountUp value={data.count} /></div></div>
            <div><div className="text-sm text-white/80">Average</div><div className="font-display text-3xl font-bold">{taka(data.count ? data.totalBalance / data.count : 0)}</div></div>
          </div>
        </div>
      )}
      <div className="relative mb-5 w-full sm:w-80">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft" />
        <Input aria-label="Search members" placeholder="Name, M-…, phone or samity" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {loading && <Skeleton rows={5} />}
      <ErrorBox error={error} onRetry={reload} />
      {data && !data.accounts.length && <Empty icon={PiggyBank} title="No accounts found" />}
      <div className="stagger grid gap-3 md:grid-cols-2">
        {(data ? data.accounts : []).map((a) => (
          <Link key={a.memberCode} to={base + '/' + a.memberCode}>
            <Card interactive className="flex items-center gap-4 p-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-violet to-brand font-display font-bold text-white shadow-lg shadow-violet/30">{initials(a.name)}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2"><span className="truncate font-display text-lg font-bold text-ink">{a.name}</span><span className="text-xs text-ink-soft">{a.memberCode}</span></div>
                <div className="text-xs text-ink-soft">{a.accountNo} · {a.samity ? a.samity + ' samity' : 'No samity'}{a.branch ? ' · ' + a.branch : ''}</div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sunk"><div className="animate-bar h-full rounded-full bg-brand-gradient" style={{ width: (a.balance / max) * 100 + '%' }} /></div>
              </div>
              <div className="text-right">
                <div className="font-display text-xl font-extrabold tabular text-ink">{taka(a.balance)}</div>
                <div className="text-xs text-ink-soft">{a.lastDepositAt ? 'last ' + timeAgo(a.lastDepositAt) : 'no deposits'}</div>
              </div>
              <ArrowRight className="size-4 shrink-0 text-ink-soft" />
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
