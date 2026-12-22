import {useEffect,useRef,useState} from 'react';
import {Brand,useLocale} from './i18n';
import {apiClient} from './api/client';
import type {ApiSchemas} from './api/client';
import {useDatasetSelection} from './features/datasets/useDatasetSelection';
import {DataSelectionPanel} from './features/datasets/DataSelectionPanel';
import {LiveWorkspace} from './features/workspace/LiveWorkspace';
import {ObservationJourney} from './features/observations/ObservationJourney';
import {PublicWorkspace} from './features/reporting/PublicWorkspace';
import {ReportReview} from './features/reviews/ReportReview';
import {Mascot} from './components/Mascot';
import {ChatAssistant,type ChatContext} from './components/ChatAssistant';
import {Insights,Inbox,type Report} from './Insights';
import './console.css';

const pages=[
 ['Map View','الخريطة','M3 5l6-3 6 3 6-3v17l-6 3-6-3-6 3z M9 2v17m6-14v17'],
 ['Issues','الملاحظات','M6 4h12v17H6z M9 3h6v3H9z M9 11h6m-6 5h4'],
 ['Add observation','أضف بلاغًا','M5 12h14M12 5v14'],
 ['Dashboard','لوحة المتابعة','M4 20V10h4v10zM10 20V4h4v16zM16 20v-7h4v7z'],
 ['Report review','مراجعة البلاغات','M5 4h14v16H5z M8 12l3 3 5-6'],
 ['Analytics','التحليلات','M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5'],
 ['Maintenance Plans','خطط الصيانة','M7 5h10a3.5 3.5 0 010 7H7a3.5 3.5 0 000 7h10M7 5a2 2 0 11-4 0 2 2 0 014 0M21 19a2 2 0 11-4 0 2 2 0 014 0'],
 ['Reports','التقارير','M5 2h9l5 5v15H5z M14 2v5h5M9 12h6m-6 4h6'],
 ['Settings','إدارة المشروع','M3 6h9m4 0h5M3 18h3m4 0h11M16 6a2 2 0 11-4 0 2 2 0 014 0M10 18a2 2 0 11-4 0 2 2 0 014 0'],
 ['Notifications','الإشعارات','M4 17h16l-2-4V9a6 6 0 00-12 0v4zM10 20q2 3 4 0']
];
function icon(path:string){return <svg width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d={path}/></svg>}
export type Guide={id:string;question:string;answer:string;located?:boolean;report?:string}
function theme(){try{return localStorage.getItem('mirqab.ui')!=='light'}catch{return true}}
export default function Console(){
 const {language,setLanguage}=useLocale(), ar=language==='ar', l=(a:string,b:string)=>ar?a:b;
 const selection=useDatasetSelection(undefined,true);
 const [page,setPage]=useState('Map View'),[night,setNight]=useState(theme),[menu,setMenu]=useState(''),[officer,setOfficer]=useState(false);
 const [token,setToken]=useState(''),[entry,setEntry]=useState(''),[problem,setProblem]=useState(false);
 const [feed,setFeed]=useState<ApiSchemas['ReviewQueueResult']>(),[target,setTarget]=useState('');
 const [toast,setToast]=useState<Report>(),[read,setRead]=useState<string[]>([]),[revision,bump]=useState(0);
 const [spot,setSpot]=useState<{id:string;scope:string;score:number}>();
 const [chat,setChat]=useState(false),[context,setContext]=useState<ChatContext>(),[guide,setGuide]=useState<Guide>();
 const [refreshMap,setRefreshMap]=useState(0);
 const [tool,setTool]=useState('Dashboard');
 const prev=useRef<Set<string>|null>(null);
 const rows=feed?.reports??[],pending=rows.filter(r=>r.state==='pending_review'),fresh=pending.filter(r=>!read.includes(r.observation_id));
 const demoStops=['A','B','C'].map(letter=>rows.find(r=>r.state==='approved'&&r.source_locator?.startsWith('Synthetic tour demo v1; stop '+letter+';'))?.observation_id??'');
 const access=officer&&!!feed;
 const title=(p:string[])=>ar?p[1]:({'Add observation':'Report a problem',Settings:'Project administration'} as Record<string,string>)[p[0]]??p[0];
 function go(next:string){setSpot(undefined);setPage(next);setTarget('');setMenu('');setGuide(undefined);setChat(false);document.querySelector('.mq-main')?.scrollTo(0,0)}
 function reset(admin:boolean){setOfficer(admin);setEntry('');setToken('');setFeed(undefined);setProblem(false);setToast(undefined);setRead([]);prev.current=null;go('Map View')}
 function review(r:Report){go('Report review');setTarget(r.observation_id);setRead(old=>[...old,r.observation_id]);setToast(undefined)}
 function ask(){setChat(true);setMenu('')}
 useEffect(()=>{try{localStorage.setItem('mirqab.ui',night?'night':'light')}catch{}},[night]);
 useEffect(()=>{function outside(e:Event){if(!(e.target as Element)?.closest('[data-menu]'))setMenu('')}
 function esc(e:KeyboardEvent){if(e.key==='Escape'){setMenu('');setChat(false)}}
 document.addEventListener('pointerdown',outside);document.addEventListener('keydown',esc);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',esc)}},[]);
 useEffect(()=>{
  if(!token)return;
  const controller=new AbortController();let timer:number;
  async function poll(){
   try{
    const data=await apiClient.request('list_report_reviews',{state:'all',limit:100},{reviewerToken:token,signal:controller.signal,cache:'no-store'});
    if(controller.signal.aborted)return;
    const newRow=data.reports.find(r=>r.state==='pending_review'&&prev.current&&!prev.current.has(r.observation_id));
    prev.current=new Set(data.reports.map(r=>r.observation_id));
    if(newRow){setToast(newRow);if(prev.current&&data.reports.length)setRefreshMap(v=>v+1)}
    setFeed(data);setProblem(false);
   }catch{if(!controller.signal.aborted){setProblem(true);setFeed(undefined);setToken('');setToast(undefined);setChat(false);return}}
   if(!controller.signal.aborted)timer=window.setTimeout(poll,20000);
  }
  void poll();return()=>{controller.abort();clearTimeout(timer)};
 },[token,revision]);
 useEffect(()=>{if(toast){const id=setTimeout(()=>setToast(undefined),8500);return()=>clearTimeout(id)}},[toast]);
 const toggle=(name:string)=>setMenu(menu===name?'':name);
 const inbox=(compact:boolean)=><Inbox rows={pending} read={read} open={review} compact={compact} mark={()=>setRead(pending.map(r=>r.observation_id))}/>;
 return <div className="mq" data-ui={night?'night':'light'} data-chat={chat} dir={ar?'rtl':'ltr'}>
 <aside className="mq-nav" data-menu="" data-open={menu==='nav'}>
  <button className="mq-brand" onClick={()=>go('Map View')}><Brand/></button>
  <nav>{pages.slice(0,access?9:3).map(p=><button key={p[0]} aria-current={page===p[0]?'page':undefined} onClick={()=>go(p[0])}>{icon(p[2])}{title(p)}{p[0]==='Report review'&&pending.length>0&&<small>{pending.length}</small>}</button>)}</nav>
  <button className="mq-launch" onClick={ask}><Mascot size={44}/>{l('اسأل مرقاب','Ask Mirqab')}</button>
 </aside>
 <div className="mq-body">
 <header className="mq-header">
 <button className="mq-mobile" data-menu="" aria-label={l('القائمة','Menu')} onClick={()=>toggle('nav')}>☰</button>
 <b className="mq-label">{title(pages.find(p=>p[0]===page)!)}</b>
 <button className="mq-mobile" onClick={ask} aria-label={l('مرقاب','Mirqab')}><Mascot size={33}/></button>
 <div className="mq-spacer"/>
 <button className="mq-mode" role="switch" aria-checked={night} aria-label={l('الوضع الليلي','Dark mode')} onClick={()=>setNight(!night)}><span>☀</span><span>☾</span></button>
 <button className="mq-btn" onClick={()=>setLanguage(ar?'en':'ar')}>{ar?'EN':'عربي'}</button>
 {access&&<div className="mq-pop" data-menu=""><button className="mq-btn" aria-label={l('الإشعارات','Notifications')} aria-expanded={menu==='bell'} onClick={()=>toggle('bell')}>{icon(pages[9][2])}{fresh.length>0&&<small>{fresh.length}</small>}</button>
 {menu==='bell'&&<div className="mq-list mq-bell">{inbox(true)}<button className="mq-primary" onClick={()=>go('Notifications')}>{l('كل الإشعارات','View notifications')}</button></div>}</div>}
 <div className="mq-pop" data-menu=""><button className="mq-btn" aria-expanded={menu==='role'} onClick={()=>toggle('role')}>{officer?l('مسؤول البلدية','Municipality'):l('مواطن','Citizen')} ⌄</button>
 {menu==='role'&&<div className="mq-list">{[false,true].map(a=><button key={String(a)} onClick={()=>a===officer?setMenu(''):reset(a)}>{a?l('مسؤول البلدية','Municipality'):l('مواطن','Citizen')} {a===officer?'✓':''}</button>)}{access&&<button onClick={()=>reset(true)}>{l('قفل الجلسة','Lock session')}</button>}</div>}</div>
 </header>
 <main className="mq-main" key={officer?'office':'public'}>
 {officer&&!access?<form className="mq-card mq-login" onSubmit={e=>{e.preventDefault();setProblem(false);setToken(entry.trim());setEntry('')}}>
 <Mascot pose={problem?'09':'06'} size={100}/><h1>{l('دخول مسؤول البلدية','Municipal sign-in')}</h1><p>{l('مفتاح المراجعة يُستخدم خلال الجلسة فقط.','Your review key stays in memory for this session.')}</p>
 <label>{l('مفتاح المراجعة','Reviewer access key')}<input autoComplete="off" type="password" value={entry} onChange={e=>setEntry(e.target.value)}/></label>
 {problem&&<p role="alert">{l('تعذّر الدخول. تحقّق من المفتاح واتصال الخادم.','Check the key and server connection.')}</p>}
 <button className="mq-primary" disabled={!!token||!entry.trim()}>{l('دخول','Sign in')}</button></form>:<>
 {feed?.has_more&&<p className="mq-note">{l('الإحصاءات والتنبيهات لآخر 100 بلاغ فقط.','Statistics and alerts cover only the latest 100 reports.')}</p>}
 <PublicWorkspace spotlight={spot} demoStops={demoStops} selection={selection} officer={access} page={page} onNavigate={go} onAsk={ask} onContext={setContext} refreshKey={revision+refreshMap} onReceived={()=>bump(x=>x+1)}/>
 {access&&<>
 {page==='Report review'&&<ReportReview active externalToken={token} target={target} onLock={()=>reset(true)} onSwitch={()=>{setGuide(undefined);setChat(false)}} onGuide={g=>{setGuide(g);ask()}} onReviewed={()=>{setGuide(undefined);setChat(false);bump(x=>x+1)}}/>}
 {['Dashboard','Analytics','Reports'].includes(page)&&<Insights page={page} rows={rows} open={review} go={go}/>}
 {page==='Notifications'&&inbox(false)}
 {page==='Settings'&&<div className="space-y-4"><h1>{l('مصادر البيانات وأدوات التحليل','Data sources & analysis')}</h1>
 <DataSelectionPanel selection={selection}/>
 <div className="mq-flex">{['Dashboard','Issues','Analytics','Reports','Record'].map((v,i)=><button key={v} className="mq-btn" aria-pressed={tool===v} onClick={()=>setTool(v)}>{l(['الطبقات','البحث المكاني','التحليل','التصدير','إدخال متقدم'][i],['Layers','Spatial search','Analysis','Export','Advanced entry'][i])}</button>)}</div>
 {tool==='Record'?<ObservationJourney dataset={selection.selected} selectionScope={selection.scope} active onChooseData={()=>setTool('Dashboard')}/>:selection.analysisReady&&selection.workspace&&selection.mapSelection&&<LiveWorkspace page={tool} key={selection.scope} selection={selection} onChooseData={()=>setTool('Dashboard')}/>}</div>}
 </>}
 </>}
 </main>
 </div>
 {(!officer||access)&&<ChatAssistant onSpot={page==='Map View'?setSpot:undefined} key={access?'reviewer':'citizen'} dock={access?'office:'+feed!.reviewer_name:'citizen'} guide={guide} open={chat} onClose={()=>setChat(false)} context={page==='Settings'?selection.chatContext:guide?.report&&context?{...context,map_context:{include_simulation:false,include_pending:true,include_reviewed:true,report_id:guide.report}}:context} selectionScope={page==='Settings'?selection.scope:page}/>}
 {toast&&access&&<button className="mq-toast" role="status" onClick={()=>review(toast)}><Mascot pose={toast.latitude===null?'05':'08'} size={64}/>{l('وصلك بلاغ جديد. افتح للمراجعة','New report. Open review')}</button>}
 </div>
}
