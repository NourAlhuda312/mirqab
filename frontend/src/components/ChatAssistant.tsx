import { useEffect, useRef, useState } from 'react';
import { useLocale } from '../i18n';

type Citation = { source_title: string; locator: string; source_url: string | null };
type Message = { id: number; role: 'user' | 'assistant'; text: string; citations?: Citation[]; state?: 'error' | 'answer' };
const suggestions = ['What data is available for the project?', 'What needs field verification?', 'How do we distinguish historical and current data?'];
const errors = {
  unavailable: 'The assistant service is not implemented yet. The interface is ready to connect; an analytical answer is not available.',
  failed: 'The request could not be completed. Check the service and try again.',
  invalid: 'The service returned an incomplete response. No verified answer is available.',
  timeout: 'The request timed out. Check the service and try again.',
  network: 'Could not connect to the server. Start the API and try again.',
};

export function ChatAssistant({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, language } = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const abort = useRef<AbortController | null>(null);
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) { dialog.current?.close(); return; }
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.current?.showModal();
    input.current?.focus();
    return () => { dialog.current?.close(); document.body.style.overflow = previousOverflow; previousFocus?.focus(); };
  }, [open]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'nearest' }); }, [messages, busy]);
  useEffect(() => () => abort.current?.abort(), []);

  async function send(value = draft) {
    const question = value.trim();
    if (!question || question.length > 2000 || busy) return;
    setDraft(''); setBusy(true);
    setMessages(current => [...current, { id: Date.now(), role: 'user', text: question }]);
    const controller = new AbortController(); abort.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 30000);
    try {
      const base = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/$/, '');
      const response = await fetch(base + '/v1/chat/query', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
        body: JSON.stringify({ question, dataset_version: 'unconfigured', aoi_id: 'unconfigured', language, include_historical: false }) });
      if (!response.ok) throw new Error(response.status === 501 ? errors.unavailable : errors.failed);
      const result = await response.json();
      if (typeof result?.data?.answer !== 'string') throw new Error(errors.invalid);
      const citations: Citation[] = Array.isArray(result.citations) ? result.citations.filter((c: Citation) => c && typeof c.source_title === 'string' && typeof c.locator === 'string') : [];
      setMessages(current => [...current, { id: Date.now() + 1, role: 'assistant', text: result.data.answer, citations, state: 'answer' }]);
    } catch (error) {
      const text = controller.signal.aborted ? errors.timeout : error instanceof TypeError ? errors.network : error instanceof Error ? error.message : errors.failed;
      setMessages(current => [...current, { id: Date.now() + 1, role: 'assistant', text, state: 'error' }]);
    } finally { window.clearTimeout(timeout); abort.current = null; setBusy(false); }
  }

  return <dialog ref={dialog} aria-labelledby="assistant-title" onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === event.currentTarget) onClose(); }}
    className="mirqab-chat fixed m-0 flex-col overflow-hidden rounded-2xl border border-line bg-cream p-0 text-charcoal shadow-2xl backdrop:bg-[#172c24]/30">
    <header className="flex items-center justify-between gap-3 border-b border-line bg-forest px-5 py-4 text-white"><div><h2 id="assistant-title" className="font-bold">{t('Mirqab Assistant')}</h2><p className="mt-1 text-xs text-[#d5e4d8]">{t('Questions, evidence & spatial context')}</p></div><button type="button" aria-label={t('Close assistant')} onClick={onClose} className="grid size-10 shrink-0 place-items-center rounded-lg hover:bg-white/10">✕</button></header>
    <div role="log" aria-live="polite" aria-label={t('Assistant messages')} className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
      {!messages.length && <div className="py-5"><span aria-hidden="true" className="mb-4 inline-grid size-12 place-items-center rounded-2xl bg-[#e5eee5] text-2xl text-forest">✦</span><h3 className="text-xl font-bold text-forest">{t('How can I help?')}</h3><p className="mt-2 text-sm leading-7 text-muted">{t('Ask about the data, its sources and the study area. Design samples are not real issue reports.')}</p><div className="mt-5 grid gap-2">{suggestions.map(text => <button key={text} type="button" disabled={busy} onClick={() => { setDraft(t(text)); input.current?.focus(); }} className="rounded-xl border border-line bg-white px-3 py-3 text-start text-sm text-forest hover:border-[#8ca594]">{t(text)}</button>)}</div><p className="mt-5 text-xs leading-6 text-muted">{t('The answer service is under development. Sources will appear alongside answers once it is connected.')}</p></div>}
      {messages.map(message => <article key={message.id} className={`mb-3 w-fit max-w-[94%] rounded-2xl px-4 py-3 text-sm leading-7 ${message.role === 'user' ? 'ms-auto bg-forest text-white' : 'me-auto border border-line bg-white'}`}><p className="mb-1 text-xs font-bold opacity-75">{t(message.role === 'user' ? 'You' : 'Mirqab')}</p><p dir="auto" className="whitespace-pre-wrap break-words">{message.state === 'error' ? t(message.text) : message.text}</p>{message.citations?.length ? <div className="mt-3 border-t border-line pt-2"><p className="text-xs font-bold">{t('Sources')}</p>{message.citations.map((citation, index) => <p key={index} dir="auto" className="mt-1 text-xs">{citation.source_url && /^https?:\/\//i.test(citation.source_url) ? <a href={citation.source_url} target="_blank" rel="noreferrer" className="underline">{citation.source_title}</a> : citation.source_title} · {citation.locator}</p>)}</div> : null}</article>)}
      {busy && <p role="status" className="my-3 text-sm text-muted">{t('Checking the service…')}</p>}<div ref={end}/>
    </div>
    <form className="border-t border-line bg-white p-4" onSubmit={event => { event.preventDefault(); void send(); }}><label htmlFor="assistant-question" className="sr-only">{t('Your question')}</label><div className="flex items-end gap-2 rounded-xl border border-[#ccd8ce] bg-cream p-2 focus-within:ring-2 focus-within:ring-[#7b9784]"><textarea ref={input} id="assistant-question" dir="auto" rows={2} maxLength={2000} value={draft} disabled={busy} onChange={event => setDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(); } }} placeholder={t('Ask Mirqab…')} className="max-h-32 min-h-14 min-w-0 flex-1 resize-none bg-transparent px-2 py-1 text-sm outline-none"/><button type="submit" disabled={!draft.trim() || busy} aria-label={t('Send question')} className="grid size-11 shrink-0 place-items-center rounded-xl bg-forest text-xl text-white disabled:cursor-not-allowed disabled:opacity-40">↑</button></div><p className="mt-2 text-[11px] leading-5 text-muted">{t('Enter to send · Shift + Enter for a new line')}</p></form>
  </dialog>;
}
