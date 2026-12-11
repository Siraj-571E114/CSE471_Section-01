// Savings withdrawal, member side (Module 3, Member-1). The member asks for an amount with a reason;
// the manager approves or rejects it with a reason, and the member gets an SMS. A minimum balance stays.
// An unfinished request is saved as a draft, so closing the window does not lose it.
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Banknote, Send, Wallet, X } from 'lucide-react';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import { useToast } from '../lib/toast';
import { useServerDraft } from '../lib/drafts';
import { fmtDateTime, taka } from '../lib/format';
import { Badge, Button, Card, ErrorBox, Field, Input, Modal, StatusBadge, Textarea } from './ui';
import { SaveIndicator } from './DraftBanner';

const STATUS_TONE = { Pending: 'warn', Approved: 'ok', Rejected: 'bad', Cancelled: 'neutral' };

export default function WithdrawPanel({ onChanged }) {
  const toast = useToast();
  const list = useApi('/savings/withdrawals');
  const draft = useServerDraft('withdrawal');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ amount: '', reason: '' });
  const [restored, setRestored] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const touched = useRef(false);
  const d = list.data;

  // Open the form straight away with the saved answers when there is an unfinished request.
  useEffect(() => {
    if (draft.loaded && draft.draft && draft.draft.data && (draft.draft.data.amount || draft.draft.data.reason)) {
      setForm({ amount: String(draft.draft.data.amount || ''), reason: draft.draft.data.reason || '' });
      setRestored(true);
    }
  }, [draft.loaded, draft.draft]);
  useEffect(() => { if (touched.current) draft.save(0, form); }, [form]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (e) => { touched.current = true; setForm((f) => ({ ...f, [k]: e.target.value })); };
  const reset = async () => { touched.current = false; setForm({ amount: '', reason: '' }); setRestored(false); await draft.clear(); };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api('/savings/withdrawals', { method: 'POST', body: { amount: Number(form.amount), reason: form.reason.trim() } });
      toast(r.message || 'Request sent to your manager');
      await reset();
      setOpen(false);
      list.reload();
      if (onChanged) onChanged();
    } catch (err) { setError(err); } finally { setBusy(false); }
  };
  const cancel = async (code) => {
    setCancelling(code);
    try { const r = await api('/savings/withdrawals/' + code, { method: 'DELETE' }); toast(r.message || 'Request cancelled'); list.reload(); } catch (err) { toast(err.message, 'bad'); } finally { setCancelling(null); }
  };
  const fe = error && error.fieldErrors ? error.fieldErrors() : {};

  if (!d) return list.error ? <ErrorBox error={list.error} onRetry={list.reload} /> : null;
  return (
    <Card className="mb-6 p-6">
      <div className="flex flex-wrap items-center gap-4">
        <span className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-orange to-brand text-white shadow-lg shadow-brand/30"><Wallet className="size-6" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-xl font-bold text-ink">Withdraw savings <span className="font-bn text-base font-medium text-ink-soft">· টাকা তোলা</span></h2>
          <p className="text-sm text-ink-soft">You can take out up to <strong className="text-ink">{taka(d.available)}</strong> now{d.pending ? ' (' + taka(d.pending) + ' is already requested)' : ''}.</p>
          <p className={'mt-1 text-xs font-semibold ' + (d.hasActiveLoan ? 'text-warn' : 'text-ok')}>
            {d.hasActiveLoan
              ? taka(d.keep) + ' stays locked while your loan is active: minimum balance ' + taka(d.minimumKept) + ' + ' + Math.round(d.lockShare * 100) + '% of the ' + taka(d.outstanding) + ' you still owe.'
              : 'The minimum balance of ' + taka(d.minimumKept) + ' always stays in your account.'}
          </p>
        </div>
        <Button icon={ArrowUpRight} onClick={() => setOpen(true)} disabled={d.available < 50}>{restored ? 'Continue your request' : 'Request a withdrawal'}</Button>
      </div>
      {restored && !open && <p className="mt-3 text-sm font-semibold text-violet-deep">You have an unfinished request for {taka(form.amount)}. It was saved: press "Continue your request".</p>}

      {d.requests.length > 0 && (
        <ul className="mt-5 flex flex-col divide-y divide-line border-t border-line">
          {d.requests.map((w) => (
            <li key={w.code} className="flex flex-wrap items-center gap-3 py-3">
              <Banknote className="size-5 text-ink-soft" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2"><span className="font-display text-lg font-bold text-ink">{taka(w.amount)}</span><Badge tone={STATUS_TONE[w.status]}>{w.status}</Badge><span className="font-mono text-xs text-ink-soft">{w.code}</span></div>
                <div className="text-sm text-ink-soft">{w.reason} · {fmtDateTime(w.createdAt)}</div>
                {w.decision && w.decision.reason && <div className="text-sm text-ink">“{w.decision.reason}” — {w.decision.byName}{w.entryNo ? ' · receipt ' + w.entryNo : ''}</div>}
              </div>
              {w.status === 'Pending' && <Button size="sm" variant="ghost" icon={X} loading={cancelling === w.code} onClick={() => cancel(w.code)}>Cancel</Button>}
            </li>
          ))}
        </ul>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Request a withdrawal"
        footer={<>
          <SaveIndicator state={draft.status.state} at={draft.status.at} />
          {(form.amount || form.reason) && <Button variant="ghost" onClick={reset}>Start over</Button>}
          <Button type="submit" form="withdraw-form" icon={Send} loading={busy}>Send to manager</Button>
        </>}>
        <form id="withdraw-form" onSubmit={submit} className="flex flex-col gap-4">
          {restored && <p className="rounded-xl bg-violet-soft px-3 py-2 text-sm text-violet-deep">Your unfinished request was restored.</p>}
          <Field label="Amount (৳)" id="wAmount" error={fe.amount} hint={'Up to ' + taka(d.available)}>
            <Input id="wAmount" type="number" inputMode="numeric" min="50" value={form.amount} onChange={set('amount')} invalid={Boolean(fe.amount)} />
            <div className="flex flex-wrap gap-1.5">
              {[500, 1000, 2000].filter((x) => x <= d.available).map((x) => <button key={x} type="button" onClick={() => { touched.current = true; setForm((f) => ({ ...f, amount: String(x) })); }} className="rounded-full border border-line bg-card px-3 py-1 text-xs font-semibold text-ink-soft hover:border-brand/50">{taka(x)}</button>)}
              {d.available >= 50 && <button type="button" onClick={() => { touched.current = true; setForm((f) => ({ ...f, amount: String(d.available) })); }} className="rounded-full border border-line bg-card px-3 py-1 text-xs font-semibold text-ink-soft hover:border-brand/50">All ({taka(d.available)})</button>}
            </div>
          </Field>
          <Field label="What is it for?" id="wReason" error={fe.reason} hint="Your manager sees this. Say if it is urgent (e.g. medical).">
            <Textarea id="wReason" rows={3} maxLength={200} value={form.reason} onChange={set('reason')} invalid={Boolean(fe.reason)} placeholder="e.g. School admission fees for my son" />
          </Field>
          {error && !Object.keys(fe).length && <ErrorBox error={error} />}
          <p className="text-xs text-ink-soft">You get an SMS when the manager decides. The money is paid at the branch, with a receipt.</p>
        </form>
      </Modal>
    </Card>
  );
}

export { STATUS_TONE as WITHDRAWAL_TONE, StatusBadge };
