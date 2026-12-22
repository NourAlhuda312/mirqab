import {Mascot} from './Mascot';
import type {Guide} from '../Console';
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

export function ChatAssistant({ onSpot,dock,guide,open, onClose, context, selectionScope, client = apiClient }: { onSpot?:(spot?:{id:string;scope:string;score:number})=>void;dock?:string;guide?:Guide;open: boolean; onClose: () => void; context?: ChatContext; selectionScope?: string; client?: ApiClient }) {
  const { t, language } = useLocale();
  const l=(a:string,b:string)=>language==='ar'?a:b;
  const scope = JSON.stringify([selectionScope, context,guide?.report]);
  type Thread={id:string;scope:string;at:number;lines:Pick<Message,'id'|'text'|'role'>[]};
  const storage='mirqab.history.v1.'+dock;
  function read():Thread[]{try{const data=JSON.parse(localStorage.getItem(storage)||'[]');return Array.isArray(data)?data.filter(v=>v&&Array.isArray(v.lines)):[]}catch{return []}}
  const [threads,setThreads]=useState<Thread[]>(()=>dock?read():[]);
  const [keep,setKeep]=useState(()=>{try{return !!dock&&localStorage.getItem(storage+'.opt')==='yes'}catch{return false}});
  const [history,setHistory]=useState(false);
  const [archive,setArchive]=useState<Thread>();
  const [thread,setThread]=useState(()=>crypto.randomUUID() as string);
  const lastGuide=useRef('');
  const recent=[...new Set(threads.filter(item=>item.scope===scope).flatMap(item=>item.lines.filter(m=>m.role==='user').map(m=>m.text)))].slice(0,3);
  function retain(value:boolean){
    setKeep(value);try{if(value)localStorage.setItem(storage+'.opt','yes');else{localStorage.removeItem(storage+'.opt');localStorage.removeItem(storage)}}catch{setKeep(false)}
  }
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
    serial.current++; lock.current = null; setMessages([]);setThread(crypto.randomUUID());setArchive(undefined);setDraft('');setHistory(false);
  }, [scope]);
  useEffect(()=>{
    if(!guide||lastGuide.current===guide.id||!open)return;
    lastGuide.current=guide.id;setHistory(false);setArchive(undefined);setDraft('');
    setMessages([{id:++messageId.current,role:'user',text:guide.question},{id:++messageId.current,role:'assistant',text:guide.answer}]);
  },[guide,open]);
  useEffect(()=>{
    if(!dock||archive||messages.at(-1)?.role!=='assistant'||!messages.at(-1)?.text)return;
    const row:Thread={scope,id:thread,at:Date.now(),lines:messages.slice(-16).map(({id,role,text})=>({id,role,text:text.slice(0,4000)}))};
    setThreads(old=>[row,...old.filter(r=>r.id!==thread)].slice(0,25));
  },[messages,thread,archive]);
  useEffect(()=>{if(keep)try{localStorage.setItem(storage,JSON.stringify(threads))}catch{setKeep(false)}},[keep,threads,storage]);
  function fresh(){cancelPending();setDraft('');setMessages([]);setArchive(undefined);setThread(crypto.randomUUID());setHistory(false);reset()}
  useEffect(() => {
    if(dock){
      if(!open){reset();return}
      input.current?.focus({preventScroll:true});
      return()=>{serial.current++;lock.current=null;reset()};
    }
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
      const winner=data?.data.features?.features.find(f=>f.properties.priority_rank===1&&typeof f.properties.priority_score==='number');
      onSpot?.(winner&&context?.map_context&&!context.map_context.report_id&&data?.data.presentation?.kind==='priority'
        ? {id:winner.id,scope:JSON.stringify(context),score:Number(winner.properties.priority_score)} : undefined);
      append({ role: 'assistant', text: data?.data.answer ?? '', state: result, result: data });
    } finally { if (lock.current === token) lock.current = null; }
  }

  return <dialog open={dock?open:undefined} ref={dialog} aria-labelledby="assistant-title" onCancel={event => { event.preventDefault(); close(); }} onClick={event => { if (event.target === event.currentTarget) close(); }}
    className="mirqab-chat fixed m-0 flex-col overflow-hidden rounded-2xl border border-line bg-mist p-0 text-ink shadow-2xl backdrop:bg-night/30">
    <header className="flex items-center justify-between gap-3 border-b border-line bg-night px-5 py-4 text-white">{dock&&<Mascot pose={busy?'04':guide?'06':'03'} size={48}/>}<div className="flex-1"><h2 id="assistant-title" className="font-bold">{t('Mirqab Assistant')}</h2><p className="mt-1 text-xs text-distance">{t('Questions, evidence & spatial context')}</p></div><button type="button" aria-label={t('Close assistant')} onClick={close} className="grid size-10 shrink-0 place-items-center rounded-lg hover:bg-white/10">✕</button></header>
    {dock&&<div className="mq-history"><button disabled={busy} onClick={()=>setHistory(v=>!v)}>{l('المحادثات','Chats')} · {threads.length}</button><button disabled={busy} onClick={fresh}>＋ {l('جديدة','New')}</button></div>}
    {history&&<section className="mq-archive">
      <label><input type="checkbox" checked={keep} onChange={e=>retain(e.target.checked)}/> {l('حفظ الأسئلة والأجوبة على هذا المتصفح','Save questions and answers on this browser')}</label>
      <p>{l('بدون الحفظ يبقى السجل للجلسة. أوقفه لحذف النسخة المحلية. لا تستخدمه على جهاز مشترك.','Session only by default. Turn off to erase local storage. Avoid on shared devices.')}</p>
      {threads.map(item=><div className="mq-flex" key={item.id}><button className="min-w-0 flex-1 text-start truncate" dir="auto" onClick={()=>{setArchive(item);setHistory(false)}}>{item.lines[0]?.text}<small className="block">{new Date(item.at).toLocaleString(language)}</small></button><button aria-label={l('حذف','Delete')} onClick={()=>{setThreads(old=>old.filter(r=>r.id!==item.id));if(item.id===thread||archive?.id===item.id)fresh()}}>×</button></div>)}
      <button onClick={()=>{fresh();setThreads([])}}>{l('مسح السجل','Clear history')}</button>
    </section>}
    {guide&&<p className="bg-tint text-xs py-3 px-5">{guide.located?l('إرشاد المراجعة · البلاغ المفتوح','Review guidance · current report'):l('بدون إحداثيات · ثبّت الموقع قبل الاستعلام المكاني','No point yet · verify a location before spatial queries')}</p>}
    {archive&&<div className="mq-history">{l('نسخة سابقة · قد تتغيّر الحالة','Saved copy · status may change')}<button onClick={()=>setArchive(undefined)}>{l('رجوع','Back')}</button></div>}
    {!guide&&!archive&&mapContext&&<div className="border-b border-line bg-tint px-5 py-3 text-xs leading-6 text-night"><strong>{t(mapContext.report_id?'Selected map report':'Current map filters')}</strong>{mapContext.street&&<p>{t('Street')}: {mapContext.street}</p>}{mapContext.category&&<p>{t('Problem type')}: {t(mapContext.category)}</p>}{mapContext.bounds&&<p>{t('Selected map area')}</p>}<p>{t('Answers use this map selection. Change or clear it on the map.')}</p></div>}
    <div role="log" aria-live="polite" aria-label={t('Assistant messages')} className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
      {!archive&&!messages.length && <div className="py-5"><Mascot size={90}/><h3 className="text-xl font-bold text-night">{t('How can I help?')}</h3><p className="mt-2 text-sm leading-7 text-muted">{t('Ask about the selected report or the current map filters. You can choose a question or write your own.')}</p><div className="mt-5 grid gap-2">{dock&&recent.length>0&&<><b className="text-xs">{l('من أسئلتك بنفس السياق','Asked here before')}</b>{recent.map(q=><button key={q} className="mq-btn truncate" onClick={()=>setDraft(q)}>{q}</button>)}</>}{suggestionsForScope.map(text => <button key={text} type="button" disabled={busy} onClick={() => { setDraft(t(text)); input.current?.focus(); }} className="rounded-xl border border-line bg-white px-3 py-3 text-start text-sm text-night hover:border-action">{t(text)}</button>)}</div><p className="mt-5 text-xs leading-6 text-muted">{t('Pending reports are not approved repairs. Simulated priorities are labelled and explained.')}</p></div>}
      {((archive?.lines??messages) as Message[]).map(message => <article key={message.id} data-message-id={message.id} className={`mb-3 w-fit min-w-0 max-w-[94%] rounded-2xl px-4 py-3 text-sm leading-7 ${message.role === 'user' ? 'ms-auto bg-panel text-white' : 'me-auto border border-line bg-white'}`}><p className="mb-1 text-xs font-bold opacity-75">{t(message.role === 'user' ? 'You' : 'Mirqab')}</p>{message.state?.status==="error"&&<Mascot pose="09"/>}{message.state && <RequestFeedback state={message.state}/>}{message.result?.data.answer_mode&&<p className="mb-2 text-[11px] font-semibold text-muted">{t({local:'Grounded local explanation',groq:'Groq-assisted grounded explanation',local_fallback:'Local explanation · Groq unavailable'}[message.result.data.answer_mode])}</p>}{message.result?.data.presentation?<><AnswerSummary result={message.result} onAsk={question=>void send(question)} disabled={busy} showQuestions={message.id===messages.at(-1)?.id}/><details className="mt-3 border-t border-line pt-1"><summary className="min-h-11 cursor-pointer py-2 text-xs font-semibold">{t('Full explanation')}</summary><p dir="auto" className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{message.text}</p></details></>:<p dir="auto" className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{message.text || (message.result ? t('No answer text was returned.') : '')}</p>}{message.result && <ChatEvidence result={message.result}/>}</article>)}
      {busy && <div className="my-3 flex items-center justify-between gap-2 text-sm text-muted"><Mascot pose="04" size={65}/><RequestFeedback state={request.state}/><button type="button" onClick={cancelPending} className="min-h-11 rounded-lg border border-line px-3 text-xs font-semibold text-night">{t('Cancel request')}</button></div>}<div ref={end}/>
    </div>
    {!archive&&guide?.located!==false&&<form className="border-t border-line bg-white p-4" onSubmit={event => { event.preventDefault(); void send(); }}><label htmlFor="assistant-question" className="sr-only">{t('Your question')}</label><div className="flex items-end gap-2 rounded-xl border border-edge bg-mist p-2 focus-within:ring-2 focus-within:ring-action"><textarea ref={input} id="assistant-question" dir="auto" rows={2} maxLength={2000} value={draft} disabled={busy} onChange={event => setDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(); } }} placeholder={t('Ask Mirqab…')} className="max-h-32 min-h-14 min-w-0 flex-1 resize-none bg-transparent px-2 py-1 text-sm outline-none"/><button type="submit" disabled={!draft.trim() || busy} aria-label={t('Send question')} className="grid size-11 shrink-0 place-items-center rounded-xl bg-action-ink text-xl text-white disabled:cursor-not-allowed disabled:opacity-40">↑</button></div><p className="mt-2 text-[11px] leading-5 text-muted">{t('Enter to send · Shift + Enter for a new line')}</p></form>}
  </dialog>;
}
