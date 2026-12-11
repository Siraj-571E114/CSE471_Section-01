// AI priority queue (Module 3, faculty suggestion). Every loan application, membership application and
// savings withdrawal waiting for this manager, in one list sorted by priority, with a suggested decision
// and the reasons. Gemini writes the day's plan and a short brief per item when it is set up.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BrainCircuit, Clock, Inbox, RefreshCw, Sparkles } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { taka } from '../../lib/format';
import { Badge, Button, Card, Empty, ErrorBox, PageHeader, Skeleton, Tabs, cx } from '../../components/ui';
import { BAND_TONE, BriefButton, PriorityDial, REC_TONE, ReasonList } from '../../components/Triage';

const KIND_LABEL = { loan: 'Loan', membership: 'Membership', withdrawal: 'Withdrawal' };
const KIND_TONE = { loan: 'brand', membership: 'teal', withdrawal: 'violet' };

export default function AiQueue() {
  const [kind, setKind] = useState('all');
  const q = useApi('/triage/queue?plan=true&kind=' + kind);
  const d = q.data;
  const counts = d ? d.counts : {};

  return (
    <div>
      <PageHeader eyebrow="AI assistant" title="Priority queue" bn="অগ্রাধিকার তালিকা"
        subtitle="Everything waiting for you, sorted by what needs you first. The AI suggests; you decide."
        actions={<Button variant="secondary" icon={RefreshCw} onClick={q.reload} loading={q.loading}>Refresh</Button>} />

      {d && (
        <div className="mb-6 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <div className="bg-mesh relative overflow-hidden rounded-[1.75rem] p-6 text-white shadow-[0_30px_60px_-24px_rgb(139_92_246/0.7)]">
            <div aria-hidden="true" className="animate-spin-slow absolute -bottom-16 -right-16 size-48 rounded-full border-[14px] border-white/15" />
            <div className="relative flex items-center gap-2 text-sm font-bold uppercase tracking-[0.16em] text-white/85"><BrainCircuit className="size-5" /> {d.plan && d.plan.source === 'gemini' ? "Today's plan (Gemini)" : "Today's plan"}</div>
            <p className="relative mt-3 text-lg font-semibold leading-snug">{d.plan ? d.plan.text : 'Nothing is waiting.'}</p>
            {!d.ai && <p className="relative mt-3 text-xs text-white/75">Priorities come from the Kisti rules and the risk model. Add a Gemini key to also get AI-written plans and briefs.</p>}
          </div>
          <Card className="grid grid-cols-2 gap-3 p-5">
            {['Urgent', 'High', 'Normal', 'Low'].map((b) => (
              <div key={b} className="rounded-2xl bg-sunk/70 p-3">
                <Badge tone={BAND_TONE[b]}>{b}</Badge>
                <div className="mt-1 font-display text-3xl font-extrabold tabular text-ink">{counts[b] || 0}</div>
              </div>
            ))}
          </Card>
        </div>
      )}

      <Tabs label="Show" value={kind} onChange={setKind} tabs={[
        { value: 'all', label: 'All', count: counts.all },
        { value: 'loan', label: 'Loans', count: counts.loan },
        { value: 'membership', label: 'New members', count: counts.membership },
        { value: 'withdrawal', label: 'Withdrawals', count: counts.withdrawal }
      ]} />

      <div className="mt-5">
        {q.loading && !d && <Skeleton rows={5} />}
        <ErrorBox error={q.error} onRetry={q.reload} />
        {d && !d.items.length && <Empty icon={Inbox} title="Nothing waiting">New applications and requests will appear here, highest priority first.</Empty>}
        <ol className="stagger flex flex-col gap-3">
          {d && d.items.map((it) => (
            <li key={it.kind + it.code}>
              <Card className={cx('flex flex-col gap-4 p-5 sm:flex-row sm:items-start', it.band === 'Urgent' && 'ring-2 ring-bad/40')}>
                <div className="flex items-center gap-3 sm:flex-col sm:items-center">
                  <span className="font-display text-sm font-bold text-ink-soft">#{it.rank}</span>
                  <PriorityDial value={it.priority} band={it.band} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={KIND_TONE[it.kind]}>{KIND_LABEL[it.kind]}</Badge>
                    <Badge tone={BAND_TONE[it.band]}>{it.band}</Badge>
                    <Badge tone={REC_TONE[it.tone]}>{it.recommendation}</Badge>
                    {it.riskLevel && <Badge tone={it.riskLevel === 'High' ? 'bad' : it.riskLevel === 'Medium' ? 'warn' : 'ok'}>{it.riskLevel} risk</Badge>}
                    <span className="inline-flex items-center gap-1 text-xs text-ink-soft"><Clock className="size-3.5" />{it.waitingDays ? it.waitingDays + ' d waiting' : 'today'}</span>
                  </div>
                  <div className="mt-2 font-display text-xl font-bold text-ink">{it.title}{it.amount ? <span className="ml-2 text-brand-gradient">{taka(it.amount)}</span> : null}</div>
                  <div className="truncate text-sm text-ink-soft">{it.subtitle}</div>
                  <ReasonList reasons={it.reasons} max={3} className="mt-3" />
                  <BriefButton kind={it.kind} code={it.code} initial={it.brief} className="mt-3" />
                </div>
                <Link to={it.link} className="btn-gradient inline-flex h-11 shrink-0 items-center gap-2 self-start rounded-full px-5 text-sm font-semibold text-white">Open <ArrowRight className="size-4" /></Link>
              </Card>
            </li>
          ))}
        </ol>
        {d && d.items.length > 0 && <p className="mt-4 flex items-center gap-1.5 text-xs text-ink-soft"><Sparkles className="size-3.5" /> Priority = waiting time + how ready the request is to decide + urgency in the purpose + repayment risk + AI document checks.</p>}
      </div>
    </div>
  );
}
