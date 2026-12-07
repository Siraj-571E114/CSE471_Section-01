// Where a loan application is: Submitted → Under review → Decision → Disbursed → Closed (Feature 02, Member-2).
import { Ban, CheckCircle2, FileEdit, FileText, HandCoins, Search, Trophy } from 'lucide-react';
import { fmtShort } from '../lib/format';
import { cx } from './ui';

function decisionOf(status) {
  if (['Approved', 'Disbursed', 'Closed'].includes(status)) return { label: 'Approved', tone: 'ok', icon: CheckCircle2 };
  if (status === 'Rejected') return { label: 'Rejected', tone: 'bad', icon: Ban };
  if (status === 'Changes Requested') return { label: 'Changes asked', tone: 'warn', icon: FileEdit };
  return { label: 'Decision', tone: null, icon: CheckCircle2 };
}

// history: [{ status, at }], status: current status
export default function LoanTracker({ status, history = [], compact = false }) {
  const lastAt = (s) => [...history].reverse().find((h) => h.status === s)?.at;
  const rank = { Submitted: 0, 'Under Review': 1, 'Changes Requested': 2, Approved: 2, Rejected: 2, Disbursed: 3, Closed: 4 };
  const currentIndex = rank[status] ?? 0;
  const decision = decisionOf(status);
  const steps = [
    { key: 'Submitted', label: 'Submitted', icon: FileText, at: lastAt('Submitted') },
    { key: 'Under Review', label: 'Under review', icon: Search, at: lastAt('Under Review') },
    { key: 'Decision', label: decision.label, icon: decision.icon, at: lastAt(status === 'Rejected' ? 'Rejected' : status === 'Changes Requested' ? 'Changes Requested' : 'Approved'), tone: decision.tone },
    { key: 'Disbursed', label: 'Disbursed', icon: HandCoins, at: lastAt('Disbursed') },
    { key: 'Closed', label: 'Closed', icon: Trophy, at: lastAt('Closed') }
  ];
  const stopped = status === 'Rejected';
  const fill = (currentIndex / (steps.length - 1)) * 100;

  return (
    <div className="relative" style={{ perspective: '900px' }}>
      <div className="absolute left-[10%] right-[10%] top-6 h-1.5 rounded-full bg-sunk" aria-hidden="true">
        <div className={cx('animate-bar h-full rounded-full', stopped ? 'bg-bad' : 'bg-brand-gradient')} style={{ width: fill + '%' }} />
      </div>
      <ol className="relative grid grid-cols-5 gap-1">
        {steps.map((s, i) => {
          const done = i < currentIndex || (i === currentIndex && ['Closed'].includes(status));
          const current = i === currentIndex && status !== 'Closed';
          const greyed = stopped && i > currentIndex;
          const toneBg = s.tone === 'bad' ? 'bg-bad text-white shadow-bad/40' : s.tone === 'warn' ? 'bg-gradient-to-br from-orange to-warn text-white shadow-orange/40' : 'bg-brand-gradient text-white shadow-brand/40';
          return (
            <li key={s.key} className={cx('flex flex-col items-center text-center', greyed && 'opacity-35')} aria-current={current ? 'step' : undefined}>
              <span
                className={cx(
                  'relative grid size-12 place-items-center rounded-2xl border transition-transform duration-500',
                  done || current ? cx('border-transparent shadow-lg', i === 2 && s.tone ? toneBg : 'bg-brand-gradient text-white shadow-brand/40') : 'border-line bg-card text-ink-soft',
                  current && 'animate-pulse-ring'
                )}
                style={{ transform: current ? 'rotateX(18deg) translateY(-4px) scale(1.08)' : 'rotateX(18deg)', boxShadow: done || current ? '0 6px 0 rgb(76 29 149 / 0.35), 0 14px 24px -8px rgb(255 61 129 / 0.5)' : '0 4px 0 var(--line)' }}
              >
                <s.icon className="size-5" />
              </span>
              <span className={cx('mt-3 text-xs font-bold sm:text-sm', current ? 'text-ink' : 'text-ink-soft')}>{s.label}</span>
              {!compact && <span className="text-[11px] text-ink-soft">{s.at ? fmtShort(s.at) : '—'}</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
