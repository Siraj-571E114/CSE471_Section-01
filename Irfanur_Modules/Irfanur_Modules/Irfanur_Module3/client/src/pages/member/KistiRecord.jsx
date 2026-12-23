// Kisti Record (Module 3, Member-4). The member's signed proof of what they have saved and what they owe.
// Download a new signed record at any time; share one for 30 days (QR code + link); see every time it was
// checked; stop sharing early. Members with an email also get an updated record every month.
import { useState } from 'react';
import { BadgeCheck, Copy, Eye, FileDown, Fingerprint, Link2Off, Lock, QrCode, Share2, ShieldCheck } from 'lucide-react';
import { api, openFile } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { useToast } from '../../lib/toast';
import { fmtDate, fmtDateTime, taka, timeAgo } from '../../lib/format';
import { Badge, Button, Card, Empty, ErrorBox, Modal, PageHeader, Skeleton, cx } from '../../components/ui';

const monthShort = (m) => new Date(m + '-15T12:00:00Z').toLocaleString('en-GB', { month: 'short' });
const STATE = {
  private: { tone: 'neutral', text: 'Private' },
  active: { tone: 'ok', text: 'Shared' },
  expired: { tone: 'warn', text: 'Sharing ended' },
  cancelled: { tone: 'bad', text: 'Sharing stopped' }
};
const RESULT = { genuine: 'Checked: genuine', not_shared: 'Tried while private', expired: 'Tried after it ended', cancelled: 'Tried after you stopped it', tampered: 'Changed copy rejected' };

function Snapshot({ s }) {
  const max = Math.max(1, ...s.savings.history.map((h) => h.closing));
  return (
    <>
      <div className="bg-mesh relative mb-6 overflow-hidden rounded-[1.75rem] p-6 text-white shadow-[0_30px_60px_-24px_rgb(255_61_129/0.6)] sm:p-8">
        <div aria-hidden="true" className="animate-spin-slow absolute -right-16 -top-20 size-64 rounded-full border-[18px] border-white/15" />
        <div className="relative text-sm font-semibold uppercase tracking-[0.16em] text-white/80">{s.member.name} · {s.member.memberCode} · {s.member.branch}</div>
        <div className="relative mt-4 grid grid-cols-2 gap-6 sm:grid-cols-4">
          {[['Savings balance', taka(s.savings.balance)], ['Still owed', taka(s.totals.owed)], ['Paid on time', s.totals.onTimeRate === null ? '—' : s.totals.onTimeRate + '%'], ['Loans taken', s.totals.loansTaken]].map(([k, v]) => (
            <div key={k}><div className="text-sm text-white/80">{k}</div><div className="font-display text-3xl font-extrabold tabular">{v}</div></div>
          ))}
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="font-display text-lg font-bold text-ink">Savings, last 12 months</h2>
          <div className="mt-4 flex h-36 items-end gap-1.5" role="img" aria-label="Savings balance at the end of each month">
            {s.savings.history.map((h) => (
              <div key={h.month} className="flex flex-1 flex-col items-center gap-1">
                <div className="w-full rounded-t-lg bg-gradient-to-t from-brand to-violet" style={{ height: Math.max(4, (h.closing / max) * 112) }} title={h.month + ': ' + taka(h.closing)} />
                <span className="text-[10px] text-ink-soft">{monthShort(h.month)}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-6">
          <h2 className="font-display text-lg font-bold text-ink">Loans</h2>
          {!s.loans.length ? <p className="mt-3 text-sm text-ink-soft">No loans yet.</p> : (
            <ul className="mt-3 divide-y divide-line text-sm">
              {s.loans.map((l) => (
                <li key={l.loanCode} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                  <span className="font-mono text-ink-soft">{l.loanCode}</span>
                  <span className="font-semibold text-ink">{taka(l.amount)}</span>
                  <Badge tone={l.status === 'closed' ? 'ok' : 'violet'}>{l.status === 'closed' ? 'Repaid' : 'Active'}</Badge>
                  <span className="ml-auto text-ink-soft">{l.paid}/{l.instalments} paid · {l.paidOnTime} on time · owed <strong className="text-ink">{taka(l.owed)}</strong></span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

function ShareModal({ record, onClose, onChanged }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const detail = useApi(record ? '/kisti-records/' + record.code : null, { skip: !record });
  const r = detail.data || record;
  if (!record) return null;
  const state = r.share.state;
  const act = async (path) => {
    setBusy(true);
    try { const x = await api('/kisti-records/' + record.code + path, { method: 'POST' }); toast(x.message); detail.reload(); onChanged(); } catch (e) { toast(e.message, 'bad'); } finally { setBusy(false); }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(r.verifyUrl); toast('Link copied'); } catch { toast('Copy the link by hand', 'bad'); } };
  return (
    <Modal open onClose={onClose} title={'Share ' + record.code} wide
      footer={<>
        <Button variant="ghost" onClick={onClose}>Close</Button>
        {state === 'active'
          ? <Button variant="danger" icon={Link2Off} loading={busy} onClick={() => act('/stop-sharing')}>Stop sharing now</Button>
          : <Button icon={Share2} loading={busy} onClick={() => act('/share')}>{state === 'private' ? 'Share for ' + r.share.days + ' days' : 'Share again for ' + r.share.days + ' days'}</Button>}
      </>}>
      <div className="grid gap-5 sm:grid-cols-[auto_1fr]">
        <div className={cx('grid size-48 place-items-center rounded-2xl border border-line bg-white p-2', state !== 'active' && 'opacity-40')}>
          {detail.data && detail.data.qr ? <img src={detail.data.qr} alt={'QR code to check ' + record.code} className="size-full" /> : <QrCode className="size-16 text-ink-soft" />}
        </div>
        <div className="min-w-0 text-sm">
          <Badge tone={STATE[state].tone}>{STATE[state].text}</Badge>
          {state === 'active' && <p className="mt-2 text-ink">Anyone with this QR code or link can check the record until <strong>{fmtDateTime(r.share.expiresAt)}</strong>. Show it to another NGO or a bank.</p>}
          {state === 'private' && <p className="mt-2 text-ink">Nobody can open this record yet. When you share it, the QR code on the PDF and this link work for {r.share.days} days. You can stop sharing at any time.</p>}
          {state === 'expired' && <p className="mt-2 text-ink">The {r.share.days} days are over, so the QR code no longer works. Share it again if you need to.</p>}
          {state === 'cancelled' && <p className="mt-2 text-ink">You stopped sharing on {fmtDateTime(r.share.revokedAt)}. The QR code no longer works.</p>}
          {state === 'active' && (
            <div className="mt-3 flex items-center gap-2 rounded-2xl bg-sunk p-2">
              <code className="min-w-0 flex-1 truncate text-xs text-ink-soft">{r.verifyUrl}</code>
              <Button size="sm" variant="secondary" icon={Copy} onClick={copy}>Copy</Button>
            </div>
          )}
          <h3 className="mt-5 font-display font-bold text-ink">Who checked it</h3>
          {!r.verifications || !r.verifications.length ? <p className="mt-1 text-ink-soft">Nobody has opened it yet.</p> : (
            <ul className="mt-2 max-h-44 divide-y divide-line overflow-y-auto">
              {r.verifications.map((v, i) => (
                <li key={i} className="flex items-center gap-2 py-1.5">
                  <Eye className={cx('size-4', v.result === 'genuine' ? 'text-ok' : 'text-warn')} />
                  <span className="text-ink">{RESULT[v.result] || v.result}</span>
                  <span className="ml-auto text-xs text-ink-soft">{v.device} · {fmtDateTime(v.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  );
}

export default function KistiRecord() {
  const toast = useToast();
  const preview = useApi('/kisti-record/preview');
  const list = useApi('/kisti-records');
  const [making, setMaking] = useState(false);
  const [sharing, setSharing] = useState(null);
  const records = (list.data && list.data.records) || [];

  const makeNew = async () => {
    setMaking(true);
    try {
      const r = await api('/kisti-records', { method: 'POST' });
      toast(r.message);
      list.reload();
      await openFile('/kisti-records/' + r.data.code + '.pdf');
    } catch (e) { toast(e.message, 'bad'); } finally { setMaking(false); }
  };

  return (
    <div>
      <PageHeader eyebrow="Kisti Record" title="My Kisti Record" bn="আমার কিস্তি রেকর্ড"
        subtitle="Your signed proof of what you have saved and what you owe. Keep it for a dispute, or show it to another NGO or a bank: they scan the QR code to check it is genuine."
        actions={<Button icon={FileDown} loading={making} onClick={makeNew}>Download a signed record</Button>} />
      {preview.loading && <Skeleton rows={4} />}
      <ErrorBox error={preview.error} onRetry={preview.reload} />
      {preview.data && <Snapshot s={preview.data} />}

      <Card className="mt-6 p-6">
        <div className="flex flex-wrap items-center gap-3">
          <ShieldCheck className="size-6 text-violet-deep" />
          <h2 className="font-display text-lg font-bold text-ink">My signed records</h2>
          <p className="w-full text-sm text-ink-soft sm:ml-auto sm:w-auto">Each record is frozen and signed when it is made. Records are private until you share them.</p>
        </div>
        {list.loading && <Skeleton rows={2} />}
        <ErrorBox error={list.error} onRetry={list.reload} />
        {list.data && !records.length && <div className="mt-4"><Empty icon={Lock} title="No signed records yet">Press "Download a signed record" to make your first one.</Empty></div>}
        <ul className="mt-4 flex flex-col gap-3">
          {records.map((r) => (
            <li key={r.code} className="flex flex-col gap-3 rounded-2xl border border-line p-4 md:flex-row md:items-center">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-lg font-bold text-ink">{r.code}</span>
                  <Badge tone={STATE[r.share.state].tone}>{STATE[r.share.state].text}</Badge>
                  {r.reason === 'monthly' && <Badge tone="violet">Monthly email</Badge>}
                  {r.timesVerified > 0 && <Badge tone="ok"><BadgeCheck className="size-3.5" />Checked {r.timesVerified}×</Badge>}
                </div>
                <div className="mt-1 text-sm text-ink-soft">
                  Made {fmtDate(r.issuedAt)} ({timeAgo(r.issuedAt)}) · savings {taka(r.snapshot.savings.balance)} · owed {taka(r.snapshot.totals.owed)}
                  {r.share.state === 'active' && <> · shared until {fmtDate(r.share.expiresAt)}</>}
                </div>
                <div className="mt-1 inline-flex items-center gap-1 font-mono text-xs text-ink-soft"><Fingerprint className="size-3.5" />{r.fingerprint}</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" icon={FileDown} onClick={() => openFile('/kisti-records/' + r.code + '.pdf').catch((e) => toast(e.message, 'bad'))}>PDF</Button>
                <Button size="sm" icon={r.share.state === 'active' ? QrCode : Share2} onClick={() => setSharing(r)}>{r.share.state === 'active' ? 'Sharing and checks' : 'Share'}</Button>
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <ShareModal record={sharing} onClose={() => setSharing(null)} onChanged={list.reload} />
    </div>
  );
}
