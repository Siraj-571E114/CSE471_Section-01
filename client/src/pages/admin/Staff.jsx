// Head office: branch managers who signed up online wait here, plus everyone with a staff account.
import { useState } from 'react';
import { Check, Mail, Phone, UserCheck, X } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { api } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { fmtDate, timeAgo, initials } from '../../lib/format';
import { Badge, Button, Card, Empty, ErrorBox, Modal, PageHeader, Skeleton, Textarea, Field } from '../../components/ui';

const REASONS = ['Employee ID not found on the staff list', 'Branch does not match our records', 'Please use your official email address'];

export default function Staff() {
  const { data, loading, error, reload } = useApi('/staff');
  const toast = useToast();
  const [busy, setBusy] = useState('');
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState('');

  const decide = async (u, decision, why) => {
    setBusy(u.id + decision);
    try {
      const r = await api('/staff/' + u.id + '/decision', { method: 'PATCH', body: { decision, reason: why } });
      toast(r.message);
      setRejecting(null);
      setReason('');
      reload();
    } catch (e) {
      toast(e.message, 'bad');
    } finally {
      setBusy('');
    }
  };

  return (
    <div>
      <PageHeader title="Staff" bn="কর্মী" subtitle="Approve branch managers who signed up online. Check the employee ID against the HR list first." />
      {loading && <Skeleton rows={3} />}
      <ErrorBox error={error} onRetry={reload} />

      {data && (
        <>
          <section aria-labelledby="pending-h">
            <h2 id="pending-h" className="mb-3 flex items-center gap-2 font-display text-lg font-bold text-ink">
              Waiting for approval {data.pending.length > 0 && <Badge tone="warn">{data.pending.length}</Badge>}
            </h2>
            {!data.pending.length && <Empty icon={UserCheck} title="No requests waiting">New staff sign-ups will appear here.</Empty>}
            <div className="flex flex-col gap-3">
              {data.pending.map((u) => (
                <Card key={u.id} className="grid gap-5 p-5 md:grid-cols-[1fr_auto] md:items-center">
                  <div className="flex gap-4">
                    <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-soft font-display font-bold text-brand-deep">{initials(u.name)}</span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-lg font-bold text-ink">{u.name}</span>
                        <Badge>Manager · {u.branch}</Badge>
                        <Badge tone="brand">{u.staffRequest.employeeId}</Badge>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-soft">
                        <span className="inline-flex items-center gap-1.5"><Phone className="size-3.5" />{u.phone}</span>
                        <span className="inline-flex items-center gap-1.5"><Mail className="size-3.5" />{u.email}</span>
                        <span>Requested {timeAgo(u.staffRequest.requestedAt)}</span>
                      </div>
                      {u.staffRequest.note && <p className="mt-2 rounded-xl bg-sunk px-3 py-2 text-sm text-ink">“{u.staffRequest.note}”</p>}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="secondary" icon={X} onClick={() => { setRejecting(u); setReason(''); }}>Reject</Button>
                    <Button icon={Check} loading={busy === u.id + 'approve'} onClick={() => decide(u, 'approve')}>Approve</Button>
                  </div>
                </Card>
              ))}
            </div>
          </section>

          <section aria-labelledby="staff-h" className="mt-10">
            <h2 id="staff-h" className="mb-3 font-display text-lg font-bold text-ink">Active staff</h2>
            <Card className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs font-semibold uppercase tracking-wider text-ink-soft">
                    <th className="px-4 py-3">Name</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Contact</th><th className="px-4 py-3">Last login</th>
                  </tr>
                </thead>
                <tbody>
                  {data.staff.map((u) => (
                    <tr key={u.id} className="border-b border-line last:border-0">
                      <td className="px-4 py-3 font-semibold text-ink">{u.name}</td>
                      <td className="px-4 py-3">{u.role === 'admin' ? <Badge tone="brand">Head office</Badge> : <Badge>Manager · {u.branch}</Badge>}</td>
                      <td className="px-4 py-3 text-ink-soft"><div className="tabular">{u.phone}</div>{u.email && <div className="text-xs">{u.email}</div>}</td>
                      <td className="px-4 py-3 text-ink-soft">{u.lastLoginAt ? timeAgo(u.lastLoginAt) : 'Never'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
            {data.rejected.length > 0 && (
              <p className="mt-3 text-sm text-ink-soft">
                Rejected: {data.rejected.map((u) => u.name + ' (' + fmtDate(u.staffRequest && u.staffRequest.decidedAt) + ')').join(', ')}
              </p>
            )}
          </section>
        </>
      )}

      <Modal
        open={Boolean(rejecting)} onClose={() => setRejecting(null)} title={rejecting ? 'Reject ' + rejecting.name + '?' : ''}
        footer={<>
          <Button variant="secondary" onClick={() => setRejecting(null)}>Cancel</Button>
          <Button variant="danger" disabled={reason.trim().length < 10} loading={rejecting && busy === rejecting.id + 'reject'} onClick={() => decide(rejecting, 'reject', reason.trim())}>Reject request</Button>
        </>}
      >
        <p className="text-sm text-ink-soft">They will see this reason when they try to log in.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {REASONS.map((r) => <button key={r} type="button" onClick={() => setReason(r + '.')} className="rounded-full border border-line px-3 py-1.5 text-xs font-medium text-ink-soft hover:border-brand/50 hover:text-ink">{r}</button>)}
        </div>
        <Field className="mt-4" label="Reason" id="reject-reason" hint="At least 10 characters">
          <Textarea id="reject-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </Modal>
    </div>
  );
}
