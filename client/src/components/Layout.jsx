import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Moon, Sun } from 'lucide-react';
import Logo from './Logo';
import Footer from './Footer';
import { useAuth, HOME_BY_ROLE } from '../lib/auth';
import { cx } from './ui';

const NAV = {
  guest: [
    { to: '/apply', label: 'Become a member', end: true },
    { to: '/apply/status', label: 'Application status' },
    { to: '/loans', label: 'Loans' }
  ],
  member: [
    { to: '/me', label: 'Home', end: true },
    { to: '/me/transactions', label: 'Transactions' },
    { to: '/me/complaints', label: 'Complaints' },
    { to: '/loans', label: 'Loans' }
  ],
  manager: [
    { to: '/manage', label: 'Today', end: true },
    { to: '/manage/applications', label: 'Applications' },
    { to: '/manage/samities', label: 'Samities' },
    { to: '/manage/ledger', label: 'Ledger' },
    { to: '/manage/complaints', label: 'Complaints' }
  ],
  admin: [
    { to: '/admin', label: 'Loan products', end: true },
    { to: '/admin/complaints', label: 'Head-office inbox' },
    { to: '/admin/applications', label: 'Applications' },
    { to: '/admin/staff', label: 'Staff' },
    { to: '/loans/calculator', label: 'Calculator' }
  ]
};

export function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try { localStorage.setItem('kisti.theme', dark ? 'dark' : 'light'); } catch { /* ignore */ }
  }, [dark]);
  return (
    <button type="button" onClick={() => setDark((d) => !d)} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} className="grid size-10 place-items-center rounded-full border border-line bg-card text-ink-soft shadow-sm transition hover:text-ink">
      {dark ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
    </button>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const links = NAV[user ? user.role : 'guest'];
  const roleLabel = user ? { member: 'Member', manager: 'Manager · ' + user.branch, admin: 'Head office' }[user.role] : null;
  // The public landing page lays out its own full-width sections.
  const bare = useLocation().pathname === '/' && !user;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="no-print sticky top-0 z-30 border-b border-line/70 bg-paper/75 backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <Link to={user ? HOME_BY_ROLE[user.role] : '/'} className="mr-2 shrink-0" aria-label="Kisti home"><Logo /></Link>
          <div className="hidden flex-1 md:flex">
            <nav aria-label="Main" className="flex items-center gap-0.5 rounded-full border border-line bg-card/70 p-1 shadow-sm">
              {links.map((l) => (
                <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => cx('rounded-full px-3.5 py-1.5 text-sm font-semibold transition', isActive ? 'bg-ink text-paper shadow-sm' : 'text-ink-soft hover:bg-brand-soft hover:text-brand-deep')}>
                  {l.label}
                </NavLink>
              ))}
            </nav>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            {user ? (
              <>
                <div className="hidden text-right leading-tight sm:block">
                  <div className="text-sm font-semibold text-ink">{user.name}</div>
                  <div className="text-xs text-ink-soft">{roleLabel}</div>
                </div>
                <button type="button" onClick={() => { logout(); navigate('/login'); }} aria-label="Log out" className="grid size-10 place-items-center rounded-full border border-line bg-card text-ink-soft shadow-sm transition hover:text-ink"><LogOut className="size-[18px]" /></button>
              </>
            ) : (
              <>
                <Link to="/login" className="inline-flex h-10 items-center rounded-full px-3 text-sm font-semibold text-ink hover:bg-sunk sm:px-4">Log in</Link>
                <Link to="/signup" className="inline-flex h-10 items-center rounded-full bg-brand-gradient px-4 text-sm font-semibold text-white shadow-md shadow-brand/25 transition hover:brightness-105 sm:px-5">Sign up</Link>
              </>
            )}
          </div>
        </div>
        {/* Phone navigation: a scrollable row under the header */}
        <nav aria-label="Main (mobile)" className="flex gap-1 overflow-x-auto px-4 pb-3 md:hidden">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => cx('shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold', isActive ? 'border-ink bg-ink text-paper' : 'border-line bg-card text-ink-soft transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-deep')}>
              {l.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className={bare ? 'w-full flex-1' : 'mx-auto w-full max-w-6xl flex-1 px-4 py-8'}>
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
