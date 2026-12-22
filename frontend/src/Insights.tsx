import {useState} from 'react';
import type {ApiSchemas} from './api/client';
import {useLocale} from './i18n';
import {Mascot} from './components/Mascot';

export type Report=ApiSchemas['ReviewRecord'];
export function score(r:Report){
 const a=r.review;
 if(r.state!=='approved'||a?.condition==null||a.exposure==null||a.accessibility==null)return null;
 return Math.round((50*a.condition+25*a.exposure+25*a.accessibility)*10)/10;
}
export function Inbox({rows,open,read,mark,compact}:{rows:Report[];open:(r:Report)=>void;read:string[];mark:()=>void;compact:boolean}){
 const {language,t}=useLocale(),l=(a:string,b:string)=>language==='ar'?a:b;
 return <section className={compact?'mq-inbox':'mq-inbox mq-card'}>
 <div className="mq-flex"><b>{l('تنتظر المراجعة','Awaiting review')} · {rows.length}</b><button className="mq-btn" disabled={!rows.length} onClick={mark}>{l('قراءة الكل','Mark all read')}</button></div>
 {!rows.length&&<div className="mq-flex"><Mascot pose="07"/>{l('ما في بلاغات معلّقة','No pending reports')}</div>}
 {rows.slice(0,compact?3:rows.length).map(r=><button key={r.observation_id} onClick={()=>open(r)}>
 <Mascot pose={r.latitude===null?'05':'10'}/><div><b>{t(r.category)}</b> · {r.latitude===null?l('بحاجة لتحديد الموقع','Location needed'):r.street||t('Unnamed street')}
 <p>{new Date(r.submitted_at).toLocaleString(language)} {r.source_locator==='Presentation test only'&&t('Test report · simulated conditions')}</p></div>
 {!read.includes(r.observation_id)&&<i/>}</button>)}</section>
}
function csv(rows:Report[]){
 const table=[['ID','Type','Street','State','Submitted','Score / 100','Source'],...rows.map(r=>[r.observation_id,r.category,r.street,r.state,r.submitted_at,score(r),r.source_locator])];
 const content=table.map(row=>row.map(value=>{
 const s=String(value??'');return '"'+(/^\s*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"'
 }).join(',')).join('\r\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF'+content],{type:'text/csv;charset=utf-8'}));a.download='mirqab-reviews.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
export function Insights({page,rows,open,go}:{page:string;rows:Report[];open:(r:Report)=>void;go:(p:string)=>void}){
 const {language,t}=useLocale(),l=(a:string,b:string)=>language==='ar'?a:b;
 const [demo,setDemo]=useState(false),[type,setType]=useState(''),[state,setState]=useState('');
 const isDemo=(r:Report)=>r.source_locator==='Presentation test only'||/test|simulation|synthetic/i.test(r.source_locator??'');
 const all=rows.filter(r=>isDemo(r)===demo);
 const states=['pending_review','approved','rejected'],labels=['Pending review','Approved report','Rejected report'];
 const counts=states.map(s=>all.filter(r=>r.state===s).length),n=Math.max(1,all.length);
 const groups=[...new Set(all.map(r=>r.category))].map(category=>({category,count:all.filter(r=>r.category===category).length})).sort((a,b)=>b.count-a.count);
 const results=all.filter(r=>(!type||r.category===type)&&(!state||r.state===state)).sort((a,b)=>(score(b)??-1)-(score(a)??-1));
 const dash=page==='Dashboard';
 return <div className="space-y-4">
 <div className="mq-flex"><h1>{t(page)}</h1><div className="mq-spacer"/>{[false,true].map(d=><button className="mq-btn" key={String(d)} aria-pressed={d===demo} onClick={()=>{setDemo(d);setType('');setState('')}}>{d?l('اختبارات العرض','Demo tests'):l('البلاغات','Submissions')}</button>)}</div>
 <div className="mq-stats">{labels.map((v,i)=><button key={v} className="mq-card" aria-pressed={state===states[i]} onClick={()=>setState(state===states[i]?'':states[i])}>{t(v)}<b>{counts[i]}</b></button>)}</div>
 {page!=='Reports'&&<div className="mq-grid">
 <div className="mq-card"><b>{l('حالة البلاغات','Review status')}</b>
 <div className="mq-ring" style={{background:all.length?'conic-gradient(var(--warm) '+counts[0]/n*360+'deg,var(--teal) 0 '+(counts[0]+counts[1])/n*360+'deg,var(--color-edge) 0)':'var(--color-line)'}}><strong>{all.length}</strong></div>
 <p className="mq-note">{demo?l('اختبارات فقط. لا تمثل مسحًا ميدانيًا.','Tests only. No field survey.'):l('تشمل البلاغات التي تنتظر تحديد الموقع.','Includes reports awaiting a location.')}</p></div>
 <div className="mq-card"><b>{l('توزيع المشاكل','Issue mix')}</b>{groups.map(g=><button key={g.category} className="mq-bar" aria-pressed={type===g.category} onClick={()=>setType(type===g.category?'':g.category)}>{t(g.category)}<span>{g.count}</span><i style={{width:g.count/n*100+'%'}}/></button>)}
 {!all.length&&<p className="mq-note">{l('لا توجد بيانات في المجموعة.','No records in this group.')}</p>}</div></div>}
 {page==='Analytics'&&<section className="mq-card"><b>{l('كيف بنرتّب الزيارات؟','What sets the order?')}</b><p>{l('حاجة الصيانة 50%، التعرّض للاستخدام 25%، أثر الوصول 25%. العوامل من المراجع، وفقط المعتمد إله درجة.','Condition need 50%, exposure 25%, access impact 25%. Only approved reports are scored, using reviewer inputs.')}</p></section>}
 <section className="mq-card"><div className="mq-flex"><b>{l('النتائج','Results')} · {results.length}</b>
 {(type||state)&&<button className="mq-btn" onClick={()=>{setState('');setType('')}}>{l('مسح الفلاتر','Clear filters')}</button>}<div className="mq-spacer"/>
 {dash?<button className="mq-primary" onClick={()=>go('Report review')}>{t('Report review')}</button>:<><button className="mq-btn" onClick={()=>window.print()}>{l('طباعة','Print')}</button><button className="mq-btn" disabled={!results.length} onClick={()=>csv(results)}>CSV ↓</button></>}
 </div>
 {results.slice(0,dash?4:results.length).map(r=><button className="mq-row" key={r.observation_id} onClick={()=>open(r)}><strong>{t(r.category)}</strong><span>{r.street||r.landmark||'—'}</span><span>{t(labels[states.indexOf(r.state)])}</span>
 <bdi>{score(r)===null?'—':score(r)+'/100'}</bdi>
 {page==='Analytics'&&score(r)!==null&&<small dir="ltr">{[50*r.review!.condition!,25*r.review!.exposure!,25*r.review!.accessibility!].map(v=>+v.toFixed(2)).join(' + ')}</small>}</button>)}</section></div>
}
