import { Link } from 'react-router-dom';
import { ArrowRight, Bot, CalendarDays, Calculator, FileText, MessageSquareText, MessageSquareWarning, ReceiptText, Sparkles, TrendingUp, Users, Wallet } from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { useApi } from '../../lib/useApi';
import { fmtMeeting, taka } from '../../lib/format';
import { Card, CountUp, Empty, ErrorBox, IconTile, Skeleton, StatusBadge } from '../../components/ui';
import SavingsCard from '../../components/SavingsCard';
import LoanTracker from '../../components/LoanTracker';

// Feature 3 (Member-3, Module 1), member side: "My samity" with meeting day and manager.
function MySamity() {
  const { data, loading, error, reload } = useApi('/samities/mine');
  if (loading) return <Skeleton rows={1} />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <Empty icon={Users} title="Not in a samity yet">Your branch manager will add you to a group that meets near you.</Empty>;
  return (
    <Card className="overflow-hidden">
      <div className="bg-mesh-night flex items-center gap-4 px-6 py-5 text-white">
        <span className="grid size-12 place-items-center rounded-2xl bg-white/15 backdrop-blur"><CalendarDays className="size-6" /></span>
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-white/70">Next meeting</div>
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
  const code = member && member.memberCode;
  const savings = useApi('/savings/mine');
  const ladder = useApi(code ? '/members/' + code + '/ladder' : null, { skip: !code });
  const apps = useApi('/loan-applications');
  const sms = useApi('/sms/mine');
  const open = apps.data && apps.data.applications.find((a) => ['Submitted', 'Under Review', 'Changes Requested', 'Approved'].includes(a.status));
  const track = useApi(open ? '/loan-applications/' + open.appCode + '/tracking' : null, { skip: !open });
  const lastSms = sms.data && sms.data.messages[0];

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="font-bn text-lg text-brand-deep">আসসালামু আলাইকুম,</p>
          <h1 className="font-display text-5xl font-extrabold tracking-tight text-ink">{user.name.split(' ')[0]}</h1>
          {member && <p className="mt-1 text-ink-soft">Member {member.memberCode} · {member.branch} branch</p>}
        </div>
      </div>

      <div className="grid items-stretch gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Link to="/me/savings" aria-label="Open my savings" className="block">
          {savings.data
            ? <SavingsCard accountNo={savings.data.account.accountNo} name={user.name} balance={savings.data.balance} openedAt={savings.data.account.openedAt} samity={savings.data.member.samity} className="max-w-none" />
            : <div className="aspect-[1.62] animate-pulse rounded-[1.9rem] bg-sunk" />}
        </Link>
        <Card className="glow-border flex flex-col p-6">
          <div className="flex items-center gap-3"><IconTile icon={TrendingUp} /><div><div className="text-xs font-bold uppercase tracking-[0.16em] text-violet-deep">{ladder.data ? 'Level ' + ladder.data.level + ' of ' + ladder.data.totalLevels : 'Loan ladder'}</div><div className="text-sm text-ink-soft">You can borrow up to</div></div></div>
          <div className="mt-2 font-display text-5xl font-extrabold tracking-tight"><span className="text-brand-gradient">৳{ladder.data ? <CountUp value={ladder.data.currentLimit} /> : '—'}</span></div>
          {open ? (
            <div className="mt-5">
              <div className="mb-4 flex items-center gap-2 text-sm"><span className="font-semibold text-ink">{open.appCode}</span><StatusBadge status={open.status} /><span className="ml-auto font-display font-bold text-ink">{taka(open.amount)}</span></div>
              <LoanTracker status={open.status} history={track.data ? track.data.history : []} compact />
            </div>
          ) : (
            <p className="mt-3 text-ink-soft">{ladder.data && ladder.data.next ? 'Repay on time to unlock ' + taka(ladder.data.next.limit) + ' next.' : 'Check your eligibility before you apply.'}</p>
          )}
          <Link to={open ? '/me/loans/' + open.appCode : '/me/loans'} className="mt-auto inline-flex items-center gap-1 pt-5 text-sm font-semibold text-violet-deep hover:underline">{open ? 'Track my application' : 'My loans and eligibility'} <ArrowRight className="size-4" /></Link>
        </Card>
      </div>

      {lastSms && (
        <Link to="/me/messages" className="lift flex items-center gap-4 rounded-[1.5rem] border border-line bg-card/80 p-4 backdrop-blur">
          <IconTile icon={MessageSquareText} tone="violet" />
          <div className="min-w-0 flex-1"><div className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Latest SMS · {lastSms.eventLabel}</div><p className="truncate text-sm text-ink">{lastSms.text}</p></div>
          <ArrowRight className="size-4 text-ink-soft" />
        </Link>
      )}

      <MySamity />

      <div className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { to: '/me/repay', icon: Wallet, tone: 'brand', title: 'Pay an instalment', text: 'See what is due and pay online with bKash, Nagad or a card.' },
          { to: '/me/loans', icon: Sparkles, tone: 'violet', title: 'Apply for a loan', text: 'Check the rules, then apply in four steps. Stop any time; it is saved.' },
          { to: '/me/statements', icon: FileText, tone: 'teal', title: 'Statements', text: 'Any month as a PDF, or by email.' },
          { to: '/help', icon: Bot, tone: 'orange', title: 'Ask for help', text: 'Questions in Bangla or English, answered at once.' },
          { to: '/me/transactions', icon: ReceiptText, tone: 'violet', title: 'Transactions', text: 'Every deposit and instalment with its receipt. Flag anything wrong.' },
          { to: '/me/complaints', icon: MessageSquareWarning, tone: 'orange', title: 'Complaints', text: 'Ask a question or report a problem, and follow the replies.' },
          { to: '/me/savings', icon: Wallet, tone: 'teal', title: 'Withdraw savings', text: 'Ask for money from your savings, with a reason.' },
          { to: '/loans/calculator', icon: Calculator, tone: 'brand', title: 'Loan calculator', text: 'See your instalment before you apply.' }
        ].map((c) => (
          <Link key={c.title} to={c.to} className="group">
            <Card interactive className="h-full p-5">
              <IconTile icon={c.icon} tone={c.tone} />
              <div className="mt-3 font-display text-lg font-bold text-ink">{c.title}</div>
              <p className="text-sm text-ink-soft">{c.text}</p>
              <ArrowRight className="mt-3 size-4 text-ink-soft transition group-hover:translate-x-1 group-hover:text-brand-deep" />
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
