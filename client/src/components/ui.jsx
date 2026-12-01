// Small shared building blocks. Kept deliberately plain so each feature page can carry its own character.
import { forwardRef, useEffect, useId } from 'react';
import { AlertTriangle, Loader2, RotateCcw, X } from 'lucide-react';

const cx = (...c) => c.filter(Boolean).join(' ');
export { cx };

const BUTTON = {
  primary: 'bg-brand-gradient text-white shadow-md shadow-brand/25 hover:shadow-lg hover:shadow-brand/30 hover:brightness-105',
  dark: 'bg-ink text-paper hover:opacity-90 shadow-md shadow-black/10',
  secondary: 'border border-line bg-card text-ink shadow-sm hover:border-ink/20 hover:bg-sunk',
  ghost: 'text-ink-soft hover:bg-sunk hover:text-ink',
  danger: 'bg-bad text-white hover:brightness-95'
};
export function Button({ variant = 'primary', size = 'md', icon: Icon, loading = false, className = '', children, disabled, ...props }) {
  const sizes = { sm: 'h-9 px-3.5 text-sm gap-1.5', md: 'h-11 px-5 text-sm gap-2', lg: 'h-12 px-7 text-base gap-2' };
  return (
    <button
      type="button"
      disabled={disabled || loading}
      className={cx('inline-flex shrink-0 items-center justify-center rounded-full font-semibold transition duration-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100', sizes[size], BUTTON[variant], className)}
      {...props}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : Icon ? <Icon className="size-4" /> : null}
      {children}
    </button>
  );
}

export const Card = ({ className = '', as: Tag = 'div', ...props }) => <Tag className={cx('rounded-3xl border border-line bg-card shadow-soft', className)} {...props} />;

export function PageHeader({ title, bn, subtitle, actions, eyebrow }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-brand-deep">{eyebrow}</div>}
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          {title}
          {bn && <span className="ml-3 align-middle font-bn text-lg font-medium text-ink-soft">· {bn}</span>}
        </h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-ink-soft">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Field({ label, bn, hint, error, children, id, className = '' }) {
  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="text-sm font-semibold text-ink">
          {label}
          {bn && <span className="ml-1.5 font-bn font-normal text-ink-soft">{bn}</span>}
        </label>
      )}
      {children}
      {error ? <p className="text-sm font-medium text-bad">{error}</p> : hint ? <p className="text-sm text-ink-soft">{hint}</p> : null}
    </div>
  );
}

const INPUT = 'w-full rounded-xl border border-line bg-card shadow-sm shadow-black/[0.02] px-3.5 text-ink placeholder:text-ink-soft/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30 aria-[invalid=true]:border-bad';
export const Input = forwardRef(function Input({ className = '', invalid, ...props }, ref) {
  return <input ref={ref} aria-invalid={invalid ? 'true' : undefined} className={cx(INPUT, 'h-11', className)} {...props} />;
});
export const Select = forwardRef(function Select({ className = '', invalid, children, ...props }, ref) {
  return <select ref={ref} aria-invalid={invalid ? 'true' : undefined} className={cx(INPUT, 'h-11 pr-8', className)} {...props}>{children}</select>;
});
export const Textarea = forwardRef(function Textarea({ className = '', invalid, ...props }, ref) {
  return <textarea ref={ref} aria-invalid={invalid ? 'true' : undefined} className={cx(INPUT, 'min-h-28 py-3', className)} {...props} />;
});

const TONES = {
  neutral: 'bg-sunk text-ink-soft',
  brand: 'bg-brand-soft text-brand-deep',
  ok: 'bg-ok-soft text-ok',
  warn: 'bg-warn-soft text-warn',
  bad: 'bg-bad-soft text-bad',
  ink: 'bg-ink text-paper'
};
export const Badge = ({ tone = 'neutral', className = '', children }) => (
  <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold', TONES[tone], className)}>{children}</span>
);

const STATUS_TONE = { Pending: 'warn', Approved: 'ok', Rejected: 'bad', Open: 'brand', 'In Progress': 'warn', Resolved: 'ok' };
export const StatusBadge = ({ status }) => <Badge tone={STATUS_TONE[status] || 'neutral'}>{status}</Badge>;

export function Empty({ icon: Icon, title, children, action }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line px-6 py-12 text-center">
      {Icon && <span className="grid size-12 place-items-center rounded-2xl bg-sunk text-ink-soft"><Icon className="size-6" /></span>}
      <div className="font-display text-lg font-bold text-ink">{title}</div>
      {children && <p className="max-w-sm text-sm text-ink-soft">{children}</p>}
      {action}
    </div>
  );
}

export function Skeleton({ rows = 3, className = '' }) {
  return (
    <div className={cx('flex flex-col gap-3', className)} aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <div key={i} className="h-14 animate-pulse rounded-2xl bg-sunk" style={{ opacity: 1 - i * 0.18 }} />)}
    </div>
  );
}

export function ErrorBox({ error, onRetry }) {
  if (!error) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-bad/30 bg-bad-soft px-4 py-3 text-sm text-bad">
      <AlertTriangle className="size-5 shrink-0" />
      <span className="flex-1 font-medium">{error.message || String(error)}</span>
      {onRetry && <Button size="sm" variant="secondary" icon={RotateCcw} onClick={onRetry}>Try again</Button>}
    </div>
  );
}

export function Tabs({ tabs, value, onChange, label }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-full bg-sunk p-1">
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          role="tab"
          aria-selected={t.value === value}
          onClick={() => onChange(t.value)}
          className={cx('flex h-9 items-center gap-2 rounded-full px-4 text-sm font-semibold transition', t.value === value ? 'bg-card text-ink shadow-sm' : 'text-ink-soft hover:text-ink')}
        >
          {t.label}
          {t.count !== undefined && <span className={cx('rounded-full px-1.5 text-xs tabular', t.value === value ? 'bg-brand-soft text-brand-deep' : 'bg-card/60')}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer }) {
  const id = useId();
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="no-print fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby={id} className="animate-rise w-full max-w-lg rounded-t-3xl border border-line bg-card p-6 shadow-2xl sm:rounded-3xl">
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id={id} className="font-display text-xl font-bold text-ink">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-ink-soft hover:bg-sunk hover:text-ink"><X className="size-5" /></button>
        </div>
        {children}
        {footer && <div className="mt-6 flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

// A labelled number, used sparingly (not as a row of identical cards).
export const Stat = ({ label, value, sub, className = '' }) => (
  <div className={className}>
    <div className="text-xs font-semibold uppercase tracking-wider text-ink-soft">{label}</div>
    <div className="mt-1 font-display text-2xl font-extrabold tabular text-ink">{value}</div>
    {sub && <div className="text-sm text-ink-soft">{sub}</div>}
  </div>
);
