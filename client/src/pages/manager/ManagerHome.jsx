// Manager's day at a glance: today's meetings, loans and applications waiting, complaints and SMS problems.
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarCheck2, ClipboardList, HandCoins, History, MessageSquareText, MessagesSquare, PiggyBank, ScrollText } from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { useApi } from '../../lib/useApi';
import { fmtMeeting, taka } from '../../lib/format';
import { Card, CountUp, ErrorBox, IconTile, Skeleton, StatusBadge } from '../../components/ui';

const todayIso = () => new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);

function Counter({ to, icon, tone, title, sub, value, alert }) {
  return (
    <Link to={to} className="group">
      <Card interactive className="flex h-full items-center gap-4 p-5">
        <IconTile icon={icon} tone={tone} />
        <div className="min-w-0 flex-1"><div className="font-semibold text-ink">{title}</div><div className="text-sm text-ink-soft">{sub}</div></div>
        <span className={'font-display text-4xl font-extrabold tabular ' + (alert ? 'text-bad' : 'text-ink')}>{value === undefined ? <ArrowRight className="size-6 text-ink-soft transition group-hover:translate-x-1" /> : value === null ? '·' : <CountUp value={value} />}</span>
      </Card>
    </Link>
  );
}

export default function ManagerHome() {
  const { user } = useAuth();
  const samities = useApi('/samities');
  const apps = useApi('/memberships?status=Pending');
  const complaints = useApi('/complaints');
  const loans = useApi('/loan-reviews?status=' + encodeURIComponent('Submitted,Under Review,Approved'));
  const savings = useApi('/savings/accounts');
  const sms = useApi('/sms/logs?status=failed');
  const today = todayIso();
  const meetingToday = (samities.data || []).filter((s) => s.lastMeeting === today);
  const lc = loans.data && loans.data.counts;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-violet-deep">{user.branch} branch</p>
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">{fmtMeeting(today)}</h1>
        </div>
        {savings.data && (
          <Link to="/manage/savings" className="lift rounded-[1.5rem] bg-mesh px-6 py-4 text-white shadow-[0_20px_40px_-20px_rgb(255_61_129/0.7)]">
            <div className="text-xs font-semibold uppercase tracking-[0.16em] text-white/80">Savings held in the branch</div>
            <div className="font-display text-3xl font-extrabold">৳<CountUp value={savings.data.totalBalance} /></div>
          </Link>
        )}
      </div>

      <div className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Counter to="/manage/loans" icon={ScrollText} tone="brand" title="Loans to review" sub="Submitted or under review" value={lc ? lc.Submitted + lc['Under Review'] : null} />
        <Counter to="/manage/loans" icon={HandCoins} tone="orange" title="Approved, not paid out" sub="Waiting for disbursement" value={lc ? lc.Approved : null} />
        <Counter to="/manage/applications" icon={ClipboardList} tone="violet" title="Membership applications" sub="Waiting for your decision" value={apps.data ? apps.data.applications.length : null} />
        <Counter to="/manage/complaints" icon={MessagesSquare} tone="teal" title="Open complaints" sub="Not answered yet" value={complaints.data ? complaints.data.counts.Open : null} />
        <Counter to="/manage/sms" icon={MessageSquareText} tone="ok" title="SMS not delivered" sub="Send them again" value={sms.data ? sms.data.counts.failed : null} alert={sms.data && sms.data.counts.failed > 0} />
        <Counter to="/manage/audit" icon={History} tone="violet" title="Audit log" sub="Every loan decision" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card className="p-6">
          <div className="flex items-center gap-2 font-display text-lg font-bold text-ink"><CalendarCheck2 className="size-5 text-brand" /> Meetings today</div>
          {samities.loading && <Skeleton rows={2} className="mt-4" />}
          <ErrorBox error={samities.error} onRetry={samities.reload} />
          {samities.data && !meetingToday.length && <p className="mt-3 text-ink-soft">No samity meets today. <Link to="/manage/samities" className="font-semibold text-brand-deep hover:underline">See the week</Link></p>}
          <ul className="mt-4 flex flex-col gap-3">
            {meetingToday.map((s) => (
              <li key={s.code} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-sunk px-4 py-3">
                <div><div className="font-semibold text-ink">{s.name}</div><div className="text-sm text-ink-soft">{s.area} · {s.memberCount} members</div></div>
                <Link to={'/manage/samities/' + s.code + '/sheet'} className="btn-gradient inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold text-white">Open collection sheet <ArrowRight className="size-4" /></Link>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="p-6">
          <div className="flex items-center gap-2 font-display text-lg font-bold text-ink"><PiggyBank className="size-5 text-violet" /> Loans needing you</div>
          {loans.loading && <Skeleton rows={2} className="mt-4" />}
          {loans.data && !loans.data.applications.length && <p className="mt-3 text-ink-soft">Nothing waiting. Nice.</p>}
          <ul className="mt-4 flex flex-col gap-2">
            {(loans.data ? loans.data.applications.slice(0, 5) : []).map((a) => (
              <li key={a.appCode}>
                <Link to={'/manage/loans/' + a.appCode} className="flex items-center gap-3 rounded-2xl px-3 py-2 transition hover:bg-violet-soft/60">
                  <div className="min-w-0 flex-1"><div className="truncate font-semibold text-ink">{a.member && a.member.name}</div><div className="text-xs text-ink-soft">{a.appCode} · {taka(a.amount)}</div></div>
                  <StatusBadge status={a.status} />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
