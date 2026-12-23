// Feature 3 (Member-3): the meeting-day collection sheet. Record once, then it is locked; print for the paper file.
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Lock, Printer, Save } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { api } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { fmtDateTime, fmtMeeting, taka } from '../../lib/format';
import { Badge, Button, Card, ErrorBox, Input, Modal, Skeleton, cx } from '../../components/ui';

const num = (v) => (v === '' || v === undefined ? 0 : Number(v));

export default function CollectionSheet() {
  const { code } = useParams();
  const [params, setParams] = useSearchParams();
  const date = params.get('date') || '';
  const toast = useToast();
  const { data, loading, error, reload } = useApi('/samities/' + code + '/collection-sheet' + (date ? '?date=' + date : ''));
  const [values, setValues] = useState({});
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [receipts, setReceipts] = useState(null);

  // Pre-fill each row with what is expected, so the manager only changes what differs.
  useEffect(() => {
    if (!data || data.locked) return;
    setValues(Object.fromEntries(data.rows.map((r) => [r.memberCode, { savings: String(r.expectedSavings), instalment: String(r.instalmentDue), absent: false }])));
  }, [data]);

  const totals = useMemo(() => {
    if (!data) return { savings: 0, instalment: 0 };
    return data.rows.reduce((t, r) => {
      const v = values[r.memberCode] || {};
      return v.absent ? t : { savings: t.savings + num(v.savings), instalment: t.instalment + num(v.instalment) };
    }, { savings: 0, instalment: 0 });
  }, [data, values]);

  if (loading) return <Skeleton rows={6} />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  const { samity, rows } = data;
  const setRow = (codeKey, patch) => setValues((v) => ({ ...v, [codeKey]: { ...v[codeKey], ...patch } }));
  const invalid = rows.some((r) => { const v = values[r.memberCode] || {}; return !v.absent && (!Number.isInteger(num(v.savings)) || num(v.savings) < 0 || !Number.isInteger(num(v.instalment)) || num(v.instalment) < 0 || num(v.instalment) > r.instalmentDue + 50000); });
  const cantRecord = !data.isMeetingDay || data.isFuture;

  const save = async () => {
    setBusy(true);
    setSaveError(null);
    try {
      const entries = rows.map((r) => {
        const v = values[r.memberCode] || {};
        return v.absent ? { memberCode: r.memberCode, savings: 0, instalment: 0, absent: true } : { memberCode: r.memberCode, savings: num(v.savings), instalment: num(v.instalment) };
      });
      const res = await api('/samities/' + code + '/collections', { method: 'POST', body: { date: data.date, entries } });
      toast(res.message);
      setReceipts(res.data.receipts);
      setConfirming(false);
      reload();
    } catch (e) { setSaveError(e); setConfirming(false); } finally { setBusy(false); }
  };

  return (
    <div>
      <div className="no-print">
        <Link to={'/manage/samities/' + code} className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink"><ArrowLeft className="size-4" /> {samity.name}</Link>
      </div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-sm font-semibold uppercase tracking-[0.14em] text-brand-deep">Collection sheet · {samity.name} samity</div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">{fmtMeeting(data.date)}</h1>
          <p className="text-ink-soft">{samity.area} · {samity.branch} branch · {rows.length} members</p>
        </div>
        <div className="no-print flex flex-wrap items-center gap-2">
          <label className="text-sm font-semibold text-ink-soft" htmlFor="date">Meeting date</label>
          <Input id="date" type="date" className="w-44" value={data.date} onChange={(e) => setParams({ date: e.target.value })} />
          <Button variant="secondary" icon={Printer} onClick={() => window.print()}>Print</Button>
        </div>
      </div>

      {data.locked ? (
        <div className="no-print mb-4 flex flex-wrap items-center gap-3 rounded-2xl bg-ok-soft px-5 py-4 text-ok"><Lock className="size-5" /> Recorded by {data.recorded.recordedByName} on {fmtDateTime(data.recorded.at)}. Locked: fix mistakes with a reversal in the <Link to="/manage/ledger" className="font-semibold underline">ledger</Link>.</div>
      ) : cantRecord ? (
        <div className="no-print mb-4 rounded-2xl bg-warn-soft px-5 py-4 text-warn">{data.isFuture ? 'This meeting has not happened yet.' : samity.name + ' meets on ' + samity.meetingDay + ', not ' + data.weekday + '.'} Choose a {samity.meetingDay} on or before today to record.</div>
      ) : null}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm tabular">
            <thead className="bg-sunk text-left text-ink-soft">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3 text-right">Savings due</th>
                <th className="px-4 py-3 text-right">{data.locked ? 'Instalment still due' : 'Instalment due'}</th>
                <th className="px-4 py-3 text-right">{data.locked ? 'Savings paid' : 'Savings collected'}</th>
                <th className="px-4 py-3 text-right">{data.locked ? 'Instalment paid' : 'Instalment collected'}</th>
                {!data.locked && <th className="no-print px-4 py-3 text-center">Absent</th>}
              </tr>
            </thead>
            <tbody className="ledger-rule">
              {rows.map((r) => {
                const rec = data.locked ? data.recorded.entries.find((e) => e.memberCode === r.memberCode) : null;
                const v = values[r.memberCode] || {};
                const short = !data.locked && !v.absent && (num(v.savings) < r.expectedSavings || num(v.instalment) < r.instalmentDue);
                return (
                  <tr key={r.memberCode} className={cx('h-12 border-t border-line', v.absent && 'opacity-50')}>
                    <td className="px-4 py-2"><div className="font-semibold text-ink">{r.name}</div><div className="text-xs text-ink-soft">{r.memberCode}</div></td>
                    <td className="px-4 py-2 text-right text-ink">{taka(r.expectedSavings)}</td>
                    <td className="px-4 py-2 text-right text-ink">{taka(r.instalmentDue)}{r.instalmentOverdue > 0 && <div className="text-xs font-semibold text-bad">incl. {taka(r.instalmentOverdue)} overdue</div>}</td>
                    {data.locked ? (
                      <>
                        <td className="px-4 py-2 text-right font-semibold text-ink">{rec ? (rec.absent ? <Badge>Absent</Badge> : taka(rec.savings)) : '—'}</td>
                        <td className="px-4 py-2 text-right font-semibold text-ink">{rec && !rec.absent ? taka(rec.instalment) : '—'}</td>
                      </>
                    ) : (
                      <>
                        <td className="px-4 py-2 text-right"><Input aria-label={'Savings from ' + r.name} inputMode="numeric" disabled={v.absent || cantRecord} className={cx('ml-auto h-10 w-28 text-right', short && num(v.savings) < r.expectedSavings && 'border-warn')} value={v.savings ?? ''} onChange={(e) => setRow(r.memberCode, { savings: e.target.value.replace(/\D/g, '') })} /></td>
                        <td className="px-4 py-2 text-right"><Input aria-label={'Instalment from ' + r.name} inputMode="numeric" disabled={v.absent || cantRecord || r.instalmentDue === 0} className={cx('ml-auto h-10 w-28 text-right', short && num(v.instalment) < r.instalmentDue && 'border-warn')} value={v.instalment ?? ''} onChange={(e) => setRow(r.memberCode, { instalment: e.target.value.replace(/\D/g, '') })} /></td>
                        <td className="no-print px-4 py-2 text-center"><input type="checkbox" aria-label={r.name + ' absent'} disabled={cantRecord} className="size-5 accent-[var(--brand)]" checked={Boolean(v.absent)} onChange={(e) => setRow(r.memberCode, { absent: e.target.checked })} /></td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="border-t-2 border-ink font-semibold text-ink">
              <tr>
                <td className="px-4 py-3">Total</td>
                <td className="px-4 py-3 text-right">{taka(data.totals.expectedSavings)}</td>
                <td className="px-4 py-3 text-right">{taka(data.totals.expectedInstalments)}</td>
                <td className="px-4 py-3 text-right">{taka(data.locked ? data.recorded.totals.savings : totals.savings)}</td>
                <td className="px-4 py-3 text-right">{taka(data.locked ? data.recorded.totals.instalments : totals.instalment)}</td>
                {!data.locked && <td className="no-print" />}
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>

      <div className="print-only mt-12">
        <div className="flex justify-between gap-8 pt-10"><div className="flex-1 border-t border-black pt-1">Branch manager</div><div className="flex-1 border-t border-black pt-1">Samity leader</div></div>
      </div>

      {!data.locked && !cantRecord && (
        <div className="no-print mt-5 flex flex-wrap items-center justify-end gap-4">
          <div className="text-right text-sm text-ink-soft">Cash to hand over<div className="font-display text-2xl font-extrabold tabular text-ink">{taka(totals.savings + totals.instalment)}</div></div>
          <Button size="lg" icon={Save} disabled={invalid} onClick={() => setConfirming(true)}>Record and lock</Button>
        </div>
      )}
      <div className="mt-4"><ErrorBox error={saveError} /></div>
      {receipts && receipts.length > 0 && (
        <Card className="no-print animate-rise mt-6 p-5">
          <h2 className="font-display text-lg font-bold text-ink">Receipts issued</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">{receipts.map((r) => <li key={r.entryNo} className="flex justify-between rounded-xl bg-sunk px-4 py-2 text-sm"><span className="text-ink">{r.entryNo} · {r.memberCode}</span><span className="font-semibold tabular text-ink">{taka(r.amount)}</span></li>)}</ul>
        </Card>
      )}
      <Modal open={confirming} onClose={() => setConfirming(false)} title="Record and lock this meeting?"
        footer={<><Button variant="secondary" onClick={() => setConfirming(false)}>Check again</Button><Button icon={Lock} loading={busy} onClick={save}>Record {taka(totals.savings + totals.instalment)}</Button></>}>
        <p className="text-ink-soft">Each amount gets its own receipt number. After this, the sheet cannot be changed; a mistake can only be fixed with a reversal that the member can see.</p>
      </Modal>
    </div>
  );
}
