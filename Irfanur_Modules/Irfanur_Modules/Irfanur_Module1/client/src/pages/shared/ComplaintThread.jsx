// Feature 4 (Member-4): one complaint as a conversation. Used by members, managers and head office.
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, CheckCheck, Loader, ReceiptText, Send } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../lib/toast';
import { CATEGORY_LABEL, ENTRY_LABEL, fmtDateTime, taka } from '../../lib/format';
import { Badge, Button, Card, ErrorBox, Field, Modal, Skeleton, StatusBadge, Textarea, cx } from '../../components/ui';

const PIPELINE = ['Open', 'In Progress', 'Resolved'];

export default function ComplaintThread() {
  const { ticketNo } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useApi('/complaints/' + ticketNo);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [note, setNote] = useState('');
  const [actionError, setActionError] = useState(null);

  if (loading) return <Skeleton rows={5} />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  const c = data;
  const back = user.role === 'member' ? '/me/complaints' : user.role === 'manager' ? '/manage/complaints' : '/admin/complaints';

  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    setActionError(null);
    try {
      await api('/complaints/' + ticketNo + '/messages', { method: 'POST', body: { text } });
      setText('');
      reload();
    } catch (err) { setActionError(err); } finally { setBusy(false); }
  };
  const setStatus = async (status, n) => {
    setBusy(true);
    setActionError(null);
    try {
      const r = await api('/complaints/' + ticketNo + '/status', { method: 'PATCH', body: { status, note: n } });
      toast(r.message);
      setResolving(false);
      reload();
    } catch (err) { setActionError(err); } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <Link to={back} className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink"><ArrowLeft className="size-4" /> All complaints</Link>
      <Card className="p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="tabular text-sm text-ink-soft">{c.ticketNo}</span>
          <Badge>{CATEGORY_LABEL[c.category]}</Badge>
          <Badge tone={c.assignedTo === 'admin' ? 'ink' : 'neutral'}><Building2 className="size-3.5" /> {c.assignedTo === 'admin' ? 'Head office' : c.branch + ' branch'}</Badge>
          <span className="ml-auto"><StatusBadge status={c.status} /></span>
        </div>
        <h1 className="mt-3 font-display text-2xl font-extrabold text-ink">{c.subject}</h1>
        <p className="text-sm text-ink-soft">{c.member.name} ({c.member.memberCode}){c.member.phone ? ' · ' + c.member.phone : ''}</p>

        {/* Status pipeline */}
        <ol className="mt-5 grid grid-cols-3 gap-2" aria-label="Progress">
          {PIPELINE.map((s, i) => {
            const reached = PIPELINE.indexOf(c.status) >= i;
            return (
              <li key={s} className="flex flex-col gap-1.5">
                <span className={cx('h-1.5 rounded-full', reached ? (c.status === 'Resolved' ? 'bg-ok' : 'bg-brand') : 'bg-line')} />
                <span className={cx('text-xs font-semibold', reached ? 'text-ink' : 'text-ink-soft')}>{s}</span>
              </li>
            );
          })}
        </ol>

        {c.entry && (
          <div className="mt-5 flex flex-wrap items-center gap-3 rounded-xl border border-warn/40 bg-warn-soft/60 px-4 py-3 text-sm">
            <ReceiptText className="size-5 text-warn" />
            <span className="text-ink"><strong>{c.entry.entryNo}</strong> · {ENTRY_LABEL[c.entry.type]} of <strong>{taka(c.entry.amount)}</strong> on {fmtDateTime(c.entry.at)}{c.entry.recordedByName && ', recorded by ' + c.entry.recordedByName}</span>
            <Badge tone={c.entry.disputed ? 'warn' : 'ok'} className="ml-auto">{c.entry.disputed ? 'Disputed' : 'Dispute closed'}</Badge>
          </div>
        )}
      </Card>

      {/* Conversation */}
      <div className="my-6 flex flex-col gap-3">
        {c.messages.map((m, i) => {
          if (m.kind === 'status') return <div key={i} className="mx-auto max-w-md text-center text-xs text-ink-soft">{m.text} · {fmtDateTime(m.at)}</div>;
          const mine = (user.role === 'member' && m.authorRole === 'member') || (user.role !== 'member' && m.authorRole === user.role);
          return (
            <div key={i} className={cx('flex', mine ? 'justify-end' : 'justify-start')}>
              <div className={cx('max-w-[85%] rounded-2xl px-4 py-3', mine ? 'rounded-br-md bg-ink text-paper' : 'rounded-bl-md border border-line bg-card text-ink')}>
                <div className={cx('text-xs font-semibold', mine ? 'opacity-70' : 'text-ink-soft')}>{m.authorName} · {m.authorRole === 'member' ? 'Member' : m.authorRole === 'manager' ? 'Branch manager' : 'Head office'}</div>
                <p className="mt-1 whitespace-pre-wrap">{m.text}</p>
                <div className={cx('mt-1 text-right text-[11px]', mine ? 'opacity-60' : 'text-ink-soft')}>{fmtDateTime(m.at)}</div>
              </div>
            </div>
          );
        })}
      </div>

      {c.resolution && <div className="mb-6 rounded-2xl bg-ok-soft px-5 py-4 text-ok"><strong>Resolved by {c.resolution.byName}:</strong> {c.resolution.note}</div>}
      <ErrorBox error={actionError} />
      {c.canReply && (
        <form onSubmit={send} className="mt-3 flex items-end gap-2">
          <Textarea aria-label="Your reply" className="min-h-14" rows={2} placeholder="Write a reply…" value={text} onChange={(e) => setText(e.target.value)} />
          <Button type="submit" icon={Send} loading={busy} disabled={!text.trim()} aria-label="Send reply" className="h-14 px-5" />
        </form>
      )}
      {c.canChangeStatus && (
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          {c.status === 'Open' && <Button variant="secondary" icon={Loader} onClick={() => setStatus('In Progress')}>Mark in progress</Button>}
          <Button variant="dark" icon={CheckCheck} onClick={() => setResolving(true)}>Resolve</Button>
        </div>
      )}
      <Modal open={resolving} onClose={() => setResolving(false)} title={'Resolve ' + c.ticketNo}
        footer={<><Button variant="secondary" onClick={() => setResolving(false)}>Cancel</Button><Button icon={CheckCheck} loading={busy} disabled={note.trim().length < 10} onClick={() => setStatus('Resolved', note)}>Resolve</Button></>}>
        <Field label="How was it resolved?" hint="The member sees this note." id="note">
          <Textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        {c.entry && <p className="mt-3 text-sm text-ink-soft">Resolving clears the “disputed” mark on {c.entry.entryNo}. If the entry really was wrong, ask the branch to reverse it first, so the member sees the correction.</p>}
      </Modal>
    </div>
  );
}
