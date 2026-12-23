// AI document check result (Module 3, Member-1): a badge, and the list of checks with the reasons.
import { useState } from 'react';
import { Check, CircleDashed, RefreshCw, ScanSearch, TriangleAlert, X } from 'lucide-react';
import { Badge, Button, cx } from './ui';
import { fmtDateTime } from '../lib/format';

const LOOK = {
  passed: { tone: 'ok', label: 'AI check passed', icon: Check },
  flagged: { tone: 'bad', label: 'Flagged by AI', icon: TriangleAlert },
  pending: { tone: 'sky', label: 'AI checking…', icon: CircleDashed },
  unchecked: { tone: 'neutral', label: 'Not checked by AI', icon: ScanSearch },
  error: { tone: 'warn', label: 'AI check failed', icon: TriangleAlert }
};

export function AiCheckBadge({ check, className }) {
  const l = LOOK[(check && check.status) || 'unchecked'] || LOOK.unchecked;
  const Icon = l.icon;
  return <Badge tone={l.tone} className={className}><Icon className={cx('size-3.5', check && check.status === 'pending' && 'animate-spin')} />{l.label}</Badge>;
}

// forStaff: shows every check; members see the reason and what to do.
export function AiCheckDetails({ check, forStaff = false, onRecheck, className }) {
  const [busy, setBusy] = useState(false);
  if (!check) return null;
  const recheck = onRecheck && (async () => { setBusy(true); try { await onRecheck(); } finally { setBusy(false); } });
  return (
    <div className={cx('rounded-2xl border p-4', check.status === 'flagged' ? 'border-bad/25 bg-bad-soft/50' : check.status === 'passed' ? 'border-ok/20 bg-ok-soft/40' : 'border-line bg-sunk/60', className)}>
      <div className="flex flex-wrap items-center gap-2">
        <AiCheckBadge check={check} />
        {check.model && check.model !== 'none' && <span className="text-xs text-ink-soft">{check.model}{check.checkedAt ? ' · ' + fmtDateTime(check.checkedAt) : ''}</span>}
        {recheck && <Button size="sm" variant="secondary" icon={RefreshCw} loading={busy} onClick={recheck} className="ml-auto">Check again</Button>}
      </div>
      {forStaff && check.checks && check.checks.length > 0 && (
        <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
          {check.checks.map((c) => (
            <li key={c.check} className="flex items-start gap-2 text-sm">
              <span className={cx('mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-white', c.passed ? 'bg-ok' : 'bg-bad')}>{c.passed ? <Check className="size-3" strokeWidth={3} /> : <X className="size-3" strokeWidth={3} />}</span>
              <span><span className="font-semibold text-ink">{c.check}</span><span className="block text-xs text-ink-soft">{c.detail}</span></span>
            </li>
          ))}
        </ul>
      )}
      {check.status !== 'passed' && check.reasons && check.reasons.length > 0 && (forStaff ? check.status !== 'flagged' : true) && (
        <ul className="mt-2 list-disc pl-5 text-sm text-ink">{check.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
      )}
      {!forStaff && check.advice && <p className="mt-2 text-sm font-semibold text-ink">{check.advice}</p>}
      {check.status === 'pending' && <p className="mt-2 text-sm text-ink-soft">This takes a few seconds. Refresh the page to see the result.</p>}
    </div>
  );
}
