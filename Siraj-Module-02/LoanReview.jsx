// Feature 3 (Member-3): review a loan application on one screen (membership, savings, past loans, eligibility),
// then approve, reject or request changes with a reason, and mark an approved loan as disbursed.
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft, Ban, Banknote, CalendarClock, Check, FileEdit, FileText, HandCoins, History, IdCard, Landmark, Paperclip,
  PiggyBank, Play, Smartphone, UserRound, Wallet
} from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { api } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { AUDIT_LABEL, AUDIT_TONE, METHOD_LABEL, dhakaTodayIso, fmtDate, fmtDateTime, groupNid, initials, taka } from '../../lib/format';
import { Badge, Button, Card, CountUp, ErrorBox, Field, IconTile, Input, Modal, Segmented, Skeleton, StatusBadge, Textarea, cx } from '../../components/ui';
import LoanTracker from '../../components/LoanTracker';
import { EligibilityList } from '../member/MyLoans';
import { AiCheckBadge, AiCheckDetails } from '../../components/AiCheck';
import { TriageCard } from '../../components/Triage';

const CHIPS = {
  approve: ['Good savings record and repayment history', 'Business plan checked at the samity meeting', 'Income confirmed by the samity leader'],
  changes: ['Please lower the amount to fit your limit', 'Please add your trade licence', 'Please add a quotation for what you will buy', 'Income and expenses do not add up; please check them'],
  reject: ['Instalment would be too high for this income', 'Overdue instalments on the current loan', 'Purpose is not covered by this product']
};
const DECISION_UI = {
  approve: { label: 'Approve', icon: Check, variant: 'success', title: 'Approve this loan' },
  changes: { label: 'Request changes', icon: FileEdit, variant: 'secondary', title: 'Ask the member for changes' },
  reject: { label: 'Reject', icon: Ban, variant: 'danger', title: 'Reject this application' }
};
const METHODS = [
  { value: 'cash', label: 'Cash', icon: Banknote },
  { value: 'bkash', label: 'bKash', icon: Smartphone },
  { value: 'nagad', label: 'Nagad', icon: Wallet },
  { value: 'bank', label: 'Bank', icon: Landmark }
];

export default function LoanReview({ back = '/manage/loans' }) {
  const { appCode } = useParams();
  const toast = useToast();
  const { data, loading, error, reload } = useApi('/loan-reviews/' + appCode);
  const recheckDoc = async (fileName) => {
    try { const r = await api('/loan-reviews/' + appCode + '/documents/' + encodeURIComponent(fileName) + '/ai-check', { method: 'POST' }); toast(r.message); reload(); } catch (err) { toast(err.message, 'bad'); }
  };
  const [decision, setDecision] = useState(null);
  const [reason, setReason] = useState('');
  const [disbursing, setDisbursing] = useState(false);
  const [pay, setPay] = useState({ amount: '', date: dhakaTodayIso(), method: 'cash', reference: '' });
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);

  if (loading) return <Skeleton rows={6} />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  const { application: a, member: m, savings: s, loans, eligibility: e, ladder, product, audit, actions } = data;

  const run = async (fn) => {
    setBusy(true);
    setActionError(null);
    try { const r = await fn(); toast(r.message); setDecision(null); setDisbursing(false); reload(); } catch (err) { setActionError(err); } finally { setBusy(false); }
  };
  const start = () => run(() => api('/loan-reviews/' + appCode + '/start', { method: 'POST' }));
  const decide = () => run(() => api('/loan-reviews/' + appCode + '/decision', { method: 'PATCH', body: { decision, reason } }));
  const disburse = () => run(() => api('/loan-reviews/' + appCode + '/disburse', { method: 'POST', body: { ...pay, amount: pay.amount === '' ? a.amount : Number(pay.amount) } }));
  const openDecision = (d) => { setDecision(d); setReason(''); setActionError(null); };

  return (
    <div>
      <Link to={back} className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink"><ArrowLeft className="size-4" /> Loan applications</Link>

      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <span className="grid size-16 place-items-center rounded-[1.25rem] bg-brand-gradient font-display text-2xl font-bold text-white shadow-xl shadow-brand/30">{initials(m.name)}</span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2"><h1 className="font-display text-3xl font-extrabold text-ink">{m.name}</h1><StatusBadge status={a.status} /></div>
          <p className="text-ink-soft">{a.appCode} · {m.memberCode} · {m.branch} branch · applied {fmtDateTime(a.submittedAt)}</p>
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          {actions.canStart && <Button variant="secondary" icon={Play} loading={busy && !decision && !disbursing} onClick={start}>Start review</Button>}
          {actions.canDecide && Object.entries(DECISION_UI).map(([k, d]) => (
            <Button key={k} variant={k === 'approve' ? 'primary' : d.variant} icon={d.icon} onClick={() => openDecision(k)}>{d.label}</Button>
          ))}
          {actions.canDisburse && <Button icon={HandCoins} onClick={() => { setDisbursing(true); setActionError(null); setPay({ amount: '', date: dhakaTodayIso(), method: 'cash', reference: '' }); }}>Mark as disbursed</Button>}
        </div>
      </div>
      {!actions.canDecide && !actions.canDisburse && !actions.canStart && a.status !== 'Disbursed' && a.status !== 'Closed' && (
        <p className="mb-4 text-sm text-ink-soft">{a.status === 'Changes Requested' ? 'Waiting for the member to make the changes and resubmit.' : a.status === 'Rejected' ? 'This application was rejected.' : 'Read-only view.'}</p>
      )}

      <Card className="mb-6 p-6"><LoanTracker status={a.status} history={a.history} /></Card>
      {data.triage && <div className="mb-6"><TriageCard triage={data.triage} kind="loan" code={appCode} /></div>}

      <div className="grid items-start gap-6 lg:grid-cols-[1.15fr_1fr]">
        {/* Left: the application */}
        <div className="flex flex-col gap-6">
          <div className="bg-mesh relative overflow-hidden rounded-[1.75rem] p-6 text-white shadow-[0_30px_60px_-24px_rgb(255_61_129/0.6)]">
            <div aria-hidden="true" className="animate-spin-slow absolute -right-16 -top-16 size-52 rounded-full border-[14px] border-white/15" />
            <div className="relative grid gap-4 sm:grid-cols-[1.2fr_1fr]">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.16em] text-white/80">{product ? product.name : a.productCode} · {a.tenureMonths} months</div>
                <div className="font-display text-5xl font-extrabold tracking-tight">৳<CountUp value={a.amount} /></div>
                <p className="mt-1 text-white/90">“{a.purpose}”</p>
              </div>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div><dt className="text-white/70">Instalment</dt><dd className="text-lg font-bold">{taka(a.monthlyInstalment)}</dd></div>
                <div><dt className="text-white/70">Total</dt><dd className="text-lg font-bold">{taka(a.totalRepayable)}</dd></div>
                <div><dt className="text-white/70">Rate</dt><dd className="text-lg font-bold">{product ? product.annualRate + '%' : '—'}</dd></div>
                <div><dt className="text-white/70">Paid</dt><dd className="text-lg font-bold capitalize">{product ? product.frequency : '—'}</dd></div>
              </dl>
            </div>
          </div>

          <Card className="p-6">
            <h2 className="mb-4 font-display text-lg font-bold text-ink">Can they afford it?</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <div><div className="text-sm text-ink-soft">Monthly income</div><div className="font-display text-2xl font-bold text-ink">{taka(a.monthlyIncome)}</div><div className="text-xs text-ink-soft">On file: {taka(m.monthlyIncomeOnFile)}</div></div>
              <div><div className="text-sm text-ink-soft">Expenses</div><div className="font-display text-2xl font-bold text-ink">{taka(a.monthlyExpenses)}</div></div>
              <div><div className="text-sm text-ink-soft">Left after instalment</div><div className={cx('font-display text-2xl font-bold', a.leftAfterExpenses < 0 ? 'text-bad' : 'text-ok')}>{taka(a.leftAfterExpenses)}</div></div>
            </div>
            <div className="mt-4">
              <div className="mb-1 flex justify-between text-sm"><span className="text-ink-soft">Instalment share of income (limit 40%)</span><span className={cx('font-bold', a.incomeShare > 40 ? 'text-bad' : 'text-ok')}>{a.incomeShare}%</span></div>
              <div className="relative h-3 overflow-hidden rounded-full bg-sunk">
                <div className={cx('animate-bar h-full rounded-full', a.incomeShare > 40 ? 'bg-bad' : 'bg-gradient-to-r from-teal to-ok')} style={{ width: Math.min(100, a.incomeShare * 1.25) + '%' }} />
                <div className="absolute inset-y-0 left-1/2 w-0.5 bg-ink/40" />
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-ink">Eligibility (loan ladder)</h2>
              <Badge tone={e.eligible ? 'ok' : 'bad'}>{e.passed}/{e.total} passed</Badge>
            </div>
            <div className="mb-4 flex flex-wrap gap-3 text-sm">
              <span className="rounded-full bg-violet-soft px-3 py-1 font-semibold text-violet-deep">Level {ladder.level} of {ladder.totalLevels}</span>
              <span className="rounded-full bg-brand-soft px-3 py-1 font-semibold text-brand-deep">Limit {taka(ladder.currentLimit)}</span>
              {ladder.limitedBySavings && <span className="rounded-full bg-warn-soft px-3 py-1 font-semibold text-warn">Capped by savings</span>}
            </div>
            <EligibilityList rules={e.rules} />
            {actions.canDecide && !e.eligible && <p className="mt-3 text-sm text-bad">Approval is blocked until every rule passes. You can request changes or reject.</p>}
          </Card>

          <Card className="p-6">
            <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-bold text-ink"><Paperclip className="size-4" /> Documents ({a.documents.length})</h2>
            {!a.documents.length && <p className="text-sm text-ink-soft">The member has not added any documents.</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              {a.documents.map((d) => (
                <div key={d.fileName} className="flex flex-col gap-2">
                  <a href={d.url} target="_blank" rel="noreferrer" className="lift group overflow-hidden rounded-2xl border border-line bg-card">
                    {d.mimeType && d.mimeType.startsWith('image/') ? <img src={d.url} alt={d.originalName} className="h-40 w-full bg-sunk object-cover object-top" /> : <div className="grid h-40 place-items-center bg-sunk"><FileText className="size-10 text-violet" /></div>}
                    <div className="px-3 py-2 text-sm"><div className="truncate font-semibold text-ink">{d.originalName}</div><div className="flex items-center justify-between gap-2 text-xs text-ink-soft"><span>{fmtDate(d.uploadedAt)} · {Math.round((d.size || 0) / 1024)} KB</span>{d.aiCheck && <AiCheckBadge check={d.aiCheck} />}</div></div>
                  </a>
                  {d.aiCheck && d.aiCheck.status !== 'passed' && <AiCheckDetails check={d.aiCheck} forStaff onRecheck={() => recheckDoc(d.fileName)} />}
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Right: the member */}
        <div className="flex flex-col gap-6">
          <Card className="p-6">
            <div className="mb-4 flex items-center gap-3"><IconTile icon={UserRound} tone="violet" /><h2 className="font-display text-lg font-bold text-ink">Membership</h2></div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div><dt className="text-ink-soft">Status</dt><dd><StatusBadge status={m.membershipStatus === 'approved' ? 'Approved' : m.membershipStatus} /></dd></div>
              <div><dt className="text-ink-soft">Member since</dt><dd className="font-semibold text-ink">{fmtDate(m.joinedAt)} <span className="font-normal text-ink-soft">({m.monthsAsMember} mo)</span></dd></div>
              <div><dt className="text-ink-soft">Phone</dt><dd className="font-semibold text-ink">{m.phone}</dd></div>
              <div><dt className="text-ink-soft">NID</dt><dd className="flex items-center gap-1 font-mono text-ink"><IdCard className="size-3.5 text-ink-soft" />{m.nid ? groupNid(m.nid) : '—'}</dd></div>
              <div><dt className="text-ink-soft">Samity</dt><dd className="font-semibold text-ink">{m.samity || 'None'}</dd></div>
              <div><dt className="text-ink-soft">Online access</dt><dd className="font-semibold text-ink">{m.onlineAccess ? 'Yes' : 'No (branch only)'}</dd></div>
            </dl>
          </Card>

          <Card className="p-6">
            <div className="mb-4 flex items-center gap-3"><IconTile icon={PiggyBank} tone="ok" /><div><h2 className="font-display text-lg font-bold text-ink">Savings</h2><div className="text-xs text-ink-soft">{s.accountNo || 'No account yet'}</div></div>
              <Link to={back.replace('loans', 'savings') + '/' + m.memberCode} className="ml-auto text-sm font-semibold text-violet-deep hover:underline">Passbook</Link></div>
            <div className="flex flex-wrap items-end gap-6">
              <div><div className="text-sm text-ink-soft">Balance</div><div className="font-display text-3xl font-extrabold text-ink">৳<CountUp value={s.balance} /></div></div>
              <div><div className="text-sm text-ink-soft">Last 12 weeks</div><div className="font-display text-xl font-bold text-ink">{taka(s.last12Weeks.total)}</div><div className="text-xs text-ink-soft">{s.last12Weeks.deposits} deposits · target {taka(s.expectedWeekly)}/week</div></div>
            </div>
            <ul className="mt-4 divide-y divide-line text-sm">
              {s.recentDeposits.slice(0, 5).map((d) => <li key={d.entryNo} className="flex justify-between py-2"><span className="text-ink-soft">{fmtDate(d.at)} · <span className="font-mono text-xs">{d.entryNo}</span></span><span className="font-semibold text-ok">+{taka(d.amount)}</span></li>)}
            </ul>
          </Card>

          <Card className="p-6">
            <div className="mb-4 flex items-center gap-3"><IconTile icon={CalendarClock} tone="orange" /><h2 className="font-display text-lg font-bold text-ink">Past loans ({loans.length})</h2></div>
            {!loans.length && <p className="text-sm text-ink-soft">First loan with Kisti.</p>}
            <ul className="flex flex-col gap-3">
              {loans.map((l) => {
                const paid = l.onTime + l.late;
                return (
                  <li key={l.loanCode} className="rounded-2xl border border-line bg-card px-4 py-3">
                    <div className="flex items-center gap-2"><span className="font-semibold text-ink">{l.loanCode}</span><Badge tone={l.status === 'active' ? 'brand' : 'teal'}>{l.status}</Badge><span className="ml-auto font-display font-bold text-ink">{taka(l.amount)}</span></div>
                    <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-sunk">
                      <div className="bg-ok" style={{ width: (l.onTime / l.instalmentsTotal) * 100 + '%' }} />
                      <div className="bg-warn" style={{ width: (l.late / l.instalmentsTotal) * 100 + '%' }} />
                      <div className="bg-bad" style={{ width: (l.overdue / l.instalmentsTotal) * 100 + '%' }} />
                    </div>
                    <div className="mt-1 text-xs text-ink-soft">{fmtDate(l.disbursedAt)}{l.closedAt ? ' – ' + fmtDate(l.closedAt) : ''} · {l.onTime} on time · {l.late} late · {l.overdue} overdue · {paid}/{l.instalmentsTotal} paid</div>
                  </li>
                );
              })}
            </ul>
          </Card>

          {a.disbursement && (
            <Card className="p-6">
              <div className="mb-3 flex items-center gap-3"><IconTile icon={HandCoins} /><h2 className="font-display text-lg font-bold text-ink">Disbursement</h2></div>
              <p className="text-ink"><strong>{taka(a.disbursement.amount)}</strong> by {METHOD_LABEL[a.disbursement.method]} on {fmtDate(a.disbursement.date + 'T12:00:00+06:00')}{a.disbursement.reference ? ' (ref ' + a.disbursement.reference + ')' : ''}. Loan <strong>{a.disbursement.loanCode}</strong>, recorded by {a.disbursement.byName}.</p>
            </Card>
          )}

          <Card className="p-6">
            <div className="mb-4 flex items-center gap-3"><IconTile icon={History} tone="teal" /><h2 className="font-display text-lg font-bold text-ink">Audit log</h2></div>
            <ol className="relative ml-3 border-l-2 border-dashed border-line">
              {[...audit].reverse().map((x, i) => (
                <li key={x._id} className="animate-fade-up relative mb-4 pl-5 last:mb-0" style={{ animationDelay: i * 0.05 + 's' }}>
                  <span className="absolute -left-[7px] top-1.5 size-3 rounded-full bg-violet ring-4 ring-card" />
                  <div className="flex flex-wrap items-center gap-2"><Badge tone={AUDIT_TONE[x.action]}>{AUDIT_LABEL[x.action]}</Badge><span className="text-xs text-ink-soft">{fmtDateTime(x.at)}</span></div>
                  <div className="mt-0.5 text-sm text-ink">{x.actorName} <span className="text-ink-soft">({x.actorRole})</span>{x.fromStatus && x.toStatus ? <span className="text-ink-soft"> · {x.fromStatus} → {x.toStatus}</span> : null}</div>
                  {x.reason && <p className="text-sm italic text-ink-soft">“{x.reason}”</p>}
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>

      {/* Decision */}
      <Modal open={Boolean(decision)} onClose={() => setDecision(null)} title={decision ? DECISION_UI[decision].title : ''} wide
        footer={decision && <><Button variant="secondary" onClick={() => setDecision(null)}>Cancel</Button>
          <Button variant={decision === 'approve' ? 'primary' : DECISION_UI[decision].variant === 'secondary' ? 'dark' : DECISION_UI[decision].variant} icon={DECISION_UI[decision].icon} loading={busy} disabled={reason.trim().length < 10 || (decision === 'approve' && !actions.canApprove)} onClick={decide}>{DECISION_UI[decision].label}</Button></>}>
        {decision && (
          <div className="flex flex-col gap-4">
            <div className="flex gap-1 rounded-full bg-sunk p-1">
              {Object.entries(DECISION_UI).map(([k, d]) => (
                <button key={k} type="button" onClick={() => { setDecision(k); setReason(''); }} className={cx('flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full text-sm font-semibold transition', decision === k ? 'bg-card text-ink shadow-md' : 'text-ink-soft hover:text-ink')}><d.icon className="size-4" />{d.label}</button>
              ))}
            </div>
            {decision === 'approve' && !actions.canApprove && <ErrorBox error={{ message: 'Cannot approve yet: not every eligibility rule passes.', details: e.rules.filter((r) => !r.passed) }} />}
            <div className="flex flex-wrap gap-2">{CHIPS[decision].map((c) => <button key={c} type="button" onClick={() => setReason(c)} className="rounded-full border border-line bg-card px-3 py-1.5 text-sm text-ink-soft transition hover:border-brand/50 hover:text-brand-deep">{c}</button>)}</div>
            <Field label="Reason (the member sees this and gets it by SMS)" id="reason" hint={reason.trim().length + ' / at least 10 characters'}>
              <Textarea id="reason" value={reason} onChange={(ev) => setReason(ev.target.value)} maxLength={300} />
            </Field>
            <ErrorBox error={actionError} />
          </div>
        )}
      </Modal>

      {/* Disbursement */}
      <Modal open={disbursing} onClose={() => setDisbursing(false)} title={'Disburse ' + taka(pay.amount === '' ? a.amount : pay.amount) + ' to ' + m.name.split(' ')[0]}
        footer={<><Button variant="secondary" onClick={() => setDisbursing(false)}>Cancel</Button><Button icon={HandCoins} loading={busy} onClick={disburse}>Mark as disbursed</Button></>}>
        <div className="flex flex-col gap-4">
          <Field label="How was it paid?">
            <Segmented label="Payment method" options={METHODS} value={pay.method} onChange={(v) => setPay((p) => ({ ...p, method: v }))} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Amount (taka)" id="amt" hint={'Approved: ' + taka(a.amount)} error={actionError && actionError.fieldErrors().amount}>
              <Input id="amt" type="number" inputMode="numeric" placeholder={String(a.amount)} value={pay.amount} max={a.amount} onChange={(ev) => setPay((p) => ({ ...p, amount: ev.target.value }))} />
            </Field>
            <Field label="Date" id="date" error={actionError && actionError.fieldErrors().date}>
              <Input id="date" type="date" value={pay.date} max={dhakaTodayIso()} onChange={(ev) => setPay((p) => ({ ...p, date: ev.target.value }))} />
            </Field>
          </div>
          {pay.method !== 'cash' && (
            <Field label={'Transaction ID (' + METHOD_LABEL[pay.method] + ')'} id="ref" error={actionError && actionError.fieldErrors().reference}>
              <Input id="ref" placeholder="e.g. 9CX7A2KQ1M" value={pay.reference} onChange={(ev) => setPay((p) => ({ ...p, reference: ev.target.value.toUpperCase() }))} />
            </Field>
          )}
          <p className="rounded-2xl bg-sunk px-4 py-3 text-sm text-ink-soft">This creates the loan record, moves the application to <strong className="text-ink">Disbursed</strong>, writes to the audit log and sends {m.name.split(' ')[0]} an SMS at {m.phone}.</p>
          {actionError && !Object.keys(actionError.fieldErrors()).length && <ErrorBox error={actionError} />}
        </div>
      </Modal>
    </div>
  );
}
