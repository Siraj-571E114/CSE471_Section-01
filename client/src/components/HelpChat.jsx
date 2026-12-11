// Bangla/English help assistant (Module 3, Member-2). It answers only from the FAQ that managers keep
// and from the member's own account (balance, instalments, loan limit, applications). When it cannot
// answer, it says so and points to the complaint form, where a manager replies.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, Languages, MessageCircleQuestion, SendHorizontal, Sparkles, X } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { cx } from './ui';

const HELLO = {
  en: 'Hello! Ask me about loans, savings, instalments or your account. I answer from Kisti’s help pages and your own records.',
  bn: 'আসসালামু আলাইকুম! ঋণ, সঞ্চয়, কিস্তি বা আপনার হিসাব নিয়ে প্রশ্ন করুন। আমি কিস্তির সাহায্য পাতা ও আপনার নিজের তথ্য থেকে উত্তর দিই।'
};

export default function HelpChat({ className, onClose, autoFocus = false }) {
  const { user } = useAuth();
  const isMember = user && user.role === 'member';
  const [lang, setLang] = useState('en');
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [suggestions, setSuggestions] = useState({ en: [], bn: [] });
  const end = useRef(null);
  const input = useRef(null);

  useEffect(() => { api('/assistant/suggestions').then((r) => setSuggestions(r.data)).catch(() => {}); }, []);
  useEffect(() => { if (end.current) end.current.scrollIntoView({ block: 'end', behavior: 'smooth' }); }, [messages, busy]);
  useEffect(() => { if (autoFocus && input.current) input.current.focus(); }, [autoFocus]);

  const ask = async (q) => {
    const question = String(q || text).trim();
    if (!question || busy) return;
    setText('');
    const history = messages.slice(-6).map((m) => ({ role: m.role, text: m.text }));
    setMessages((m) => [...m, { role: 'user', text: question }]);
    setBusy(true);
    try {
      const r = await api('/assistant/ask', { method: 'POST', body: { question, history } });
      setLang(r.data.language || lang);
      setMessages((m) => [...m, { role: 'assistant', text: r.data.answer, ...r.data }]);
    } catch (e) {
      setMessages((m) => [...m, { role: 'assistant', text: e.message, error: true }]);
    } finally { setBusy(false); }
  };

  const chips = (suggestions[lang] || []).slice(0, 4);
  return (
    <div className={cx('flex min-h-0 flex-col', className)}>
      <div className="flex items-center gap-3 border-b border-line px-4 py-3">
        <span className="grid size-10 place-items-center rounded-2xl bg-brand-gradient text-white shadow-lg shadow-brand/30"><Bot className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <div className="font-display font-bold text-ink">Kisti help <span className="font-bn font-medium text-ink-soft">· সাহায্য</span></div>
          <div className="text-xs text-ink-soft">Answers from the FAQ{isMember ? ' and your account' : ''}</div>
        </div>
        <button type="button" onClick={() => setLang(lang === 'en' ? 'bn' : 'en')} className="inline-flex h-8 items-center gap-1 rounded-full border border-line px-2.5 text-xs font-bold text-ink-soft hover:text-violet-deep" aria-label="Switch language"><Languages className="size-3.5" />{lang === 'en' ? 'বাংলা' : 'English'}</button>
        {onClose && <button type="button" onClick={onClose} aria-label="Close help" className="rounded-full p-1.5 text-ink-soft hover:bg-sunk hover:text-ink"><X className="size-5" /></button>}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4" aria-live="polite">
        <Bubble role="assistant" text={HELLO[lang]} bn={lang === 'bn'} />
        {messages.map((m, i) => (
          <div key={i}>
            <Bubble role={m.role} text={m.text} error={m.error} bn={/[ঀ-৿]/.test(m.text)} />
            {m.role === 'assistant' && !m.error && (
              <div className="mb-3 ml-1 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-soft">
                {m.ai && <span className="inline-flex items-center gap-1"><Sparkles className="size-3" />Gemini</span>}
                {m.sources && m.sources.length > 0 && <span>From: {m.sources.map((s) => s.code).join(', ')}</span>}
                {m.source === 'account' && <span>From your account</span>}
              </div>
            )}
            {m.suggestComplaint && (
              <div className="mb-3 ml-1">
                {isMember
                  ? <Link to="/me/complaints/new" className="inline-flex items-center gap-1.5 rounded-full bg-orange-soft px-3 py-1.5 text-xs font-bold text-orange hover:brightness-95"><MessageCircleQuestion className="size-3.5" />{m.language === 'bn' ? 'অভিযোগ ফর্মে লিখুন' : 'Ask your branch (complaint form)'}</Link>
                  : <Link to="/login" className="inline-flex items-center gap-1.5 rounded-full bg-orange-soft px-3 py-1.5 text-xs font-bold text-orange">Log in to ask your branch</Link>}
              </div>
            )}
            {m.related && m.related.length > 0 && i === messages.length - 1 && (
              <div className="mb-3 flex flex-wrap gap-1.5">{m.related.slice(0, 3).map((q) => <Chip key={q} onClick={() => ask(q)}>{q}</Chip>)}</div>
            )}
          </div>
        ))}
        {busy && <div className="mb-3 flex gap-1 px-2 py-3" aria-label="Thinking"><Dot d={0} /><Dot d={150} /><Dot d={300} /></div>}
        {!messages.length && chips.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{chips.map((q) => <Chip key={q} onClick={() => ask(q)}>{q}</Chip>)}</div>}
        <div ref={end} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); ask(); }} className="flex items-center gap-2 border-t border-line p-3">
        <input ref={input} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder={lang === 'bn' ? 'প্রশ্ন লিখুন…' : 'Type your question…'} aria-label="Your question"
          className="h-11 min-w-0 flex-1 rounded-full border border-line bg-paper px-4 text-sm text-ink outline-none focus:border-violet focus:ring-2 focus:ring-violet/25" />
        <button type="submit" disabled={!text.trim() || busy} aria-label="Send" className="btn-gradient grid size-11 shrink-0 place-items-center rounded-full text-white disabled:opacity-45"><SendHorizontal className="size-5" /></button>
      </form>
    </div>
  );
}

function Bubble({ role, text, error, bn }) {
  const mine = role === 'user';
  return (
    <div className={cx('mb-1.5 flex', mine ? 'justify-end' : 'justify-start')}>
      <div className={cx('max-w-[85%] whitespace-pre-line rounded-3xl px-4 py-2.5 text-sm leading-relaxed', bn && 'font-bn', mine ? 'rounded-br-md bg-brand-gradient text-white shadow-md shadow-brand/25' : error ? 'rounded-bl-md bg-bad-soft text-bad' : 'rounded-bl-md bg-sunk text-ink')}>{text}</div>
    </div>
  );
}
const Chip = ({ children, onClick }) => (
  <button type="button" onClick={onClick} className={cx('rounded-full border border-violet/30 bg-violet-soft/60 px-3 py-1.5 text-left text-xs font-semibold text-violet-deep transition hover:border-brand/50', /[ঀ-৿]/.test(children) && 'font-bn')}>{children}</button>
);
const Dot = ({ d }) => <span className="size-2 animate-bounce rounded-full bg-violet" style={{ animationDelay: d + 'ms' }} />;

// Floating help button (members and visitors), bottom right of every page.
export function HelpWidget() {
  const [open, setOpen] = useState(false);
  return (
    <div className="no-print fixed bottom-4 right-4 z-40">
      {open && (
        <div className="animate-pop mb-3 flex h-[min(560px,75vh)] w-[min(92vw,380px)] flex-col overflow-hidden rounded-[1.75rem] border border-line bg-card shadow-2xl shadow-violet/30">
          <HelpChat className="h-full" onClose={() => setOpen(false)} autoFocus />
        </div>
      )}
      {!open && (
        <button type="button" onClick={() => setOpen(true)} aria-label="Open help" className="btn-gradient ml-auto flex h-14 items-center gap-2 rounded-full px-5 font-semibold text-white shadow-xl shadow-brand/40">
          <Bot className="size-6" /> <span className="hidden sm:inline">Help</span><span className="font-bn text-sm">· সাহায্য</span>
        </button>
      )}
    </div>
  );
}
