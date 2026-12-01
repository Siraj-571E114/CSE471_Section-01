import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cx } from './ui';

// Mobile operators by prefix, so the field confirms a real Bangladeshi number as you type.
const OPERATORS = { '013': 'Grameenphone', '017': 'Grameenphone', '014': 'Banglalink', '019': 'Banglalink', '015': 'Teletalk', '016': 'Airtel', '018': 'Robi' };

// Keep digits only, accept +880 / 880 pasted in, cap at 11 digits.
export function cleanPhone(raw) {
  let d = String(raw).replace(/\D/g, '');
  if (d.startsWith('880')) d = d.slice(2);
  return d.slice(0, 11);
}
// 01712345678 -> 01712-345678 (how numbers are usually written in Bangladesh)
export const showPhone = (d) => (d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d);

export function phoneProblem(phone) {
  const operator = phone.length >= 3 ? OPERATORS[phone.slice(0, 3)] : null;
  if (!phone) return 'Enter your mobile number';
  if (!phone.startsWith('01') || (phone.length >= 3 && !operator)) return 'Bangladeshi mobile numbers start with 013 to 019';
  if (phone.length < 11) return 'A mobile number has 11 digits';
  return null;
}

const BOX = 'flex h-12 items-stretch overflow-hidden rounded-xl border bg-card transition focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/15';

export function Label({ htmlFor, children, aside }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <label htmlFor={htmlFor} className="text-sm font-semibold text-ink">{children}</label>
      {aside}
    </div>
  );
}

export function Help({ id, error, children }) {
  if (!error && !children) return null;
  return <p id={id} className={cx('text-sm', error ? 'font-medium text-bad' : 'text-ink-soft')}>{error || children}</p>;
}

/** value is digits only (01712345678); onChange gets digits only. */
export function PhoneField({ id = 'phone', label = 'Mobile number', value, onChange, error, hint, autoFocus }) {
  const operator = value.length === 11 ? OPERATORS[value.slice(0, 3)] : null;
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className={cx(BOX, error ? 'border-bad' : 'border-line')}>
        <span className="flex items-center gap-1.5 border-r border-line bg-sunk px-3 text-sm font-semibold text-ink-soft">
          <span aria-hidden="true" className="size-3.5 rounded-full bg-[#006a4e] ring-2 ring-[#006a4e]/20" style={{ backgroundImage: 'radial-gradient(circle at 45% 50%, #f42a41 0 34%, transparent 36%)' }} />
          +88
        </span>
        <input
          id={id} type="tel" inputMode="numeric" autoComplete="tel-national" autoFocus={autoFocus}
          placeholder="01XXX-XXXXXX" value={showPhone(value)} onChange={(e) => onChange(cleanPhone(e.target.value))}
          aria-invalid={Boolean(error)} aria-describedby={id + '-help'}
          className="field-bare tabular min-w-0 flex-1 bg-transparent px-3 text-[15px] tracking-wide text-ink outline-none placeholder:text-ink-soft/60"
        />
        {operator && <span className="mr-2 self-center whitespace-nowrap rounded-md bg-ok-soft px-2 py-0.5 text-xs font-semibold text-ok">{operator}</span>}
      </div>
      <Help id={id + '-help'} error={error}>{hint}</Help>
    </div>
  );
}

export function PasswordField({ id = 'password', label = 'Password', value, onChange, error, hint, aside, autoComplete = 'current-password', inputRef }) {
  const [reveal, setReveal] = useState(false);
  const [capsOn, setCapsOn] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} aside={aside}>{label}</Label>
      <div className={cx(BOX, error ? 'border-bad' : 'border-line')}>
        <input
          id={id} ref={inputRef} type={reveal ? 'text' : 'password'} autoComplete={autoComplete}
          value={value} onChange={(e) => onChange(e.target.value)}
          onKeyUp={(e) => setCapsOn(Boolean(e.getModifierState && e.getModifierState('CapsLock')))}
          aria-invalid={Boolean(error)}
          className="field-bare min-w-0 flex-1 bg-transparent px-3 text-[15px] text-ink outline-none"
        />
        <button type="button" onClick={() => setReveal((r) => !r)} aria-label={reveal ? 'Hide password' : 'Show password'} className="grid w-12 place-items-center text-ink-soft hover:text-ink">
          {reveal ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
        </button>
      </div>
      {capsOn && <p className="text-sm font-medium text-warn">Caps Lock is on</p>}
      <Help error={error}>{hint}</Help>
    </div>
  );
}

/** Plain text field in the same style. */
export function TextField({ id, label, value, onChange, error, hint, aside, className = '', ...props }) {
  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      <Label htmlFor={id} aside={aside}>{label}</Label>
      <div className={cx(BOX, error ? 'border-bad' : 'border-line')}>
        <input id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={Boolean(error)}
          className="field-bare min-w-0 flex-1 bg-transparent px-3 text-[15px] text-ink outline-none placeholder:text-ink-soft/60" {...props} />
      </div>
      <Help error={error}>{hint}</Help>
    </div>
  );
}

export function OrDivider({ children = 'or' }) {
  return (
    <div className="my-6 flex items-center gap-3 text-xs font-medium uppercase tracking-[0.14em] text-ink-soft">
      <span className="h-px flex-1 bg-line" /> {children} <span className="h-px flex-1 bg-line" />
    </div>
  );
}
