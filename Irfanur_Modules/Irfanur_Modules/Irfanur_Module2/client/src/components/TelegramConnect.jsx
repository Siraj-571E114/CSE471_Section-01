// Telegram instead of SMS (Module 2, Member-4). Logged in: a one-time "Connect Telegram" link.
// Not logged in (applicants): open the bot and share the phone number. Kisti messages then go to Telegram.
import { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, Send, Unlink } from 'lucide-react';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import { useToast } from '../lib/toast';
import { fmtDateTime } from '../lib/format';
import { Button, Card, cx } from './ui';

const TgIcon = ({ className }) => (
  <span className={cx('grid place-items-center rounded-2xl bg-[#229ED9] text-white shadow-lg shadow-[#229ED9]/30', className)}><Send className="size-5 -translate-x-px rotate-[-8deg]" /></span>
);

export function TelegramConnect({ className = '' }) {
  const toast = useToast();
  const { data, reload } = useApi('/telegram/me');
  const [waiting, setWaiting] = useState(false);
  const [busy, setBusy] = useState(false);

  // While the member is in Telegram, check every 3 s whether the link worked (for up to 5 minutes).
  useEffect(() => {
    if (!waiting) return undefined;
    const started = Date.now();
    const t = setInterval(async () => {
      try {
        const r = await api('/telegram/me');
        if (r.data.connected) { setWaiting(false); reload(); toast('Telegram connected. Kisti messages will come there.'); }
      } catch { /* keep waiting */ }
      if (Date.now() - started > 5 * 60000) setWaiting(false);
    }, 3000);
    return () => clearInterval(t);
  }, [waiting, reload, toast]);

  if (!data || !data.configured) return null;
  const connect = async () => {
    const win = window.open('', '_blank'); // open inside the click so pop-up blockers allow it
    setBusy(true);
    try {
      const r = await api('/telegram/me/link', { method: 'POST' });
      if (win) win.location.href = r.data.url; else window.location.href = r.data.url;
      setWaiting(true);
    } catch (e) { if (win) win.close(); toast(e.message, 'bad'); } finally { setBusy(false); }
  };
  const disconnect = async () => {
    setBusy(true);
    try { toast((await api('/telegram/me', { method: 'DELETE' })).message); reload(); } catch (e) { toast(e.message, 'bad'); } finally { setBusy(false); }
  };

  return (
    <Card className={cx('p-6', className)}>
      <div className="flex flex-wrap items-center gap-4">
        <TgIcon className="size-12" />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-xl font-bold text-ink">Messages on Telegram <span className="font-bn text-base font-medium text-ink-soft">· টেলিগ্রামে বার্তা</span></h2>
          {data.connected
            ? <p className="text-sm text-ink-soft"><CheckCircle2 className="mr-1 inline size-4 text-ok" />Connected{data.telegramName ? ' as ' + data.telegramName : ''} since {fmtDateTime(data.linkedAt)}. Kisti messages for {data.phone} come to Telegram, free.</p>
            : <p className="text-sm text-ink-soft">Get every Kisti message (loan, savings, receipts, complaints) in Telegram instead of SMS. Free, and it works on any phone with internet.</p>}
          {waiting && <p className="mt-1 text-sm font-semibold text-violet-deep">In Telegram, press <strong>Start</strong>. This page updates by itself.</p>}
        </div>
        {data.connected
          ? <Button variant="secondary" icon={Unlink} loading={busy} onClick={disconnect}>Disconnect</Button>
          : <Button icon={ExternalLink} loading={busy} onClick={connect}>{waiting ? 'Open Telegram again' : 'Connect Telegram'}</Button>}
      </div>
    </Card>
  );
}

// For people without a login (applicants): open the bot and share the phone number used in the form.
export function TelegramHint({ phone, className = '' }) {
  const { data } = useApi('/telegram/info');
  if (!data || !data.configured || !data.botUrl) return null;
  return (
    <div className={cx('flex items-start gap-3 rounded-2xl border border-[#229ED9]/40 bg-[#229ED9]/10 p-4 text-left text-sm', className)}>
      <TgIcon className="size-10 shrink-0" />
      <div className="text-ink">
        <div className="font-semibold">Get updates on Telegram (free)</div>
        <p className="mt-0.5 text-ink-soft">Open <a href={data.botUrl} target="_blank" rel="noreferrer" className="font-semibold text-violet-deep hover:underline">@{data.botUsername}</a>, press <strong>Start</strong>, then <strong>Share my phone number</strong>{phone ? ' (use ' + phone + ')' : ''}. Kisti messages about your application will come there.</p>
      </div>
    </div>
  );
}
