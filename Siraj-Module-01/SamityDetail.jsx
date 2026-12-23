// Feature 3 (Member-3): one samity, its members (add / remove) and a link to the collection sheet.
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ClipboardList, Pencil, UserMinus, UserPlus, Users } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { api } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { fmtDate, fmtMeeting, initials, taka } from '../../lib/format';
import { Button, Card, Empty, ErrorBox, Field, Input, Modal, Select, Skeleton } from '../../components/ui';
import { WEEK } from './Samities';

export default function SamityDetail() {
  const { code } = useParams();
  const toast = useToast();
  const { data: s, loading, error, reload } = useApi('/samities/' + code);
  const available = useApi('/samities/available-members');
  const [adding, setAdding] = useState(false);
  const [pick, setPick] = useState('');
  const [removing, setRemoving] = useState(null);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);

  if (loading) return <Skeleton rows={5} />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;

  const run = async (fn, done) => {
    setBusy(true);
    setActionError(null);
    try { const r = await fn(); toast(r.message); done(); reload(); available.reload(); } catch (e) { setActionError(e); } finally { setBusy(false); }
  };

  return (
    <div>
      <Link to="/manage/samities" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink"><ArrowLeft className="size-4" /> Samities</Link>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-sm font-semibold uppercase tracking-[0.14em] text-brand-deep">{s.code} · meets every {s.meetingDay}</div>
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-ink">{s.name}</h1>
          <p className="text-ink-soft">{s.area} · next meeting {fmtMeeting(s.nextMeeting)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={Pencil} onClick={() => { setEditing({ name: s.name, area: s.area, meetingDay: s.meetingDay }); setActionError(null); }}>Edit</Button>
          <Button variant="secondary" icon={UserPlus} onClick={() => { setAdding(true); setPick(''); setActionError(null); }}>Add member</Button>
          <Link to={'/manage/samities/' + s.code + '/sheet'} className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white"><ClipboardList className="size-4" /> Collection sheet</Link>
        </div>
      </div>
      {!s.members.length ? (
        <Empty icon={Users} title="No members yet" action={<Button icon={UserPlus} onClick={() => setAdding(true)}>Add member</Button>}>Add approved members from your branch who are not in another samity.</Empty>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-line">
            {s.members.map((m) => (
              <li key={m.memberCode} className="flex flex-wrap items-center gap-4 px-5 py-4">
                <span className="grid size-11 place-items-center rounded-full bg-brand-soft font-display font-bold text-brand-deep">{initials(m.name)}</span>
                <div className="min-w-0 flex-1"><div className="font-semibold text-ink">{m.name}</div><div className="text-sm text-ink-soft">{m.memberCode} · {m.phone} · joined {fmtDate(m.joinedAt)}</div></div>
                <div className="text-right text-sm"><div className="font-semibold tabular text-ink">{taka(m.savingsBalance)}</div><div className="text-ink-soft">saves {taka(m.expectedWeeklySavings)}/week</div></div>
                <Button size="sm" variant="ghost" icon={UserMinus} onClick={() => { setRemoving(m); setActionError(null); }}>Remove</Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {s.formerMembers.length > 0 && <p className="mt-4 text-sm text-ink-soft">Former members: {s.formerMembers.map((m) => m.name + ' (left ' + fmtDate(m.leftAt) + ')').join(', ')}</p>}

      <Modal open={adding} onClose={() => setAdding(false)} title={'Add a member to ' + s.name}
        footer={<><Button variant="secondary" onClick={() => setAdding(false)}>Cancel</Button><Button loading={busy} disabled={!pick} onClick={() => run(() => api('/samities/' + s.code + '/members', { method: 'POST', body: { memberCode: pick } }), () => setAdding(false))}>Add</Button></>}>
        {available.loading ? <Skeleton rows={1} /> : (available.data || []).length ? (
          <Field label="Approved members not in any samity" id="pick">
            <Select id="pick" value={pick} onChange={(e) => setPick(e.target.value)}>
              <option value="">Choose a member…</option>
              {available.data.map((m) => <option key={m.memberCode} value={m.memberCode}>{m.name} · {m.memberCode} · {m.phone}</option>)}
            </Select>
          </Field>
        ) : <p className="text-ink-soft">Every approved member in your branch is already in a samity.</p>}
        <div className="mt-3"><ErrorBox error={actionError} /></div>
      </Modal>
      <Modal open={Boolean(removing)} onClose={() => setRemoving(null)} title={removing ? 'Remove ' + removing.name + '?' : ''}
        footer={<><Button variant="secondary" onClick={() => setRemoving(null)}>Cancel</Button><Button variant="danger" loading={busy} onClick={() => run(() => api('/samities/' + s.code + '/members/' + removing.memberCode, { method: 'DELETE' }), () => setRemoving(null))}>Remove</Button></>}>
        <p className="text-ink-soft">Their history stays. They can then be added to another samity.</p>
        <div className="mt-3"><ErrorBox error={actionError} /></div>
      </Modal>
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Edit samity"
        footer={<><Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button><Button loading={busy} onClick={() => run(() => api('/samities/' + s.code, { method: 'PUT', body: editing }), () => setEditing(null))}>Save</Button></>}>
        {editing && (
          <div className="flex flex-col gap-4">
            <Field label="Name" id="eName"><Input id="eName" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></Field>
            <Field label="Area" id="eArea"><Input id="eArea" value={editing.area} onChange={(e) => setEditing({ ...editing, area: e.target.value })} /></Field>
            <Field label="Meeting day" id="eDay"><Select id="eDay" value={editing.meetingDay} onChange={(e) => setEditing({ ...editing, meetingDay: e.target.value })}>{WEEK.map((d) => <option key={d}>{d}</option>)}</Select></Field>
            <ErrorBox error={actionError} />
          </div>
        )}
      </Modal>
    </div>
  );
}
