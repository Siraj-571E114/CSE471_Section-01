// Feature 4 (Member-4), member side: list + new complaint.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, MessageSquarePlus, MessagesSquare, Send } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { api } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { CATEGORY_LABEL, timeAgo } from '../../lib/format';
import { Badge, Button, Card, Empty, ErrorBox, Field, Input, PageHeader, Skeleton, StatusBadge, Textarea, cx } from '../../components/ui';

const CATS = [
  { value: 'loan', label: 'Loan', hint: 'Limits, applications, instalments' },
  { value: 'payment', label: 'Payment', hint: 'Deposits, receipts, money' },
  { value: 'staff', label: 'Staff behaviour', hint: 'Goes to head office, not your branch' },
  { value: 'other', label: 'Other', hint: 'Anything else' }
];

export function NewComplaint() {
  const navigate = useNavigate();
  const toast = useToast();
  const [category, setCategory] = useState('loan');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api('/complaints', { method: 'POST', body: { category, subject, message } });
      toast(r.message);
      navigate('/complaints/' + r.data.ticketNo);
    } catch (err) { setError(err); } finally { setBusy(false); }
  };
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="New complaint" bn="অভিযোগ" />
      <Card className="p-6">
        <form onSubmit={submit} className="flex flex-col gap-5">
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-ink">What is it about?</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {CATS.map((c) => (
                <label key={c.value} className={cx('flex cursor-pointer flex-col rounded-xl border p-3', category === c.value ? 'border-brand bg-brand-soft/60' : 'border-line hover:bg-sunk')}>
                  <input type="radio" name="category" value={c.value} checked={category === c.value} onChange={() => setCategory(c.value)} className="sr-only" />
                  <span className="font-semibold text-ink">{c.label}</span>
                  <span className="text-xs text-ink-soft">{c.hint}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className={cx('flex items-center gap-2 rounded-xl px-4 py-3 text-sm', category === 'staff' ? 'bg-warn-soft text-warn' : 'bg-sunk text-ink-soft')}>
            <Building2 className="size-4 shrink-0" />
            {category === 'staff' ? 'Goes to head office. Your branch staff will not see it.' : 'Handled by your branch manager.'}
          </div>
          <Field label="Subject" id="subject"><Input id="subject" maxLength={120} value={subject} onChange={(e) => setSubject(e.target.value)} /></Field>
          <Field label="Tell us what happened" id="message"><Textarea id="message" value={message} onChange={(e) => setMessage(e.target.value)} /></Field>
          <ErrorBox error={error} />
          <Button type="submit" icon={Send} loading={busy} disabled={subject.trim().length < 5 || message.trim().length < 10}>Send</Button>
        </form>
      </Card>
    </div>
  );
}

export default function MyComplaints() {
  const { data, loading, error, reload } = useApi('/complaints');
  return (
    <div>
      <PageHeader title="My complaints" bn="অভিযোগ" actions={<Link to="/me/complaints/new" className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white"><MessageSquarePlus className="size-4" /> New complaint</Link>} />
      {loading && <Skeleton rows={3} />}
      <ErrorBox error={error} onRetry={reload} />
      {data && !data.complaints.length && <Empty icon={MessagesSquare} title="No complaints">If something is wrong, tell us. You can follow every reply here.</Empty>}
      <div className="flex flex-col gap-3">
        {(data ? data.complaints : []).map((c) => (
          <Link key={c.ticketNo} to={'/complaints/' + c.ticketNo} className="rounded-2xl border border-line bg-card p-5 hover:border-brand/50">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm tabular text-ink-soft">{c.ticketNo}</span>
              <Badge>{CATEGORY_LABEL[c.category]}</Badge>
              {c.assignedTo === 'admin' && <Badge tone="ink">Head office</Badge>}
              <span className="ml-auto"><StatusBadge status={c.status} /></span>
            </div>
            <div className="mt-2 font-display text-lg font-bold text-ink">{c.subject}</div>
            {c.lastMessage && <p className="mt-1 line-clamp-1 text-sm text-ink-soft">{c.lastMessage.authorName ? c.lastMessage.authorName + ': ' : ''}{c.lastMessage.text}</p>}
            <div className="mt-2 text-xs text-ink-soft">Updated {timeAgo(c.updatedAt)}</div>
          </Link>
        ))}
      </div>
    </div>
  );
}
