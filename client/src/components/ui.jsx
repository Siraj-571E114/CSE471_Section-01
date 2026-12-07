// Shared building blocks: glass cards, 3D gradient buttons, badges, tabs, modals, tilt and count-up.
import { forwardRef, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Loader2, RotateCcw, X } from 'lucide-react';

const cx = (...c) => c.filter(Boolean).join(' ');
export { cx };

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const BUTTON = {
  primary: 'btn-gradient text-white',
  dark: 'btn-3d bg-ink text-paper hover:opacity-90',
  secondary: 'btn-3d border border-line bg-card text-ink hover:border-violet/40 hover:text-violet-deep',
  ghost: 'text-ink-soft hover:bg-violet-soft hover:text-violet-deep',
  danger: 'bg-bad text-white shadow-lg shadow-bad/30 hover:brightness-110 active:translate-y-px',
  success: 'bg-ok text-white shadow-lg shadow-ok/30 hover:brightness-110 active:translate-y-px'
};
export function Button({ variant = 'primary', size = 'md', icon: Icon, loading = false, className = '', children, disabled, ...props }) {
  const sizes = { sm: 'h-9 px-3.5 text-sm gap-1.5', md: 'h-11 px-5 text-sm gap-2', lg: 'h-13 px-8 text-base gap-2' };
  return (
    <button
      type="button"
      disabled={disabled || loading}
      className={cx('inline-flex shrink-0 items-center justify-center rounded-full font-semibold transition duration-200 disabled:cursor-not-allowed disabled:opacity-45 disabled:saturate-50', sizes[size], BUTTON[variant], className)}
      {...props}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : Icon ? <Icon className="size-4" /> : null}
      {children}
    </button>
  );
}

// Frosted-glass card. `interactive` adds a hover lift.
export const Card = ({ className = '', as: Tag = 'div', interactive = false, ...props }) => (
  <Tag className={cx('glass rounded-[1.75rem] border border-line/80', interactive && 'lift', className)} {...props} />
);

// Tilts its content in 3D towards the mouse, with a soft light glare. Does nothing on touch screens.
export function Tilt({ as: Tag = 'div', max = 10, scale = 1.02, glare = true, className = '', children, ...props }) {
  const ref = useRef(null);
  const frame = useRef(0);
  const move = (e) => {
    if (e.pointerType !== 'mouse' || reducedMotion()) return;
    const el = ref.current;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      el.classList.add('is-tilting');
      el.style.setProperty('--rx', ((0.5 - py) * max).toFixed(2) + 'deg');
      el.style.setProperty('--ry', ((px - 0.5) * max).toFixed(2) + 'deg');
      el.style.setProperty('--ts', scale);
      el.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
      el.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
      el.style.setProperty('--go', 1);
    });
  };
  const leave = () => {
    cancelAnimationFrame(frame.current);
    const el = ref.current;
    if (!el) return;
    el.classList.remove('is-tilting');
    ['--rx', '--ry'].forEach((k) => el.style.setProperty(k, '0deg'));
    el.style.setProperty('--ts', 1);
    el.style.setProperty('--go', 0);
  };
  return <Tag ref={ref} onPointerMove={move} onPointerLeave={leave} className={cx('tilt', glare && 'tilt-glare', className)} {...props}>{children}</Tag>;
}

// Counts up to a number when it first appears (or changes).
export function CountUp({ value, format = (n) => Math.round(n).toLocaleString('en-IN'), duration = 1100, className = '' }) {
  const target = Number(value) || 0;
  const [shown, setShown] = useState(reducedMotion() ? target : 0);
  const from = useRef(0);
  useEffect(() => {
    if (reducedMotion()) { setShown(target); return undefined; }
    const start = performance.now();
    const begin = from.current;
    let raf;
    const tick = (t) => {
      const p = Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - p, 4);
      setShown(begin + (target - begin) * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return <span className={cx('tabular', className)}>{format(shown)}</span>;
}

// A round progress ring (0..1) with a gradient stroke.
export function ProgressRing({ value, size = 96, stroke = 10, children, className = '' }) {
  const id = useId().replace(/:/g, '');
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, Number(value) || 0));
  const [drawn, setDrawn] = useState(reducedMotion() ? v : 0);
  useEffect(() => { const t = setTimeout(() => setDrawn(v), 60); return () => clearTimeout(t); }, [v]);
  return (
    <div className={cx('relative grid place-items-center', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs><linearGradient id={'rg' + id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff7a45" /><stop offset="0.5" stopColor="#ff3d81" /><stop offset="1" stopColor="#8b5cf6" /></linearGradient></defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--sunk)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={'url(#rg' + id + ')'} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - drawn)} style={{ transition: 'stroke-dashoffset 1.2s cubic-bezier(.2,.8,.2,1)' }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

export function PageHeader({ title, bn, subtitle, actions, eyebrow }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-line bg-card/70 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-violet-deep shadow-sm backdrop-blur"><span className="size-1.5 rounded-full bg-brand-gradient" />{eyebrow}</div>}
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-[2.6rem] sm:leading-[1.05]">
          {title}
          {bn && <span className="ml-3 align-middle font-bn text-lg font-medium text-brand-deep/80">· {bn}</span>}
        </h1>
        {subtitle && <p className="mt-2 max-w-2xl text-ink-soft">{subtitle}</p>}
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

const INPUT = 'w-full rounded-2xl border border-line bg-card px-3.5 text-ink shadow-[inset_0_1px_2px_rgb(27_21_48/0.05)] transition placeholder:text-ink-soft/70 focus:border-violet focus:outline-none focus:ring-4 focus:ring-violet/20 aria-[invalid=true]:border-bad aria-[invalid=true]:ring-bad/15';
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
  neutral: 'bg-sunk text-ink-soft ring-line',
  brand: 'bg-brand-soft text-brand-deep ring-brand/25',
  violet: 'bg-violet-soft text-violet-deep ring-violet/25',
  orange: 'bg-orange-soft text-orange ring-orange/25',
  teal: 'bg-teal-soft text-teal ring-teal/25',
  sky: 'bg-sky-soft text-sky ring-sky/25',
  ok: 'bg-ok-soft text-ok ring-ok/25',
  warn: 'bg-warn-soft text-warn ring-warn/25',
  bad: 'bg-bad-soft text-bad ring-bad/25',
  ink: 'bg-ink text-paper ring-ink'
};
export const Badge = ({ tone = 'neutral', className = '', children }) => (
  <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset', TONES[tone], className)}>{children}</span>
);

const STATUS_TONE = {
  // membership + complaints
  Pending: 'warn', Approved: 'ok', Rejected: 'bad', Open: 'brand', 'In Progress': 'violet', Resolved: 'ok',
  // loan applications
  Submitted: 'sky', 'Under Review': 'violet', 'Changes Requested': 'orange', Disbursed: 'brand', Closed: 'teal',
  // SMS
  queued: 'neutral', sent: 'sky', delivered: 'ok', failed: 'bad', simulated: 'violet'
};
const STATUS_TEXT = { simulated: 'Simulated', queued: 'Queued', sent: 'Sent', delivered: 'Delivered', failed: 'Failed' };
export const StatusBadge = ({ status, className }) => (
  <Badge tone={STATUS_TONE[status] || 'neutral'} className={className}><span className="size-1.5 rounded-full bg-current opacity-80" />{STATUS_TEXT[status] || status}</Badge>
);

export function Empty({ icon: Icon, title, children, action }) {
  return (
    <div className="glass flex flex-col items-center gap-3 rounded-[1.75rem] border border-dashed border-line px-6 py-14 text-center">
      {Icon && <span className="animate-float grid size-14 place-items-center rounded-2xl bg-brand-gradient text-white shadow-lg shadow-brand/30"><Icon className="size-6" /></span>}
      <div className="font-display text-lg font-bold text-ink">{title}</div>
      {children && <p className="max-w-sm text-sm text-ink-soft">{children}</p>}
      {action}
    </div>
  );
}

export function Skeleton({ rows = 3, className = '' }) {
  return (
    <div className={cx('flex flex-col gap-3', className)} aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="relative h-14 overflow-hidden rounded-2xl bg-sunk" style={{ opacity: 1 - i * 0.16 }}>
          <div className="animate-shimmer absolute inset-0 bg-gradient-to-r from-transparent via-white/50 to-transparent dark:via-white/5" />
        </div>
      ))}
    </div>
  );
}

export function ErrorBox({ error, onRetry }) {
  if (!error) return null;
  const rules = error.details && error.details.filter((d) => d.rule);
  return (
    <div role="alert" className="animate-shake flex flex-wrap items-start gap-3 rounded-2xl border border-bad/30 bg-bad-soft px-4 py-3 text-sm text-bad">
      <AlertTriangle className="mt-0.5 size-5 shrink-0" />
      <div className="flex-1">
        <span className="font-semibold">{error.message || String(error)}</span>
        {rules && rules.length > 0 && <ul className="mt-1.5 list-disc space-y-0.5 pl-5">{rules.map((r) => <li key={r.rule}>{r.rule}{r.detail ? ' — ' + r.detail : ''}</li>)}</ul>}
      </div>
      {onRetry && <Button size="sm" variant="secondary" icon={RotateCcw} onClick={onRetry}>Try again</Button>}
    </div>
  );
}

export function Tabs({ tabs, value, onChange, label }) {
  return (
    <div role="tablist" aria-label={label} className="glass inline-flex flex-wrap gap-1 rounded-full border border-line/80 p-1">
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          role="tab"
          aria-selected={t.value === value}
          onClick={() => onChange(t.value)}
          className={cx('flex h-9 items-center gap-2 rounded-full px-4 text-sm font-semibold transition', t.value === value ? 'bg-brand-gradient text-white shadow-md shadow-brand/30' : 'text-ink-soft hover:bg-violet-soft hover:text-violet-deep')}
        >
          {t.label}
          {t.count !== undefined && <span className={cx('rounded-full px-1.5 text-xs tabular', t.value === value ? 'bg-white/25 text-white' : 'bg-sunk')}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

// A row of options where exactly one is chosen (e.g. payment method).
export function Segmented({ options, value, onChange, label, className = '' }) {
  return (
    <div role="radiogroup" aria-label={label} className={cx('grid gap-2', className)} style={{ gridTemplateColumns: 'repeat(' + options.length + ', minmax(0, 1fr))' }}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} onClick={() => onChange(o.value)}
          className={cx('flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-2xl border px-2 py-2 text-sm font-semibold transition', o.value === value ? 'border-transparent bg-brand-gradient text-white shadow-lg shadow-brand/30' : 'btn-3d border-line bg-card text-ink-soft hover:text-ink')}>
          {o.icon && <o.icon className="size-4" />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer, wide = false }) {
  const id = useId();
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  // Rendered into <body> so glass or 3D parents (backdrop-filter, transform) cannot trap the overlay.
  return createPortal(
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-[#0e0a1a]/45 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby={id} className={cx('animate-pop max-h-[92vh] w-full overflow-y-auto rounded-t-[1.75rem] border border-line bg-card p-6 shadow-2xl shadow-violet/20 sm:rounded-[1.75rem]', wide ? 'max-w-2xl' : 'max-w-lg')}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id={id} className="font-display text-xl font-bold text-ink">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-ink-soft transition hover:rotate-90 hover:bg-sunk hover:text-ink"><X className="size-5" /></button>
        </div>
        {children}
        {footer && <div className="mt-6 flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>,
    document.body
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

// A small gradient icon tile.
export const IconTile = ({ icon: Icon, className = '', tone = 'brand' }) => {
  const bg = { brand: 'bg-brand-gradient', violet: 'bg-gradient-to-br from-violet to-[#6d3fe0]', teal: 'bg-gradient-to-br from-teal to-sky', orange: 'bg-gradient-to-br from-orange to-brand', ok: 'bg-gradient-to-br from-ok to-teal' }[tone];
  return <span className={cx('grid size-11 shrink-0 place-items-center rounded-2xl text-white shadow-lg shadow-violet/25', bg, className)}><Icon className="size-5" /></span>;
};
