// Feature 3 (Member-3): the loan audit log. Every submission, review, decision and disbursement, never edited.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { History, Lock, Search } from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { useApi } from '../../lib/useApi';
import { AUDIT_LABEL, AUDIT_TONE, fmtDate, fmtTime, initials, taka } from '../../lib/format';
import { Badge, Card, Empty, ErrorBox, Input, PageHeader, Select, Skeleton } from '../../components/ui';

export default function AuditLog() {
  const { user } = useAuth();
  const [action, setAction] = useState('');
  const [q, setQ] = useState('');
  const [appCode, setAppCode] = useState('');
  useEffect(() => { const t = setTimeout(() => setAppCode(q.trim()), 350); return () => clearTimeout(t); }, [q]);
  const params = new URLSearchParams();
  if (action) params.set('action', action);
  if (/^KST-A-\d+$/i.test(appCode)) params.set('appCode', appCode);
  const { data, loading, error, reload } = useApi('/loan-audit?' + params.toString());
  const base = user.role === 'admin' ? '/admin/loans/' : '/manage/loans/';

  // Group entries by day
  const groups = [];
  for (const e of data ? data.entries : []) {
    const day = fmtDate(e.at);
    if (!groups.length || groups[groups.length - 1].day !== day) groups.push({ day, items: [] });
    groups[groups.length - 1].items.push(e);
  }

  return (
    <div>
      <PageHeader eyebrow="Audit log" title="Loan decisions" bn="অডিট লগ" subtitle="Every step on every loan application, with who did it and why. Entries cannot be edited or deleted." />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Select aria-label="Action" value={action} onChange={(e) => setAction(e.target.value)} className="w-auto">
          <option value="">Every action</option>
          {Object.entries(AUDIT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft" />
          <Input aria-label="Application number" placeholder="KST-A-3001" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <span className="ml-auto inline-flex items-center gap-1.5 text-sm text-ink-soft"><Lock className="size-4" /> Append-only</span>
      </div>
      {loading && <Skeleton rows={6} />}
      <ErrorBox error={error} onRetry={reload} />
      {data && !data.entries.length && <Empty icon={History} title="Nothing logged yet" />}
      <div className="flex flex-col gap-6">
        {groups.map((g) => (
          <section key={g.day}>
            <h2 className="mb-3 font-display text-sm font-bold uppercase tracking-[0.16em] text-violet-deep">{g.day}</h2>
            <ol className="stagger flex flex-col gap-2">
              {g.items.map((e) => (
                <li key={e._id}>
                  <Card className="flex flex-wrap items-start gap-4 p-4">
                    <span className="w-14 shrink-0 pt-1 text-xs tabular text-ink-soft">{fmtTime(e.at)}</span>
                    <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-violet to-brand text-xs font-bold text-white shadow-md shadow-violet/30">{initials(e.actorName)}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={AUDIT_TONE[e.action]}>{AUDIT_LABEL[e.action]}</Badge>
                        <Link to={base + e.appCode} className="font-mono text-sm font-semibold text-ink hover:text-brand-deep">{e.appCode}</Link>
                        <span className="text-sm text-ink-soft">{e.memberName} ({e.memberCode}){user.role === 'admin' && e.branch ? ' · ' + e.branch : ''}</span>
                      </div>
                      <div className="mt-1 text-sm text-ink">{e.actorName} <span className="text-ink-soft">· {e.actorRole}</span>{e.fromStatus && e.toStatus && <span className="text-ink-soft"> · {e.fromStatus} → {e.toStatus}</span>}</div>
                      {e.reason && <p className="mt-1 text-sm italic text-ink-soft">“{e.reason}”</p>}
                      {e.action === 'disbursed' && e.details && <p className="mt-1 text-sm text-ink-soft">{taka(e.details.amount)} · {e.details.method} {e.details.reference ? '· ref ' + e.details.reference : ''} · loan {e.details.loanCode}</p>}
                    </div>
                  </Card>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </div>
  );
}
