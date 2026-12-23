// A disbursed loan, staff side (Module 3). Member-3: the instalment schedule, receipts and cash paid at
// the branch (with an instant SMS receipt). Member-4: the risk score with its reasons, and the clearance
// certificate once the loan is fully repaid.
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Banknote, FileCheck2, Phone } from 'lucide-react';
import { api, openFile } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../lib/toast';
import { fmtDate, taka } from '../../lib/format';
import { Badge, Button, Card, ErrorBox, Field, Input, Modal, PageHeader, ProgressRing, Skeleton, cx } from '../../components/ui';
import { ReceiptButton } from '../member/Repayments';
import { RISK_TONE } from './RiskBoard';

const STATE = { paid: 'ok', due: 'sky', overdue: 'bad' };
const isoDate = (iso) => fmtDate(iso + 'T12:00:00+06:00');

export default function LoanAccount({ back = '/manage/risk' }) {
  const { loanCode } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const { data: l, loading, error, reload } = useApi('/loans/' + loanCode);
  const [paying, setPaying] = useState(false);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [payError, setPayError] = useState(null);
  const [showAll, setShowAll] = useState(false);

  if (loading) return <Skeleton rows={6} />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  const s = l.stats || {};
  const rows = l.schedule || [];
  const firstOpen = rows.findIndex((r) => r.state !== 'paid');
  const shown = showAll || rows.length <= 14 ? rows : rows.filter((r, i) => r.state === 'overdue' || (i >= Math.max(0, firstOpen - 3) && i < firstOpen + 6));
  const record = async () => {
    setBusy(true);
    setPayError(null);
    try {
      const r = await api('/loans/' + loanCode + '/payments', { method: 'POST', body: { amount: Number(amount) } });
      toast(r.message);
      setPaying(false);
      reload();
    } catch (e) { setPayError(e); } finally { setBusy(false); }
  };

  return (
    <div>
      <Link to={back} className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink"><ArrowLeft className="size-4" /> Overdue and risk</Link>
      <PageHeader eyebrow={l.loanCode + (l.appCode ? ' · ' + l.appCode : '')} title={l.member.name} subtitle={l.member.memberCode + ' · ' + (l.member.samity || 'no samity') + ' · ' + l.member.branch + ' · ' + taka(l.amount) + ' ' + l.frequency + ' loan from ' + fmtDate(l.disbursedAt)}
        actions={<>
          <a href={'tel:' + l.member.phone} className="btn-3d inline-flex h-11 items-center gap-2 rounded-full border border-line bg-card px-5 text-sm font-semibold text-ink"><Phone className="size-4" />{l.member.phone}</a>
          {l.status === 'active' && user.role === 'manager' && <Button icon={Banknote} onClick={() => { setAmount(String(s.payableNow || (s.nextDue ? s.nextDue.amount : ''))); setPayError(null); setPaying(true); }}>Record cash payment</Button>}
          {l.clearance && <Button variant="secondary" icon={FileCheck2} onClick={() => openFile('/loans/' + loanCode + '/clearance.pdf').catch((e) => toast(e.message, 'bad'))}>Clearance {l.clearance.ref}</Button>}
        </>} />

      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <Card className="flex items-center gap-6 p-6">
          <ProgressRing value={s.total ? s.paidCount / s.total : 1} size={130} stroke={13}><div><div className="font-display text-2xl font-extrabold text-ink">{s.paidCount}/{s.total}</div><div className="text-xs text-ink-soft">paid</div></div></ProgressRing>
          <dl className="flex-1 space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-ink-soft">Still owed</dt><dd className="font-display text-xl font-extrabold tabular text-ink">{taka(s.outstanding)}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-soft">On time / late</dt><dd className="font-semibold text-ink">{s.paidOnTime} / {s.paidLate}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-soft">Overdue</dt><dd className={cx('font-semibold', s.overdueCount ? 'text-bad' : 'text-ink')}>{s.overdueCount ? s.overdueCount + ' (' + taka(s.overdueAmount) + ', ' + s.oldestOverdueDays + ' d)' : 'None'}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-soft">Next due</dt><dd className="font-semibold text-ink">{s.nextDue ? taka(s.nextDue.amount) + ' on ' + isoDate(s.nextDue.dueDate) : '—'}</dd></div>
          </dl>
        </Card>
        <Card className="p-6">
          <div className="flex items-center gap-2"><h2 className="font-display text-lg font-bold text-ink">Repayment risk</h2>{l.risk && l.risk.level && <Badge tone={RISK_TONE[l.risk.level]}>{l.risk.level} · {l.risk.score}%</Badge>}</div>
          {l.risk && l.risk.reasons ? (
            <ul className="mt-3 flex flex-col gap-1.5 text-sm">{l.risk.reasons.map((r) => <li key={r.text} className="flex items-center gap-2"><span className={cx('size-2 rounded-full', r.direction === 'up' ? 'bg-bad' : 'bg-ok')} /> <span className="text-ink">{r.text}</span></li>)}</ul>
          ) : <p className="mt-2 text-sm text-ink-soft">{l.status === 'active' ? 'Not scored yet. It is scored every morning.' : 'Closed loans are not scored.'}</p>}
          {s.overdueCount > 0 && <p className="mt-3 flex items-start gap-2 rounded-2xl bg-bad-soft px-3 py-2 text-sm text-bad"><AlertTriangle className="mt-0.5 size-4 shrink-0" />Reminder SMS go out automatically 1 and 7 days after a missed instalment.</p>}
        </Card>
      </div>

      <Card className="mt-6 overflow-hidden">
        <div className="flex items-center justify-between px-5 pt-5">
          <h2 className="font-display text-lg font-bold text-ink">Instalment schedule</h2>
          {rows.length > 14 && <Button size="sm" variant="ghost" onClick={() => setShowAll((x) => !x)}>{showAll ? 'Show fewer' : 'Show all ' + rows.length}</Button>}
        </div>
        <div className="overflow-x-auto">
          <table className="mt-3 w-full text-sm">
            <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wider text-ink-soft"><th className="px-5 py-2">#</th><th className="px-3 py-2">Due</th><th className="px-3 py-2 text-right">Amount</th><th className="px-3 py-2 text-right">Paid</th><th className="px-3 py-2">Status</th><th className="px-5 py-2">Receipts</th></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.seq} className={cx('border-b border-line/60', r.state === 'overdue' && 'bg-bad-soft/40')}>
                  <td className="px-5 py-2.5 tabular text-ink-soft">{r.seq}</td>
                  <td className="px-3 py-2.5 text-ink">{isoDate(r.dueDate)}</td>
                  <td className="px-3 py-2.5 text-right font-semibold tabular text-ink">{taka(r.amount)}</td>
                  <td className="px-3 py-2.5 text-right tabular text-ink-soft">{r.paidAmount ? taka(r.paidAmount) : '—'}</td>
                  <td className="px-3 py-2.5"><Badge tone={STATE[r.state]}>{r.state}</Badge>{r.paidAt && <span className="ml-2 text-xs text-ink-soft">{fmtDate(r.paidAt)}</span>}</td>
                  <td className="px-5 py-2.5"><span className="flex flex-wrap gap-2">{(r.payments || []).filter((p) => p.entryNo).map((p) => <ReceiptButton key={p.entryNo} entryNo={p.entryNo} label={p.entryNo + (p.channel === 'online' ? ' (online)' : '')} />)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={paying} onClose={() => setPaying(false)} title={'Cash payment for ' + l.loanCode}
        footer={<><Button variant="secondary" onClick={() => setPaying(false)}>Cancel</Button><Button icon={Banknote} loading={busy} disabled={!(Number(amount) >= 10)} onClick={record}>Record {taka(Number(amount) || 0)}</Button></>}>
        <p className="mb-4 text-sm text-ink-soft">Cash paid at the branch outside a samity meeting. It pays the oldest instalments first, gives a receipt number and sends {l.member.name} an SMS receipt straight away.</p>
        <Field label="Amount received (৳)" id="cashAmount" error={payError ? payError.message : null} hint={'Overdue ' + taka(s.overdueAmount) + ' · still owed ' + taka(s.outstanding)}>
          <Input id="cashAmount" type="number" inputMode="numeric" min="10" max={s.outstanding} value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
        </Field>
      </Modal>
    </div>
  );
}
