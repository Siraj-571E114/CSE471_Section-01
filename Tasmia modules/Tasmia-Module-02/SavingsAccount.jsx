// Feature 1 (Member-1), staff side: one member's passbook, and recording a deposit at the branch (manager).
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Coins, Plus } from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { useApi } from '../../lib/useApi';
import { api } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { taka } from '../../lib/format';
import { Button, ErrorBox, Field, Input, Modal, PageHeader, Skeleton } from '../../components/ui';
import SavingsView from '../../components/SavingsView';

const QUICK = [100, 200, 500, 1000, 2000];

export default function SavingsAccount({ back = '/manage/savings' }) {
  const { memberCode } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useApi('/savings/accounts/' + memberCode);
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await api('/savings/accounts/' + memberCode + '/deposits', { method: 'POST', body: { amount: Number(amount), note } });
      toast(r.message);
      setOpen(false);
      setAmount('');
      setNote('');
      reload();
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };

  return (
    <div>
      <Link to={back} className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink"><ArrowLeft className="size-4" /> Savings accounts</Link>
      {loading && <Skeleton rows={5} />}
      <ErrorBox error={error} onRetry={reload} />
      {data && (
        <>
          <PageHeader eyebrow={data.account.accountNo} title={data.member.name} subtitle={data.member.memberCode + ' · ' + data.member.phone + ' · ' + data.member.branch + ' branch'} />
          <SavingsView data={data} actions={user.role === 'manager' && <Button icon={Plus} onClick={() => { setOpen(true); setErr(null); }}>Record a deposit</Button>} />
        </>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={'Deposit for ' + (data ? data.member.name : '')}
        footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button icon={Coins} loading={busy} disabled={!(Number(amount) >= 10)} onClick={save}>Save {Number(amount) >= 10 ? taka(amount) : ''}</Button></>}>
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">{QUICK.map((q) => <button key={q} type="button" onClick={() => setAmount(String(q))} className="btn-3d rounded-full border border-line bg-card px-4 py-1.5 text-sm font-semibold text-ink hover:text-brand-deep">{taka(q)}</button>)}</div>
          <Field label="Amount (whole taka)" id="amount" error={err && err.fieldErrors().amount}>
            <Input id="amount" type="number" inputMode="numeric" min="10" autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field label="Note (optional)" id="note" hint="Shown in the passbook, e.g. Paid at the branch counter">
            <Input id="note" maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <p className="text-sm text-ink-soft">A receipt number is created. Entries are never edited: a mistake is fixed with a reversal from the Ledger page.</p>
          {err && !Object.keys(err.fieldErrors()).length && <ErrorBox error={err} />}
        </div>
      </Modal>
    </div>
  );
}
