// Help assistant, staff side (Module 3, Member-2). Managers keep the FAQ that the assistant answers from,
// and see the questions it could not answer, so they can add an entry for each one.
import { useState } from 'react';
import { BookOpenText, Check, EyeOff, HelpCircle, Pencil, Plus } from 'lucide-react';
import { api } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { useToast } from '../../lib/toast';
import { timeAgo } from '../../lib/format';
import { Badge, Button, Card, Empty, ErrorBox, Field, Input, Modal, PageHeader, Select, Skeleton, Tabs, Textarea, cx } from '../../components/ui';

const CATS = ['loans', 'savings', 'payments', 'membership', 'other'];
const BLANK = { category: 'loans', question: '', answer: '', questionBn: '', answerBn: '', tags: '' };

export default function FaqManager() {
  const toast = useToast();
  const [tab, setTab] = useState('questions');
  const faqs = useApi('/faqs?all=true');
  const qs = useApi('/assistant/questions?unanswered=true');
  const [editing, setEditing] = useState(null); // { code?, fromQuestion?, ...fields }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const open = (f, fromQuestion) => {
    setError(null);
    setEditing(f ? { ...f, tags: (f.tags || []).join(', ') } : { ...BLANK, ...(fromQuestion ? { [fromQuestion.language === 'bn' ? 'questionBn' : 'question']: fromQuestion.question, fromQuestion: fromQuestion.id } : {}) });
  };
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const body = { category: editing.category, question: editing.question, answer: editing.answer, questionBn: editing.questionBn, answerBn: editing.answerBn, tags: editing.tags, fromQuestion: editing.fromQuestion };
      const r = editing.code ? await api('/faqs/' + editing.code, { method: 'PUT', body }) : await api('/faqs', { method: 'POST', body });
      toast(r.message);
      setEditing(null);
      faqs.reload();
      qs.reload();
    } catch (e) { setError(e); } finally { setBusy(false); }
  };
  const toggle = async (f) => {
    try {
      const r = f.active ? await api('/faqs/' + f.code, { method: 'DELETE' }) : await api('/faqs/' + f.code, { method: 'PUT', body: { active: true } });
      toast(r.message);
      faqs.reload();
    } catch (e) { toast(e.message, 'bad'); }
  };
  const dismiss = async (q) => {
    try { await api('/assistant/questions/' + q.id, { method: 'PATCH', body: { handled: true } }); qs.reload(); } catch (e) { toast(e.message, 'bad'); }
  };
  const set = (k) => (e) => setEditing((x) => ({ ...x, [k]: e.target.value }));
  const fe = error && error.fieldErrors ? error.fieldErrors() : {};
  const unanswered = qs.data ? qs.data.questions : [];

  return (
    <div>
      <PageHeader eyebrow="Help assistant" title="Help answers" bn="সাহায্যের উত্তর" subtitle="The assistant only answers from these entries and the member's own account. Add an answer for every question it could not handle."
        actions={<Button icon={Plus} onClick={() => open(null)}>New answer</Button>} />
      <Tabs label="Show" value={tab} onChange={setTab} tabs={[
        { value: 'questions', label: 'Not answered yet', count: unanswered.length },
        { value: 'faqs', label: 'All answers', count: faqs.data ? faqs.data.faqs.length : undefined }
      ]} />
      <div className="mt-5">
        {tab === 'questions' && (
          <>
            {qs.loading && <Skeleton rows={3} />}
            <ErrorBox error={qs.error} onRetry={qs.reload} />
            {qs.data && !unanswered.length && <Empty icon={Check} title="Every question was answered">New questions the assistant cannot answer will appear here.</Empty>}
            <div className="stagger flex flex-col gap-3">
              {unanswered.map((q) => (
                <Card key={q.id} className="flex flex-wrap items-center gap-4 p-5">
                  <HelpCircle className="size-6 text-orange" />
                  <div className="min-w-0 flex-1">
                    <div className={cx('font-semibold text-ink', q.language === 'bn' && 'font-bn')}>“{q.question}”</div>
                    <div className="text-xs text-ink-soft">{q.member ? q.member.name + ' (' + q.member.memberCode + ')' : 'A visitor'} · {timeAgo(q.at)} · {q.language === 'bn' ? 'Bangla' : 'English'}</div>
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => dismiss(q)}>Dismiss</Button>
                  <Button size="sm" icon={Plus} onClick={() => open(null, q)}>Add an answer</Button>
                </Card>
              ))}
            </div>
          </>
        )}
        {tab === 'faqs' && (
          <>
            {faqs.loading && <Skeleton rows={5} />}
            <ErrorBox error={faqs.error} onRetry={faqs.reload} />
            {faqs.data && !faqs.data.faqs.length && <Empty icon={BookOpenText} title="No answers yet" />}
            <div className="stagger grid gap-3 md:grid-cols-2">
              {(faqs.data ? faqs.data.faqs : []).map((f) => (
                <Card key={f.code} className={cx('flex flex-col gap-2 p-5', !f.active && 'opacity-60')}>
                  <div className="flex flex-wrap items-center gap-2"><span className="font-mono text-xs text-ink-soft">{f.code}</span><Badge tone="violet">{f.category}</Badge>{!f.active && <Badge>Hidden</Badge>}<span className="ml-auto text-xs text-ink-soft">used {f.timesUsed}×</span></div>
                  <div className="font-semibold text-ink">{f.question}</div>
                  {f.questionBn && <div className="font-bn text-sm text-ink-soft">{f.questionBn}</div>}
                  <p className="line-clamp-3 text-sm text-ink-soft">{f.answer}</p>
                  <div className="mt-auto flex gap-2 pt-2">
                    <Button size="sm" variant="secondary" icon={Pencil} onClick={() => open(f)}>Edit</Button>
                    <Button size="sm" variant="ghost" icon={f.active ? EyeOff : Check} onClick={() => toggle(f)}>{f.active ? 'Hide' : 'Show again'}</Button>
                  </div>
                </Card>
              ))}
            </div>
          </>
        )}
      </div>

      <Modal wide open={Boolean(editing)} onClose={() => setEditing(null)} title={editing && editing.code ? 'Edit ' + editing.code : 'New answer'}
        footer={<><Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button><Button icon={Check} loading={busy} onClick={save}>Save</Button></>}>
        {editing && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Topic" id="faqCat"><Select id="faqCat" value={editing.category} onChange={set('category')}>{CATS.map((c) => <option key={c} value={c}>{c}</option>)}</Select></Field>
            <Field label="Key words" id="faqTags" hint="Comma separated: withdraw, তোলা"><Input id="faqTags" value={editing.tags} onChange={set('tags')} /></Field>
            <Field className="sm:col-span-2" label="Question (English)" id="faqQ" error={fe.question}><Input id="faqQ" value={editing.question} onChange={set('question')} /></Field>
            <Field className="sm:col-span-2" label="Answer (English)" id="faqA" error={fe.answer}><Textarea id="faqA" rows={3} value={editing.answer} onChange={set('answer')} /></Field>
            <Field className="sm:col-span-2" label="প্রশ্ন (বাংলা)" id="faqQbn" hint="Optional but recommended"><Input id="faqQbn" className="font-bn" value={editing.questionBn} onChange={set('questionBn')} /></Field>
            <Field className="sm:col-span-2" label="উত্তর (বাংলা)" id="faqAbn"><Textarea id="faqAbn" className="font-bn" rows={3} value={editing.answerBn} onChange={set('answerBn')} /></Field>
            {error && !Object.keys(fe).length && <div className="sm:col-span-2"><ErrorBox error={error} /></div>}
          </div>
        )}
      </Modal>
    </div>
  );
}
