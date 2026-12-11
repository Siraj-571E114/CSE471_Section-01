// Feature 4 (Member-4), staff side: every SMS with its delivery status. Failed ones can be sent again.
import { useEffect, useState } from 'react';
import { AlertTriangle, ChevronDown, MessageSquareText, RefreshCw, Search, Send, Zap } from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { useApi } from '../../lib/useApi';
import { api } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { fmtDateTime, timeAgo } from '../../lib/format';
import { Badge, Button, Card, CountUp, Empty, ErrorBox, Field, Input, PageHeader, Select, Skeleton, StatusBadge, Tabs, cx } from '../../components/ui';

const PROVIDER = { simulated: 'Demo mode', telegram: 'Telegram bot', sendmysms: 'SendMySMS', alpha: 'Alpha SMS', bulksmsbd: 'BulkSMSBD', twilio: 'Twilio' };

function TestSms() {
  const toast = useToast();
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const send = async () => {
    setBusy(true); setErr(null);
    try { const r = await api('/sms/test', { method: 'POST', body: { phone } }); toast(r.message, r.data.status === 'failed' ? 'bad' : 'ok'); } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Send a test message" id="testPhone" className="flex-1" error={err && err.message} hint="Checks that Telegram (or the SMS gateway) works. On Telegram, the number must be connected first.">
          <Input id="testPhone" inputMode="tel" placeholder="01712345678" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </Field>
        <Button icon={Send} loading={busy} disabled={phone.replace(/\D/g, '').length < 11} onClick={send} className="mb-6">Send test</Button>
      </div>
    </Card>
  );
}

export default function SmsLog() {
  const { user } = useAuth();
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [event, setEvent] = useState('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(null);
  const [retrying, setRetrying] = useState(null);
  useEffect(() => { const t = setTimeout(() => setQuery(q.trim()), 300); return () => clearTimeout(t); }, [q]);
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (event) params.set('event', event);
  if (query) params.set('q', query);
  const { data, loading, error, reload } = useApi('/sms/logs?' + params.toString());

  const retry = async (id) => {
    setRetrying(id);
    try { const r = await api('/sms/logs/' + id + '/retry', { method: 'POST' }); toast(r.message, r.data.status === 'failed' ? 'bad' : 'ok'); reload(); } catch (e) { toast(e.message, 'bad'); } finally { setRetrying(null); }
  };
  const c = data ? data.counts : {};

  return (
    <div>
      <PageHeader eyebrow="Notifications (Telegram / SMS)" title="Message log" bn="এসএমএস" subtitle="Members get a message when a membership or loan is decided, when a loan is disbursed, and when a complaint is answered." />
      {data && (
        <div className={cx('mb-6 flex flex-wrap items-center gap-4 rounded-[1.5rem] border px-5 py-4', data.provider === 'simulated' ? 'border-violet/30 bg-violet-soft' : 'border-ok/30 bg-ok-soft')}>
          <span className={cx('grid size-11 place-items-center rounded-2xl text-white shadow-lg', data.provider === 'simulated' ? 'bg-gradient-to-br from-violet to-brand' : 'bg-gradient-to-br from-ok to-teal')}>{data.provider === 'simulated' ? <AlertTriangle className="size-5" /> : <Zap className="size-5" />}</span>
          <div className="min-w-0 flex-1 text-ink">
            <div className="font-display text-lg font-bold">Gateway: {PROVIDER[data.provider]}</div>
            <p className="text-sm text-ink-soft">{data.provider === 'simulated' ? 'No message channel in .env, so messages are logged as "Simulated" and shown in the member\'s Messages page. Add TELEGRAM_BOT_TOKEN (free) to send them on Telegram.' : data.provider === 'telegram' ? 'Messages go to Telegram through @' + (data.telegram.botUsername || 'your bot') + '. ' + data.telegram.connected + ' people have connected. Someone who has not connected yet shows as Failed with "Not on Telegram yet"; press Send again once they connect.' : 'Messages are sent through ' + PROVIDER[data.provider] + '.'}</p>
          </div>
          <div className="flex gap-6 text-center">
            {['delivered', 'sent', 'simulated', 'failed'].map((s) => <div key={s}><div className={cx('font-display text-2xl font-extrabold', s === 'failed' && c.failed ? 'text-bad' : 'text-ink')}><CountUp value={c[s] || 0} /></div><div className="text-xs capitalize text-ink-soft">{s}</div></div>)}
          </div>
        </div>
      )}
      {user.role === 'admin' && <div className="mb-6"><TestSms /></div>}

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Tabs label="Status" value={status} onChange={setStatus} tabs={[{ value: '', label: 'All', count: data ? data.total : undefined }, ...['delivered', 'sent', 'simulated', 'queued', 'failed'].map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1), count: c[s] }))]} />
        <Select aria-label="Event" value={event} onChange={(e) => setEvent(e.target.value)} className="w-auto">
          <option value="">Every event</option>
          {data && Object.entries(data.events).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft" />
          <Input aria-label="Search messages" placeholder="Phone, name, M-…, KST-A-…" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      {loading && <Skeleton rows={5} />}
      <ErrorBox error={error} onRetry={reload} />
      {data && !data.logs.length && <Empty icon={MessageSquareText} title="No messages">{status || event || query ? 'Nothing matches these filters.' : 'Messages appear here as soon as one is sent.'}</Empty>}
      <ul className="stagger flex flex-col gap-3">
        {(data ? data.logs : []).map((l) => (
          <li key={l.id}>
            <Card className={cx('p-4 sm:p-5', l.status === 'failed' && 'ring-1 ring-bad/40')}>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="violet">{l.eventLabel}</Badge>
                <span className="font-semibold text-ink">{l.recipientName || l.to}</span>
                <span className="font-mono text-xs text-ink-soft">{l.to}</span>
                {l.ref && <span className="rounded-md bg-sunk px-1.5 py-0.5 font-mono text-xs text-ink-soft">{l.ref}</span>}
                <span className="ml-auto flex items-center gap-2"><span className="text-xs text-ink-soft" title={fmtDateTime(l.createdAt)}>{timeAgo(l.createdAt)}</span><StatusBadge status={l.status} /></span>
              </div>
              <div className="mt-3 flex gap-3">
                <div className="max-w-2xl rounded-[1.1rem] rounded-tl-md bg-sunk px-4 py-2.5 text-sm text-ink">{l.text}</div>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-soft">
                <span>{PROVIDER[l.provider]}</span><span>{l.segments} part{l.segments > 1 ? 's' : ''}</span><span>{l.attempts} attempt{l.attempts === 1 ? '' : 's'}</span><span>by {l.sentBy}</span>
                {l.error && <span className="font-semibold text-bad">{l.error}</span>}
                <button type="button" onClick={() => setOpen(open === l.id ? null : l.id)} className="inline-flex items-center gap-1 font-semibold text-violet-deep hover:underline">Status history <ChevronDown className={cx('size-3.5 transition', open === l.id && 'rotate-180')} /></button>
                {l.status === 'failed' && <Button size="sm" variant="secondary" icon={RefreshCw} loading={retrying === l.id} onClick={() => retry(l.id)} className="ml-auto">Send again</Button>}
              </div>
              {open === l.id && (
                <ol className="animate-rise mt-3 flex flex-col gap-1 border-t border-line pt-3 text-xs">
                  {l.statusHistory.map((h, i) => <li key={i} className="flex gap-3"><span className="w-32 shrink-0 text-ink-soft">{fmtDateTime(h.at)}</span><StatusBadge status={h.status} /><span className="text-ink">{h.note}</span></li>)}
                </ol>
              )}
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
