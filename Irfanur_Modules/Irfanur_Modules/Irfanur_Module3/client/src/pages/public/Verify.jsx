// Public check page (Module 3, Member-4). Opened by scanning the QR code on a Kisti Record or a loan
// clearance certificate. For a Kisti Record it recomputes the hash and checks the Ed25519 signature on the
// server, so another NGO or a bank can see the record is genuine and unchanged.
import { useParams, useSearchParams } from 'react-router-dom';
import { AlertTriangle, BadgeCheck, Clock, Fingerprint, Lock, ShieldAlert, ShieldCheck, XCircle } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { fmtDate, fmtDateTime, taka } from '../../lib/format';
import { Badge, Card, ErrorBox, Skeleton, cx } from '../../components/ui';

const BAD = {
  tampered: { icon: ShieldAlert, tone: 'bad', title: 'This record has been changed', text: 'It does not match what Kisti signed. Do not rely on it.' },
  not_shared: { icon: Lock, tone: 'warn', title: 'Not shared', text: 'The member has not shared this record. Ask them to share it in Kisti, then scan again.' },
  expired: { icon: Clock, tone: 'warn', title: 'Sharing has ended', text: 'Records are shared for 30 days. Ask the member to share it again.' },
  cancelled: { icon: XCircle, tone: 'warn', title: 'The member stopped sharing', text: 'This record can no longer be checked.' },
  not_found: { icon: XCircle, tone: 'bad', title: 'Not found', text: 'No Kisti Record or certificate matches this QR code.' }
};

function Verdict({ ok, title, text }) {
  const Icon = ok ? ShieldCheck : AlertTriangle;
  return (
    <div className={cx('flex items-start gap-4 rounded-[1.75rem] p-6', ok ? 'bg-ok-soft' : 'bg-warn-soft')}>
      <Icon className={cx('size-10 shrink-0', ok ? 'text-ok' : 'text-warn')} />
      <div><h1 className={cx('font-display text-2xl font-extrabold', ok ? 'text-ok' : 'text-warn')}>{title}</h1><p className="mt-1 text-ink">{text}</p></div>
    </div>
  );
}

function RecordCheck({ code, token }) {
  const { data, loading, error, reload } = useApi('/verify/record/' + encodeURIComponent(code) + '?t=' + encodeURIComponent(token || ''));
  if (loading) return <Skeleton rows={5} />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (data.status !== 'genuine') {
    const b = BAD[data.status] || BAD.not_found;
    return <Verdict ok={false} title={b.title} text={b.text} />;
  }
  const s = data.snapshot;
  return (
    <>
      <Verdict ok title="Genuine and unchanged" text={'Kisti Record ' + data.code + ' was signed by Kisti on ' + fmtDateTime(data.issuedAt) + ' and has not been changed since.'} />
      <Card className="mt-6 p-6">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-xl font-bold text-ink">{s.member.name}</h2>
          <span className="text-sm text-ink-soft">{s.member.memberCode} · {s.member.branch} branch{s.member.memberSince ? ' · member since ' + fmtDate(s.member.memberSince) : ''}</span>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[['Savings balance', taka(s.savings.balance)], ['Still owed', taka(s.totals.owed)], ['Paid on time', s.totals.onTimeRate === null ? '—' : s.totals.onTimeRate + '%'], ['Loans taken', s.totals.loansTaken + ' (' + taka(s.totals.borrowed) + ')']].map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-sunk/70 p-4"><dt className="text-xs font-semibold uppercase tracking-wider text-ink-soft">{k}</dt><dd className="font-display text-2xl font-extrabold tabular text-ink">{v}</dd></div>
          ))}
        </dl>
        {s.loans.length > 0 && (
          <table className="mt-5 w-full text-sm">
            <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wider text-ink-soft"><th className="py-2">Loan</th><th>Amount</th><th>Status</th><th>Instalments</th><th className="text-right">Still owed</th></tr></thead>
            <tbody>{s.loans.map((l) => (
              <tr key={l.loanCode} className="border-b border-line/60"><td className="py-2 font-mono text-ink-soft">{l.loanCode}</td><td className="text-ink">{taka(l.amount)}</td><td><Badge tone={l.status === 'closed' ? 'ok' : 'violet'}>{l.status === 'closed' ? 'Repaid' : 'Active'}</Badge></td><td className="text-ink">{l.paid}/{l.instalments} ({l.paidOnTime} on time)</td><td className="text-right font-semibold text-ink">{taka(l.owed)}</td></tr>
            ))}</tbody>
          </table>
        )}
      </Card>
      <Card className="mt-6 p-6 text-sm">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink"><Fingerprint className="size-5 text-violet-deep" />How this was checked</h2>
        <ul className="mt-3 flex flex-col gap-1.5 text-ink">
          <li><BadgeCheck className="mr-1 inline size-4 text-ok" />The data was hashed again (SHA-256) and matches the hash that was signed{data.unchanged ? '' : ' — NO'}.</li>
          <li><BadgeCheck className="mr-1 inline size-4 text-ok" />The {data.signature.algorithm} signature is valid for Kisti's key {data.signature.keyId}.</li>
          <li>Fingerprint printed on the PDF: <strong className="font-mono">{data.fingerprint}</strong> (compare it with the paper copy).</li>
          <li>Shared by the member until {fmtDateTime(data.expiresAt)}. The member can see that this check happened.</li>
        </ul>
      </Card>
    </>
  );
}

function ClearanceCheck({ refCode: code }) {
  const { data, loading, error, reload } = useApi('/verify/clearance/' + encodeURIComponent(code));
  if (loading) return <Skeleton rows={3} />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data.valid) return <Verdict ok={false} title="Not a Kisti certificate" text={'No loan clearance certificate with reference ' + code + ' was issued by Kisti.'} />;
  return (
    <>
      <Verdict ok title="Valid clearance certificate" text={'Certificate ' + data.ref + ' was issued by Kisti on ' + fmtDate(data.issuedAt) + '.'} />
      <Card className="mt-6 p-6">
        <dl className="grid gap-3 sm:grid-cols-2">
          {[['Member', data.member + ' (' + data.memberCode + ')'], ['Loan', data.loanCode + ' · ' + taka(data.amount)], ['Fully repaid on', fmtDate(data.closedAt)], ['Still owed on this loan', taka(0)]].map(([k, v]) => (
            <div key={k}><dt className="text-xs font-semibold uppercase tracking-wider text-ink-soft">{k}</dt><dd className="font-semibold text-ink">{v}</dd></div>
          ))}
        </dl>
      </Card>
    </>
  );
}

export default function Verify({ kind }) {
  const { code } = useParams();
  const [q] = useSearchParams();
  return (
    <div className="mx-auto max-w-3xl">
      <p className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-ink-soft">Kisti · check a document</p>
      {kind === 'record' ? <RecordCheck code={code} token={q.get('t')} /> : <ClearanceCheck refCode={code} />}
    </div>
  );
}
