// Feature 1 (Member-1), staff side: photos beside the typed details, then approve or reject with a reason.
// Module 3: the AI check of the NID photo (Member-1) and the AI priority suggestion for the queue.
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, X } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../lib/toast';
import { fmtDate, fmtDateTime, groupNid, taka } from '../../lib/format';
import { Button, Card, ErrorBox, Field, Modal, Skeleton, StatusBadge, Textarea, cx } from '../../components/ui';
import { AiCheckDetails } from '../../components/AiCheck';
import { TriageCard } from '../../components/Triage';

const REASONS = ['NID photo is unclear', 'Details do not match the NID', 'Lives outside our branch area', 'Nominee details are incomplete'];
const age = (dob) => Math.floor((Date.now() - new Date(dob).getTime()) / (365.25 * 86400000));

export default function ApplicationReview({ back = '/manage/applications' }) {
  const { appNo } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const { data: a, loading, error, reload } = useApi('/memberships/' + appNo);
  const [deciding, setDeciding] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [zoom, setZoom] = useState(null);
  const q = useApi('/triage/queue?kind=membership', { skip: !a || a.status !== 'Pending' });
  const triage = q.data ? q.data.items.find((i) => i.code === appNo) : null;
  const recheck = async () => {
    try { const r = await api('/memberships/' + appNo + '/ai-check', { method: 'POST' }); toast(r.message); reload(); } catch (e) { toast(e.message, 'bad'); }
  };

  if (loading) return <Skeleton rows={5} />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;

  const decide = async () => {
    setBusy(true);
    setActionError(null);
    try {
      const r = await api('/memberships/' + appNo + '/decision', { method: 'PATCH', body: { decision: deciding, reason } });
      toast(r.message);
      setDeciding(null);
      reload();
    } catch (e) { setActionError(e); } finally { setBusy(false); }
  };
  const row = (label, value) => (<div className="flex justify-between gap-4 border-b border-line py-2.5 last:border-0"><dt className="text-ink-soft">{label}</dt><dd className="text-right font-medium text-ink">{value || '—'}</dd></div>);
  const canDecide = user.role === 'manager' && a.status === 'Pending';

  return (
    <div>
      <Link to={back} className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink"><ArrowLeft className="size-4" /> Applications</Link>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl font-extrabold text-ink">{a.fullName}</h1>
        <StatusBadge status={a.status} />
        <span className="text-ink-soft">{a.appNo} · applied {fmtDateTime(a.createdAt)}</span>
        {canDecide && (
          <div className="ml-auto flex gap-2">
            <Button variant="secondary" icon={X} onClick={() => { setDeciding('reject'); setReason(''); setActionError(null); }}>Reject</Button>
            <Button icon={Check} onClick={() => { setDeciding('approve'); setReason(''); setActionError(null); }}>Approve</Button>
          </div>
        )}
      </div>
      {triage && <div className="mb-6"><TriageCard triage={triage} kind="membership" code={appNo} /></div>}
      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        {/* Photos beside the details, so the manager can compare them */}
        <div className="flex flex-col gap-4">
          {a.aiCheck && <AiCheckDetails check={a.aiCheck} forStaff onRecheck={a.status === 'Pending' ? recheck : undefined} />}
          {[['NID card', a.photos.nid], ['Applicant', a.photos.self]].map(([label, p]) => (
            <figure key={label} className="overflow-hidden rounded-2xl border border-line bg-card">
              <button type="button" onClick={() => setZoom(p.url)} className="block w-full bg-sunk"><img src={p.url} alt={label} className={cx('w-full object-contain', label === 'Applicant' ? 'max-h-64' : 'max-h-80')} /></button>
              <figcaption className="px-4 py-2 text-sm text-ink-soft">{label} · click to enlarge</figcaption>
            </figure>
          ))}
        </div>
        <div className="flex flex-col gap-4">
          <Card className="p-5">
            <h2 className="mb-1 font-display text-lg font-bold text-ink">Typed details</h2>
            <dl className="text-sm">
              {row('NID', <span className="font-mono tabular">{groupNid(a.nid)}</span>)}
              {row('Date of birth', fmtDate(a.dob) + ' (' + age(a.dob) + ' years)')}
              {row('Phone', a.phone)}
              {row('Address', [a.address.line, a.address.upazila, a.address.district].filter(Boolean).join(', '))}
              {row('Occupation', a.occupation)}
              {row('Monthly income', taka(a.monthlyIncome))}
              {row('Branch', a.branch)}
            </dl>
          </Card>
          <Card className="p-5">
            <h2 className="mb-1 font-display text-lg font-bold text-ink">Nominee</h2>
            <dl className="text-sm">
              {row('Name', a.nominee.name)}
              {row('Relation', a.nominee.relation)}
              {row('Phone', a.nominee.phone)}
              {row('NID', a.nominee.nid ? groupNid(a.nominee.nid) : 'Not given')}
            </dl>
          </Card>
          <Card className="p-5">
            <h2 className="mb-3 font-display text-lg font-bold text-ink">History</h2>
            <ol className="flex flex-col gap-3 text-sm">
              {a.history.map((h, i) => (<li key={i}><StatusBadge status={h.status} /> <span className="text-ink">{h.note}</span><div className="text-xs text-ink-soft">{fmtDateTime(h.at)} · {h.by}</div></li>))}
            </ol>
            {a.member && <p className="mt-3 text-sm text-ok">Member number {a.member.memberCode}</p>}
          </Card>
        </div>
      </div>

      <Modal open={Boolean(deciding)} onClose={() => setDeciding(null)} title={deciding === 'approve' ? 'Approve ' + a.fullName + '?' : 'Reject this application'}
        footer={<><Button variant="secondary" onClick={() => setDeciding(null)}>Cancel</Button><Button variant={deciding === 'approve' ? 'primary' : 'danger'} loading={busy} disabled={deciding === 'reject' && reason.trim().length < 10} onClick={decide}>{deciding === 'approve' ? 'Approve and create member' : 'Reject'}</Button></>}>
        {deciding === 'approve' ? (
          <p className="text-ink-soft">This creates a member account. {a.fullName.split(' ')[0]} logs in with <strong className="text-ink">{a.phone}</strong> and the password chosen when applying.</p>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-2">{REASONS.map((r) => <button key={r} type="button" onClick={() => setReason(r)} className="rounded-full border border-line px-3 py-1.5 text-sm text-ink-soft hover:border-brand/60 hover:text-ink">{r}</button>)}</div>
            <Field label="Reason (the applicant will see this)" id="reason"><Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          </div>
        )}
        <div className="mt-3"><ErrorBox error={actionError} /></div>
      </Modal>
      <Modal open={Boolean(zoom)} onClose={() => setZoom(null)} title="Photo"><img src={zoom || ''} alt="" className="w-full rounded-xl" /></Modal>
    </div>
  );
}
