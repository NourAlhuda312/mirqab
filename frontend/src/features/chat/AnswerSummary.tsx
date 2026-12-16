import type {OperationOutput} from '../../api/client';
import {useLocale} from '../../i18n';
type Result=OperationOutput<'query_chat'>;
export function AnswerSummary({result,onAsk,showQuestions,disabled}:{result:Result;onAsk:(question:string)=>void;showQuestions:boolean;disabled:boolean}){
 const {t}=useLocale();const card=result.data.presentation;if(!card)return null;
 return <div className="min-w-0 space-y-3">
  <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${card.status_kind==='pending'?'bg-[#fbf4e2] text-[#695329]':card.status_kind==='simulation'?'bg-[#f7eae4] text-[#803922]':'bg-[#e8f0e7] text-forest'}`}>{card.status_label}</span>
  <p dir="auto" className="text-base font-semibold leading-7 text-forest">{card.summary}</p>
  {!!card.metrics.length&&<dl className={`grid gap-2 ${card.metrics.length===3?'grid-cols-3':'grid-cols-2'}`}>{card.metrics.map(metric=><div key={metric.label} className="min-w-0 rounded-xl bg-[#eef3ec] p-3"><dt className="text-[10px] leading-5 text-muted">{metric.label}</dt><dd dir="auto" className="break-words text-xl font-bold text-forest">{metric.value}</dd></div>)}</dl>}
  {!!card.factors.length&&<section aria-label={t('What contributes to the score?')} className="rounded-xl border border-line p-3"><h3 className="mb-3 text-xs font-bold">{t('What contributes to the score?')}</h3><div className="grid gap-3">{card.factors.map(factor=><div key={factor.label}><div className="flex flex-wrap items-center justify-between gap-2 text-xs"><strong>{factor.label}</strong><bdi>{factor.contribution.toFixed(1)} {t('points')}</bdi></div><meter aria-label={factor.label} min={0} max={100} value={factor.contribution} className="my-1 h-3 w-full accent-[#456d53]"/><p className="text-[10px] leading-5 text-muted"><bdi>{factor.value.toFixed(2)} × {(factor.weight*100).toFixed(0)}%</bdi> · {t('Weighted contribution')}</p></div>)}</div></section>}
  <p dir="auto" className="rounded-lg border-s-4 border-[#c6a866] bg-[#fbf4e2] px-3 py-2 text-[11px] leading-6 text-[#695329]">{card.caveat}</p>
  {showQuestions&&!!card.suggested_questions.length&&<section aria-label={t('Explore the answer')}><h3 className="mb-2 text-xs font-bold text-forest">{t('Explore the answer')}</h3><div className="flex flex-wrap gap-2">{card.suggested_questions.map(question=><button key={question} disabled={disabled} type="button" onClick={()=>onAsk(question)} className="min-h-11 rounded-xl border border-[#ccd8ce] bg-cream px-3 py-2 text-start text-xs font-semibold text-forest hover:bg-[#e8f0e7] disabled:opacity-40">{question}<span aria-hidden="true" className="ms-2">↗</span></button>)}</div></section>}
 </div>;
}
