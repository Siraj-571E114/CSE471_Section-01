import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';

// "Continue with Google" using Google Identity Services.
// The server decides whether it is switched on (GOOGLE_CLIENT_ID in the backend .env).
let configPromise = null;
const loadConfig = () => (configPromise ||= api('/auth/config').then((r) => r.data).catch(() => ({ googleClientId: null })));

let gisPromise = null;
function loadGis() {
  if (window.google && window.google.accounts && window.google.accounts.id) return Promise.resolve();
  return (gisPromise ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = resolve;
    s.onerror = () => { gisPromise = null; reject(new Error('Could not load Google sign-in')); };
    document.head.appendChild(s);
  }));
}

// Google's own four-colour "G" mark, as required by Google's sign-in branding rules.
export function GoogleMark({ className = 'size-[18px]' }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/**
 * onCredential(credential) is called with Google's ID token after the person picks an account.
 * text: 'continue_with' | 'signin_with' | 'signup_with'
 */
export default function GoogleButton({ onCredential, text = 'continue_with', disabled = false }) {
  const box = useRef(null);
  const holder = useRef(null);
  const callback = useRef(onCredential);
  callback.current = onCredential;
  const [state, setState] = useState('loading'); // loading | ready | off | failed
  const [note, setNote] = useState(false);

  useEffect(() => {
    let alive = true;
    loadConfig().then(async (cfg) => {
      if (!alive) return;
      if (!cfg.googleClientId) { setState('off'); return; }
      try {
        await loadGis();
        if (!alive || !holder.current) return;
        window.google.accounts.id.initialize({
          client_id: cfg.googleClientId,
          callback: (resp) => callback.current && callback.current(resp.credential),
          ux_mode: 'popup',
          cancel_on_tap_outside: true
        });
        const dark = document.documentElement.classList.contains('dark');
        window.google.accounts.id.renderButton(holder.current, {
          type: 'standard', theme: dark ? 'filled_black' : 'outline', size: 'large', text, shape: 'rectangular',
          logo_alignment: 'center', width: Math.max(200, Math.min(400, (box.current && box.current.offsetWidth) || 320))
        });
        setState('ready');
      } catch {
        if (alive) setState('failed');
      }
    });
    return () => { alive = false; };
  }, [text]);

  const label = { continue_with: 'Continue with Google', signin_with: 'Sign in with Google', signup_with: 'Sign up with Google' }[text];

  return (
    <div ref={box} className={disabled ? 'pointer-events-none opacity-50' : ''}>
      {/* Google draws its official button in here when sign-in is switched on */}
      <div ref={holder} className={state === 'ready' ? 'flex h-11 justify-center [color-scheme:light]' : 'hidden'} />
      {state !== 'ready' && (
        <button
          type="button"
          onClick={() => setNote(true)}
          disabled={state === 'loading'}
          className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-line bg-card text-[15px] font-semibold text-ink transition hover:bg-sunk disabled:opacity-60"
        >
          <GoogleMark /> {label}
        </button>
      )}
      {note && state !== 'ready' && (
        <p role="status" className="mt-2 text-center text-sm text-ink-soft animate-rise">
          {state === 'failed' ? 'Google sign-in could not load. Check your internet connection, or use your mobile number.' : 'Google sign-in is not available yet. Please use your mobile number for now.'}
        </p>
      )}
    </div>
  );
}
