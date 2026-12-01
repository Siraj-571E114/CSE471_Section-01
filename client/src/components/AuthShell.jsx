import { Link } from 'react-router-dom';
import { ArrowLeft, Flag, ReceiptText, ShieldCheck, Users } from 'lucide-react';
import { ThemeToggle } from './Layout';
import { AuthFooter } from './Footer';

// Full-screen layout for the login and sign-up pages: brand panel on the left (large screens), the form on the right.
export default function AuthShell({ panel = 'receipt', children }) {
  return (
    <div className="grid min-h-screen bg-paper lg:grid-cols-2">
      <BrandPanel variant={panel} />
      <main className="flex min-w-0 flex-col px-5 py-5 sm:px-10">
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-ink-soft hover:bg-sunk hover:text-ink">
            <ArrowLeft className="size-4" /> Home
          </Link>
          <ThemeToggle />
        </div>
        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-10">
          {/* Small screens get the logo here because the brand panel is hidden */}
          <Link to="/" aria-label="Kisti home" className="mb-8 self-start lg:hidden">
            <img src="/brand/kisti-mark-dark-text.png" alt="কিস্তি Kisti" className="h-10 w-auto dark:hidden" />
            <img src="/brand/kisti-mark-light-text.png" alt="কিস্তি Kisti" className="hidden h-10 w-auto dark:block" />
          </Link>
          {children}
        </div>
        <AuthFooter />
      </main>
    </div>
  );
}

function BrandPanel({ variant }) {
  return (
    <aside className="relative hidden overflow-hidden bg-[#1c1d21] p-10 text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col xl:p-14">
      <img aria-hidden="true" alt="" src="/images/tailor-shop.jpg" className="pointer-events-none absolute inset-0 size-full object-cover opacity-30 grayscale" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1c1d21] via-[#1c1d21]/85 to-[#1c1d21]/40" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-32 -top-32 size-[28rem] rounded-full bg-[#ff4f8b]/25 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 -left-24 size-[24rem] rounded-full bg-[#ff4f8b]/10 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.06]" style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '22px 22px' }} />

      <Link to="/" aria-label="Kisti home" className="relative self-start">
        <img src="/brand/kisti-mark-light-text.png" alt="কিস্তি Kisti" className="h-11 w-auto" />
      </Link>

      <div className="relative mt-auto">
        <p className="font-bn text-2xl font-medium text-[#ff86b0]">প্রতি কিস্তিতে ভরসা</p>
        {variant === 'receipt' ? <ReceiptStory /> : <JoinStory />}
      </div>
    </aside>
  );
}

function ReceiptStory() {
  return (
    <>
      <h2 className="mt-3 max-w-md font-display text-4xl font-extrabold leading-[1.1] tracking-tight xl:text-5xl">Every taka you save or repay, on record.</h2>
      <div className="mt-10 max-w-sm -rotate-1 rounded-3xl bg-white p-5 text-[#26272b] shadow-2xl shadow-black/40">
        <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-[0.14em] text-[#5d5f68]">
          <span className="inline-flex items-center gap-1.5"><ReceiptText className="size-3.5 text-[#c92c63]" /> Receipt R-0512</span>
          <span>Sat · 10:42</span>
        </div>
        <div className="mt-3 flex items-end justify-between border-b border-dashed border-[#e0ddd9] pb-3">
          <div>
            <div className="text-sm text-[#5d5f68]">Savings deposit · Shapla samity</div>
            <div className="font-display text-3xl font-extrabold tabular">৳500</div>
          </div>
          <span className="rounded-full bg-[#dff3e7] px-2.5 py-1 text-xs font-semibold text-[#23804f]">Recorded</span>
        </div>
        <div className="mt-3 flex justify-between text-sm"><span className="text-[#5d5f68]">New balance</span><span className="font-semibold tabular">৳9,700</span></div>
      </div>
      <p className="mt-3 text-xs text-white/40">Example receipt</p>
      <ul className="mt-10 grid gap-4 text-sm text-white/75 xl:grid-cols-3">
        <li className="flex gap-2.5"><ReceiptText className="size-4 shrink-0 text-[#ff86b0]" /> A receipt number for every payment</li>
        <li className="flex gap-2.5"><ShieldCheck className="size-4 shrink-0 text-[#ff86b0]" /> Entries are never edited, only reversed with a reason</li>
        <li className="flex gap-2.5"><Flag className="size-4 shrink-0 text-[#ff86b0]" /> Flag anything that looks wrong</li>
      </ul>
    </>
  );
}

function JoinStory() {
  const steps = [
    ['Apply or activate', 'New members apply with their NID. Members who joined at the branch switch on online access.'],
    ['The branch checks it', 'Your branch manager matches your details with the branch records.'],
    ['Join your samity', 'Meet weekly, save and repay. Every entry shows up in your account.']
  ];
  return (
    <>
      <h2 className="mt-3 max-w-md font-display text-4xl font-extrabold leading-[1.1] tracking-tight xl:text-5xl">One account for your savings, loans and samity.</h2>
      <ol className="mt-10 max-w-md space-y-5">
        {steps.map(([title, text], i) => (
          <li key={title} className="flex gap-4">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/10 font-display text-sm font-bold text-[#ff86b0] ring-1 ring-white/15">{i + 1}</span>
            <div>
              <div className="font-semibold">{title}</div>
              <p className="mt-0.5 text-sm leading-relaxed text-white/65">{text}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-10 flex items-center gap-2 text-sm text-white/60"><Users className="size-4 text-[#ff86b0]" /> Branch staff accounts are approved by head office.</p>
    </>
  );
}
