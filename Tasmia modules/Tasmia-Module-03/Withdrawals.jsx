// Savings withdrawals, staff side (Module 3, Member-1). The manager sees each request with the balance,
// the minimum balance and the AI suggestion, then approves (pays out, with a receipt) or rejects with a reason.
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Wallet, X } from 'lucide-react';
import { api } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../lib/toast';
import { fmtDateTime, initials, taka, timeAgo } from '../../lib/format';
import { Badge, Button, Card, Empty, ErrorBox, Field, Modal, PageHeader, Skeleton, Tabs, Textarea, cx } from '../../components/ui';
import { WITHDRAWAL_TONE } from '../../components/WithdrawPanel';
import { TriageCard } from '../../components/Triage';

export default function Withdrawals({ base = '/manage/withdrawals' }) {
  const [status, setStatus] = useState('Pending');
  const { data, loading, error, reload } = useApi('/savings/withdrawals' + (status === 'all' ? '' : '?status=' + status));
  const counts = data ? data.counts : {};
  return (
    <div>
      <PageHeader eyebrow="Savings" title="Withdrawal requests" bn="টাকা তোলার আবেদন" subtitle="Approve to pay out at the counter (a receipt and SMS go out), or reject with a reason. A minimum balance always stays in the account." />
      <Tabs label="Status" value={status} onChange={setStatus} tabs={[
        { value: 'Pending', label: 'Waiting', count: counts.Pending },
        { value: 'Approved', label: 'Approved', count: counts.Approved },
        { value: 'Rejected', label: 'Rejected', count: counts.Rejected },
        { value: 'all', label: 'All' }
      ]} />
      <div className="mt-5">
        {loading && <Skeleton rows={4} />}
        <ErrorBox error={error} onRetry={reload} />
        {data && !data.requests.length && <Empty icon={Wallet} title="No requests here">Members ask for withdrawals from their Savings page.</Empty>}
        <div className="stagger grid gap-3 md:grid-cols-2">
          {(data ? data.requests : []).map((w) => (
            <Link key={w.code} to={base + '/' + w.code}>
              <Card interactive className="flex items-center gap-4 p-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-orange to-brand font-display font-bold text-white shadow-lg shadow-brand/30">{initials(w.member.name)}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><span className="truncate font-display text-lg font-bold text-ink">{w.member.name}</span><Badge tone={WITHDRAWAL_TONE[w.status]}>{w.status}</Badge></div>
                  <div className="truncate text-sm text-ink-soft">{w.reason}</div>
                  <div className="text-xs text-ink-soft">{w.code} · {w.member.memberCode} · {timeAgo(w.createdAt)}</div>
                </div>
                <div className="text-right"><div className="font-display text-xl font-extrabold tabular text-ink">{taka(w.amount)}</div><div className="text-xs text-ink-soft">of {taka(w.member.balance)}</div></div>
                <ArrowRight className="size-4 shrink-0 text-ink-soft" />
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

export function WithdrawalReview({ back = '/manage/withdrawals' }) {
  const { code } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const w = useApi('/savings/withdrawals/' + code);
  const q = useApi('/triage/queue?kind=withdrawal', { skip: !w.data || w.data.status !== 'Pending' });
  const [deciding, setDeciding] = useState(null); // 'approve' | 'reject'
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const d = w.data;
  const triage = q.data ? q.data.items.find((i) => i.code === code) : null;

  const decide = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await api('/savings/withdrawals/' + code + '/decision', { method: 'PATCH', body: { decision: deciding, reason: reason.trim() } });
      toast(r.message || 'Done');
      setDeciding(null);
      w.reload();
    } catch (err) { setError(err); } finally { setBusy(false); }
  };

  if (w.loading) return <Skeleton rows={5} />;
  if (w.error) return <ErrorBox error={w.error} onRetry={w.reload} />;
  //const after = d.member.balance - d.amount;
  const after = d.status === 'Approved' ? d.member.balance : d.member.balance - d.amount;
  return (
    <div>
      <Link to={back} className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink"><ArrowLeft className="size-4" /> Withdrawal requests</Link>
      <PageHeader eyebrow={d.code} title={taka(d.amount) + ' for ' + d.member.name} subtitle={'Asked ' + fmtDateTime(d.createdAt) + ' by ' + (d.requestedBy ? d.requestedBy.name : d.member.name) + (d.requestedBy && d.requestedBy.role === 'manager' ? ' (at the branch)' : ' (online)')}
        actions={<Badge tone={WITHDRAWAL_TONE[d.status]} className="text-sm">{d.status}</Badge>} />
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="flex flex-col gap-6">
          {triage && <TriageCard triage={triage} kind="withdrawal" code={code} />}
          <Card className="p-6">
            <h2 className="font-display text-lg font-bold text-ink">Reason</h2>
            <p className="mt-1 text-lg text-ink">“{d.reason}”</p>
            {d.decision && d.decision.reason && (
              <div className={cx('mt-5 rounded-2xl p-4', d.status === 'Approved' ? 'bg-ok-soft' : 'bg-bad-soft')}>
                <div className="text-sm font-semibold text-ink">{d.status} by {d.decision.byName} · {fmtDateTime(d.decision.at)}</div>
                <p className="text-sm text-ink">{d.decision.reason}</p>
                {d.entryNo && <p className="mt-1 text-sm text-ink-soft">Paid out with receipt {d.entryNo}</p>}
              </div>
            )}
            {d.status === 'Pending' && user.role === 'manager' && (
              <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
                <Button variant="success" icon={Check} onClick={() => { setDeciding('approve'); setReason(''); setError(null); }} disabled={d.amount > d.availableNow}>Approve and pay out</Button>
                <Button variant="secondary" icon={X} onClick={() => { setDeciding('reject'); setReason(''); setError(null); }}>Reject</Button>
              </div>
            )}
            {d.status === 'Pending' && user.role !== 'manager' && <p className="mt-5 text-sm text-ink-soft">The branch manager decides withdrawals.</p>}
          </Card>
        </div>
        <Card className="p-6">
          <h2 className="font-display text-lg font-bold text-ink">Savings check</h2>
          <dl className="mt-4 flex flex-col gap-3 text-sm">
            {[['Balance now', taka(d.member.balance)], ...(d.limits && d.limits.hasActiveLoan ? [['Still owed on loans', taka(d.limits.outstanding)], ['Locked (minimum + ' + Math.round(d.limits.lockShare * 100) + '% of loan)', taka(d.limits.keep)]] : [['Minimum balance (kept)', taka(d.limits ? d.limits.keep : 0)]]), ['Other pending requests', taka(d.limits ? d.limits.pending : 0)], ['Available now', taka(d.availableNow)], ['Balance after this', taka(after)]].map(([k, v]) => (
              <div key={k} className="flex justify-between border-b border-line pb-2"><dt className="text-ink-soft">{k}</dt><dd className="font-display text-lg font-bold tabular text-ink">{v}</dd></div>
            ))}
          </dl>
          <div className={cx('mt-4 rounded-2xl px-4 py-3 text-sm font-semibold', d.amount <= d.availableNow ? 'bg-ok-soft text-ok' : 'bg-bad-soft text-bad')}>
            {d.amount <= d.availableNow ? (d.limits && d.limits.hasActiveLoan ? 'Enough savings: the locked amount stays while the loan is active.' : 'Enough savings: the minimum balance stays in the account.') : (d.limits && d.limits.hasActiveLoan ? 'Not enough: this would touch the amount locked for the active loan.' : 'Not enough: this would go below the minimum balance.')}
          </div>
          <Link to={(back.startsWith('/admin') ? '/admin/savings/' : '/manage/savings/') + d.member.memberCode} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-violet-deep hover:underline">Open the passbook <ArrowRight className="size-4" /></Link>
        </Card>
      </div>

      <Modal open={Boolean(deciding)} onClose={() => setDeciding(null)} title={deciding === 'approve' ? 'Approve ' + taka(d.amount) + '?' : 'Reject this request?'}
        footer={<><Button variant="secondary" onClick={() => setDeciding(null)}>Back</Button><Button variant={deciding === 'approve' ? 'success' : 'danger'} loading={busy} disabled={reason.trim().length < 10} onClick={decide}>{deciding === 'approve' ? 'Yes, pay out' : 'Yes, reject'}</Button></>}>
        <p className="mb-4 text-sm text-ink-soft">{deciding === 'approve' ? 'This records a withdrawal with a receipt, lowers the balance and sends the member an SMS.' : 'The member gets an SMS with your reason.'}</p>
        <Field label="Reason (the member sees this)" id="decReason" hint="At least 10 characters" error={error ? error.message : null}>
          <Textarea id="decReason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={deciding === 'approve' ? 'e.g. Balance is fine; paid in cash at the counter' : 'e.g. Please clear your overdue instalments first'} />
        </Field>
      </Modal>
    </div>
  );
}
