// Manager's day at a glance: today's meetings, applications waiting, complaints waiting.
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarCheck2, ClipboardList, MessagesSquare } from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { useApi } from '../../lib/useApi';
import { fmtMeeting } from '../../lib/format';
import { Card, ErrorBox, Skeleton } from '../../components/ui';

const todayIso = () => new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);

export default function ManagerHome() {
  const { user } = useAuth();
  const samities = useApi('/samities');
  const apps = useApi('/memberships?status=Pending');
  const complaints = useApi('/complaints');
  const today = todayIso();
  const meetingToday = (samities.data || []).filter((s) => s.lastMeeting === today);
  const waiting = complaints.data ? complaints.data.counts.Open : null;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-brand-deep">{user.branch} branch</p>
        <h1 className="font-display text-4xl font-extrabold tracking-tight text-ink">{fmtMeeting(today)}</h1>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card className="p-6">
          <div className="flex items-center gap-2 font-display text-lg font-bold text-ink"><CalendarCheck2 className="size-5 text-brand-deep" /> Meetings today</div>
          {samities.loading && <Skeleton rows={2} className="mt-4" />}
          <ErrorBox error={samities.error} onRetry={samities.reload} />
          {samities.data && !meetingToday.length && <p className="mt-3 text-ink-soft">No samity meets today. <Link to="/manage/samities" className="font-semibold text-brand-deep hover:underline">See the week</Link></p>}
          <ul className="mt-4 flex flex-col gap-3">
            {meetingToday.map((s) => (
              <li key={s.code} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-sunk px-4 py-3">
                <div><div className="font-semibold text-ink">{s.name}</div><div className="text-sm text-ink-soft">{s.area} · {s.memberCount} members</div></div>
                <Link to={'/manage/samities/' + s.code + '/sheet'} className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white">Open collection sheet <ArrowRight className="size-4" /></Link>
              </li>
            ))}
          </ul>
        </Card>
        <div className="flex flex-col gap-4">
          <Link to="/manage/applications" className="group flex items-center gap-4 rounded-2xl border border-line bg-card p-5 hover:border-brand/50">
            <ClipboardList className="size-6 text-brand-deep" />
            <div className="flex-1"><div className="font-semibold text-ink">Membership applications</div><div className="text-sm text-ink-soft">waiting for your decision</div></div>
            <span className="font-display text-3xl font-extrabold tabular text-ink">{apps.data ? apps.data.applications.length : '·'}</span>
          </Link>
          <Link to="/manage/complaints" className="group flex items-center gap-4 rounded-2xl border border-line bg-card p-5 hover:border-brand/50">
            <MessagesSquare className="size-6 text-brand-deep" />
            <div className="flex-1"><div className="font-semibold text-ink">Open complaints</div><div className="text-sm text-ink-soft">not answered yet</div></div>
            <span className="font-display text-3xl font-extrabold tabular text-ink">{waiting ?? '·'}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
