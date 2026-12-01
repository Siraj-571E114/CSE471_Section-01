import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BadgeCheck, Briefcase, CheckCircle2, ChevronRight, IdCard, UserPlus } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../lib/toast';
import { Button, ErrorBox, cx } from '../../components/ui';
import AuthShell from '../../components/AuthShell';
import GoogleButton from '../../components/GoogleButton';
import { Help, Label, OrDivider, PasswordField, PhoneField, TextField, phoneProblem } from '../../components/AuthFields';

const PATHS = [
  { key: 'new', icon: UserPlus, title: "I'm new to Kisti", text: 'Apply for membership with your NID. Takes about 10 minutes.', to: '/apply' },
  { key: 'member', icon: IdCard, title: "I'm already a member", text: 'You joined at the branch and have a passbook. Switch on online access.' },
  { key: 'staff', icon: Briefcase, title: "I'm branch staff", text: 'Branch managers request an account. Head office approves it.' }
];

// Read the name and email inside a Google credential, only to fill in the form. The server never trusts this.
function readGoogleProfile(credential) {
  try {
    const part = credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(atob(part).split('').map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')).join(''));
    const p = JSON.parse(json);
    return { name: p.name || '', email: p.email || '' };
  } catch {
    return null;
  }
}

export default function Signup() {
  const [params, setParams] = useSearchParams();
  const as = params.get('as');
  const path = PATHS.find((p) => p.key === as && !p.to);

  return (
    <AuthShell panel="join">
      {!path ? (
        <>
          <p className="font-bn text-sm font-medium text-brand-deep">কিস্তিতে স্বাগতম</p>
          <h1 className="mt-1 font-display text-[2rem] font-extrabold leading-tight tracking-tight text-ink">Create your Kisti account</h1>
          <p className="mt-2 text-ink-soft">Members and branch staff sign up here. Tell us which one you are.</p>
          <div className="mt-8 flex flex-col gap-3">
            {PATHS.map((p) => {
              const inner = (
                <>
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-deep"><p.icon className="size-5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-ink">{p.title}</span>
                    <span className="mt-0.5 block text-sm leading-snug text-ink-soft">{p.text}</span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-ink-soft transition group-hover:translate-x-0.5 group-hover:text-brand-deep" />
                </>
              );
              const cls = 'group flex items-center gap-4 rounded-2xl border border-line bg-card p-4 text-left transition hover:border-brand/50 hover:shadow-sm';
              return p.to
                ? <Link key={p.key} to={p.to} className={cls}>{inner}</Link>
                : <button key={p.key} type="button" onClick={() => setParams({ as: p.key })} className={cls}>{inner}</button>;
            })}
          </div>
          <p className="mt-8 text-center text-sm text-ink-soft">
            Already have an account? <Link to="/login" className="font-semibold text-brand-deep hover:underline">Log in</Link>
          </p>
        </>
      ) : (
        path.key === 'member' ? <ActivateMember onBack={() => setParams({})} /> : <StaffRequest onBack={() => setParams({})} />
      )}
    </AuthShell>
  );
}

function BackLink({ onClick }) {
  return (
    <button type="button" onClick={onClick} className="mb-6 inline-flex items-center gap-1.5 self-start text-sm font-medium text-ink-soft hover:text-ink">
      <ArrowLeft className="size-4" /> Choose a different option
    </button>
  );
}

// ---------- Existing member: switch on online access ----------
function ActivateMember({ onBack }) {
  const { startSession } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [f, setF] = useState({ memberCode: '', phone: '', nid: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));

  const check = () => {
    const e = {};
    if (!/^M-?\d{4}$/i.test(f.memberCode.trim())) e.memberCode = 'Looks like M-1010. It is on the first page of your passbook.';
    const p = phoneProblem(f.phone); if (p) e.phone = p;
    if (![10, 13, 17].includes(f.nid.replace(/\D/g, '').length)) e.nid = 'An NID has 10, 13 or 17 digits';
    if (f.email && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(f.email)) e.email = 'Enter a valid email, e.g. name@gmail.com';
    if (f.password.length < 6) e.password = 'At least 6 characters';
    else if (f.password !== f.confirm) e.confirm = 'The two passwords do not match';
    return e;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const e = check();
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    setError(null);
    try {
      const code = f.memberCode.trim().toUpperCase().replace(/^M-?/, 'M-');
      const res = await api('/auth/activate', { method: 'POST', body: { memberCode: code, phone: f.phone, nid: f.nid, email: f.email, password: f.password } });
      await startSession(res.data);
      toast(res.message);
      navigate('/me', { replace: true });
    } catch (err) {
      setError(err);
      if (err.fieldErrors) setErrors(err.fieldErrors());
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <BackLink onClick={onBack} />
      <h1 className="font-display text-[1.75rem] font-extrabold leading-tight tracking-tight text-ink">Switch on online access</h1>
      <p className="mt-2 text-ink-soft">For members who joined at the branch. We check your details against the branch records, so use the same ones you gave there.</p>
      <form onSubmit={submit} noValidate className="mt-7 flex flex-col gap-5">
        <TextField id="memberCode" label="Member ID" placeholder="M-1010" autoCapitalize="characters" value={f.memberCode} onChange={set('memberCode')} error={errors.memberCode} hint="Printed on the first page of your passbook" />
        <PhoneField value={f.phone} onChange={set('phone')} error={errors.phone} hint="The number registered at your branch" />
        <TextField id="nid" label="NID number" inputMode="numeric" placeholder="10, 13 or 17 digits" value={f.nid} onChange={set('nid')} error={errors.nid} />
        <TextField id="email" label="Gmail (optional)" type="email" autoComplete="email" placeholder="name@gmail.com" value={f.email} onChange={set('email')} error={errors.email} hint="Add it to also log in with Google" />
        <PasswordField id="password" label="Create a password" autoComplete="new-password" value={f.password} onChange={set('password')} error={errors.password} hint="At least 6 characters" />
        <PasswordField id="confirm" label="Type it again" autoComplete="new-password" value={f.confirm} onChange={set('confirm')} error={errors.confirm} />
        <ErrorBox error={error} />
        <Button type="submit" size="lg" loading={busy} className="h-12 w-full rounded-xl">Switch on access <ArrowRight className="size-4" /></Button>
        <p className="text-center text-xs leading-relaxed text-ink-soft">Lost your passbook? Your branch manager can tell you your member ID.</p>
      </form>
    </>
  );
}

// ---------- Branch staff: request an account ----------
function StaffRequest({ onBack }) {
  const [branches, setBranches] = useState(['Mirpur', 'Mohammadpur']);
  const [f, setF] = useState({ name: '', email: '', phone: '', branch: '', employeeId: '', password: '', confirm: '', note: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));

  useEffect(() => { api('/auth/config').then((r) => r.data.branches && setBranches(r.data.branches)).catch(() => {}); }, []);

  const fromGoogle = (credential) => {
    const p = readGoogleProfile(credential);
    if (p) setF((s) => ({ ...s, name: s.name || p.name, email: p.email }));
  };

  const check = () => {
    const e = {};
    if (f.name.trim().length < 3) e.name = 'Your full name as on your NID';
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(f.email)) e.email = 'Enter a valid email, e.g. name@gmail.com';
    const p = phoneProblem(f.phone); if (p) e.phone = p;
    if (!f.branch) e.branch = 'Choose your branch';
    if (!/^[A-Za-z0-9-]{3,15}$/.test(f.employeeId.trim())) e.employeeId = 'The ID on your staff card, e.g. EMP-2291';
    if (f.password.length < 8) e.password = 'Staff passwords need at least 8 characters';
    else if (f.password !== f.confirm) e.confirm = 'The two passwords do not match';
    return e;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const e = check();
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api('/auth/staff-request', { method: 'POST', body: { ...f, employeeId: f.employeeId.trim() } });
      setDone({ ...res.data, email: f.email });
    } catch (err) {
      setError(err);
      if (err.fieldErrors) setErrors(err.fieldErrors());
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="animate-rise">
        <span className="grid size-14 place-items-center rounded-2xl bg-ok-soft text-ok"><CheckCircle2 className="size-7" /></span>
        <h1 className="mt-5 font-display text-[1.75rem] font-extrabold leading-tight tracking-tight text-ink">Request sent to head office</h1>
        <p className="mt-2 text-ink-soft">Thanks, {done.name.split(' ')[0]}. Your account for the <strong className="text-ink">{done.branch}</strong> branch is waiting for approval.</p>
        <ol className="mt-7 space-y-4 rounded-2xl border border-line bg-card p-5 text-sm">
          {[
            ['Head office checks your employee ID', 'Usually within one working day.'],
            ['Your account is switched on', 'Until then, logging in will say the account is waiting.'],
            ['Log in', 'With your mobile number and password, or with Google using ' + done.email + '.']
          ].map(([t, d], i) => (
            <li key={t} className="flex gap-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-sunk text-xs font-bold text-ink">{i + 1}</span>
              <div><div className="font-semibold text-ink">{t}</div><div className="text-ink-soft">{d}</div></div>
            </li>
          ))}
        </ol>
        <Link to="/login" className="mt-7 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-ink text-[15px] font-semibold text-paper hover:opacity-90">Go to log in</Link>
      </div>
    );
  }

  return (
    <>
      <BackLink onClick={onBack} />
      <h1 className="font-display text-[1.75rem] font-extrabold leading-tight tracking-tight text-ink">Staff sign-up</h1>
      <p className="mt-2 text-ink-soft">For branch managers. Head office checks your employee ID before your account is switched on.</p>

      <div className="mt-7">
        <GoogleButton onCredential={fromGoogle} text="signup_with" />
        <p className="mt-2 text-center text-xs text-ink-soft">Fills in your name and Gmail. You still choose a password below.</p>
      </div>
      <OrDivider>or fill in yourself</OrDivider>

      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <TextField id="name" label="Full name" autoComplete="name" value={f.name} onChange={set('name')} error={errors.name} />
        <TextField id="email" label="Work email or Gmail" type="email" autoComplete="email" placeholder="name@gmail.com" value={f.email} onChange={set('email')} error={errors.email}
          aside={f.email && !errors.email ? <span className="inline-flex items-center gap-1 text-xs font-medium text-ok"><BadgeCheck className="size-3.5" /> Google sign-in ready</span> : null} />
        <PhoneField value={f.phone} onChange={set('phone')} error={errors.phone} hint="Your office or personal mobile" />
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="branch">Branch</Label>
            <select id="branch" value={f.branch} onChange={(e) => set('branch')(e.target.value)} aria-invalid={Boolean(errors.branch)}
              className={cx('field-bare h-12 rounded-xl border bg-card px-3 text-[15px] text-ink outline-none focus:border-brand focus:ring-4 focus:ring-brand/15', errors.branch ? 'border-bad' : 'border-line', !f.branch && 'text-ink-soft')}>
              <option value="">Choose…</option>
              {branches.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
            <Help error={errors.branch} />
          </div>
          <TextField id="employeeId" label="Employee ID" placeholder="EMP-2291" autoCapitalize="characters" value={f.employeeId} onChange={set('employeeId')} error={errors.employeeId} />
        </div>
        <PasswordField id="password" label="Create a password" autoComplete="new-password" value={f.password} onChange={set('password')} error={errors.password} hint="At least 8 characters" />
        <PasswordField id="confirm" label="Type it again" autoComplete="new-password" value={f.confirm} onChange={set('confirm')} error={errors.confirm} />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="note">Note for head office <span className="font-normal text-ink-soft">(optional)</span></Label>
          <textarea id="note" rows={2} maxLength={300} value={f.note} onChange={(e) => set('note')(e.target.value)} placeholder="e.g. Joined as assistant manager this month"
            className="field-bare rounded-xl border border-line bg-card px-3 py-2.5 text-[15px] text-ink outline-none placeholder:text-ink-soft/60 focus:border-brand focus:ring-4 focus:ring-brand/15" />
        </div>
        <ErrorBox error={error} />
        <Button type="submit" size="lg" loading={busy} className="h-12 w-full rounded-xl">Send request <ArrowRight className="size-4" /></Button>
      </form>
    </>
  );
}
