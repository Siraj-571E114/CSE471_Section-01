// Monthly statements (Module 3, Member-4). Any month can be viewed, downloaded as a PDF or emailed.
// Members with an email on file also get last month's statement by email on the 1st of each month.
import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, FileDown, Mail, ScrollText } from 'lucide-react';
import { api, openFile } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { useToast } from '../../lib/toast';
import { ENTRY_LABEL, dhakaTodayIso, taka } from '../../lib/format';
import { Button, Card, Empty, ErrorBox, PageHeader, Select, Skeleton, cx } from '../../components/ui';

const monthLabel = (m) => new Date(m + '-15T12:00:00Z').toLocaleString('en-GB', { month: 'long', year: 'numeric' });
function lastMonths(n) {
  const [y, m] = dhakaTodayIso().split('-').map(Number);
  return Array.from({ length: n }, (_, i) => { const d = new Date(Date.UTC(y, m - 1 - i, 1)); return d.toISOString().slice(0, 7); });
}

export default function Statements() {
  const months = useMemo(() => lastMonths(12), []);
  const [month, setMonth] = useState(months[1]); // last full month
  const toast = useToast();
  const { data, loading, error, reload } = useApi('/statements/mine?month=' + month);
  const [emailing, setEmailing] = useState(false);
  const s = data && data.statement;
  const email = async () => {
    setEmailing(true);
    try { toast((await api('/statements/mine/email', { method: 'POST', body: { month } })).message); } catch (e) { toast(e.message, 'bad'); } finally { setEmailing(false); }
  };

  return (
    <div>
      <PageHeader eyebrow="Statements" title="Monthly statement" bn="মাসিক বিবরণী"
        subtitle="Your savings and loan payments for any month. Download it as a signed PDF, or have it emailed to you."
        actions={<>
          <Select aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-48">{months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}</Select>
          <Button variant="secondary" icon={FileDown} onClick={() => openFile('/statements/mine?format=pdf&month=' + month).catch((e) => toast(e.message, 'bad'))}>PDF</Button>
          <Button icon={Mail} loading={emailing} onClick={email}>Email it to me</Button>
        </>} />
      {loading && <Skeleton rows={5} />}
      <ErrorBox error={error} onRetry={reload} />
      {s && (
        <>
          <div className="bg-mesh relative mb-6 overflow-hidden rounded-[1.75rem] p-6 text-white shadow-[0_30px_60px_-24px_rgb(255_61_129/0.6)] sm:p-8">
            <div aria-hidden="true" className="animate-spin-slow absolute -right-16 -top-20 size-64 rounded-full border-[18px] border-white/15" />
            <div className="relative text-sm font-semibold uppercase tracking-[0.16em] text-white/80">{s.monthName} · {data.accountNo}</div>
            <div className="relative mt-4 grid grid-cols-2 gap-6 sm:grid-cols-4">
              {[['Opening balance', s.savings.opening], ['Saved', s.savings.deposits], ['Withdrawn', s.savings.withdrawals], ['Closing balance', s.savings.closing]].map(([k, v]) => (
                <div key={k}><div className="text-sm text-white/80">{k}</div><div className="font-display text-3xl font-extrabold tabular">{taka(v)}</div></div>
              ))}
            </div>
            {s.loanPayments > 0 && <div className="relative mt-4 text-sm text-white/90">Loan instalments paid this month: <strong>{taka(s.loanPayments)}</strong></div>}
          </div>
          <Card className="overflow-hidden">
            {!s.rows.length ? <div className="p-6"><Empty icon={ScrollText} title={'Nothing in ' + s.monthName}>No deposits, withdrawals or payments this month.</Empty></div> : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wider text-ink-soft"><th className="px-5 py-3">Date</th><th className="px-3 py-3">Receipt</th><th className="px-3 py-3">What</th><th className="px-3 py-3 text-right">Savings</th><th className="px-3 py-3 text-right">Loan payment</th><th className="px-5 py-3 text-right">Balance</th></tr></thead>
                  <tbody>
                    {s.rows.map((r) => (
                      <tr key={r.entryNo} className="border-b border-line/60">
                        <td className="px-5 py-2.5 text-ink">{r.date}</td>
                        <td className="px-3 py-2.5 font-mono text-xs text-ink-soft">{r.entryNo}</td>
                        <td className="px-3 py-2.5 text-ink"><span className="inline-flex items-center gap-1.5">{r.savings > 0 ? <ArrowDownLeft className="size-4 text-ok" /> : r.savings < 0 ? <ArrowUpRight className="size-4 text-bad" /> : null}{ENTRY_LABEL[r.type] || r.type}</span>{r.note && <span className="block text-xs text-ink-soft">{r.note}</span>}</td>
                        <td className={cx('px-3 py-2.5 text-right font-semibold tabular', r.savings < 0 ? 'text-bad' : 'text-ink')}>{r.savings ? (r.savings < 0 ? '−' : '+') + taka(Math.abs(r.savings)) : '—'}</td>
                        <td className="px-3 py-2.5 text-right tabular text-ink">{r.loanPayment ? taka(r.loanPayment) : '—'}</td>
                        <td className="px-5 py-2.5 text-right font-display font-bold tabular text-ink">{taka(r.balance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
          {s.loans && s.loans.length > 0 && (
            <Card className="mt-6 p-6">
              <h2 className="font-display text-lg font-bold text-ink">Loans</h2>
              <ul className="mt-3 divide-y divide-line text-sm">
                {s.loans.map((l) => <li key={l.loanCode} className="flex flex-wrap gap-3 py-2"><span className="font-mono text-ink-soft">{l.loanCode}</span><span className="text-ink">{taka(l.amount)} · {l.status}</span><span className="ml-auto text-ink">Paid this month {taka(l.paidInMonth)} · still owed at month end {taka(l.outstandingEnd)}</span></li>)}
              </ul>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
