// Feature 3 (Member-3): samities on a meeting-day board (Bangladesh week: Saturday to Friday).
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Users } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { api } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { Button, Empty, ErrorBox, Field, Input, Modal, PageHeader, Select, Skeleton, cx } from '../../components/ui';

export const WEEK = ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const todayName = () => new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'Asia/Dhaka' }).format(new Date());

export default function Samities() {
  const { data, loading, error, reload } = useApi('/samities');
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', area: '', meetingDay: 'Saturday' });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState(null);
  const today = todayName();

  const create = async () => {
    setBusy(true);
    setFormError(null);
    try {
      const r = await api('/samities', { method: 'POST', body: form });
      toast(r.message);
      setOpen(false);
      setForm({ name: '', area: '', meetingDay: 'Saturday' });
      reload();
    } catch (e) { setFormError(e); } finally { setBusy(false); }
  };

  return (
    <div>
      <PageHeader title="Samities" bn="সমিতি" subtitle="Each group meets once a week. Open a samity to manage members or record its collection." actions={<Button icon={Plus} onClick={() => setOpen(true)}>New samity</Button>} />
      {loading && <Skeleton rows={3} />}
      <ErrorBox error={error} onRetry={reload} />
      {data && !data.length && <Empty icon={Users} title="No samities yet" action={<Button icon={Plus} onClick={() => setOpen(true)}>Create the first one</Button>}>Create a samity, choose its meeting day, then add approved members.</Empty>}
      {data && data.length > 0 && (
        <div className="-mx-4 overflow-x-auto px-4 pb-2">
          <div className="grid min-w-[980px] grid-cols-7 gap-3">
            {WEEK.map((day) => {
              const list = data.filter((s) => s.meetingDay === day);
              return (
                <section key={day} aria-label={day} className={cx('flex min-h-48 flex-col gap-2 rounded-2xl p-2', day === today ? 'bg-brand-soft/70 ring-1 ring-brand/40' : 'bg-sunk')}>
                  <h2 className={cx('px-2 pt-1 text-sm font-bold', day === today ? 'text-brand-deep' : 'text-ink-soft')}>{day}{day === today && ' · today'}</h2>
                  {list.map((s) => (
                    <Link key={s.code} to={'/manage/samities/' + s.code} className="rounded-xl border border-line bg-card p-3 hover:border-brand/50">
                      <div className="font-display font-bold text-ink">{s.name}</div>
                      <div className="text-xs text-ink-soft">{s.area}</div>
                      <div className="mt-2 flex items-center gap-1 text-xs font-semibold text-ink-soft"><Users className="size-3.5" /> {s.memberCount}</div>
                    </Link>
                  ))}
                </section>
              );
            })}
          </div>
        </div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="New samity" footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button loading={busy} disabled={form.name.trim().length < 3 || !form.area.trim()} onClick={create}>Create</Button></>}>
        <div className="flex flex-col gap-4">
          <Field label="Name" id="sName"><Input id="sName" placeholder="e.g. Shapla" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Area" id="sArea"><Input id="sArea" placeholder="e.g. Mirpur 10, Block C" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} /></Field>
          <Field label="Meeting day" id="sDay"><Select id="sDay" value={form.meetingDay} onChange={(e) => setForm({ ...form, meetingDay: e.target.value })}>{WEEK.map((d) => <option key={d}>{d}</option>)}</Select></Field>
          <ErrorBox error={formError} />
        </div>
      </Modal>
    </div>
  );
}
