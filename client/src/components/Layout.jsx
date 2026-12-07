import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Moon, Sun } from 'lucide-react';
import Logo from './Logo';
import Footer from './Footer';
import { useAuth, HOME_BY_ROLE } from '../lib/auth';
import { cx } from './ui';
import { initials } from '../lib/format';

const NAV = {
  guest: [
    { to: '/apply', label: 'Become a member', end: true },
    { to: '/apply/status', label: 'Application status' },
    { to: '/loans', label: 'Loans', end: true },
    { to: '/loans/calculator', label: 'Calculator' }
  ],
  member: [
    { to: '/me', label: 'Home', end: true },
    { to: '/me/savings', label: 'Savings' },
    { to: '/me/loans', label: 'My loans' },
    { to: '/me/messages', label: 'Messages' },
    { to: '/me/transactions', label: 'Transactions' },
    { to: '/me/complaints', label: 'Complaints' }
  ],
  manager: [
    { to: '/manage', label: 'Today', end: true },
    { to: '/manage/loans', label: 'Loans' },
    { to: '/manage/savings', label: 'Savings' },
    { to: '/manage/applications', label: 'Members' },
    { to: '/manage/samities', label: 'Samities' },
    { to: '/manage/ledger', label: 'Ledger' },
    { to: '/manage/complaints', label: 'Complaints' },
    { to: '/manage/sms', label: 'SMS' }
  ],
  admin: [
    { to: '/admin', label: 'Products', end: true },
    { to: '/admin/loans', label: 'Loans' },
    { to: '/admin/savings', label: 'Savings' },
    { to: '/admin/applications', label: 'Members' },
    { to: '/admin/complaints', label: 'Inbox' },
    { to: '/admin/sms', label: 'SMS' },
    { to: '/admin/audit', label: 'Audit' },
    { to: '/admin/staff', label: 'Staff' }
  ]
};

export function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try { localStorage.setItem('kisti.theme', dark ? 'dark' : 'light'); } catch { /* ignore */ }
  }, [dark]);
  return (
    <button type="button" onClick={() => setDark((d) => !d)} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="btn-3d grid size-10 place-items-center rounded-full border border-line bg-card text-ink-soft transition hover:text-violet-deep">
      <span key={dark ? 'sun' : 'moon'} className="animate-pop">{dark ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}</span>
    </button>
  );
}

// Slow-moving colour blobs behind every page.
export function Aurora() {
  return (
    <div aria-hidden="true" className="aurora">
      <span className="a1" /><span className="a2" /><span className="a3" /><span className="a4" />
    </div>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const links = NAV[user ? user.role : 'guest'];
  const roleLabel = user ? { member: 'Member', manager: 'Manager · ' + user.branch, admin: 'Head office' }[user.role] : null;
  // The public landing page lays out its own full-width sections.
  const bare = location.pathname === '/' && !user;
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [location.pathname]);

  return (
    <div className="flex min-h-screen flex-col">
      <Aurora />
      <header className={cx('no-print sticky top-0 z-30 transition-all duration-300', scrolled ? 'py-2' : 'py-3')}>
        <div className={cx('mx-auto flex max-w-7xl items-center gap-3 px-3 transition-all duration-300 sm:px-4')}>
          <div className={cx('glass flex w-full items-center gap-3 rounded-full border border-line/80 py-2 pl-4 pr-2 transition-all duration-300', scrolled && 'shadow-float')}>
            <Link to={user ? HOME_BY_ROLE[user.role] : '/'} className="mr-1 shrink-0 transition hover:scale-105" aria-label="Kisti home"><Logo className="h-8" /></Link>
            <nav aria-label="Main" className="hidden min-w-0 flex-1 items-center gap-0.5 lg:flex">
              {links.map((l) => (
                <NavLink key={l.to} to={l.to} end={l.end}
                  className={({ isActive }) => cx('relative rounded-full px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap transition duration-200', isActive ? 'bg-brand-gradient text-white shadow-md shadow-brand/30' : 'text-ink-soft hover:bg-violet-soft hover:text-violet-deep')}>
                  {l.label}
                </NavLink>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-2">
              <ThemeToggle />
              {user ? (
                <>
                  <div className="hidden items-center gap-2.5 sm:flex">
                    <span className="grid size-10 place-items-center rounded-full bg-brand-gradient font-display text-sm font-bold text-white shadow-md shadow-brand/30">{initials(user.name)}</span>
                    <div className="hidden leading-tight xl:block">
                      <div className="text-sm font-semibold text-ink">{user.name}</div>
                      <div className="text-xs text-ink-soft">{roleLabel}</div>
                    </div>
                  </div>
                  <button type="button" onClick={() => { logout(); navigate('/login'); }} aria-label="Log out" title="Log out"
                    className="btn-3d grid size-10 place-items-center rounded-full border border-line bg-card text-ink-soft transition hover:text-bad"><LogOut className="size-[18px]" /></button>
                </>
              ) : (
                <>
                  <Link to="/login" className="inline-flex h-10 items-center rounded-full px-3 text-sm font-semibold text-ink hover:bg-violet-soft sm:px-4">Log in</Link>
                  <Link to="/signup" className="btn-gradient inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold text-white sm:px-5">Sign up</Link>
                </>
              )}
            </div>
          </div>
        </div>
        {/* Smaller screens: a scrollable row of pills under the header */}
        <nav aria-label="Main (mobile)" className="mx-auto mt-2 flex max-w-7xl gap-1.5 overflow-x-auto px-3 pb-1 [scrollbar-width:none] sm:px-4 lg:hidden">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end}
              className={({ isActive }) => cx('shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold backdrop-blur', isActive ? 'border-transparent bg-brand-gradient text-white shadow-md shadow-brand/30' : 'border-line bg-card/80 text-ink-soft transition hover:bg-violet-soft hover:text-violet-deep')}>
              {l.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className={bare ? 'w-full flex-1' : 'mx-auto w-full max-w-6xl flex-1 px-4 py-8'}>
        <div key={location.pathname} className="animate-page">
          <Outlet />
        </div>
      </main>
      <Footer />
    </div>
  );
}
