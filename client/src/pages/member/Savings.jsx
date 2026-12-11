// Feature 1 (Member-1), member side: savings balance and the full passbook.
// Module 3 (Member-1): request a withdrawal and follow it.
import { Link } from 'react-router-dom';
import { ReceiptText } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { ErrorBox, PageHeader, Skeleton } from '../../components/ui';
import SavingsView from '../../components/SavingsView';
import WithdrawPanel from '../../components/WithdrawPanel';

export default function Savings() {
  const { data, loading, error, reload } = useApi('/savings/mine');
  return (
    <div>
      <PageHeader eyebrow="Savings account" title="My savings" bn="আমার সঞ্চয়" subtitle="Every deposit has a receipt number. The balance is worked out from the passbook, so you can check it line by line." />
      {loading && <Skeleton rows={5} />}
      <ErrorBox error={error} onRetry={reload} />
      {data && <WithdrawPanel onChanged={reload} />}
      {data && (
        <SavingsView
          data={data}
          memberLink={<Link to="/me/transactions" className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-deep hover:underline"><ReceiptText className="size-4" /> All transactions, or flag a wrong entry</Link>}
        />
      )}
    </div>
  );
}
