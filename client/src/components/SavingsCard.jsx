// A 3D savings card that tilts towards the mouse (Feature 1, Member-1).
import { Sparkles } from 'lucide-react';
import { CountUp, Tilt, cx } from './ui';
import { fmtDate } from '../lib/format';

export default function SavingsCard({ accountNo, name, balance, openedAt, samity, className = '' }) {
  return (
    <Tilt max={14} scale={1.03} className={cx('relative aspect-[1.62] w-full max-w-md rounded-[1.9rem] text-white shadow-[0_30px_60px_-20px_rgb(139_92_246/0.65)]', className)}>
      {/* Background layer (clipped to the rounded card) */}
      <div aria-hidden="true" className="bg-mesh absolute inset-0 overflow-hidden rounded-[inherit]">
        <div className="animate-spin-slow absolute -right-16 -top-16 size-64 rounded-full border-[18px] border-white/10" />
        <div className="absolute -bottom-24 -left-10 size-72 rounded-full bg-white/10 blur-2xl" />
        <svg className="absolute inset-0 size-full opacity-20" viewBox="0 0 400 250" preserveAspectRatio="none"><path d="M0 180 C 80 140, 160 220, 240 170 S 360 120, 400 150 L400 250 L0 250 Z" fill="#fff" /></svg>
      </div>
      {/* Raised content */}
      <div className="relative flex h-full flex-col justify-between p-6 sm:p-7" style={{ transformStyle: 'preserve-3d' }}>
        <div className="pop-out-sm flex items-start justify-between">
          <div>
            <div className="font-bn text-lg font-semibold leading-none">সঞ্চয় হিসাব</div>
            <div className="mt-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-white/75">Kisti savings</div>
          </div>
          <img src="/brand/kisti-app-icon.png" alt="" className="size-10 rounded-xl bg-white/90 p-1 shadow-lg" />
        </div>
        <div className="pop-out">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-white/80"><Sparkles className="size-3.5" /> Balance</div>
          <div className="font-display text-4xl font-extrabold tracking-tight drop-shadow-[0_4px_14px_rgb(0_0_0/0.25)] sm:text-5xl">৳<CountUp value={balance} /></div>
        </div>
        <div className="pop-out-sm flex items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="font-mono text-sm tracking-[0.25em] text-white/90">{accountNo || 'SA-····'}</div>
            <div className="truncate text-sm font-semibold">{name}</div>
          </div>
          <div className="shrink-0 text-right text-[11px] leading-tight text-white/80">
            {samity && <div>{samity} samity</div>}
            <div>Since {openedAt ? fmtDate(openedAt) : '—'}</div>
          </div>
        </div>
      </div>
    </Tilt>
  );
}
