// Feature 1 (Member-1): the applicant checks Pending / Approved / Rejected.
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { api } from '../../lib/api';
import { fmtDateTime } from '../../lib/format';
import { Button, Card, ErrorBox, Field, Input, PageHeader, StatusBadge, cx } from '../../components/ui';

export default function ApplicationStatus() {
  const [params] = useSearchParams();
  const [appNo, setAppNo] = useState(params.get('appNo') || '');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  useEffect(() => setResult(null), [appNo, phone]);

  const look = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api('/memberships/status?appNo=' + encodeURIComponent(appNo) + '&phone=' + encodeURIComponent(phone));
      setResult(r.data);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Application status" bn="আবেদনের অবস্থা" subtitle="Enter the number you got when you applied and the phone you used." />
      <Card className="p-6">
        <form onSubmit={look} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Field label="Application number" id="appNo"><Input id="appNo" placeholder="MA-0001" value={appNo} onChange={(e) => setAppNo(e.target.value)} /></Field>
          <Field label="Phone" id="phone"><Input id="phone" type="tel" placeholder="01712345678" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
          <Button type="submit" icon={Search} loading={busy} disabled={!appNo || !phone}>Check</Button>
        </form>
      </Card>
      <div className="mt-6"><ErrorBox error={error} /></div>
      {result && (
        <Card className="animate-rise mt-2 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm text-ink-soft">{result.appNo} · {result.branch} branch</div>
              <div className="font-display text-2xl font-bold text-ink">{result.fullName}</div>
            </div>
            <StatusBadge status={result.status} />
          </div>
          {result.status === 'Approved' && (
            <div className="mt-5 rounded-2xl bg-ok-soft p-4 text-ok">
              Welcome! Your member number is <strong>{result.memberCode}</strong>. <Link to="/login" className="font-semibold underline">Log in</Link> with your phone and password.
            </div>
          )}
          {result.status === 'Rejected' && result.decision && (
            <div className="mt-5 rounded-2xl bg-bad-soft p-4 text-bad"><strong>Reason:</strong> {result.decision.reason.replace(/\.+$/, '')}. You can fix this and <Link to="/apply" className="font-semibold underline">apply again</Link>.</div>
          )}
          <ol className="mt-6 border-l-2 border-line pl-5">
            {result.history.map((h, i) => (
              <li key={i} className="relative pb-5 last:pb-0">
                <span className={cx('absolute -left-[27px] top-1 size-3 rounded-full border-2 border-card', { Pending: 'bg-warn', Approved: 'bg-ok', Rejected: 'bg-bad' }[h.status])} />
                <div className="font-semibold text-ink">{h.status}</div>
                <div className="text-sm text-ink-soft">{h.note}</div>
                <div className="text-xs text-ink-soft">{fmtDateTime(h.at)} · {h.by}</div>
              </li>
            ))}
          </ol>
        </Card>
      )}
    </div>
  );
}
