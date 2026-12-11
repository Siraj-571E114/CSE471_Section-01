// Feature 4 (Member-4), member side: every message Kisti has sent to this member (Telegram or SMS).
import { BellRing, CheckCheck, MessageSquareText } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { fmtDateTime } from '../../lib/format';
import { Card, Empty, ErrorBox, IconTile, PageHeader, Skeleton, StatusBadge } from '../../components/ui';
import PhoneMock from '../../components/PhoneMock';
import { TelegramConnect } from '../../components/TelegramConnect';

const WHEN = [
  'Your membership is approved or rejected',
  'A loan is approved, rejected, sent back for changes or disbursed',
  'Staff answer or resolve your complaint'
];

export default function Messages() {
  const { data, loading, error, reload } = useApi('/sms/mine');
  return (
    <div>
      <PageHeader eyebrow="Messages" title="Messages" bn="বার্তা" subtitle="Kisti messages you on Telegram (or by SMS) when something important happens. Here is every message we have sent you." />
      <TelegramConnect className="mb-6" />
      {loading && <Skeleton rows={4} />}
      <ErrorBox error={error} onRetry={reload} />
      {data && (
        <div className="grid items-start gap-8 lg:grid-cols-[360px_1fr]">
          <PhoneMock messages={data.messages} phone={data.phone} />
          <div className="flex flex-col gap-4">
            <Card className="bg-brand-gradient-soft p-6">
              <div className="flex items-center gap-3"><IconTile icon={BellRing} /><h2 className="font-display text-xl font-bold text-ink">You get a message when…</h2></div>
              <ul className="mt-4 space-y-2">{WHEN.map((w) => <li key={w} className="flex gap-2 text-ink"><CheckCheck className="mt-0.5 size-4 shrink-0 text-brand" />{w}</li>)}</ul>
              <p className="mt-3 text-sm text-ink-soft">Messages are for <strong className="text-ink">{data.phone}</strong>. If your number changes, tell your branch.</p>
            </Card>
            {!data.messages.length ? <Empty icon={MessageSquareText} title="No messages yet" /> : (
              <ul className="stagger flex flex-col gap-3">
                {data.messages.map((m) => (
                  <li key={m.id}>
                    <Card className="p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-ink">{m.eventLabel}</span>
                        {m.ref && <span className="font-mono text-xs text-ink-soft">{m.ref}</span>}
                        <span className="ml-auto"><StatusBadge status={m.status} /></span>
                      </div>
                      <p className="mt-1.5 text-sm text-ink-soft">{m.text}</p>
                      <div className="mt-1 text-xs text-ink-soft">{fmtDateTime(m.at)}</div>
                    </Card>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
