import {AnswerSummary} from '../features/chat/AnswerSummary';
import { ChatEvidence } from '../features/chat/ChatEvidence';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocale } from '../i18n';
import { apiClient, ApiError } from '../api/client';
import type { ApiClient, OperationInput, OperationOutput } from '../api/client';
import type { RequestState } from '../api/requestState';
import { useApiRequest } from '../hooks/useApiRequest';
import { RequestFeedback } from './RequestFeedback';

type ChatResult = OperationOutput<'query_chat'>;
export type ChatContext = Omit<OperationInput<'query_chat'>, 'question' | 'language'>;
type Message = { id: number; role: 'user' | 'assistant'; text: string; state?: RequestState<ChatResult>; result?: ChatResult };
const suggestions = ['What data is available for the project?', 'What needs field verification?', 'How do we distinguish historical and current data?'];

export function ChatAssistant({ open, onClose, context, selectionScope, client = apiClient }: { open: boolean; onClose: () => void; context?: ChatContext; selectionScope?: string; client?: ApiClient }) {
  const { t, language } = useLocale();
  const scope = JSON.stringify([selectionScope, context]);
  const mapContext=context?.map_context;
  const suggestionsForScope=mapContext?(mapContext.report_id?['What is the status of this report?', 'Why does this report have this priority?', 'What needs checking before approval?']:['What has the highest priority in this area?', 'How many reports are pending review?', 'How is priority calculated?']):suggestions;
  const request = useApiRequest<ChatResult>(scope);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const serial = useRef(0);
  const lock = useRef<number | null>(null);
  const messageId = useRef(0);
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const busy = request.state.status === 'loading';
  const { reset, cancel, run } = request;

  useLayoutEffect(() => {
    serial.current++; lock.current = null; setMessages([]);
  }, [scope]);
  useEffect(() => {
    if (!open) { dialog.current?.close(); reset(); return; }
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.current?.showModal(); input.current?.focus();
    return () => {
      serial.current++; lock.current = null; reset();
      dialog.current?.close(); document.body.style.overflow = previousOverflow; previousFocus?.focus();
    };
  }, [open, reset]);
  useEffect(() => {
    const last=messages.at(-1);
    const target=last?.result?dialog.current?.querySelector(`[data-message-id="${last.id}"]`):end.current;
    target?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: last?.result?'start':'nearest' });
  }, [messages, busy]);

  function append(message: Omit<Message, 'id'>) {
    const entry = { ...message, id: ++messageId.current };
    setMessages(current => [...current, entry]);
  }

  function cancelPending() {
    if (lock.current === null) return;
    serial.current++; lock.current = null; cancel();
    append({ role: 'assistant', text: '', state: { status: 'cancelled' } });
  }
  function close() { cancelPending(); onClose(); }

  async function send(value = draft) {
    const question = value.trim();
    if (!question || question.length > 2000 || lock.current !== null) return;
    const token = ++serial.current; lock.current = token;
    setDraft('');
    append({ role: 'user', text: question });
    try {
      const result = await run(async signal => {
        if (!context || !context.dataset_version.trim() || !context.aoi_id.trim() || context.dataset_version.trim() === 'unconfigured' || context.aoi_id.trim() === 'unconfigured') throw new ApiError('SELECTION_REQUIRED');
        const response = await client.request('query_chat', { ...context, question, language, previous_questions:messages.filter(message=>message.role==='user').slice(-4).map(message=>message.text.slice(0,500)) as NonNullable<OperationInput<'query_chat'>['previous_questions']> }, { signal });
        if (response.provenance.dataset_version !== context.dataset_version) throw new ApiError('INVALID_RESPONSE', { requestId: response.request_id });
        return response;
      });
      if (!result || serial.current !== token) return;
      const data = 'data' in result ? result.data : undefined;
      append({ role: 'assistant', text: data?.data.answer ?? '', state: result, result: data });
    } finally { if (lock.current === token) lock.current = null; }
  }

  return <dialog ref={dialog} aria-labelledby="assistant-title" onCancel={event => { event.preventDefault(); close(); }} onClick={event => { if (event.target === event.currentTarget) close(); }}
    className="mirqab-chat fixed m-0 flex-col overflow-hidden rounded-2xl border border-line bg-cream p-0 text-charcoal shadow-2xl backdrop:bg-[#172c24]/30">
    <header className="flex items-center justify-between gap-3 border-b border-line bg-forest px-5 py-4 text-white"><div><h2 id="assistant-title" className="font-bold">{t('Mirqab Assistant')}</h2><p className="mt-1 text-xs text-[#d5e4d8]">{t('Questions, evidence & spatial context')}</p></div><button type="button" aria-label={t('Close assistant')} onClick={close} className="grid size-10 shrink-0 place-items-center rounded-lg hover:bg-white/10">✕</button></header>
    {mapContext&&<div className="border-b border-line bg-[#e8f0e7] px-5 py-3 text-xs leading-6 text-forest"><strong>{t(mapContext.report_id?'Selected map report':'Current map filters')}</strong>{mapContext.street&&<p>{t('Street')}: {mapContext.street}</p>}{mapContext.category&&<p>{t('Problem type')}: {t(mapContext.category)}</p>}{mapContext.bounds&&<p>{t('Selected map area')}</p>}<p>{t('Answers use this map selection. Change or clear it on the map.')}</p></div>}
    <div role="log" aria-live="polite" aria-label={t('Assistant messages')} className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
      {!messages.length && <div className="py-5"><span aria-hidden="true" className="mb-4 inline-grid size-12 place-items-center rounded-2xl bg-[#e5eee5] text-2xl text-forest">✦</span><h3 className="text-xl font-bold text-forest">{t('How can I help?')}</h3><p className="mt-2 text-sm leading-7 text-muted">{t('Ask about the selected report or the current map filters. You can choose a question or write your own.')}</p><div className="mt-5 grid gap-2">{suggestionsForScope.map(text => <button key={text} type="button" disabled={busy} onClick={() => { setDraft(t(text)); input.current?.focus(); }} className="rounded-xl border border-line bg-white px-3 py-3 text-start text-sm text-forest hover:border-[#8ca594]">{t(text)}</button>)}</div><p className="mt-5 text-xs leading-6 text-muted">{t('Pending reports are not approved repairs. Simulated priorities are labelled and explained.')}</p></div>}
      {messages.map(message => <article key={message.id} data-message-id={message.id} className={`mb-3 w-fit min-w-0 max-w-[94%] rounded-2xl px-4 py-3 text-sm leading-7 ${message.role === 'user' ? 'ms-auto bg-forest text-white' : 'me-auto border border-line bg-white'}`}><p className="mb-1 text-xs font-bold opacity-75">{t(message.role === 'user' ? 'You' : 'Mirqab')}</p>{message.state && <RequestFeedback state={message.state}/>}{message.result?.data.answer_mode&&<p className="mb-2 text-[11px] font-semibold text-muted">{t({local:'Grounded local explanation',groq:'Groq-assisted grounded explanation',local_fallback:'Local explanation · Groq unavailable'}[message.result.data.answer_mode])}</p>}{message.result?.data.presentation?<><AnswerSummary result={message.result} onAsk={question=>void send(question)} disabled={busy} showQuestions={message.id===messages.at(-1)?.id}/><details className="mt-3 border-t border-line pt-1"><summary className="min-h-11 cursor-pointer py-2 text-xs font-semibold">{t('Full explanation')}</summary><p dir="auto" className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{message.text}</p></details></>:<p dir="auto" className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{message.text || (message.result ? t('No answer text was returned.') : '')}</p>}{message.result && <ChatEvidence result={message.result}/>}</article>)}
      {busy && <div className="my-3 flex items-center justify-between gap-2 text-sm text-muted"><RequestFeedback state={request.state}/><button type="button" onClick={cancelPending} className="min-h-11 rounded-lg border border-line px-3 text-xs font-semibold text-forest">{t('Cancel request')}</button></div>}<div ref={end}/>
    </div>
    <form className="border-t border-line bg-white p-4" onSubmit={event => { event.preventDefault(); void send(); }}><label htmlFor="assistant-question" className="sr-only">{t('Your question')}</label><div className="flex items-end gap-2 rounded-xl border border-[#ccd8ce] bg-cream p-2 focus-within:ring-2 focus-within:ring-[#7b9784]"><textarea ref={input} id="assistant-question" dir="auto" rows={2} maxLength={2000} value={draft} disabled={busy} onChange={event => setDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(); } }} placeholder={t('Ask Mirqab…')} className="max-h-32 min-h-14 min-w-0 flex-1 resize-none bg-transparent px-2 py-1 text-sm outline-none"/><button type="submit" disabled={!draft.trim() || busy} aria-label={t('Send question')} className="grid size-11 shrink-0 place-items-center rounded-xl bg-forest text-xl text-white disabled:cursor-not-allowed disabled:opacity-40">↑</button></div><p className="mt-2 text-[11px] leading-5 text-muted">{t('Enter to send · Shift + Enter for a new line')}</p></form>
  </dialog>;
}
