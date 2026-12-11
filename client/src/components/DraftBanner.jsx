// "Welcome back" choice shown when a half-finished form was saved, and a small "Saved" indicator.
import { CloudOff, CloudUpload, History, RotateCcw, Check } from 'lucide-react';
import { Button } from './ui';
import { timeAgo } from '../lib/format';

export function DraftBanner({ savedAt, step, steps, note, onResume, onRestart, busy }) {
  return (
    <div role="region" aria-label="Saved application" className="glow-border animate-pop mb-6 flex flex-col gap-4 rounded-[1.5rem] border border-violet/30 bg-violet-soft/60 p-5 sm:flex-row sm:items-center">
      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-gradient text-white shadow-lg shadow-brand/30"><History className="size-6" /></span>
      <div className="min-w-0 flex-1">
        <div className="font-display text-lg font-bold text-ink">Welcome back! Your answers were saved.</div>
        <p className="text-sm text-ink-soft">
          Saved {savedAt ? timeAgo(savedAt) : 'earlier'}{steps && step !== undefined ? ', at step ' + (step + 1) + ' of ' + steps.length + ' (' + steps[step] + ')' : ''}.
          {' '}{note || 'Continue where you stopped, or start again with an empty form.'}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        <Button variant="secondary" icon={RotateCcw} onClick={onRestart} disabled={busy}>Start over</Button>
        <Button icon={Check} onClick={onResume} loading={busy}>Continue</Button>
      </div>
    </div>
  );
}

// state: idle | saving | saved | error
export function SaveIndicator({ state, at, local = false }) {
  if (state === 'idle') return null;
  const text = state === 'saving' ? 'Saving…' : state === 'error' ? 'Not saved (offline?)' : (local ? 'Saved on this device' : 'Draft saved') + (at ? ' · ' + timeAgo(at) : '');
  const Icon = state === 'error' ? CloudOff : CloudUpload;
  return (
    <span aria-live="polite" className={'inline-flex items-center gap-1.5 text-xs font-semibold ' + (state === 'error' ? 'text-bad' : 'text-ink-soft')}>
      <Icon className="size-3.5" /> {text}
    </span>
  );
}
