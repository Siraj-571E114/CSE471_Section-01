// Feature 4 (Member-4), member side: transaction history with "Flag as wrong". Flagged entries go straight to head office.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Flag, ReceiptText, ShieldAlert, Undo2 } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { api } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { ENTRY_LABEL, fmtDateTime, taka } from '../../lib/format';
import { Badge, Button, Card, Empty, ErrorBox, Field, Modal, PageHeader, Skeleton, Textarea, cx } from '../../components/ui';

export default function MyTransactions() {
  const { data, loading, error, reload } = useApi('/ledger/mine');
  const toast = useToast();
  const [flagging, setFlagging] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [flagError, setFlagError] = useState(null);

  const sendFlag = async () => {
    setBusy(true);
    setFlagError(null);
    try {
      const r = await api('/ledger/' + flagging.entryNo + '/flag', { method: 'POST', body: { reason } });
      toast(r.message);
      setFlagging(null);
      setReason('');
      reload();
    } catch (e) { setFlagError(e); } finally { setBusy(false); }
  };

  return (
    <div>
      <PageHeader title="Transactions" bn="লেনদেন" subtitle="Entries are never edited. A mistake is fixed with a reversal you can see, with its reason." />
      {loading && <Skeleton rows={5} />}
      <ErrorBox error={error} onRetry={reload} />
      {data && !data.entries.length && <Empty icon={ReceiptText} title="No transactions yet">Your deposits and instalments will appear here with receipt numbers.</Empty>}
      {data && data.entries.length > 0 && (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-line">
            {data.entries.map((e) => {
              const reversed = Boolean(e.reversedBy);
              return (
                <li key={e.entryNo} className={cx('flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4', e.disputed && 'bg-warn-soft/50')}>
                  <span className={cx('grid size-10 shrink-0 place-items-center rounded-xl', e.type === 'reversal' ? 'bg-bad-soft text-bad' : 'bg-sunk text-ink-soft')}>
                    {e.type === 'reversal' ? <Undo2 className="size-5" /> : <ReceiptText className="size-5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cx('font-semibold text-ink', reversed && 'line-through decoration-bad')}>{ENTRY_LABEL[e.type]}</span>
                      <span className="text-sm tabular text-ink-soft">{e.entryNo}</span>
                      {reversed && <Badge tone="bad">Reversed by {e.reversedBy}</Badge>}
                      {e.disputed && <Link to={'/complaints/' + e.dispute}><Badge tone="warn"><ShieldAlert className="size-3.5" /> Disputed · {e.dispute}</Badge></Link>}
                    </div>
                    <div className="text-sm text-ink-soft">
                      {fmtDateTime(e.at)}{e.recordedByName && ' · by ' + e.recordedByName}
                      {e.type === 'reversal' && <span> · cancels {e.reversalOf}: <em>{e.reason}</em></span>}
                    </div>
                  </div>
                  <div className={cx('font-display text-xl font-bold tabular', e.type === 'reversal' ? 'text-bad' : 'text-ink', reversed && 'line-through opacity-60')}>{e.type === 'reversal' || e.type === 'savings_withdrawal' ? '−' : ''}{taka(e.amount)}</div>
                  {!e.disputed && e.type !== 'reversal' && !reversed && (
                    <Button size="sm" variant="ghost" icon={Flag} onClick={() => { setFlagging(e); setFlagError(null); }}>Flag</Button>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      <Modal
        open={Boolean(flagging)}
        onClose={() => setFlagging(null)}
        title={flagging ? 'Flag ' + flagging.entryNo + ' as wrong' : ''}
        footer={<><Button variant="secondary" onClick={() => setFlagging(null)}>Cancel</Button><Button icon={Flag} loading={busy} disabled={reason.trim().length < 10} onClick={sendFlag}>Send to head office</Button></>}
      >
        {flagging && (
          <div className="flex flex-col gap-4">
            <div className="rounded-xl bg-sunk px-4 py-3 text-sm text-ink">{ENTRY_LABEL[flagging.type]} of <strong>{taka(flagging.amount)}</strong> on {fmtDateTime(flagging.at)}</div>
            <p className="text-sm text-ink-soft">This goes <strong className="text-ink">straight to head office</strong>, not your branch. The entry is marked disputed until it is resolved.</p>
            <Field label="What is wrong?" id="flagReason" error={flagError && flagError.message}>
              <Textarea id="flagReason" placeholder="e.g. I paid 500 taka but it shows 200" value={reason} onChange={(e) => setReason(e.target.value)} />
            </Field>
          </div>
        )}
      </Modal>
    </div>
  );
}
