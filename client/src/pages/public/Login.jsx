import { useRef, useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, KeyRound } from 'lucide-react';
import { useAuth, HOME_BY_ROLE } from '../../lib/auth';
import { Button, ErrorBox, cx } from '../../components/ui';
import AuthShell from '../../components/AuthShell';
import GoogleButton from '../../components/GoogleButton';
import { OrDivider, PasswordField, PhoneField, phoneProblem, showPhone } from '../../components/AuthFields';

// Sample logins from "npm run seed". Shown only while developing (npm run dev), never in a production build.
const DEMO = [
  { role: 'Member', name: 'Rahima Begum', phone: '01712345678' },
  { role: 'Member', name: 'Parvin Sultana', phone: '01711000006' },
  { role: 'Manager', name: 'Kamal Hossain · Mirpur', phone: '01700000002' },
  { role: 'Admin', name: 'Nusrat Jahan · Head office', phone: '01700000001' }
];
const SHOW_DEMO = Boolean(import.meta.env && import.meta.env.DEV);

export default function Login() {
  const { login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [forgot, setForgot] = useState(false);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [shaking, setShaking] = useState(false);
  const passwordRef = useRef(null);

  const phoneError = touched ? phoneProblem(phone) : null;
  const goHome = (user) => navigate(location.state && location.state.from ? location.state.from : HOME_BY_ROLE[user.role], { replace: true });

  const submit = async (e) => {
    e.preventDefault();
    setTouched(true);
    if (phoneProblem(phone) || !password) { setShaking(true); return; }
    setBusy(true);
    setError(null);
    try {
      goHome(await login(phone, password, remember));
    } catch (err) {
      setError(err);
      setShaking(true);
      if (err.status === 401) { setPassword(''); passwordRef.current && passwordRef.current.focus(); }
    } finally {
      setBusy(false);
    }
  };

  const google = async (credential) => {
    setBusy(true);
    setError(null);
    try {
      goHome(await loginWithGoogle(credential, remember));
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell panel="receipt">
      <p className="font-bn text-sm font-medium text-brand-deep">আবার স্বাগতম</p>
      <h1 className="mt-1 font-display text-[2rem] font-extrabold leading-tight tracking-tight text-ink">Log in to Kisti</h1>
      <p className="mt-2 text-ink-soft">Members, branch managers and head office all sign in here.</p>

      <form onSubmit={submit} noValidate onAnimationEnd={(e) => e.target === e.currentTarget && setShaking(false)} className={cx('mt-8 flex flex-col gap-5', shaking && 'animate-shake')}>
        <PhoneField value={phone} onChange={setPhone} autoFocus error={phoneError} hint="The number you gave when you joined" />

        <div className="flex flex-col gap-2">
          <PasswordField
            value={password} onChange={setPassword} inputRef={passwordRef}
            aside={<button type="button" onClick={() => setForgot((f) => !f)} aria-expanded={forgot} className="text-sm font-semibold text-brand-deep hover:underline">Forgot password?</button>}
          />
          {forgot && (
            <div className="flex gap-3 rounded-xl border border-line bg-sunk/60 p-3.5 text-sm text-ink-soft animate-rise">
              <KeyRound className="mt-0.5 size-4 shrink-0 text-brand-deep" />
              <p>For your safety, passwords are not reset online. Visit your branch with your <strong className="text-ink">NID card</strong> and the staff will help you set a new one.</p>
            </div>
          )}
        </div>

        <label className="flex cursor-pointer select-none items-center gap-2.5 text-sm text-ink">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-4 accent-brand" />
          Keep me logged in on this device
        </label>

        <ErrorBox error={error} />

        <Button type="submit" size="lg" loading={busy} className="h-12 w-full rounded-xl">
          {busy ? 'Checking…' : <>Log in <ArrowRight className="size-4" /></>}
        </Button>
        {!remember && <p className="-mt-2 text-center text-xs text-ink-soft">You will be logged out when you close the browser. Good for shared phones.</p>}
      </form>

      <OrDivider />
      <GoogleButton onCredential={google} text="signin_with" disabled={busy} />
      <p className="mt-2 text-center text-xs text-ink-soft">Works if your Gmail is saved on your Kisti account.</p>

      <p className="mt-8 text-center text-sm text-ink-soft">
        Don&apos;t have an account? <Link to="/signup" className="font-semibold text-brand-deep hover:underline">Sign up</Link>
      </p>

      {SHOW_DEMO && (
        <details className="group mt-6 rounded-xl border border-dashed border-line text-sm">
          <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 font-medium text-ink-soft hover:text-ink">
            <span>Demo logins <span className="ml-1 rounded bg-sunk px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide">dev only</span></span>
            <ChevronDown className="size-4 transition group-open:rotate-180" />
          </summary>
          <ul className="border-t border-dashed border-line p-1.5">
            {DEMO.map((d) => (
              <li key={d.phone}>
                <button type="button" onClick={() => { setPhone(d.phone); setPassword('kisti1234'); setError(null); }} className="flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-sunk">
                  <span className="min-w-0 truncate"><span className="font-semibold text-ink">{d.role}</span> <span className="text-ink-soft">· {d.name}</span></span>
                  <span className="tabular shrink-0 text-xs text-ink-soft">{showPhone(d.phone)}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="px-4 pb-3 text-xs text-ink-soft">Fills the form. Password for all: kisti1234</p>
        </details>
      )}
    </AuthShell>
  );
}
