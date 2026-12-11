// AI triage (Module 3, faculty suggestion): priority, suggested decision and the reasons, plus an AI brief.
// The suggestion never decides: the manager still opens the item and decides with a reason.
import { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Info, Sparkles, Wand2 } from 'lucide-react';
import { api } from '../lib/api';
import { Badge, Button, cx } from './ui';

export const BAND_TONE = { Urgent: 'bad', High: 'orange', Normal: 'sky', Low: 'neutral' };
export const REC_TONE = { ok: 'ok', warn: 'warn', bad: 'bad', brand: 'brand', neutral: 'neutral' };

export function PriorityDial({ value, band, size = 56 }) {
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  const colour = { Urgent: 'var(--color-bad)', High: 'var(--color-orange)', Normal: 'var(--color-sky)', Low: 'var(--color-ink-soft)' }[band] || 'var(--color-violet)';
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }} title={'Priority ' + value + ' of 100 (' + band + ')'}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth="6" className="text-sunk" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colour} strokeWidth="6" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} className="transition-all duration-700" />
      </svg>
      <span className="absolute font-display text-base font-extrabold tabular text-ink">{value}</span>
    </div>
  );
}

export function ReasonList({ reasons, max = 4, className }) {
  return (
    <ul className={cx('flex flex-col gap-1', className)}>
      {reasons.slice(0, max).map((r) => (
        <li key={r.text} className="flex items-start gap-1.5 text-sm text-ink">
          {r.effect === 'up' ? <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-ok" /> : r.effect === 'down' ? <ArrowDownRight className="mt-0.5 size-4 shrink-0 text-bad" /> : <Info className="mt-0.5 size-4 shrink-0 text-ink-soft" />}
          <span>{r.text}</span>
        </li>
      ))}
    </ul>
  );
}

// The AI brief: a short note for the manager. Gemini when set up; otherwise written from the rules.
export function BriefButton({ kind, code, initial, className }) {
  const [brief, setBrief] = useState(initial || null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const load = async (refresh = false) => {
    setBusy(true);
    setError(null);
    try { setBrief((await api('/triage/brief', { method: 'POST', body: { kind, code, refresh } })).data); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  if (brief) {
    return (
      <div className={cx('rounded-2xl border border-violet/25 bg-violet-soft/50 p-3 text-sm text-ink', className)}>
        <div className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-violet-deep"><Sparkles className="size-3.5" /> {brief.source === 'gemini' ? 'AI brief (Gemini)' : 'Brief (from the rules)'}</div>
        {brief.text}
      </div>
    );
  }
  return (
    <div className={className}>
      <Button size="sm" variant="secondary" icon={Wand2} loading={busy} onClick={() => load(false)}>AI brief</Button>
      {error && <p className="mt-1 text-xs text-bad">{error}</p>}
    </div>
  );
}

// Card shown at the top of a review page.
export function TriageCard({ triage, kind, code }) {
  if (!triage) return null;
  return (
    <div className="glow-border relative overflow-hidden rounded-[1.5rem] border border-line bg-card p-5">
      <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-violet/15 blur-3xl" />
      <div className="relative flex flex-wrap items-start gap-4">
        <PriorityDial value={triage.priority} band={triage.band} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-[0.16em] text-violet-deep">AI suggestion</span>
            <Badge tone={BAND_TONE[triage.band]}>{triage.band} priority</Badge>
            <Badge tone={REC_TONE[triage.tone]}>{triage.recommendation}</Badge>
          </div>
          <ReasonList reasons={triage.reasons} className="mt-2" />
          <p className="mt-2 text-xs text-ink-soft">A suggestion to help you decide faster. You still check the details and decide with a reason.</p>
        </div>
      </div>
      <BriefButton kind={kind} code={code} className="relative mt-3" />
    </div>
  );
}
