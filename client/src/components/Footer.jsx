import { Link } from 'react-router-dom';
import { Clock, Mail, MapPin } from 'lucide-react';
import Logo from './Logo';
import { useAuth, HOME_BY_ROLE } from '../lib/auth';

export const CONTACT = {
  address: ['Kha-224, Merul Badda', 'Dhaka 1212, Bangladesh'],
  email: 'cse471_group07@gmail.com',
  hours: 'Sunday to Thursday, 9:00 am – 5:00 pm'
};

// Social profiles (placeholders until the real pages exist).
const SOCIAL = [
  { name: 'Facebook', href: 'https://www.facebook.com/', icon: FacebookIcon },
  { name: 'X (Twitter)', href: 'https://x.com/', icon: XIcon },
  { name: 'LinkedIn', href: 'https://www.linkedin.com/', icon: LinkedInIcon }
];

const LOANS = { title: 'Loans and savings', links: [['/loans', 'Loan products'], ['/loans/calculator', 'Loan calculator'], ['/apply', 'Become a member'], ['/apply/status', 'Application status'], ['/help', 'Help and FAQ']] };
const GUEST = [['/login', 'Log in'], ['/signup', 'Create an account'], ['/signup?as=member', 'Activate online access'], ['/signup?as=staff', 'Staff sign-up']];
const SIGNED_IN = {
  member: [['/me/savings', 'My savings'], ['/me/loans', 'My loans'], ['/me/repay', 'My instalments'], ['/me/statements', 'Statements'], ['/me/messages', 'My SMS'], ['/me/complaints', 'My complaints']],
  manager: [['/manage/queue', 'AI priority queue'], ['/manage/loans', 'Loan review'], ['/manage/withdrawals', 'Withdrawals'], ['/manage/risk', 'Overdue and risk'], ['/manage/samities', 'Samities'], ['/manage/sms', 'SMS log']],
  admin: [['/admin/queue', 'AI priority queue'], ['/admin/loans', 'All loans'], ['/admin/risk', 'Overdue and risk'], ['/admin/jobs', 'Jobs and emails'], ['/admin/audit', 'Audit log'], ['/admin/staff', 'Staff']]
};

export function SocialLinks({ className = '' }) {
  return (
    <div className={'flex items-center gap-2 ' + className}>
      {SOCIAL.map(({ name, href, icon: Icon }) => (
        <a key={name} href={href} target="_blank" rel="noopener noreferrer" aria-label={'Kisti on ' + name} title={name}
          className="grid size-9 place-items-center rounded-full border border-line bg-card text-ink-soft transition hover:border-brand/50 hover:text-brand-deep">
          <Icon className="size-4" />
        </a>
      ))}
    </div>
  );
}

export default function Footer() {
  const { user } = useAuth();
  const year = new Date().getFullYear();
  const COLUMNS = [LOANS, { title: 'Your account', links: user ? [[HOME_BY_ROLE[user.role], 'My dashboard'], ...SIGNED_IN[user.role]] : GUEST }];
  return (
    <footer className="no-print border-t border-line bg-card/60">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.3fr]">
        <div>
          <Logo className="h-9" />
          <p className="mt-2 font-bn text-sm text-brand-deep">প্রতি কিস্তিতে ভরসা</p>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink-soft">
            Savings and small loans for families in Dhaka, through weekly samity meetings. Every payment gets a receipt, and every record stays open to the member.
          </p>
          <SocialLinks className="mt-5" />
        </div>

        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="text-sm font-semibold text-ink">{col.title}</h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {col.links.map(([to, label]) => (
                <li key={to}><Link to={to} className="text-ink-soft hover:text-brand-deep">{label}</Link></li>
              ))}
            </ul>
          </nav>
        ))}

        <div>
          <h2 className="text-sm font-semibold text-ink">Head office</h2>
          <ul className="mt-4 space-y-3.5 text-sm text-ink-soft">
            <li className="flex gap-2.5">
              <MapPin className="mt-0.5 size-4 shrink-0 text-brand-deep" />
              <address className="not-italic leading-relaxed">{CONTACT.address[0]}<br />{CONTACT.address[1]}</address>
            </li>
            <li className="flex gap-2.5">
              <Mail className="mt-0.5 size-4 shrink-0 text-brand-deep" />
              <a href={'mailto:' + CONTACT.email} className="break-all hover:text-brand-deep">{CONTACT.email}</a>
            </li>
            <li className="flex gap-2.5">
              <Clock className="mt-0.5 size-4 shrink-0 text-brand-deep" />
              <span className="leading-relaxed">{CONTACT.hours}<br /><span className="text-xs">Samity meetings run on their own weekday</span></span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-ink-soft sm:flex-row sm:items-center sm:justify-between">
          <span>© {year} Kisti. All rights reserved.</span>
          <span>Service charge never above 24% a year on a declining balance, as set by the Microcredit Regulatory Authority.</span>
        </div>
      </div>
    </footer>
  );
}

// Small footer for the full-screen login and sign-up pages.
export function AuthFooter() {
  return (
    <footer className="flex flex-col items-center gap-3 border-t border-line pt-5 text-xs text-ink-soft">
      <SocialLinks />
      <p className="text-center leading-relaxed">
        {CONTACT.address.join(', ')} · <a href={'mailto:' + CONTACT.email} className="hover:text-brand-deep">{CONTACT.email}</a>
      </p>
      <p>© {new Date().getFullYear()} Kisti</p>
    </footer>
  );
}

function FacebookIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M13.5 21.9v-7.4H16l.4-3h-2.9V9.6c0-.9.3-1.5 1.5-1.5h1.5V5.4c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.3H8.1v3h2.5v7.4a10 10 0 1 1 2.9 0z" />
    </svg>
  );
}
function XIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.2-8.3L1.9 3h6.4l4.4 5.8L17.8 3zm-1.1 16.2h1.7L7.4 4.7H5.5l11.2 14.5z" />
    </svg>
  );
}
function LinkedInIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M20.4 2H3.6C2.7 2 2 2.7 2 3.6v16.8c0 .9.7 1.6 1.6 1.6h16.8c.9 0 1.6-.7 1.6-1.6V3.6c0-.9-.7-1.6-1.6-1.6zM8 19H5V9.5h3V19zM6.5 8.2a1.7 1.7 0 1 1 0-3.5 1.7 1.7 0 0 1 0 3.5zM19 19h-3v-4.6c0-1.1 0-2.5-1.5-2.5S12.7 13 12.7 14.3V19h-3V9.5h2.9v1.3c.4-.8 1.4-1.6 2.9-1.6 3.1 0 3.6 2 3.6 4.7V19z" />
    </svg>
  );
}
