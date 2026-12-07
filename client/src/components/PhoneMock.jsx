// A phone in 3D showing SMS bubbles, so members (and the demo) can see the texts Kisti sent (Feature 4, Member-4).
import { useEffect, useRef } from 'react';
import { BatteryFull, Signal, Wifi } from 'lucide-react';
import { fmtDateTime } from '../lib/format';
import { cx } from './ui';

export default function PhoneMock({ messages, phone, className = '' }) {
  const box = useRef(null);
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [messages]);
  const ordered = [...messages].reverse(); // oldest first, newest at the bottom like a real phone
  return (
    <div className={cx('group mx-auto w-full max-w-[330px]', className)} style={{ perspective: '1400px' }}>
      <div className="relative rounded-[3rem] bg-gradient-to-b from-[#2a2140] to-[#120c22] p-3 shadow-[0_40px_80px_-30px_rgb(76_29_149/0.7),inset_0_0_0_2px_rgb(255_255_255/0.08)] transition-transform duration-700 [transform:rotateY(-16deg)_rotateX(6deg)] group-hover:[transform:rotateY(0)_rotateX(0)]">
        <div className="relative overflow-hidden rounded-[2.4rem] bg-[#f6f2fb] dark:bg-[#0f0b1c]">
          <div className="absolute left-1/2 top-2 z-10 h-6 w-24 -translate-x-1/2 rounded-full bg-black" />
          <div className="flex items-center justify-between px-6 pb-2 pt-3 text-[11px] font-semibold text-ink">
            <span>9:41</span>
            <span className="flex items-center gap-1"><Signal className="size-3" /><Wifi className="size-3" /><BatteryFull className="size-3.5" /></span>
          </div>
          <div className="flex flex-col items-center gap-1 border-b border-line/70 pb-3 pt-2">
            <span className="grid size-11 place-items-center rounded-full bg-brand-gradient font-display text-base font-bold text-white shadow-md">K</span>
            <span className="text-xs font-semibold text-ink">KISTI</span>
            <span className="text-[10px] text-ink-soft">to {phone}</span>
          </div>
          <div ref={box} className="flex h-[440px] flex-col gap-2.5 overflow-y-auto px-3 py-4">
            {!ordered.length && <p className="m-auto max-w-[12rem] text-center text-xs text-ink-soft">No messages yet. Kisti texts you when something important happens.</p>}
            {ordered.map((m, i) => (
              <div key={m.id} className="animate-bubble flex flex-col items-start" style={{ animationDelay: Math.min(i, 8) * 0.06 + 's' }}>
                <div className="max-w-[88%] rounded-[1.2rem] rounded-bl-md bg-white px-3.5 py-2.5 text-[13px] leading-snug text-[#1b1530] shadow-sm dark:bg-[#2a2140] dark:text-[#f7f3ff]">{m.text}</div>
                <span className="mt-1 pl-1 text-[10px] text-ink-soft">{fmtDateTime(m.at)}{m.status === 'failed' ? ' · not delivered' : ''}</span>
              </div>
            ))}
          </div>
          <div className="mx-3 mb-4 flex h-9 items-center rounded-full border border-line bg-card px-4 text-xs text-ink-soft">Text message</div>
        </div>
      </div>
    </div>
  );
}
