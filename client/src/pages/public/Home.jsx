import { Link } from 'react-router-dom';
import {
  ArrowRight, BadgeCheck, Calculator, CheckCircle2, FileSearch, Flag, IdCard, Landmark,
  ReceiptText, RotateCcw, ShieldCheck, Sparkles, TrendingUp, UserPlus, Users
} from 'lucide-react';

// Photos: Wikimedia Commons, CC BY 2.0. Credits are shown under each picture and in the footer.
const PHOTOS = {
  tailor: { src: '/images/tailor-shop.jpg', alt: 'A mother and daughter in their tailoring shop in Dhaka, with a sewing machine and fabric behind them', credit: 'Photo: DFID, CC BY 2.0' },
  samity: { src: '/images/samity-meeting.jpg', alt: 'A group of women sitting on mats in a circle at a community meeting in Bangladesh', credit: 'Photo: bri vos, CC BY 2.0' }
};

export default function Home() {
  return (
    <div className="overflow-x-clip">
      <Hero />
      <Proof />
      <HowItWorks />
      <Features />
      <Samity />
      <FinalCta />
    </div>
  );
}

/* ---------- Hero ---------- */
function Hero() {
  return (
    <section className="relative">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="bg-dots absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_20%,transparent_70%)]" />
        <div className="absolute -top-40 right-[-10%] size-[36rem] rounded-full bg-brand/20 blur-3xl" />
        <div className="absolute -left-40 top-40 size-[28rem] rounded-full bg-[#ff9466]/15 blur-3xl" />
      </div>

      {/* Savings banner under the menu */}
      <div className="mx-auto max-w-6xl px-4 pt-6">
        <div className="animate-fade-up relative overflow-hidden rounded-[2rem] shadow-soft">
          <img src="/images/savings-jars.webp" alt="A hand dropping a coin into jars of coins that grow from small to large, each with a young plant" width="1024" height="538" fetchPriority="high" className="h-40 w-full object-cover object-[center_65%] sm:h-56 lg:h-64" />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-black/10 via-transparent to-black/25" />
          <div className="absolute bottom-3 right-3 rounded-full bg-white/85 px-3.5 py-1.5 text-xs font-semibold text-[#1d1e22] shadow-sm backdrop-blur sm:bottom-5 sm:right-5 sm:text-sm">
            <span className="font-bn">ছোট সঞ্চয়, বড় ভরসা</span> · Small savings, growing every week
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 pb-20 pt-10 sm:pt-12 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:pb-28 lg:pt-14">
        <div>
          <span className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-line bg-card/80 py-1 pl-1 pr-3.5 text-sm text-ink-soft shadow-sm backdrop-blur">
            <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand-deep">New</span>
            Savings and loans for samity members
          </span>
          <p className="animate-fade-up mt-6 font-bn text-lg text-brand-deep [animation-delay:60ms]">প্রতি কিস্তিতে ভরসা</p>
          <h1 className="animate-fade-up mt-2 font-display text-[2.75rem] font-extrabold leading-[1.02] tracking-tight text-ink [animation-delay:120ms] sm:text-6xl lg:text-[3.6rem] xl:text-[4rem]">
            Your savings <span className="whitespace-nowrap">and loans,</span>{' '}
            <span className="relative inline-block whitespace-nowrap">
              <span className="text-brand-gradient">on the record.</span>
              <svg aria-hidden="true" viewBox="0 0 420 24" preserveAspectRatio="none" className="absolute -bottom-2.5 left-0 h-3.5 w-full opacity-80"><path d="M4 18 C 110 14, 260 8, 412 4 C 415 4, 416 8, 412 9 C 300 14, 140 20, 8 22 C 2 22, 1 18, 4 18 Z" fill="var(--brand)" /></svg>
            </span>
          </h1>
          <p className="animate-fade-up mt-7 max-w-lg text-lg leading-relaxed text-ink-soft [animation-delay:180ms]">
            Every deposit and instalment gets a receipt number. Nothing is edited quietly: mistakes are reversed with a reason you can see.
          </p>
          <div className="animate-fade-up mt-9 flex flex-wrap gap-3 [animation-delay:240ms]">
            <Link to="/apply" className="group inline-flex h-12 items-center gap-2 rounded-full bg-brand-gradient px-7 font-semibold text-white shadow-lg shadow-brand/30 transition hover:shadow-xl hover:shadow-brand/40 hover:brightness-105">
              Become a member <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
            </Link>
            <Link to="/loans/calculator" className="inline-flex h-12 items-center gap-2 rounded-full border border-line bg-card px-7 font-semibold text-ink shadow-sm transition hover:border-ink/20">
              <Calculator className="size-4 text-ink-soft" /> Work out a loan
            </Link>
          </div>
          <ul className="animate-fade-up mt-10 flex flex-wrap gap-x-6 gap-y-3 text-sm text-ink-soft [animation-delay:300ms]">
            {['A receipt for every taka', 'Entries never edited', 'Charge capped at 24% a year'].map((t) => (
              <li key={t} className="flex items-center gap-2"><CheckCircle2 className="size-4 text-ok" /> {t}</li>
            ))}
          </ul>
        </div>

        <HeroPicture />
      </div>
    </section>
  );
}

function HeroPicture() {
  return (
    <figure className="animate-fade-up relative mx-auto w-full max-w-xl [animation-delay:200ms] lg:mr-0">
      <div className="absolute -inset-3 -z-10 rotate-2 rounded-[2.5rem] bg-brand-gradient opacity-20 blur-sm" aria-hidden="true" />
      <div className="overflow-hidden rounded-[2rem] border border-white/40 shadow-float">
        <img src={PHOTOS.tailor.src} alt={PHOTOS.tailor.alt} width="1400" height="933" fetchPriority="high" className="aspect-[4/3] w-full object-cover" />
      </div>

      {/* Floating receipt: the product's promise in one card */}
      <div aria-hidden="true" className="animate-float absolute -bottom-10 -left-3 w-60 rounded-2xl border border-line bg-card/95 p-4 shadow-float backdrop-blur sm:-left-10 sm:w-64">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
          <span className="inline-flex items-center gap-1.5"><ReceiptText className="size-3.5 text-brand-deep" /> R-0531</span>
          <span>Sat 10:42</span>
        </div>
        <div className="mt-2 font-display text-3xl font-extrabold tabular text-ink">৳500</div>
        <div className="text-xs text-ink-soft">Savings deposit · Shapla samity</div>
        <div className="mt-3 flex items-center justify-between border-t border-dashed border-line pt-3 text-xs">
          <span className="text-ink-soft">New balance <b className="tabular text-ink">৳9,700</b></span>
          <span className="inline-flex items-center gap-1 rounded-full bg-ok-soft px-2 py-0.5 font-semibold text-ok"><ShieldCheck className="size-3" /> Locked</span>
        </div>
      </div>

      {/* Floating on-time chip */}
      <div aria-hidden="true" className="absolute -right-2 top-6 flex items-center gap-3 rounded-2xl border border-line bg-card/95 py-2.5 pl-2.5 pr-4 shadow-float backdrop-blur sm:-right-6">
        <span className="grid size-9 place-items-center rounded-xl bg-ok-soft text-ok"><BadgeCheck className="size-5" /></span>
        <div className="leading-tight">
          <div className="font-display text-base font-bold tabular text-ink">30 / 30</div>
          <div className="text-xs text-ink-soft">instalments on time</div>
        </div>
      </div>

      <figcaption className="mt-3 pl-56 text-right text-[11px] text-ink-soft/80 sm:pl-60">Example receipt. {PHOTOS.tailor.credit}</figcaption>
    </figure>
  );
}

/* ---------- Proof strip ---------- */
function Proof() {
  const stats = [
    { value: '4.4 crore', label: 'people in Bangladesh save or borrow through microfinance' },
    { value: '≈ 40%', label: 'of microfinance funds are members’ own savings' },
    { value: '24%', label: 'the highest yearly charge allowed, on a declining balance' }
  ];
  return (
    <section className="border-y border-line bg-card/60">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-[1fr_2fr] md:items-center">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-ink">It is the member’s money.</h2>
          <p className="mt-2 text-sm text-ink-soft">So the member should see every taka of it. Figures from the Microcredit Regulatory Authority, June 2025.</p>
        </div>
        <dl className="grid gap-6 sm:grid-cols-3">
          {stats.map((s) => (
            <div key={s.value} className="border-l-2 border-brand/40 pl-4">
              <dt className="sr-only">{s.label}</dt>
              <dd className="font-display text-3xl font-extrabold tabular tracking-tight text-ink">{s.value}</dd>
              <dd className="mt-1 text-sm leading-snug text-ink-soft">{s.label}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/* ---------- How it works ---------- */
function SectionHead({ eyebrow, title, bn, children, center = true }) {
  return (
    <div className={center ? 'mx-auto max-w-2xl text-center' : 'max-w-xl'}>
      <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-brand-deep"><Sparkles className="size-3.5" /> {eyebrow}</div>
      <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-[2.6rem] sm:leading-[1.1]">{title}</h2>
      {bn && <p className="mt-1 font-bn text-lg text-ink-soft">{bn}</p>}
      {children && <p className="mt-4 text-lg leading-relaxed text-ink-soft">{children}</p>}
    </div>
  );
}

function HowItWorks() {
  const steps = [
    { icon: IdCard, title: 'Apply with your NID', bn: 'আবেদন করুন', text: 'Four short steps with your NID and a nominee. It takes about five minutes.', to: '/apply', cta: 'Start applying' },
    { icon: FileSearch, title: 'Your branch checks it', bn: 'যাচাই', text: 'The branch manager matches your details. Track it with your application number.', to: '/apply/status', cta: 'Check status' },
    { icon: Users, title: 'Save and repay weekly', bn: 'সমিতিতে যোগ দিন', text: 'Meet with your samity. Every deposit and instalment shows up in your account.', to: '/loans', cta: 'See loans' }
  ];
  return (
    <section className="mx-auto max-w-6xl px-4 py-24">
      <SectionHead eyebrow="How it works" title="From application to your first receipt" bn="তিনটি সহজ ধাপ" />
      <ol className="relative mt-14 grid gap-5 md:grid-cols-3">
        <div aria-hidden="true" className="absolute left-[16%] right-[16%] top-11 hidden border-t-2 border-dashed border-line md:block" />
        {steps.map((s, i) => (
          <li key={s.title} className="group relative rounded-3xl border border-line bg-card p-7 shadow-soft transition duration-300 hover:-translate-y-1 hover:border-brand/40">
            <div className="flex items-center justify-between">
              <span className="relative grid size-12 place-items-center rounded-2xl bg-brand-gradient text-white shadow-md shadow-brand/30"><s.icon className="size-5" /></span>
              <span className="font-display text-5xl font-extrabold text-ink/[0.07]">0{i + 1}</span>
            </div>
            <h3 className="mt-6 font-display text-xl font-bold text-ink">{s.title}</h3>
            <div className="font-bn text-sm text-ink-soft">{s.bn}</div>
            <p className="mt-3 text-sm leading-relaxed text-ink-soft">{s.text}</p>
            <Link to={s.to} className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-brand-deep">
              {s.cta} <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ---------- Features (bento) ---------- */
function Features() {
  return (
    <section className="relative bg-sunk/60 py-24">
      <div className="mx-auto max-w-6xl px-4">
        <SectionHead eyebrow="Built around the member’s money" title="A record you can trust, end to end">
          Every movement of money is written down once, shown to the member, and never quietly changed.
        </SectionHead>

        <div className="mt-14 grid gap-5 lg:grid-cols-6">
          {/* Ledger */}
          <article className="rounded-3xl border border-line bg-card p-7 shadow-soft lg:col-span-4">
            <FeatureTitle icon={ReceiptText} title="Every entry has a receipt number">
              Deposits and instalments are recorded at the samity meeting. A mistake is fixed with a linked reversal and a reason, so the history stays complete.
            </FeatureTitle>
            <div aria-hidden="true" className="mt-7 overflow-hidden rounded-2xl border border-line">
              {[
                { no: 'R-0531', what: 'Savings deposit', amt: '+৳500', tone: 'ok' },
                { no: 'R-0530', what: 'Loan instalment 12 of 12', amt: '৳3,310', tone: 'ink' },
                { no: 'R-0529', what: 'Reversal of R-0528: “entered twice”', amt: '−৳500', tone: 'warn', rev: true },
                { no: 'R-0528', what: 'Savings deposit', amt: '+৳500', tone: 'muted' }
              ].map((r) => (
                <div key={r.no} className="flex items-center gap-4 border-b border-line px-4 py-3 text-sm last:border-b-0 odd:bg-sunk/40">
                  <span className="w-16 shrink-0 font-mono text-xs text-ink-soft">{r.no}</span>
                  <span className={'flex min-w-0 flex-1 items-center gap-2 truncate ' + (r.tone === 'muted' ? 'text-ink-soft line-through' : 'text-ink')}>
                    {r.rev && <RotateCcw className="size-3.5 shrink-0 text-warn" />}{r.what}
                  </span>
                  <span className={'shrink-0 font-semibold tabular ' + ({ ok: 'text-ok', warn: 'text-warn', ink: 'text-ink', muted: 'text-ink-soft' }[r.tone])}>{r.amt}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-ink-soft">Example ledger</p>
          </article>

          {/* Flag */}
          <article className="flex flex-col rounded-3xl bg-[#1d1e22] p-7 text-white shadow-soft lg:col-span-2">
            <span className="grid size-11 place-items-center rounded-2xl bg-white/10 text-[#ff86b0] ring-1 ring-white/15"><Flag className="size-5" /></span>
            <h3 className="mt-5 font-display text-xl font-bold">Flag a wrong entry</h3>
            <p className="mt-2 text-sm leading-relaxed text-white/70">If something looks wrong, flag it from your transactions. It stays marked as disputed until head office resolves it.</p>
            <div aria-hidden="true" className="mt-auto pt-7">
              <div className="rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10">
                <div className="flex items-center justify-between text-xs text-white/60"><span>C-0107</span><span className="rounded-full bg-[#ff4f8b]/20 px-2 py-0.5 font-semibold text-[#ff86b0]">Disputed</span></div>
                <div className="mt-2 text-sm">“I paid ৳500, not ৳50.”</div>
              </div>
            </div>
          </article>

          {/* Calculator */}
          <article className="rounded-3xl border border-line bg-card p-7 shadow-soft lg:col-span-3">
            <FeatureTitle icon={Calculator} title="See the full cost before you apply">
              The calculator shows the instalment, the total, and every payment on a declining balance.
            </FeatureTitle>
            <div aria-hidden="true" className="mt-7 flex items-end justify-between gap-4 rounded-2xl bg-sunk/70 p-5">
              <div>
                <div className="text-xs text-ink-soft">৳35,000 over 12 months</div>
                <div className="font-display text-3xl font-extrabold tabular text-ink">৳3,310<span className="text-base font-semibold text-ink-soft"> /month</span></div>
              </div>
              <div className="flex h-14 items-end gap-1">
                {[100, 92, 84, 76, 68, 60, 52, 44, 36, 28, 20, 12].map((h, i) => (
                  <span key={i} className="w-2 rounded-full bg-brand-gradient" style={{ height: `${Math.max(h, 18)}%`, opacity: 0.35 + (i / 12) * 0.65 }} />
                ))}
              </div>
            </div>
            <Link to="/loans/calculator" className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-brand-deep">Open the calculator <ArrowRight className="size-4" /></Link>
          </article>

          {/* Ladder */}
          <article className="rounded-3xl border border-line bg-card p-7 shadow-soft lg:col-span-3">
            <FeatureTitle icon={TrendingUp} title="A limit that grows with your record">
              Each loan repaid on time raises the next limit, up to a level tied to your savings.
            </FeatureTitle>
            <div aria-hidden="true" className="mt-7 flex items-end gap-2">
              {[['20k', 36], ['25k', 50], ['31.5k', 64], ['39.5k', 80], ['46k', 96]].map(([label, h], i) => (
                <div key={label} className="flex flex-1 flex-col items-center gap-2">
                  <div
                    className={'w-full rounded-xl ' + (i === 3 ? 'bg-brand-gradient shadow-md shadow-brand/30' : i === 4 ? 'border-2 border-dashed border-line' : 'bg-brand-soft')}
                    style={{ height: h }}
                  />
                  <span className={'text-xs tabular ' + (i === 3 ? 'font-bold text-brand-deep' : 'text-ink-soft')}>৳{label}</span>
                </div>
              ))}
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

function FeatureTitle({ icon: Icon, title, children }) {
  return (
    <>
      <span className="grid size-11 place-items-center rounded-2xl bg-brand-soft text-brand-deep"><Icon className="size-5" /></span>
      <h3 className="mt-5 font-display text-xl font-bold text-ink">{title}</h3>
      <p className="mt-2 max-w-lg text-sm leading-relaxed text-ink-soft">{children}</p>
    </>
  );
}

/* ---------- Samity ---------- */
function Samity() {
  const points = [
    { icon: Users, text: 'Your samity meets on its own weekday, the same as always.' },
    { icon: ReceiptText, text: 'The branch manager records the meeting on one collection sheet.' },
    { icon: ShieldCheck, text: 'Once recorded, the sheet is locked. Fixes are reversals with a reason.' },
    { icon: Landmark, text: 'Branch staff accounts are approved by head office.' }
  ];
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-14 px-4 py-24 lg:grid-cols-2">
      <figure className="relative order-last lg:order-first">
        <div className="overflow-hidden rounded-[2rem] shadow-float">
          <img src={PHOTOS.samity.src} alt={PHOTOS.samity.alt} width="800" height="532" loading="lazy" className="aspect-[3/2] w-full object-cover" />
        </div>
        <div aria-hidden="true" className="absolute -bottom-6 right-4 rounded-2xl border border-line bg-card/95 px-5 py-4 shadow-float backdrop-blur sm:right-8">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-soft">Collection sheet</div>
          <div className="mt-1 flex items-baseline gap-2"><span className="font-display text-2xl font-extrabold tabular text-ink">18 / 20</span><span className="text-sm text-ink-soft">members paid</span></div>
          <div className="mt-2 h-1.5 w-44 overflow-hidden rounded-full bg-sunk"><div className="h-full w-[90%] rounded-full bg-brand-gradient" /></div>
        </div>
        <figcaption className="mt-10 text-[11px] text-ink-soft/80">Example figures. {PHOTOS.samity.credit}</figcaption>
      </figure>

      <div>
        <SectionHead center={false} eyebrow="Samity first" title="The weekly meeting, now with a clear record" bn="আপনার সমিতি, আপনার হিসাব" />
        <ul className="mt-8 space-y-4">
          {points.map((p) => (
            <li key={p.text} className="flex gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-card text-brand-deep shadow-sm"><p.icon className="size-[18px]" /></span>
              <p className="pt-2 leading-relaxed text-ink-soft">{p.text}</p>
            </li>
          ))}
        </ul>
        <Link to="/signup?as=member" className="mt-9 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-paper shadow-md transition hover:opacity-90">
          Already a member? Switch on online access <ArrowRight className="size-4" />
        </Link>
      </div>
    </section>
  );
}

/* ---------- Final call to action ---------- */
function FinalCta() {
  return (
    <section className="mx-auto max-w-6xl px-4 pb-24">
      <div className="relative overflow-hidden rounded-[2.5rem] bg-[#1d1e22] px-6 py-16 text-center text-white sm:px-12">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-[#ff4f8b]/35 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 -left-16 size-96 rounded-full bg-[#ff9466]/20 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '22px 22px' }} />
        <div className="relative">
          <p className="font-bn text-xl text-[#ff86b0]">আজই শুরু করুন</p>
          <h2 className="mx-auto mt-2 max-w-2xl font-display text-3xl font-extrabold tracking-tight sm:text-5xl sm:leading-[1.05]">Start with five minutes and your NID.</h2>
          <p className="mx-auto mt-4 max-w-lg text-white/70">Apply for membership online, or work out a loan first. No account needed for either.</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link to="/apply" className="inline-flex h-12 items-center gap-2 rounded-full bg-brand-gradient px-7 font-semibold text-white shadow-lg shadow-black/30 transition hover:brightness-105">
              <UserPlus className="size-4" /> Become a member
            </Link>
            <Link to="/loans/calculator" className="inline-flex h-12 items-center gap-2 rounded-full bg-white/10 px-7 font-semibold text-white ring-1 ring-white/20 backdrop-blur transition hover:bg-white/15">
              <Calculator className="size-4" /> Work out a loan
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
