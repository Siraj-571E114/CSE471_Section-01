// Branch ledger: every entry with its receipt number. Mistakes are reversed with a reason, never edited.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ReceiptText, Search, ShieldAlert, Undo2 } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { api } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { ENTRY_LABEL, fmtDateTime, taka } from '../../lib/format';
import { Badge, Button, Card, Empty, ErrorBox, Field, Input, Modal, PageHeader, Skeleton, Tabs, Textarea, cx } from '../../components/ui';

export default function Ledger() {
  const [code, setCode] = useState('');
  const [query, setQuery] = useState('');
  const [view, setView] = useState('all');
  useEffect(() => { const t = setTimeout(() => setQuery(code.trim().toUpperCase()), 350); return () => clearTimeout(t); }, [code]);
  const qs = [query && /^M-\d{4}$/.test(query) ? 'memberCode=' + query : '', view === 'disputed' ? 'disputed=true' : ''].filter(Boolean).join('&');
  const { data, loading, error, reload } = useApi('/ledger' + (qs ? '?' + qs : ''));
  const toast = useToast();
  const [reversing, setReversing] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);

  const reverse = async () => {
    setBusy(true);
    setActionError(null);
    try {
      const r = await api('/ledger/' + reversing.entryNo + '/reverse', { method: 'POST', body: { reason } });
      toast(r.message);
      setReversing(null);
      setReason('');
      reload();
    } catch (e) { setActionError(e); } finally { setBusy(false); }
  };

  return (
    <div>
      <PageHeader title="Branch ledger" bn="খতিয়ান" subtitle="Append-only. To fix a mistake, reverse the entry with a reason. The member sees both." />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Tabs label="Show" value={view} onChange={setView} tabs={[{ value: 'all', label: 'All entries' }, { value: 'disputed', label: 'Disputed' }]} />
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft" />
          <Input aria-label="Member number" placeholder="Member number, e.g. M-1001" className="pl-9" value={code} onChange={(e) => setCode(e.target.value)} />
        </div>
      </div>
      {loading && <Skeleton rows={5} />}
      <ErrorBox error={error} onRetry={reload} />
      {data && !data.length && <Empty icon={ReceiptText} title="No entries">{view === 'disputed' ? 'No entry is disputed right now.' : 'Record a samity meeting to create entries.'}</Empty>}
      {data && data.length > 0 && (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-sunk text-left text-ink-soft"><tr><th className="px-4 py-3">Receipt</th><th className="px-4 py-3">Member</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">When</th><th className="px-4 py-3 text-right">Amount</th><th className="px-4 py-3" /></tr></thead>
            <tbody>
              {data.map((e) => (
                <tr key={e.entryNo} className={cx('border-t border-line', e.disputed && 'bg-warn-soft/40')}>
                  <td className="px-4 py-3 font-semibold tabular text-ink">{e.entryNo}</td>
                  <td className="px-4 py-3 text-ink">{e.member ? e.member.name : ''}<div className="text-xs text-ink-soft">{e.member ? e.member.memberCode : ''}</div></td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={cx('text-ink', e.reversedBy && 'line-through decoration-bad')}>{ENTRY_LABEL[e.type]}</span>
                      {e.reversedBy && <Badge tone="bad">reversed by {e.reversedBy}</Badge>}
                      {e.type === 'reversal' && <Badge tone="bad">cancels {e.reversalOf}</Badge>}
                      {e.disputed && <Badge tone="warn"><ShieldAlert className="size-3.5" /> disputed</Badge>}
                    </div>
                    {e.reason && <div className="text-xs text-ink-soft">“{e.reason}”</div>}
                  </td>
                  <td className="px-4 py-3 text-ink-soft">{fmtDateTime(e.at)}<div className="text-xs">{e.recordedByName}</div></td>
                  <td className={cx('px-4 py-3 text-right font-display text-base font-bold tabular', e.type === 'reversal' ? 'text-bad' : 'text-ink')}>{e.type === 'reversal' || e.type === 'savings_withdrawal' ? '−' : ''}{taka(e.amount)}</td>
                  <td className="px-4 py-3 text-right">{e.type !== 'reversal' && !e.reversedBy && <Button size="sm" variant="ghost" icon={Undo2} onClick={() => { setReversing(e); setReason(''); setActionError(null); }}>Reverse</Button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      <Modal open={Boolean(reversing)} onClose={() => setReversing(null)} title={reversing ? 'Reverse ' + reversing.entryNo : ''}
        footer={<><Button variant="secondary" onClick={() => setReversing(null)}>Cancel</Button><Button variant="danger" icon={Undo2} loading={busy} disabled={reason.trim().length < 10} onClick={reverse}>Reverse {reversing ? taka(reversing.amount) : ''}</Button></>}>
        {reversing && (
          <div className="flex flex-col gap-4">
            <div className="rounded-xl bg-sunk px-4 py-3 text-sm text-ink">{ENTRY_LABEL[reversing.type]} of <strong>{taka(reversing.amount)}</strong> for {reversing.member && reversing.member.name}, {fmtDateTime(reversing.at)}</div>
            <p className="text-sm text-ink-soft">The original stays in the ledger, crossed out. A new reversal entry cancels it{reversing.type === 'savings_deposit' ? ' and lowers the savings balance' : reversing.type === 'savings_withdrawal' ? ' and puts the money back in the savings balance' : ' and puts the instalments back as unpaid'}.</p>
            <Field label="Reason (the member sees this)" id="revReason"><Textarea id="revReason" placeholder="e.g. Recorded for the wrong member" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
            <ErrorBox error={actionError} />
            {reversing.disputed && <p className="text-sm text-warn">This entry is disputed in <Link className="underline" to={'/complaints/' + reversing.dispute}>{reversing.dispute}</Link>. Head office will see the reversal there.</p>}
          </div>
        )}
      </Modal>
    </div>
  );
}
