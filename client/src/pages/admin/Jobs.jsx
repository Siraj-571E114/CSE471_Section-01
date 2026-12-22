// Automatic jobs and emails (Module 3, Member-4), head office.
//  Daily (every morning): update repayment status, send reminder SMS, re-score repayment risk.
//  Monthly (on the 1st): email last month's statement to every member with an email address.
import { useMemo, useState } from 'react';
import { CalendarClock, Mail, PlayCircle, Timer } from 'lucide-react';
import { api } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { useToast } from '../../lib/toast';
import { dhakaTodayIso, fmtDateTime } from '../../lib/format';
import { Badge, Button, Card, Empty, ErrorBox, PageHeader, Select, Skeleton, StatusBadge } from '../../components/ui';

const summarise = (r) => {
  if (!r.result) return r.error ? r.error.split('\n')[0] : '';
  const x = r.result;
  if (r.job === 'daily') return (x.loansChecked || 0) + ' loans checked · ' + Object.values(x.reminders || {}).reduce((t, n) => t + n, 0) + ' reminders · risk ' + Object.entries(x.risk || {}).map(([k, v]) => k + ' ' + v).join(', ') + (x.loansClosed ? ' · ' + x.loansClosed + ' closed' : '');
  return (x.members || 0) + ' members · ' + (x.sent || 0) + ' sent · ' + (x.simulated || 0) + ' simulated · ' + (x.failed || 0) + ' failed';
};

export default function Jobs() {
  const toast = useToast();
  const jobs = useApi('/jobs');
  const emails = useApi('/emails');
  const months = useMemo(() => {
    const [y, m] = dhakaTodayIso().split('-').map(Number);
    return Array.from({ length: 6 }, (_, i) => new Date(Date.UTC(y, m - 2 - i, 1)).toISOString().slice(0, 7));
  }, []);
  const [month, setMonth] = useState(months[0]);
  const [busy, setBusy] = useState(null);
  const run = async (job) => {
    setBusy(job);
    try {
      const r = await api('/jobs/' + job + '/run', { method: 'POST', body: job === 'monthly' ? { month } : {} });
      toast((job === 'daily' ? 'Daily check: ' : 'Statements: ') + summarise(r.data), r.data.status === 'done' ? 'ok' : 'bad');
      jobs.reload();
      emails.reload();
    } catch (e) { toast(e.message, 'bad'); } finally { setBusy(null); }
  };
  const d = jobs.data;

  return (
    <div>
      <PageHeader eyebrow="Automation" title="Jobs and emails" bn="স্বয়ংক্রিয় কাজ" subtitle="Kisti runs a daily check (reminder SMS, repayment status, risk scores) and emails monthly statements. You can also run them now." />
      {jobs.loading && <Skeleton rows={4} />}
      <ErrorBox error={jobs.error} onRetry={jobs.reload} />
      {d && (
        <div className="mb-6 grid gap-4 md:grid-cols-2">
          <Card className="p-6">
            <div className="flex items-center gap-2"><Timer className="size-5 text-violet" /><h2 className="font-display text-lg font-bold text-ink">Daily check</h2><Badge tone={d.schedule.enabled ? 'ok' : 'neutral'}>{d.schedule.enabled ? 'On, after ' + d.schedule.dailyAtHour + ':00 Dhaka time' : 'Automatic run is off'}</Badge></div>
            <p className="mt-2 text-sm text-ink-soft">SMS the day before a due date, and 1 and 7 days after a missed one. Closes fully repaid loans. Re-scores risk.</p>
            <Button className="mt-4" icon={PlayCircle} loading={busy === 'daily'} onClick={() => run('daily')}>Run now</Button>
          </Card>
          <Card className="p-6">
            <div className="flex items-center gap-2"><CalendarClock className="size-5 text-brand" /><h2 className="font-display text-lg font-bold text-ink">Monthly statements</h2><Badge tone={d.email === 'simulated' ? 'violet' : 'ok'}>Email: {d.email}</Badge></div>
            <p className="mt-2 text-sm text-ink-soft">Emails each member with an email address their statement PDF. {d.email === 'simulated' ? 'No email service is set up, so emails are logged but not sent (see docs/SETUP.md).' : ''}</p>
            <div className="mt-4 flex gap-2"><Select aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-40">{months.map((m) => <option key={m} value={m}>{m}</option>)}</Select><Button icon={Mail} loading={busy === 'monthly'} onClick={() => run('monthly')}>Send {month}</Button></div>
          </Card>
        </div>
      )}
      {d && (
        <Card className="mb-6 overflow-x-auto">
          <h2 className="px-5 pt-5 font-display text-lg font-bold text-ink">Recent runs</h2>
          {!d.runs.length ? <div className="p-5"><Empty icon={Timer} title="No runs yet" /></div> : (
            <table className="mt-3 w-full text-sm">
              <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wider text-ink-soft"><th className="px-5 py-2">Job</th><th className="px-3 py-2">For</th><th className="px-3 py-2">Started by</th><th className="px-3 py-2">When</th><th className="px-3 py-2">Status</th><th className="px-5 py-2">Result</th></tr></thead>
              <tbody>{d.runs.map((r) => (
                <tr key={r._id} className="border-b border-line/60">
                  <td className="px-5 py-2.5 font-semibold text-ink">{r.job}</td><td className="px-3 py-2.5 text-ink-soft">{r.key}</td>
                  <td className="px-3 py-2.5 text-ink-soft">{r.byName || r.trigger}</td><td className="px-3 py-2.5 text-ink-soft">{fmtDateTime(r.startedAt)}</td>
                  <td className="px-3 py-2.5"><Badge tone={r.status === 'done' ? 'ok' : r.status === 'failed' ? 'bad' : 'warn'}>{r.status}</Badge></td>
                  <td className="px-5 py-2.5 text-ink-soft">{summarise(r)}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </Card>
      )}
      <Card className="overflow-x-auto">
        <h2 className="px-5 pt-5 font-display text-lg font-bold text-ink">Email log {emails.data && <span className="text-sm font-normal text-ink-soft">· {emails.data.membersWithEmail} members have an email</span>}</h2>
        <ErrorBox error={emails.error} onRetry={emails.reload} />
        {emails.data && (!emails.data.logs.length ? <div className="p-5"><Empty icon={Mail} title="No emails yet" /></div> : (
          <table className="mt-3 w-full text-sm">
            <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wider text-ink-soft"><th className="px-5 py-2">When</th><th className="px-3 py-2">To</th><th className="px-3 py-2">Subject</th><th className="px-5 py-2">Status</th></tr></thead>
            <tbody>{emails.data.logs.map((e) => (
              <tr key={e._id} className="border-b border-line/60">
                <td className="px-5 py-2.5 text-ink-soft">{fmtDateTime(e.createdAt)}</td><td className="px-3 py-2.5 text-ink">{e.to}{e.memberCode ? ' (' + e.memberCode + ')' : ''}</td>
                <td className="px-3 py-2.5 text-ink">{e.subject}</td><td className="px-5 py-2.5"><StatusBadge status={e.status} />{e.error && <span className="ml-2 text-xs text-bad">{e.error}</span>}</td>
              </tr>
            ))}</tbody>
          </table>
        ))}
      </Card>
    </div>
  );
}
