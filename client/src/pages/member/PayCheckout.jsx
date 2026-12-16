// Online payment pages (Module 3, Member-3).
//  PayTest: the built-in test checkout, used when no SSLCommerz sandbox keys are set. It looks like a
//           payment page and lets you choose what happens (paid, failed or cancelled). No money moves.
//  PayResult: where the member lands after paying (SSLCommerz sends the browser back here too).
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, CreditCard, FileCheck2, FlaskConical, ReceiptText, RefreshCw, ShieldCheck, Smartphone, XCircle } from 'lucide-react';
import { api, openFile } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { useToast } from '../../lib/toast';
import { fmtDateTime, taka } from '../../lib/format';
import { Button, Card, ErrorBox, Segmented, Skeleton } from '../../components/ui';
import Logo from '../../components/Logo';

export function PayTest() {
  const { tranId } = useParams();
  const navigate = useNavigate();
  const p = useApi('/payments/' + tranId);
  const [method, setMethod] = useState('bKash');
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const finish = async (outcome) => {
    setBusy(outcome);
    setError(null);
    try {
      await api('/payments/' + tranId + '/test-complete', { method: 'POST', body: { outcome, method } });
      navigate('/me/pay/result?tran=' + tranId, { replace: true });
    } catch (e) { setError(e); setBusy(null); }
  };
  if (p.loading) return <Skeleton rows={4} />;
  if (p.error) return <ErrorBox error={p.error} onRetry={p.reload} />;
  const d = p.data;
  if (d.status !== 'initiated') return <PayResultView payment={d} />;
  return (
    <div className="mx-auto max-w-md">
      <Card className="overflow-hidden rounded-[2rem]">
        <div className="bg-mesh p-6 text-white">
          <div className="flex items-center justify-between"><span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase tracking-wider"><FlaskConical className="mr-1 inline size-3.5" />Test checkout</span><ShieldCheck className="size-5" /></div>
          <div className="mt-5 text-sm text-white/80">Paying Kisti for loan {d.loanCode}</div>
          <div className="font-display text-5xl font-extrabold">{taka(d.amount)}</div>
          <div className="mt-1 font-mono text-xs text-white/75">{d.tranId}</div>
        </div>
        <div className="flex flex-col gap-4 p-6">
          <Segmented label="Pay with" value={method} onChange={setMethod} options={[{ value: 'bKash', label: 'bKash', icon: Smartphone }, { value: 'Nagad', label: 'Nagad', icon: Smartphone }, { value: 'Card', label: 'Card', icon: CreditCard }]} />
          {d.note
            ? <p className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-ink">{d.note}</p>
            : <p className="rounded-2xl bg-sunk px-4 py-3 text-sm text-ink-soft">No payment gateway keys are set, so this is a practice payment: no money moves. With SSLCommerz sandbox keys in <code>.env</code>, members go to the real SSLCommerz test page instead.</p>}
          <Button size="lg" icon={CheckCircle2} loading={busy === 'success'} disabled={Boolean(busy)} onClick={() => finish('success')}>Pay {taka(d.amount)}</Button>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" loading={busy === 'fail'} disabled={Boolean(busy)} onClick={() => finish('fail')}>Make it fail</Button>
            <Button variant="ghost" loading={busy === 'cancel'} disabled={Boolean(busy)} onClick={() => finish('cancel')}>Cancel</Button>
          </div>
          <ErrorBox error={error} />
        </div>
      </Card>
      <div className="mt-4 flex justify-center opacity-70"><Logo className="h-6" /></div>
    </div>
  );
}

export function PayResult() {
  const [params] = useSearchParams();
  const tran = params.get('tran') || '';
  const p = useApi(tran ? '/payments/' + tran : null, { skip: !tran });
  const toast = useToast();
  const [checking, setChecking] = useState(false);
  const autoChecked = useRef(false);
  // Ask SSLCommerz directly (on localhost its IPN cannot reach us, so this settles unfinished payments).
  const check = async (quiet) => {
    setChecking(true);
    try {
      const r = await api('/payments/' + tran + '/check', { method: 'POST' });
      p.setData(r.data);
      if (!quiet) toast(r.message, r.data.status === 'failed' ? 'bad' : 'ok');
    } catch (e) { if (!quiet) toast(e.message, 'bad'); } finally { setChecking(false); }
  };
  const d = p.data;
  useEffect(() => {
    if (d && d.gateway === 'sslcommerz' && d.status === 'initiated' && !autoChecked.current) { autoChecked.current = true; check(true); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d]);
  if (!tran) return <ErrorBox error={{ message: 'No payment to show.' }} />;
  if (p.loading) return <Skeleton rows={4} />;
  if (p.error) return <ErrorBox error={p.error} onRetry={p.reload} />;
  return <PayResultView payment={d} onCheck={d.gateway === 'sslcommerz' && d.status !== 'success' ? () => check(false) : null} checking={checking} />;
}

function PayResultView({ payment: d, onCheck, checking }) {
  const toast = useToast();
  const ok = d.status === 'success';
  const closed = d.loanStatus === 'closed';
  return (
    <Card className="mx-auto max-w-lg overflow-hidden rounded-[2rem] p-8 text-center">
      {ok ? <CheckCircle2 className="animate-pop mx-auto size-16 text-ok" /> : <XCircle className="animate-pop mx-auto size-16 text-bad" />}
      <h1 className="mt-4 font-display text-3xl font-extrabold text-ink">{ok ? 'Payment received' : d.status === 'cancelled' ? 'Payment cancelled' : d.status === 'initiated' ? 'Payment not finished' : 'Payment failed'}</h1>
      <p className="mt-2 text-ink-soft">{taka(d.amount)} for loan {d.loanCode}{d.cardType ? ' by ' + d.cardType : ''} · {fmtDateTime(d.paidAt || d.createdAt)}</p>
      {d.failReason && <p className="mt-3 rounded-2xl bg-warn-soft px-4 py-2 text-sm text-ink">{d.failReason}</p>}
      {d.note && <p className="mt-3 rounded-2xl bg-sunk px-4 py-2 text-sm text-ink-soft">{d.note}</p>}
      {ok && d.entryNo && <p className="mt-3 text-sm text-ink">Receipt <strong>{d.entryNo}</strong>. An SMS receipt is on its way.</p>}
      {ok && closed && (
        <div className="bg-mesh mt-6 rounded-[1.5rem] p-5 text-white">
          <div className="font-display text-2xl font-extrabold">Loan fully repaid!</div>
          <p className="text-sm text-white/85">Your clearance certificate is ready, and your loan ladder moves up.</p>
          <Button variant="dark" icon={FileCheck2} className="mt-3" onClick={() => openFile('/loans/' + d.loanCode + '/clearance.pdf').catch((e) => toast(e.message, 'bad'))}>Clearance certificate</Button>
        </div>
      )}
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {onCheck && <Button variant="secondary" icon={RefreshCw} loading={checking} onClick={onCheck}>Check again</Button>}
        {ok && d.entryNo && <Button variant="secondary" icon={ReceiptText} onClick={() => openFile('/receipts/' + d.entryNo + '.pdf').catch((e) => toast(e.message, 'bad'))}>Download receipt</Button>}
        <Link to="/me/repay" className="btn-gradient inline-flex h-11 items-center rounded-full px-5 text-sm font-semibold text-white">{ok ? 'Back to my instalments' : 'Try again'}</Link>
      </div>
    </Card>
  );
}
