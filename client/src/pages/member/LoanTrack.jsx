// Feature 02 (Member-2): follow one loan application through every status.
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Ban, CheckCircle2, FileEdit, FileText, HandCoins, Info, Paperclip, Pencil, Trash2, UploadCloud } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { api } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { fmtDate, fmtDateTime, taka } from '../../lib/format';
import { Button, Card, CountUp, ErrorBox, Modal, Skeleton, StatusBadge, cx } from '../../components/ui';
import LoanTracker from '../../components/LoanTracker';
import { AiCheckBadge, AiCheckDetails } from '../../components/AiCheck';

export default function LoanTrack() {
  const { appCode } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const app = useApi('/loan-applications/' + appCode);
  const track = useApi('/loan-applications/' + appCode + '/tracking');
  const products = useApi('/loan-products');
  const [withdrawing, setWithdrawing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  if (app.loading || track.loading) return <Skeleton rows={5} />;
  if (app.error || track.error) return <ErrorBox error={app.error || track.error} onRetry={() => { app.reload(); track.reload(); }} />;
  const a = app.data;
  const t = track.data;
  const editable = ['Submitted', 'Changes Requested'].includes(a.status);
  const canUpload = editable || a.status === 'Under Review';

  const withdraw = async () => {
    setBusy(true);
    try {
      const r = await api('/loan-applications/' + appCode, { method: 'DELETE' });
      toast(r.message);
      navigate('/me/loans');
    } catch (e) { toast(e.message, 'bad'); setBusy(false); }
  };
  const upload = async (file) => {
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append('document', file);
    try { const r = await api('/loan-applications/' + appCode + '/documents', { method: 'POST', form: fd }); toast(r.message); app.reload(); } catch (e) { toast(e.message, 'bad'); } finally { setUploading(false); }
  };

  const banner = {
    'Changes Requested': { icon: FileEdit, cls: 'border-orange/30 bg-orange-soft', iconCls: 'text-orange', title: 'Your manager asked for changes' },
    Rejected: { icon: Ban, cls: 'border-bad/30 bg-bad-soft', iconCls: 'text-bad', title: 'Not approved this time' },
    Approved: { icon: CheckCircle2, cls: 'border-ok/30 bg-ok-soft', iconCls: 'text-ok', title: 'Approved!' }
  }[a.status];

  return (
    <div>
      <Link to="/me/loans" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink"><ArrowLeft className="size-4" /> My loans</Link>
      <div className="mb-6 flex flex-wrap items-end gap-4">
        <div>
          <div className="flex items-center gap-2"><span className="font-mono text-sm text-ink-soft">{a.appCode}</span><StatusBadge status={a.status} /></div>
          <h1 className="font-display text-5xl font-extrabold tracking-tight"><span className="text-brand-gradient">৳<CountUp value={a.amount} /></span></h1>
          <p className="text-ink-soft">{a.purpose} · applied {fmtDate(a.createdAt)}</p>
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          {editable && <Link to={'/me/loans/' + appCode + '/edit'} className="btn-gradient inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold text-white"><Pencil className="size-4" /> {a.status === 'Changes Requested' ? 'Update and resubmit' : 'Edit'}</Link>}
          {a.status === 'Submitted' && <Button variant="secondary" icon={Trash2} onClick={() => setWithdrawing(true)}>Withdraw</Button>}
        </div>
      </div>

      <Card className="mb-6 p-6 sm:p-8">
        <LoanTracker status={a.status} history={t.history} />
        <div className="mt-6 flex items-start gap-2 rounded-2xl bg-sunk px-4 py-3 text-sm text-ink"><Info className="mt-0.5 size-4 shrink-0 text-violet" /> <span><strong>Next:</strong> {t.nextStep}</span></div>
      </Card>

      {banner && t.decision && (
        <div className={cx('animate-pop mb-6 flex gap-4 rounded-[1.5rem] border px-5 py-4', banner.cls)}>
          <banner.icon className={cx('mt-0.5 size-6 shrink-0', banner.iconCls)} />
          <div className="text-ink">
            <div className="font-display text-lg font-bold">{banner.title}</div>
            <p>{t.decision.reason}</p>
            <p className="mt-1 text-xs text-ink-soft">{t.decision.byName} · {fmtDateTime(t.decision.at)}</p>
          </div>
        </div>
      )}

      {t.disbursement && (
        <div className="bg-mesh animate-pop mb-6 grid gap-4 overflow-hidden rounded-[1.75rem] p-6 text-white shadow-[0_30px_60px_-24px_rgb(255_61_129/0.7)] sm:grid-cols-[auto_1fr_1fr_1fr]">
          <span className="grid size-14 place-items-center rounded-2xl bg-white/20 backdrop-blur"><HandCoins className="size-7" /></span>
          <div><div className="text-xs font-semibold uppercase tracking-wider text-white/75">Disbursed</div><div className="font-display text-3xl font-extrabold">{taka(t.disbursement.amount)}</div></div>
          <div><div className="text-xs font-semibold uppercase tracking-wider text-white/75">How and when</div><div className="font-semibold">{t.disbursement.methodLabel} · {fmtDate(t.disbursement.date + 'T12:00:00+06:00')}</div>{t.disbursement.reference && <div className="font-mono text-sm text-white/80">Ref {t.disbursement.reference}</div>}</div>
          <div><div className="text-xs font-semibold uppercase tracking-wider text-white/75">Loan number</div><div className="font-display text-2xl font-bold">{t.disbursement.loanCode}</div><div className="text-sm text-white/80">by {t.disbursement.byName}</div></div>
          <Link to="/me/repay" className="inline-flex h-11 w-fit items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-[#1A0B12] sm:col-span-4">See instalments and pay online →</Link>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <Card className="p-6">
          <h2 className="mb-3 font-display text-lg font-bold text-ink">Details</h2>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            {[['Product', ((products.data || []).find((p) => p.code === a.productCode) || {}).name || a.productCode], ['Tenure', a.tenureMonths + ' months'], ['Monthly instalment', taka(a.monthlyInstalment)], ['Total to repay', taka(a.totalRepayable)], ['Monthly income', taka(a.monthlyIncome)], ['Monthly expenses', taka(a.monthlyExpenses)]].map(([k, v]) => (
              <div key={k}><dt className="text-ink-soft">{k}</dt><dd className="font-semibold text-ink">{v}</dd></div>
            ))}
          </dl>
          <h3 className="mb-2 mt-6 flex items-center gap-2 font-display font-bold text-ink"><Paperclip className="size-4" /> Documents</h3>
          {!a.documents.length && <p className="text-sm text-ink-soft">No documents yet.</p>}
          <ul className="flex flex-col gap-2">
            {a.documents.map((d) => (
              <li key={d.fileName}>
                <a href={d.url} target="_blank" rel="noreferrer" className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-card px-4 py-2.5 text-sm transition hover:border-violet/50"><FileText className="size-4 text-violet" /><span className="min-w-0 flex-1 truncate font-medium text-ink">{d.originalName}</span>{d.aiCheck && <AiCheckBadge check={d.aiCheck} />}<span className="text-xs text-ink-soft">{fmtDate(d.uploadedAt)}</span></a>
                {d.aiCheck && d.aiCheck.status === 'flagged' && <AiCheckDetails check={d.aiCheck} className="mt-2" />}
              </li>
            ))}
          </ul>
          {a.documents.some((d) => d.aiCheck && d.aiCheck.status === 'flagged') && canUpload && <p className="mt-2 text-sm font-semibold text-bad">Please upload a clearer or correct copy below. Your manager can see why it was flagged.</p>}
          {a.documents.some((d) => d.aiCheck && d.aiCheck.status === 'pending') && <button type="button" onClick={app.reload} className="mt-2 text-sm font-semibold text-violet-deep hover:underline">The AI is checking your document… refresh</button>}
          {canUpload && (
            <label className={cx('btn-3d mt-3 inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-line bg-card px-4 text-sm font-semibold text-ink', uploading && 'opacity-50')}>
              <UploadCloud className="size-4" /> {uploading ? 'Uploading…' : 'Add a document'}
              <input type="file" accept="image/jpeg,image/png,application/pdf" className="sr-only" disabled={uploading} onChange={(e) => { upload(e.target.files[0]); e.target.value = ''; }} />
            </label>
          )}
        </Card>
        <Card className="p-6">
          <h2 className="mb-4 font-display text-lg font-bold text-ink">History</h2>
          <ol className="relative ml-3 border-l-2 border-dashed border-line">
            {[...t.history].reverse().map((h, i) => (
              <li key={i} className="animate-fade-up relative mb-5 pl-6 last:mb-0" style={{ animationDelay: i * 0.06 + 's' }}>
                <span className={cx('absolute -left-[9px] top-1 size-4 rounded-full ring-4 ring-card', i === 0 ? 'bg-brand-gradient' : 'bg-violet/50')} />
                <div className="flex flex-wrap items-center gap-2"><StatusBadge status={h.status} /><span className="text-xs text-ink-soft">{fmtDateTime(h.at)}</span></div>
                <p className="mt-1 text-sm text-ink">{h.note}</p>
                {h.by && <p className="text-xs text-ink-soft">{h.by}</p>}
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <Modal open={withdrawing} onClose={() => setWithdrawing(false)} title={'Withdraw ' + appCode + '?'}
        footer={<><Button variant="secondary" onClick={() => setWithdrawing(false)}>Keep it</Button><Button variant="danger" icon={Trash2} loading={busy} onClick={withdraw}>Withdraw</Button></>}>
        <p className="text-ink-soft">The application and its documents are deleted. You can apply again at any time.</p>
      </Modal>
    </div>
  );
}
