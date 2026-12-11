// Help centre (Module 3, Member-2): the assistant, plus every FAQ entry in English and Bangla.
import { useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { useApi } from '../../lib/useApi';
import { Card, Empty, ErrorBox, Input, PageHeader, Segmented, Skeleton, cx } from '../../components/ui';
import HelpChat from '../../components/HelpChat';

const CATS = { loans: 'Loans', savings: 'Savings', payments: 'Payments', membership: 'Membership', other: 'Other' };

export default function Help() {
  const { data, loading, error, reload } = useApi('/faqs');
  const [lang, setLang] = useState('en');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const faqs = (data ? data.faqs : []).filter((f) => !q || [f.question, f.answer, f.questionBn, f.answerBn, ...(f.tags || [])].join(' ').toLowerCase().includes(q.toLowerCase()));
  const groups = Object.keys(CATS).map((c) => [c, faqs.filter((f) => f.category === c)]).filter(([, l]) => l.length);

  return (
    <div>
      <PageHeader eyebrow="Help" title="How can we help?" bn="কীভাবে সাহায্য করতে পারি?" subtitle="Ask the assistant in Bangla or English, or read the answers our branch managers wrote." />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_1.1fr]">
        <Card className="overflow-hidden lg:sticky lg:top-28"><HelpChat className="h-[560px]" /></Card>
        <div>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft" />
              <Input aria-label="Search the FAQ" placeholder="Search: withdraw, limit, bKash…" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <Segmented label="Language" className="w-44" value={lang} onChange={setLang} options={[{ value: 'en', label: 'English' }, { value: 'bn', label: 'বাংলা' }]} />
          </div>
          {loading && <Skeleton rows={5} />}
          <ErrorBox error={error} onRetry={reload} />
          {data && !faqs.length && <Empty icon={Search} title="No answers found">Try other words, or ask the assistant.</Empty>}
          <div className="flex flex-col gap-6">
            {groups.map(([cat, list]) => (
              <section key={cat}>
                <h2 className="mb-2 font-display text-lg font-bold text-ink">{CATS[cat]}</h2>
                <div className="flex flex-col gap-2">
                  {list.map((f) => {
                    const isOpen = open === f.code;
                    const bn = lang === 'bn' && f.questionBn;
                    return (
                      <Card key={f.code} className="overflow-hidden">
                        <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : f.code)} className="flex w-full items-center gap-3 px-5 py-4 text-left">
                          <span className={cx('flex-1 font-semibold text-ink', bn && 'font-bn')}>{bn ? f.questionBn : f.question}</span>
                          <ChevronDown className={cx('size-5 text-ink-soft transition', isOpen && 'rotate-180')} />
                        </button>
                        {isOpen && <p className={cx('animate-pop border-t border-line px-5 py-4 text-ink-soft', bn && 'font-bn')}>{bn && f.answerBn ? f.answerBn : f.answer}</p>}
                      </Card>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
