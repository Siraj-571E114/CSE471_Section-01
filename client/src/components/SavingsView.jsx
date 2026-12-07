// Feature 1 (Member-1): the savings account with its passbook. Shared by the member page and the manager page.
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS, BarElement, CategoryScale, LinearScale, Tooltip } from 'chart.js';
import { ArrowDownLeft, ArrowUpRight, BookOpen, CalendarDays, Printer, ShieldAlert, Target, Undo2, Users } from 'lucide-react';
import SavingsCard from './SavingsCard';
import { Badge, Button, Card, CountUp, Empty, IconTile, cx } from './ui';
import { fmtDate, fmtDateTime, fmtShort, monthShort, taka } from '../lib/format';

ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip);
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#888';

function MonthlyChart({ monthly }) {
  const chart = useMemo(() => ({
    data: {
      labels: monthly.map((m) => monthShort(m.month)),
      datasets: [{
        label: 'Saved',
        data: monthly.map((m) => m.amount),
        borderRadius: 10,
        borderSkipped: false,
        maxBarThickness: 46,
        backgroundColor: (ctx) => {
          const { chartArea, ctx: c } = ctx.chart;
          if (!chartArea) return '#ff3d81';
          const g = c.createLinearGradient(0, chartArea.bottom, 0, chartArea.top);
          g.addColorStop(0, '#8b5cf6');
          g.addColorStop(0.55, '#ff3d81');
          g.addColorStop(1, '#ff7a45');
          return g;
        }
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      animation: { duration: 1100, easing: 'easeOutQuart', delay: (c) => c.dataIndex * 90 },
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ' ' + taka(c.raw) + ' saved' } } },
      scales: {
        x: { grid: { display: false }, ticks: { color: css('--ink-soft') } },
        y: { grid: { color: css('--line') }, border: { display: false }, ticks: { color: css('--ink-soft'), callback: (v) => '৳' + Number(v).toLocaleString('en-IN') } }
      }
    }
  }), [monthly]);
  return <div className="h-52"><Bar data={chart.data} options={chart.options} /></div>;
}

export default function SavingsView({ data, actions, memberLink }) {
  const { account, member, balance, passbook, monthly, lastDeposit } = data;
  const thisMonth = monthly.length ? monthly[monthly.length - 1].amount : 0;
  const weeklyTarget = member.expectedWeeklySavings || 0;
  const monthTarget = Math.round((weeklyTarget * 52) / 12);
  const best = Math.max(...monthly.map((m) => m.amount), 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div className="flex flex-col items-center gap-4 lg:items-start">
          <SavingsCard accountNo={account.accountNo} name={member.name} balance={balance} openedAt={account.openedAt} samity={member.samity} />
          <div className="no-print flex flex-wrap justify-center gap-2 lg:justify-start">{actions}</div>
        </div>
        <div className="stagger grid grid-cols-2 gap-3">
          <Card className="p-5">
            <IconTile icon={ArrowDownLeft} tone="ok" />
            <div className="mt-3 text-xs font-semibold uppercase tracking-wider text-ink-soft">Saved this month</div>
            <div className="font-display text-2xl font-extrabold text-ink">৳<CountUp value={thisMonth} /></div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sunk"><div className="animate-bar h-full rounded-full bg-brand-gradient" style={{ width: Math.min(100, monthTarget ? (thisMonth / monthTarget) * 100 : 0) + '%' }} /></div>
            <div className="mt-1 text-xs text-ink-soft">Goal about {taka(monthTarget)}</div>
          </Card>
          <Card className="p-5">
            <IconTile icon={CalendarDays} tone="violet" />
            <div className="mt-3 text-xs font-semibold uppercase tracking-wider text-ink-soft">Last deposit</div>
            <div className="font-display text-2xl font-extrabold text-ink">{lastDeposit ? taka(lastDeposit.amount) : '—'}</div>
            <div className="text-xs text-ink-soft">{lastDeposit ? fmtDate(lastDeposit.at) + ' · ' + lastDeposit.entryNo : 'No deposits yet'}</div>
          </Card>
          <Card className="p-5">
            <IconTile icon={Target} tone="orange" />
            <div className="mt-3 text-xs font-semibold uppercase tracking-wider text-ink-soft">Weekly savings</div>
            <div className="font-display text-2xl font-extrabold text-ink">{taka(weeklyTarget)}</div>
            <div className="text-xs text-ink-soft">{member.samity ? 'At the ' + member.samity + ' meeting' : 'At your branch'}</div>
          </Card>
          <Card className="p-5">
            <IconTile icon={BookOpen} tone="teal" />
            <div className="mt-3 text-xs font-semibold uppercase tracking-wider text-ink-soft">Entries in Kisti</div>
            <div className="font-display text-2xl font-extrabold text-ink"><CountUp value={passbook.totals.count} /></div>
            <div className="text-xs text-ink-soft">{taka(passbook.totals.deposits)} in · {taka(passbook.totals.withdrawals)} out</div>
          </Card>
        </div>
      </div>

      <Card className="p-6">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold text-ink">Saved each month</h2>
            <p className="text-sm text-ink-soft">The last six months{best ? ' · best month ' + taka(best) : ''}</p>
          </div>
          {memberLink}
        </div>
        <MonthlyChart monthly={monthly} />
      </Card>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-bold text-ink">Passbook <span className="font-bn text-base font-medium text-ink-soft">· পাসবই</span></h2>
            <p className="text-sm text-ink-soft">{account.accountNo} · {member.name} ({member.memberCode}) · {member.branch} branch</p>
          </div>
          <Button size="sm" variant="secondary" icon={Printer} className="no-print" onClick={() => window.print()}>Print passbook</Button>
        </div>
        {!passbook.rows.length ? (
          <div className="p-6"><Empty icon={BookOpen} title="No savings entries yet">Deposits made at the samity meeting or at the branch appear here with a receipt number.</Empty></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wider text-ink-soft">
                  <th className="px-6 py-3 font-semibold">Date</th>
                  <th className="px-3 py-3 font-semibold">Receipt</th>
                  <th className="px-3 py-3 font-semibold">Details</th>
                  <th className="px-3 py-3 text-right font-semibold">Deposit</th>
                  <th className="px-3 py-3 text-right font-semibold">Withdrawal</th>
                  <th className="px-6 py-3 text-right font-semibold">Balance</th>
                </tr>
              </thead>
              <tbody className="stagger">
                {passbook.rows.map((r) => (
                  <tr key={r.entryNo} className={cx('border-t border-line transition hover:bg-violet-soft/40', r.disputed && 'bg-warn-soft/40')}>
                    <td className="whitespace-nowrap px-6 py-3 text-ink">{fmtDateTime(r.at)}</td>
                    <td className="px-3 py-3 font-mono text-xs tabular text-ink-soft">{r.entryNo}</td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {r.type === 'reversal' ? <Undo2 className="size-4 text-bad" /> : r.atMeeting ? <Users className="size-4 text-violet" /> : r.credit ? <ArrowDownLeft className="size-4 text-ok" /> : <ArrowUpRight className="size-4 text-bad" />}
                        <span className={cx('text-ink', r.reversedBy && 'line-through decoration-bad')}>{r.type === 'reversal' ? 'Reversal of ' + r.reversalOf : r.note || 'Savings deposit'}</span>
                        {r.reversedBy && <Badge tone="bad">Reversed by {r.reversedBy}</Badge>}
                        {r.disputed && <Link to={'/complaints/' + r.dispute}><Badge tone="warn"><ShieldAlert className="size-3" /> Disputed</Badge></Link>}
                      </div>
                      {r.type === 'reversal' && r.reason && <div className="text-xs italic text-ink-soft">{r.reason}</div>}
                      {r.recordedByName && <div className="text-xs text-ink-soft">by {r.recordedByName}</div>}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold tabular text-ok">{r.credit ? '+' + taka(r.credit) : ''}</td>
                    <td className="px-3 py-3 text-right font-semibold tabular text-bad">{r.debit ? '−' + taka(r.debit) : ''}</td>
                    <td className="px-6 py-3 text-right font-display text-base font-bold tabular text-ink">{taka(r.balance)}</td>
                  </tr>
                ))}
                <tr className="border-t border-line bg-sunk/60">
                  <td className="px-6 py-3 text-ink-soft">{fmtShort(account.openedAt)}</td>
                  <td className="px-3 py-3" />
                  <td className="px-3 py-3 text-ink-soft" colSpan={3}>Brought forward from the paper passbook</td>
                  <td className="px-6 py-3 text-right font-display text-base font-bold tabular text-ink">{taka(passbook.opening)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
        {!data.balanceMatchesLedger && <p className="border-t border-line bg-warn-soft px-6 py-3 text-sm text-warn">The balance on file ({taka(balance)}) differs from the passbook total ({taka(passbook.closing)}). Please tell your branch.</p>}
      </Card>
    </div>
  );
}
