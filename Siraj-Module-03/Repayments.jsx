// Instalment schedule and repayment, member side (Module 3).
//  Member-3: every instalment as paid, due or overdue, the remaining balance, receipts, and online payment
//            (SSLCommerz sandbox: bKash, Nagad or card; a built-in test checkout when no keys are set).
//  Member-4: the clearance certificate when a loan is fully repaid.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, BadgeCheck, CalendarClock, CreditCard, Download, FileCheck2, Mail, ReceiptText, Smartphone } from 'lucide-react';
import { api, openFile } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { useToast } from '../../lib/toast';
import { fmtDate, fmtDateTime, taka } from '../../lib/format';
import { Badge, Button, Card, CountUp, Empty, ErrorBox, Field, Input, Modal, PageHeader, ProgressRing, Skeleton, cx } from '../../components/ui';

const STATE = { paid: { tone: 'ok', label: 'Paid' }, due: { tone: 'sky', label: 'Due' }, overdue: { tone: 'bad', label: 'Overdue' } };
const isoDate = (iso) => fmtDate(iso + 'T12:00:00+06:00');

export default function Repayments() {
  const loans = useApi('/loans/mine');
  const pays = useApi('/payments');
  const [paying, setPaying] = useState(null); // the loan being paid
  const list = loans.data ? [...loans.data.loans].sort((a, b) => (a.status === 'active' ? -1 : 1) - (b.status === 'active' ? -1 : 1)) : [];

  return (
    <div>
      <PageHeader eyebrow="Repayments" title="My instalments" bn="আমার কিস্তি" subtitle="See every instalment, what is left to pay, and pay online with bKash, Nagad or a card. Every payment gets a receipt and an SMS." />
      {loans.loading && <Skeleton rows={5} />}
      <ErrorBox error={loans.error} onRetry={loans.reload} />
      {loans.data && !list.length && <Empty icon={CalendarClock} title="No loans yet">When a loan is paid out to you, its instalments appear here.</Empty>}
      <div className="flex flex-col gap-8">
        {list.map((l) => <LoanBlock key={l.loanCode} loan={l} onPay={() => setPaying(l)} />)}
      </div>

      {pays.data && pays.data.payments.length > 0 && (
        <Card className="mt-8 p-6">
          <h2 className="font-display text-lg font-bold text-ink">Online payments</h2>
          <ul className="mt-3 divide-y divide-line">
            {pays.data.payments.map((p) => (
              <li key={p.tranId} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                <span className="font-mono text-ink-soft">{p.tranId}</span>
                <span className="font-semibold text-ink">{taka(p.amount)}</span>
                <span className="text-ink-soft">{p.loanCode} · {fmtDateTime(p.createdAt)}{p.cardType ? ' · ' + p.cardType : ''}</span>
                <Badge tone={p.status === 'success' ? 'ok' : p.status === 'initiated' ? 'warn' : 'bad'} className="ml-auto">{p.status === 'initiated' ? 'Not finished' : p.status}</Badge>
                {p.entryNo && <ReceiptButton entryNo={p.entryNo} />}
              </li>
            ))}
          </ul>
        </Card>
      )}
      <PayModal loan={paying} onClose={() => setPaying(null)} />
    </div>
  );
}

export function ReceiptButton({ entryNo, label }) {
  const toast = useToast();
  return (
    <button type="button" onClick={() => openFile('/receipts/' + entryNo + '.pdf').catch((e) => toast(e.message, 'bad'))}
      className="inline-flex items-center gap-1 text-xs font-semibold text-violet-deep hover:underline"><ReceiptText className="size-3.5" />{label || entryNo}</button>
  );
}

function LoanBlock({ loan: l, onPay }) {
  const toast = useToast();
  const [showAll, setShowAll] = useState(false);
  const [emailing, setEmailing] = useState(false);
  const s = l.stats || {};
  const closed = l.status === 'closed';
  const rows = l.schedule || [];
  // Long weekly schedules: show the last paid ones, everything overdue and the next few.
  const firstOpen = rows.findIndex((r) => r.state !== 'paid');
  const shown = showAll || rows.length <= 14 ? rows : rows.filter((r, i) => r.state === 'overdue' || (i >= Math.max(0, firstOpen - 3) && i < firstOpen + 6));
  const emailCert = async () => {
    setEmailing(true);
    try { toast((await api('/loans/' + l.loanCode + '/clearance/email', { method: 'POST' })).message); } catch (e) { toast(e.message, 'bad'); } finally { setEmailing(false); }
  };

  return (
    <section aria-label={'Loan ' + l.loanCode}>
      <Card className="glow-border relative overflow-hidden rounded-[2rem] p-6 sm:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-brand/15 blur-3xl" />
        <div className="relative grid items-center gap-6 md:grid-cols-[auto_1fr_auto]">
          <ProgressRing value={s.total ? s.paidCount / s.total : 1} size={140} stroke={14}>
            <div><div className="font-display text-2xl font-extrabold text-ink">{s.paidCount || 0}/{s.total || 0}</div><div className="text-xs text-ink-soft">paid</div></div>
          </ProgressRing>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm text-ink-soft">{l.loanCode}</span>
              <Badge tone={closed ? 'teal' : 'brand'}>{closed ? 'Closed' : 'Active'}</Badge>
              <span className="text-sm text-ink-soft">{taka(l.amount)} · {l.frequency} · from {fmtDate(l.disbursedAt)}</span>
            </div>
            {closed ? (
              <>
                <div className="mt-2 font-display text-4xl font-extrabold text-ink">Fully repaid <span className="text-brand-gradient">✓</span></div>
                <p className="text-sm text-ink-soft">{l.counters ? l.counters.paidOnTime + ' of ' + l.counters.total + ' instalments on time.' : ''} Well done!</p>
              </>
            ) : (
              <>
                <div className="mt-2 text-sm font-semibold text-ink-soft">Still to pay</div>
                <div className="font-display text-5xl font-extrabold leading-none tracking-tight"><span className="text-brand-gradient">৳<CountUp value={s.outstanding || 0} /></span></div>
                <div className="mt-2 text-sm text-ink-soft">Paid so far {taka(s.paidAmount)} of {taka(s.totalAmount)}{s.nextDue ? ' · next ' + taka(s.nextDue.amount) + ' on ' + isoDate(s.nextDue.dueDate) : ''}</div>
              </>
            )}
            {s.overdueCount > 0 && (
              <div className="mt-3 flex items-start gap-2 rounded-2xl bg-bad-soft px-3 py-2 text-sm text-bad">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <span><strong>{s.overdueCount} instalment{s.overdueCount > 1 ? 's' : ''} overdue ({taka(s.overdueAmount)}).</strong> Paying within 3 days of the due date keeps your record clean for the loan ladder.</span>
              </div>
            )}
          </div>
          <div className="flex flex-col gap-2">
            {!closed && <Button size="lg" icon={Smartphone} onClick={onPay}>Pay online</Button>}
            {closed && l.clearance && (
              <>
                <Button icon={FileCheck2} onClick={() => openFile('/loans/' + l.loanCode + '/clearance.pdf').catch((e) => toast(e.message, 'bad'))}>Clearance certificate</Button>
                <Button variant="secondary" icon={Mail} loading={emailing} onClick={emailCert}>Email it to me</Button>
                <span className="text-center text-xs text-ink-soft">Ref {l.clearance.ref}</span>
              </>
            )}
          </div>
        </div>
      </Card>

      {rows.length > 0 && (
        <Card className="mt-4 overflow-hidden">
          <div className="flex items-center justify-between px-5 pt-5">
            <h3 className="font-display text-lg font-bold text-ink">Instalment schedule</h3>
            {rows.length > 14 && <Button size="sm" variant="ghost" onClick={() => setShowAll((x) => !x)}>{showAll ? 'Show fewer' : 'Show all ' + rows.length}</Button>}
          </div>
          <div className="overflow-x-auto">
            <table className="mt-3 w-full text-sm">
              <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wider text-ink-soft"><th className="px-5 py-2">#</th><th className="px-3 py-2">Due</th><th className="px-3 py-2 text-right">Amount</th><th className="px-3 py-2 text-right">Paid</th><th className="px-3 py-2">Status</th><th className="px-5 py-2">Receipt</th></tr></thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.seq} className={cx('border-b border-line/60', r.state === 'overdue' && 'bg-bad-soft/40')}>
                    <td className="px-5 py-2.5 tabular text-ink-soft">{r.seq}</td>
                    <td className="px-3 py-2.5 text-ink">{isoDate(r.dueDate)}</td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular text-ink">{taka(r.amount)}</td>
                    <td className="px-3 py-2.5 text-right tabular text-ink-soft">{r.paidAmount ? taka(r.paidAmount) : '—'}</td>
                    <td className="px-3 py-2.5"><Badge tone={STATE[r.state].tone}>{r.state === 'paid' && <BadgeCheck className="size-3.5" />}{STATE[r.state].label}</Badge>{r.paidAt && r.state === 'paid' && <span className="ml-2 text-xs text-ink-soft">{fmtDate(r.paidAt)}</span>}</td>
                    <td className="px-5 py-2.5">{(r.payments || []).filter((p) => p.entryNo).map((p) => <ReceiptButton key={p.entryNo} entryNo={p.entryNo} />)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </section>
  );
}

function PayModal({ loan, onClose }) {
  const navigate = useNavigate();
  const [choice, setChoice] = useState('next');
  const [custom, setCustom] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  if (!loan) return null;
  const s = loan.stats || {};
  const options = [
    s.overdueAmount > 0 && { key: 'overdue', label: 'Overdue now', amount: s.payableNow || s.overdueAmount, note: 'Clears your overdue instalments' },
    s.nextDue && { key: 'next', label: 'Next instalment', amount: (s.overdueAmount || 0) + s.nextDue.amount, note: s.overdueAmount ? 'Overdue plus the next one' : 'Due ' + isoDate(s.nextDue.dueDate) },
    { key: 'all', label: 'Pay it all off', amount: s.outstanding, note: 'Closes the loan and issues your clearance certificate' },
    { key: 'custom', label: 'Another amount', amount: Number(custom) || 0 }
  ].filter(Boolean);
  const picked = options.find((o) => o.key === choice) || options[0];
  const pay = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await api('/payments', { method: 'POST', body: { loanCode: loan.loanCode, amount: picked.amount } });
      if (r.data.testMode) navigate('/me/pay/test/' + r.data.tranId);
      else window.location.href = r.data.redirectUrl; // SSLCommerz sandbox checkout
    } catch (e) { setError(e); setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title={'Pay loan ' + loan.loanCode}
      footer={<><Button variant="secondary" onClick={onClose}>Not now</Button><Button icon={CreditCard} loading={busy} disabled={!(picked.amount >= 10)} onClick={pay}>Pay {taka(picked.amount)}</Button></>}>
      <div role="radiogroup" aria-label="How much" className="flex flex-col gap-2">
        {options.map((o) => (
          <button key={o.key} type="button" role="radio" aria-checked={picked.key === o.key} onClick={() => setChoice(o.key)}
            className={cx('flex items-center gap-3 rounded-2xl border px-4 py-3 text-left transition', picked.key === o.key ? 'border-transparent bg-brand-gradient-soft ring-2 ring-brand' : 'border-line bg-card hover:border-violet/40')}>
            <span className="min-w-0 flex-1"><span className="block font-semibold text-ink">{o.label}</span>{o.note && <span className="block text-xs text-ink-soft">{o.note}</span>}</span>
            {o.key !== 'custom' && <span className="font-display text-lg font-bold tabular text-ink">{taka(o.amount)}</span>}
          </button>
        ))}
      </div>
      {picked.key === 'custom' && (
        <Field label="Amount (৳)" id="payCustom" className="mt-3" hint={'From 10 to ' + taka(s.outstanding)}>
          <Input id="payCustom" type="number" inputMode="numeric" min="10" max={s.outstanding} value={custom} onChange={(e) => setCustom(e.target.value)} autoFocus />
        </Field>
      )}
      <p className="mt-4 flex items-center gap-2 text-xs text-ink-soft"><Download className="size-3.5" /> You pay on the secure SSLCommerz page (bKash, Nagad or card) and come straight back here with your receipt.</p>
      {error && <div className="mt-3"><ErrorBox error={error} /></div>}
    </Modal>
  );
}
