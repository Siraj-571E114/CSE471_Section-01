import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, Calculator, MessageSquareWarning, ReceiptText, Users } from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { useApi } from '../../lib/useApi';
import { fmtMeeting, taka } from '../../lib/format';
import { Card, Empty, ErrorBox, Skeleton } from '../../components/ui';

// Feature 3 (Member-3), member side: "My samity" with meeting day and manager.
function MySamity() {
  const { data, loading, error, reload } = useApi('/samities/mine');
  if (loading) return <Skeleton rows={1} />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <Empty icon={Users} title="Not in a samity yet">Your branch manager will add you to a group that meets near you.</Empty>;
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-4 bg-ink px-6 py-5 text-paper">
        <CalendarDays className="size-8 shrink-0 text-brand" />
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.14em] opacity-70">Next meeting</div>
          <div className="font-display text-2xl font-bold">{fmtMeeting(data.nextMeeting)}</div>
        </div>
      </div>
      <dl className="grid gap-4 p-6 sm:grid-cols-3">
        <div><dt className="text-sm text-ink-soft">Samity</dt><dd className="font-display text-xl font-bold text-ink">{data.name}</dd><dd className="text-sm text-ink-soft">{data.area}</dd></div>
        <div><dt className="text-sm text-ink-soft">Meets every</dt><dd className="font-display text-xl font-bold text-ink">{data.meetingDay}</dd><dd className="text-sm text-ink-soft">{data.memberCount} members</dd></div>
        <div><dt className="text-sm text-ink-soft">Your manager</dt><dd className="font-display text-xl font-bold text-ink">{data.manager ? data.manager.name : '—'}</dd>{data.manager && <dd><a href={'tel:' + data.manager.phone} className="text-sm font-semibold text-brand-deep hover:underline">{data.manager.phone}</a></dd>}</div>
      </dl>
    </Card>
  );
}

export default function MemberHome() {
  const { user, member } = useAuth();
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="font-bn text-lg text-ink-soft">আসসালামু আলাইকুম,</p>
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-ink">{user.name.split(' ')[0]}</h1>
          {member && <p className="mt-1 text-ink-soft">Member {member.memberCode} · {member.branch} branch</p>}
        </div>
        {member && (
          <div className="text-right">
            <div className="text-sm font-semibold text-ink-soft">Savings balance</div>
            <div className="font-display text-5xl font-extrabold tabular tracking-tight text-ink">{taka(member.savingsBalance)}</div>
          </div>
        )}
      </div>
      <MySamity />
      <div className="grid gap-4 md:grid-cols-3">
        {[
          { to: '/me/transactions', icon: ReceiptText, title: 'Transactions', text: 'Every deposit and instalment with its receipt number. Flag anything wrong.' },
          { to: '/me/complaints', icon: MessageSquareWarning, title: 'Complaints', text: 'Ask a question or report a problem, and follow the replies.' },
          { to: '/loans/calculator', icon: Calculator, title: 'Loan calculator', text: 'See your instalment before you apply.' }
        ].map((c) => (
          <Link key={c.to} to={c.to} className="group rounded-2xl border border-line bg-card p-5 hover:border-brand/50">
            <c.icon className="size-5 text-brand-deep" />
            <div className="mt-3 font-display text-lg font-bold text-ink">{c.title}</div>
            <p className="text-sm text-ink-soft">{c.text}</p>
            <ArrowRight className="mt-3 size-4 text-ink-soft transition group-hover:translate-x-1 group-hover:text-brand-deep" />
          </Link>
        ))}
      </div>
    </div>
  );
}
