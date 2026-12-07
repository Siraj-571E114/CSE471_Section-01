// Feature 01 (loan ladder + eligibility) and Feature 02 (applications), member side. Member-2.
import { Link } from 'react-router-dom';
import { ArrowRight, BadgeCheck, Check, FilePlus2, Lock, Rocket, Sparkles, X } from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { useApi } from '../../lib/useApi';
import { fmtDate, taka } from '../../lib/format';
import { Badge, Button, Card, CountUp, Empty, ErrorBox, PageHeader, ProgressRing, Skeleton, StatusBadge, Tilt, cx } from '../../components/ui';
import Ladder3D from '../../components/Ladder3D';
import LoanTracker from '../../components/LoanTracker';

export function EligibilityList({ rules }) {
  return (
    <ul className="stagger flex flex-col gap-2">
      {rules.map((r) => (
        <li key={r.rule} className={cx('flex items-start gap-3 rounded-2xl border px-3.5 py-2.5', r.passed ? 'border-ok/20 bg-ok-soft/50' : 'border-bad/25 bg-bad-soft/60')}>
          <span className={cx('mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-white shadow-md', r.passed ? 'bg-ok shadow-ok/30' : 'bg-bad shadow-bad/30')}>{r.passed ? <Check className="size-3.5" strokeWidth={3} /> : <X className="size-3.5" strokeWidth={3} />}</span>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-ink">{r.rule}</div>
            <div className="text-xs text-ink-soft">{r.detail}</div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function MyLoans() {
  const { member } = useAuth();
  const code = member && member.memberCode;
  const ladder = useApi(code ? '/members/' + code + '/ladder' : null, { skip: !code });
  const elig = useApi(code ? '/members/' + code + '/eligibility' : null, { skip: !code });
  const apps = useApi('/loan-applications');
  if (!code) return <Skeleton rows={4} />;

  const L = ladder.data;
  const E = elig.data;
  const list = apps.data ? apps.data.applications : [];
  const open = list.find((a) => ['Submitted', 'Under Review', 'Changes Requested', 'Approved'].includes(a.status));
  const tr = L && L.trackRecord;

  return (
    <div>
      <PageHeader eyebrow="Loan ladder" title="My loans" bn="আমার ঋণ" subtitle="Your limit grows each time you repay a loan on time. Check the rules before you apply." />
      {(ladder.loading || elig.loading) && <Skeleton rows={4} />}
      <ErrorBox error={ladder.error || elig.error} onRetry={() => { ladder.reload(); elig.reload(); }} />

      {L && E && (
        <div className="flex flex-col gap-6">
          {/* Hero: level, limit and the staircase */}
          <Card className="glow-border relative overflow-hidden rounded-[2rem] p-6 sm:p-8">
            <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 size-80 rounded-full bg-brand/20 blur-3xl" />
            <div className="relative grid items-center gap-6 lg:grid-cols-[1fr_1.15fr]">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full bg-violet-soft px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-violet-deep"><Sparkles className="size-3.5" /> Level {L.level} of {L.totalLevels}</span>
                <div className="mt-4 text-sm font-semibold text-ink-soft">You can borrow up to</div>
                <div className="font-display text-6xl font-extrabold leading-none tracking-tight sm:text-7xl"><span className="text-brand-gradient">৳<CountUp value={L.currentLimit} /></span></div>
                {L.limitedBySavings && <p className="mt-3 max-w-sm text-sm text-warn">Your ladder limit is {taka(L.ladderLimit)}, but loans are capped at 5× savings ({taka(L.savingsCap)}). Save more to unlock it.</p>}
                <div className="mt-6 flex flex-wrap gap-3">
                  {E.eligible && !open ? (
                    <Link to="/me/loans/new" className="btn-gradient inline-flex h-12 items-center gap-2 rounded-full px-7 font-semibold text-white"><FilePlus2 className="size-4" /> Apply for a loan</Link>
                  ) : (
                    <Button size="lg" disabled icon={Lock}>{open ? 'Application in progress' : 'Not eligible yet'}</Button>
                  )}
                  <Link to="/loans/calculator" className="btn-3d inline-flex h-12 items-center gap-2 rounded-full border border-line bg-card px-6 font-semibold text-ink">Calculator</Link>
                </div>
              </div>
              <Tilt max={8} glare={false} className="mx-auto w-full max-w-lg">
                <Ladder3D levels={L.levels} current={L.level} className="w-full drop-shadow-[0_30px_40px_rgb(139_92_246/0.35)]" />
              </Tilt>
            </div>
          </Card>

          {open && (
            <Card className="p-6">
              <div className="mb-5 flex flex-wrap items-center gap-3">
                <h2 className="font-display text-xl font-bold text-ink">Your application {open.appCode}</h2>
                <StatusBadge status={open.status} />
                <Link to={'/me/loans/' + open.appCode} className="ml-auto inline-flex items-center gap-1 text-sm font-semibold text-violet-deep hover:underline">Track it <ArrowRight className="size-4" /></Link>
              </div>
              <TrackerFor appCode={open.appCode} status={open.status} />
            </Card>
          )}

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="p-6 lg:col-span-1">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-ink">Eligibility</h2>
                <Badge tone={E.eligible ? 'ok' : 'bad'}>{E.passed}/{E.total} passed</Badge>
              </div>
              <EligibilityList rules={E.rules} />
              <p className="mt-3 text-xs text-ink-soft">When you apply, Kisti also checks the amount, the tenure and that the instalment is at most 40% of your monthly income.</p>
            </Card>

            {L.next ? (
              <Tilt max={7} className="rounded-[1.75rem]">
                <div className="bg-mesh relative h-full overflow-hidden rounded-[1.75rem] p-6 text-white shadow-[0_30px_60px_-24px_rgb(255_61_129/0.7)]">
                  <div aria-hidden="true" className="animate-spin-slow absolute -bottom-20 -right-20 size-56 rounded-full border-[16px] border-white/15" />
                  <Rocket className="size-8" />
                  <div className="mt-3 text-sm font-semibold uppercase tracking-[0.16em] text-white/80">Next: level {L.next.level}</div>
                  <div className="font-display text-4xl font-extrabold">Unlock {taka(L.next.limit)}</div>
                  <ul className="mt-4 space-y-2 text-sm">{L.next.requirements.map((r) => <li key={r} className="flex gap-2"><BadgeCheck className="mt-0.5 size-4 shrink-0" />{r}</li>)}</ul>
                </div>
              </Tilt>
            ) : (
              <Card className="grid place-items-center p-6 text-center"><Sparkles className="size-8 text-brand" /><div className="mt-2 font-display text-2xl font-bold text-ink">Top of the ladder!</div><p className="text-sm text-ink-soft">You have reached the highest level.</p></Card>
            )}

            <Card className="flex flex-col items-center p-6 text-center">
              <h2 className="self-start font-display text-lg font-bold text-ink">Track record</h2>
              <ProgressRing value={tr.instalmentsPaid ? tr.instalmentsOnTime / tr.instalmentsPaid : 0} size={150} stroke={14} className="mt-3">
                <div>
                  <div className="font-display text-3xl font-extrabold text-ink"><CountUp value={tr.instalmentsOnTime} />/{tr.instalmentsPaid}</div>
                  <div className="text-xs text-ink-soft">on time</div>
                </div>
              </ProgressRing>
              <p className="mt-3 text-sm text-ink-soft">{tr.loansCompletedCleanly} loan{tr.loansCompletedCleanly === 1 ? '' : 's'} repaid fully on time</p>
            </Card>
          </div>

          <div>
            <h2 className="mb-3 font-display text-2xl font-bold text-ink">My applications</h2>
            {apps.loading && <Skeleton rows={2} />}
            <ErrorBox error={apps.error} onRetry={apps.reload} />
            {apps.data && !list.length && <Empty icon={FilePlus2} title="No applications yet">When you apply for a loan you can follow every step here.</Empty>}
            <div className="stagger grid gap-3 md:grid-cols-2">
              {list.map((a) => (
                <Link key={a.appCode} to={'/me/loans/' + a.appCode}>
                  <Card interactive className="flex items-center gap-4 p-5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2"><span className="font-mono text-sm text-ink-soft">{a.appCode}</span><StatusBadge status={a.status} /></div>
                      <div className="mt-1 font-display text-2xl font-extrabold text-ink">{taka(a.amount)}</div>
                      <div className="truncate text-sm text-ink-soft">{a.purpose || a.productCode} · {a.tenureMonths} months · applied {fmtDate(a.createdAt)}</div>
                    </div>
                    <ArrowRight className="size-5 text-ink-soft" />
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TrackerFor({ appCode, status }) {
  const t = useApi('/loan-applications/' + appCode + '/tracking');
  return <LoanTracker status={status} history={t.data ? t.data.history : []} />;
}
