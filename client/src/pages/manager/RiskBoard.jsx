// Overdue and risk board (Module 3, Member-4). High-risk and overdue members first, each with the top
// reasons from the risk model (scored every day), plus the branch summary exported as PDF or Excel.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Download, FileSpreadsheet, FileText, Gauge, Home, Phone, PlayCircle, ShieldCheck } from 'lucide-react';
import { api, openFile } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../lib/toast';
import { dhakaTodayIso, fmtDateTime, taka, timeAgo } from '../../lib/format';
import { Badge, Button, Card, Empty, ErrorBox, Input, PageHeader, Select, Skeleton, Tabs, cx } from '../../components/ui';

export const RISK_TONE = { High: 'bad', Medium: 'warn', Low: 'ok' };

export default function RiskBoard({ base = '/manage/loan-accounts' }) {
  const { user } = useAuth();
  const toast = useToast();
  const admin = user.role === 'admin';
  const [branch, setBranch] = useState('');
  const [tab, setTab] = useState('overdue');
  const today = dhakaTodayIso();
  const [range, setRange] = useState({ from: today.slice(0, 8) + '01', to: today });
  const bq = admin && branch ? 'branch=' + branch : '';
  const risk = useApi('/risk/loans' + (bq ? '?' + bq : ''));
  const all = useApi('/loans' + (bq ? '?' + bq : ''), { skip: tab !== 'all' });
  const summary = useApi('/reports/branch-summary?from=' + range.from + '&to=' + range.to + (bq ? '&' + bq : ''));
  const [running, setRunning] = useState(false);
  const d = risk.data;
  const s = summary.data && summary.data.summary;
  const attention = d ? d.loans.filter((l) => l.overdueCount > 0 || l.riskLevel !== 'Low') : [];

  const runNow = async () => {
    setRunning(true);
    try {
      const r = await api('/jobs/daily/run', { method: 'POST', body: { force: true } });
      const x = r.data.result || {};
      const sms = x.reminders ? Object.values(x.reminders).reduce((t, n) => t + n, 0) : 0;
      toast(r.data.status === 'done' ? "Today's check is done: " + (x.loansChecked || 0) + ' loans checked, ' + sms + ' reminder SMS, ' + (x.loansClosed || 0) + ' closed.' : r.message, r.data.status === 'done' ? 'ok' : 'bad');
      risk.reload();
    } catch (e) { toast(e.message, 'bad'); } finally { setRunning(false); }
  };
  const exportAs = (format) => {
    const q = 'from=' + range.from + '&to=' + range.to + (bq ? '&' + bq : '');
    openFile('/reports/branch-summary?format=' + format + '&' + q, { download: format === 'xlsx' ? 'Kisti-branch-summary-' + range.from + '-to-' + range.to + '.xlsx' : undefined }).catch((e) => toast(e.message, 'bad'));
  };

  return (
    <div>
      <PageHeader eyebrow="Reminders and risk" title="Overdue and risk" bn="বকেয়া ও ঝুঁকি"
        subtitle="Members who need a call first: overdue instalments, then the risk model's High and Medium scores. Reminder SMS go out automatically every day."
        actions={<>
          {admin && <Select aria-label="Branch" value={branch} onChange={(e) => setBranch(e.target.value)} className="w-44"><option value="">All branches</option><option>Mirpur</option><option>Mohammadpur</option></Select>}
          <Button variant="secondary" icon={PlayCircle} loading={running} onClick={runNow}>Run today's check</Button>
        </>} />

      {/* Branch summary + export */}
      <Card className="mb-6 p-6">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1"><h2 className="font-display text-xl font-bold text-ink">Branch summary{summary.data && summary.data.branch ? ' · ' + summary.data.branch : admin ? ' · all branches' : ''}</h2><p className="text-sm text-ink-soft">Loans paid out, collections and the portfolio at risk for the dates you choose.</p></div>
          <label className="text-xs font-semibold text-ink-soft">From<Input type="date" value={range.from} max={range.to} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} className="mt-1 w-40" /></label>
          <label className="text-xs font-semibold text-ink-soft">To<Input type="date" value={range.to} min={range.from} max={today} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} className="mt-1 w-40" /></label>
          <Button variant="secondary" icon={FileText} onClick={() => exportAs('pdf')}>PDF</Button>
          <Button variant="secondary" icon={FileSpreadsheet} onClick={() => exportAs('xlsx')}>Excel</Button>
        </div>
        <ErrorBox error={summary.error} onRetry={summary.reload} />
        {s && (
          <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              ['Paid out', taka(s.disbursed.amount), s.disbursed.count + ' loan' + (s.disbursed.count === 1 ? '' : 's')],
              ['Instalments collected', taka(s.collections.instalments), taka(s.collections.instalmentsCash) + ' cash · ' + taka(s.collections.instalmentsOnline) + ' online'],
              ['Savings in / out', taka(s.collections.savingsDeposits), taka(s.collections.savingsWithdrawals) + ' withdrawn'],
              ['Outstanding', taka(s.outstanding), s.activeLoans + ' active · ' + taka(s.overdue) + ' overdue']
            ].map(([k, v, sub]) => (
              <div key={k} className="rounded-2xl bg-sunk/70 p-4"><div className="text-xs font-semibold uppercase tracking-wider text-ink-soft">{k}</div><div className="font-display text-2xl font-extrabold tabular text-ink">{v}</div><div className="text-xs text-ink-soft">{sub}</div></div>
            ))}
            <div className={cx('col-span-2 flex items-center gap-3 rounded-2xl p-4 md:col-span-4', s.parPercent > 10 ? 'bg-bad-soft' : 'bg-ok-soft')}>
              <Gauge className={cx('size-6', s.parPercent > 10 ? 'text-bad' : 'text-ok')} />
              <div className="text-sm text-ink"><strong>Portfolio at risk: {s.parPercent}%</strong> of the outstanding balance is on loans with at least one overdue instalment.</div>
            </div>
          </div>
        )}
      </Card>

      {d && (
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <Badge tone="bad" className="text-sm">{d.counts.overdue} overdue</Badge>
          <Badge tone="bad" className="text-sm"><Home className="size-3.5" />{d.counts.visit} to visit</Badge>
          <Badge tone="bad" className="text-sm">{d.counts.High} high risk</Badge>
          <Badge tone="warn" className="text-sm">{d.counts.Medium} medium</Badge>
          <Badge tone="ok" className="text-sm">{d.counts.Low} low</Badge>
          {d.lastScoredAt && <span className="text-xs text-ink-soft">Scored {timeAgo(d.lastScoredAt)}</span>}
        </div>
      )}
      <Tabs label="Show" value={tab} onChange={setTab} tabs={[{ value: 'overdue', label: 'Overdue today', count: d ? d.overdue.length : undefined }, { value: 'attention', label: 'Needs attention', count: attention.length }, { value: 'all', label: 'All loans' }, { value: 'model', label: 'About the model' }]} />

      <div className="mt-5">
        {tab === 'overdue' && (
          <>
            {risk.loading && <Skeleton rows={4} />}
            <ErrorBox error={risk.error} onRetry={risk.reload} />
            {d && (
              <p className="mb-3 text-sm text-ink-soft">
                Overdue list for <strong className="text-ink">{d.date}</strong>: {d.overdue.length} member{d.overdue.length === 1 ? '' : 's'}.{' '}
                Those <strong className="text-bad">{d.visitAfterDays} or more days late are flagged for a visit</strong>; call the rest.
              </p>
            )}
            {d && !d.overdue.length && <Empty icon={ShieldCheck} title="Nobody is overdue today">Every instalment due so far has been paid.</Empty>}
            {d && d.overdue.length > 0 && (
              <Card className="overflow-x-auto p-0">
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wider text-ink-soft">
                    {['Follow-up', 'Member', 'Samity', 'Loan', 'Days late', 'Overdue', 'Still owed', ''].map((h, i) => <th key={h} className={cx('px-3 py-2.5 font-semibold', i >= 4 && 'text-right')}>{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {d.overdue.map((l) => (
                      <tr key={l.loanCode} className={cx('border-b border-line last:border-0', l.needsVisit && 'bg-bad-soft/40')}>
                        <td className="px-3 py-2.5">{l.needsVisit ? <Badge tone="bad"><Home className="size-3.5" />Visit</Badge> : <Badge tone="warn"><Phone className="size-3.5" />Call</Badge>}</td>
                        <td className="px-3 py-2.5"><div className="font-semibold text-ink">{l.memberName}</div><div className="text-xs text-ink-soft">{l.memberCode} · <a className="hover:underline" href={'tel:' + l.phone}>{l.phone}</a>{admin ? ' · ' + l.branch : ''}</div></td>
                        <td className="px-3 py-2.5 text-ink-soft">{l.samity || '—'}</td>
                        <td className="px-3 py-2.5 text-ink">{l.loanCode}</td>
                        <td className={cx('px-3 py-2.5 text-right font-display text-lg font-bold tabular', l.needsVisit ? 'text-bad' : 'text-ink')}>{l.oldestOverdueDays}</td>
                        <td className="px-3 py-2.5 text-right tabular font-semibold text-bad">{taka(l.overdueAmount)}<div className="text-xs font-normal text-ink-soft">{l.overdueCount} instalment{l.overdueCount === 1 ? '' : 's'}</div></td>
                        <td className="px-3 py-2.5 text-right tabular text-ink">{taka(l.outstanding)}</td>
                        <td className="px-3 py-2.5 text-right"><Link to={base + '/' + l.loanCode} className="inline-flex items-center gap-1 font-semibold text-violet-deep hover:underline">Open <ArrowRight className="size-4" /></Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            )}
          </>
        )}
        {tab === 'attention' && (
          <>
            {risk.loading && <Skeleton rows={4} />}
            <ErrorBox error={risk.error} onRetry={risk.reload} />
            {d && !attention.length && <Empty icon={ShieldCheck} title="Nobody needs a call today">No overdue instalments and no high or medium risk.</Empty>}
            <div className="stagger flex flex-col gap-3">
              {attention.map((l) => (
                <Card key={l.loanCode} className={cx('flex flex-col gap-4 p-5 md:flex-row md:items-center', l.riskLevel === 'High' && 'ring-2 ring-bad/40')}>
                  <div className="grid size-16 shrink-0 place-items-center rounded-2xl bg-sunk text-center">
                    <div className="font-display text-2xl font-extrabold tabular text-ink">{l.riskScore ?? '—'}</div>
                    <div className="text-[10px] font-bold uppercase text-ink-soft">risk %</div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-lg font-bold text-ink">{l.memberName}</span>
                      <span className="text-xs text-ink-soft">{l.memberCode} · {l.samity || 'no samity'}{admin ? ' · ' + l.branch : ''}</span>
                      <Badge tone={RISK_TONE[l.riskLevel]}>{l.riskLevel} risk</Badge>
                      {l.overdueCount > 0 && <Badge tone="bad"><AlertTriangle className="size-3.5" />{l.overdueCount} overdue · {l.oldestOverdueDays} d</Badge>}
                      {l.needsVisit && <Badge tone="bad"><Home className="size-3.5" />Visit</Badge>}
                    </div>
                    <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-soft">{(l.riskReasons || []).map((r) => <li key={r.text} className={r.direction === 'up' ? 'text-ink' : ''}>• {r.text}</li>)}</ul>
                  </div>
                  <div className="text-right text-sm">
                    <div className="font-display text-xl font-extrabold tabular text-bad">{l.overdueAmount ? taka(l.overdueAmount) : '—'}</div>
                    <div className="text-xs text-ink-soft">overdue · {taka(l.outstanding)} left</div>
                  </div>
                  <div className="flex gap-2">
                    <a href={'tel:' + l.phone} className="btn-3d grid size-11 place-items-center rounded-full border border-line bg-card text-ink-soft hover:text-violet-deep" aria-label={'Call ' + l.memberName}><Phone className="size-4" /></a>
                    <Link to={base + '/' + l.loanCode} className="btn-gradient inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold text-white">Open <ArrowRight className="size-4" /></Link>
                  </div>
                </Card>
              ))}
            </div>
          </>
        )}
        {tab === 'all' && (
          <>
            {all.loading && <Skeleton rows={5} />}
            <ErrorBox error={all.error} onRetry={all.reload} />
            {all.data && (
              <Card className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wider text-ink-soft"><th className="px-5 py-3">Loan</th><th className="px-3 py-3">Member</th><th className="px-3 py-3 text-right">Amount</th><th className="px-3 py-3 text-right">Left</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Risk</th><th className="px-5 py-3" /></tr></thead>
                  <tbody>
                    {all.data.loans.map((l) => (
                      <tr key={l.loanCode} className="border-b border-line/60">
                        <td className="px-5 py-2.5 font-mono text-ink">{l.loanCode}</td>
                        <td className="px-3 py-2.5 text-ink">{l.memberName} <span className="text-xs text-ink-soft">{l.memberCode}</span></td>
                        <td className="px-3 py-2.5 text-right tabular text-ink">{taka(l.amount)}</td>
                        <td className="px-3 py-2.5 text-right tabular text-ink">{l.status === 'active' ? taka(l.outstanding) : '—'}</td>
                        <td className="px-3 py-2.5"><Badge tone={l.status === 'active' ? 'brand' : 'teal'}>{l.status}</Badge></td>
                        <td className="px-3 py-2.5">{l.risk && l.status === 'active' ? <Badge tone={RISK_TONE[l.risk.level]}>{l.risk.level} · {l.risk.score}%</Badge> : '—'}</td>
                        <td className="px-5 py-2.5 text-right"><Link to={base + '/' + l.loanCode} className="font-semibold text-violet-deep hover:underline">Open</Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            )}
          </>
        )}
        {tab === 'model' && d && (
          <Card className="p-6">
            <h2 className="font-display text-xl font-bold text-ink">How the risk score works</h2>
            <p className="mt-1 text-sm text-ink-soft">{d.model.kind}, trained on {d.model.data}. On held-back test loans it ranks a missed payment above a repaid one {Math.round(d.model.testAuc * 100)}% of the time (AUC {d.model.testAuc}). Medium from {Math.round(d.model.thresholds.medium * 100)}%, High from {Math.round(d.model.thresholds.high * 100)}%. It is re-scored every morning; it suggests who to call, it never blocks a member on its own.</p>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {d.model.features.map((f) => (
                <li key={f.name} className="flex items-center gap-3 rounded-2xl bg-sunk/70 px-4 py-2.5 text-sm">
                  <span className="min-w-0 flex-1 text-ink">{f.meaning}</span>
                  <Badge tone={f.weight > 0 ? 'bad' : 'ok'}>{f.weight > 0 ? 'raises' : 'lowers'} risk</Badge>
                </li>
              ))}
            </ul>
            <p className="mt-4 flex items-center gap-1.5 text-xs text-ink-soft"><Download className="size-3.5" /> Retrain with real repayment history: <code>python ml/train_risk_model.py history.csv</code> (see docs/SETUP.md).</p>
          </Card>
        )}
      </div>
      {d && d.lastScoredAt && <p className="mt-4 text-xs text-ink-soft">Last scored {fmtDateTime(d.lastScoredAt)}.</p>}
    </div>
  );
}
