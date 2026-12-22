import {Mascot} from '../../components/Mascot';
import {MaintenanceTour} from './MaintenanceTour';
import { lazy,Suspense,useCallback,useEffect,useState } from 'react';
import { apiClient,ApiError } from '../../api/client';
import type { ApiClient,OperationOutput } from '../../api/client';
import { useApiRequest } from '../../hooks/useApiRequest';
import { RequestFeedback } from '../../components/RequestFeedback';
import { useLocale } from '../../i18n';
import type { ChatContext } from '../../components/ChatAssistant';
import type { DatasetSelection } from '../datasets/useDatasetSelection';
import type { VerifiedBounds } from '../map/model';
import { usableSelection } from '../map/model';
import { SimpleReport,inBounds } from './SimpleReport';
import type { Point,ReportPin } from './ReportMap';
const ReportMap=lazy(()=>import('./ReportMap'));
type Tour=OperationOutput<'plan_maintenance_tour'>;
type Workspace=OperationOutput<'describe_workspace'>;
export function PublicWorkspace({spotlight,demoStops=[],officer=false,onReceived,selection,page,onNavigate,onContext,onAsk,refreshKey=0,client=apiClient}:{spotlight?:{id:string;scope:string;score:number};demoStops?:string[];officer?:boolean;onReceived?:()=>void;selection:DatasetSelection;page:string;onNavigate:(page:string)=>void;onContext?:(context:ChatContext)=>void;onAsk?:()=>void;refreshKey?:number;client?:ApiClient}){
 const {t,language}=useLocale();const l=(a:string,b:string)=>language==='ar'?a:b;
 const [receipt,setReceipt]=useState('');
 const planning=page==='Maintenance Plans'&&officer;const catalog='data' in selection.state?selection.state.data.datasets:[];
 const simulation=catalog.find(value=>value.dataset_id==='simulation'&&value.state==='simulation');
 const osm=catalog.find(value=>value.dataset_id==='osm');
 const field=catalog.find(value=>value.dataset_id==='field-notes'&&value.source_ids.includes('FIELD-NOTES'));
 const request=useApiRequest<{map:Workspace;field?:Workspace;routing?:Workspace}>(JSON.stringify([simulation?.version,field?.version,osm?.version]));
 const {run}=request;const [refresh,setRefresh]=useState(0);
 const [tourIds,setTourIds]=useState<string[]>([]);const [tourResult,setTourResult]=useState<Tour>();
 const [confirmed,setConfirmed]=useState<ReportPin[]>([]);const [focus,setFocus]=useState<Point>();
 const [notice,setNotice]=useState(false);const [showSimulation,setShowSimulation]=useState(true);const [showPending,setShowPending]=useState(true);const [showReviewed,setShowReviewed]=useState(true);const [filter,setFilter]=useState('');const [street,setStreet]=useState('');const [areaBounds,setAreaBounds]=useState<VerifiedBounds>();const [selectedId,setSelectedId]=useState<string>();
 const load=useCallback(()=>{
  if(!simulation)return;
  void run(async signal=>{
   const [map,notes,routing]=await Promise.all([client.request('describe_workspace',{dataset_version:simulation.version},{signal,cache:'no-store'}),field?client.request('describe_workspace',{dataset_version:field.version},{signal,cache:'no-store'}):Promise.resolve(undefined),osm?client.request('describe_workspace',{dataset_version:osm.version},{signal,cache:'no-store'}):Promise.resolve(undefined)]);
   if(map.dataset_id!=='simulation'||map.dataset_version!==simulation.version||notes&&(notes.dataset_id!==field?.dataset_id||notes.dataset_version!==field.version))throw new ApiError('INVALID_RESPONSE');
   if(routing&&(routing.dataset_id!=='osm'||routing.dataset_version!==osm?.version))throw new ApiError('INVALID_RESPONSE');
   return {map,field:notes,routing};
  });
 },[simulation,field,osm,client,run]);
 useEffect(()=>{load();},[load,refresh,refreshKey]);
 const data='data' in request.state?request.state.data:undefined;const area=data?.map.areas[0];const bounds=area?.bounds as VerifiedBounds|undefined;
 const valid=!!bounds&&!!simulation&&usableSelection({context:{dataset_version:simulation.version,aoi_id:area!.aoi_id,include_historical:false},verifiedBounds:bounds});
 const initial:ReportPin[]=data?.map.observations.filter(row=>row.latitude!==null&&row.longitude!==null).map(row=>({id:row.observation_id,point:[row.latitude!,row.longitude!],category:row.category_raw||'Other',pending:false,street:row.street}))??[];
 const stored:ReportPin[]=(data?.field?.pending_reports??[]).map(row=>({id:row.observation_id,point:[row.latitude,row.longitude],category:row.category||'Other',pending:!row.review_state||row.review_state==='pending_review',state:row.review_state,testOnly:row.test_only,street:row.street,description:row.description,landmark:row.landmark}));
 const community=[...new Map([...confirmed,...stored].map(row=>[row.id,row])).values()].filter(row=>bounds&&inBounds(row.point,bounds));
 const pending=community.filter(row=>row.pending);const approved=community.filter(row=>row.state==='approved');
 const directoryMode=page==='Issues';
 const pins=(directoryMode?[...pending,...approved,...initial]:planning?approved:[...(showSimulation?initial:[]),...(showPending?pending:[]),...(showReviewed?approved:[])]).filter(row=>(!filter||row.category===filter)&&(!street||(row.street||'')===street)&&(!areaBounds||inBounds(row.point,areaBounds)));
 const chosen=pins.find(pin=>pin.id===selectedId);
 const visibleApproved=pins.filter(pin=>pin.state==='approved');
 const tourPins=tourIds.map(id=>visibleApproved.find(pin=>pin.id===id)).filter((pin):pin is ReportPin=>!!pin);
 const visibleTourKey=JSON.stringify(tourPins.map(pin=>pin.id));
 useEffect(()=>{if(tourPins.length!==tourIds.length)setTourIds(tourPins.map(pin=>pin.id));},[visibleTourKey,tourIds.length]);
 function toggleTour(pin:ReportPin){if(pin.state!=='approved')return;setTourIds(old=>old.includes(pin.id)?old.filter(id=>id!==pin.id):old.length<8?[...old,pin.id]:old);}

 const streets=[...new Set([...initial,...pending,...approved].map(pin=>pin.street).filter((value):value is string=>!!value))].sort();
 const currentContext:ChatContext|undefined=valid&&simulation&&area?{dataset_version:simulation.version,aoi_id:area.aoi_id,include_historical:false,map_context:{include_simulation:!planning&&showSimulation,include_pending:!planning&&showPending,include_reviewed:planning||showReviewed,...(chosen?{report_id:chosen.id}:{}),...(filter?{category:filter as NonNullable<ChatContext['map_context']>['category']}:{}),...(street?{street}:{}),...(areaBounds?{bounds:[areaBounds[0][1],areaBounds[0][0],areaBounds[1][1],areaBounds[1][0]]}: {})}}:undefined;
 const contextKey=JSON.stringify(currentContext);
 useEffect(()=>{if(currentContext)onContext?.(currentContext);},[contextKey,onContext]);
 useEffect(()=>{if(selectedId&&!chosen)setSelectedId(undefined);},[selectedId,chosen]);
 useEffect(()=>{if(planning){setShowReviewed(true);setFilter('');setStreet('');setAreaBounds(undefined);setSelectedId(undefined)}},[planning]);
 const publicPage=planning||['Map View','Add observation','Issues'].includes(page);
 const [directory,setDirectory]=useState('all');
 const [search,setSearch]=useState('');
 const winner=spotlight?.scope===contextKey&&page==='Map View'?pins.find(p=>p.id===spotlight.id):undefined;
 useEffect(()=>{
   if(winner){setFocus([...winner.point]);document.querySelector('.mq-map')?.scrollIntoView?.({block:'nearest'});}
 },[spotlight,winner?.id]);
 const groups=[['all',l('الكل','All')],['pending',t('Pending review')],['approved',t('Approved report')],['sim',t('Simulation')]];
 const groupOf=(pin:ReportPin)=>pin.pending?'pending':pin.state==='approved'?'approved':'sim';
 const matches=pins.filter(pin=>[pin.id,t(pin.category),pin.street,pin.description,pin.landmark].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
 const listed=matches.filter(pin=>directory==='all'||groupOf(pin)===directory);
 if(!publicPage)return null;
 return <div className="space-y-4" aria-label={t('Community workspace')}>
  {page==='Add observation'?<>
   {valid&&field?<SimpleReport bounds={bounds!} dataset={field} streets={data?.map.street_names??[]} client={client} onCancel={()=>onNavigate('Map View')} onTextSaved={id=>{setNotice(false);setReceipt(id);onReceived?.();onNavigate('Map View')}} onSaved={pin=>{setReceipt('');onReceived?.();setConfirmed(old=>[...old,pin]);setFocus(pin.point);setShowPending(true);setFocus(pin.point);setFilter('');setStreet('');setAreaBounds(undefined);setSelectedId(pin.id);setNotice(true);setRefresh(value=>value+1);onNavigate('Map View');}}/>:<div className="rounded-2xl bg-white p-6"><p>{t('Reporting is unavailable right now. Try again shortly.')}</p><RequestFeedback state={request.state}/></div>}
  </>:<>
   <div className="mq-flex">
    <h1>{planning?t('Maintenance Plans'):page==='Issues'?l('سجل الملاحظات','Report directory'):l('خريطة البلاغات','Report map')}</h1>
    <span className="mq-tag">{l('نابلس · رفيديا','Nablus · Rafidia')}</span><div className="mq-spacer"/>
    <button className="mq-primary" disabled={!valid||!field} onClick={()=>onNavigate('Add observation')}>＋ {t('Report a problem')}</button>
   </div>
   {receipt&&<div role="status" className="mq-card mq-flex"><Mascot pose="10"/><div>{l('وصل وصفك للمراجعة. ما رح تظهر نقطة قبل تأكيد الموقع.','Sent for location review. No pin until the location is confirmed.')}<small className="block">{receipt}</small></div><button onClick={()=>setReceipt('')}>×</button></div>}
   {notice&&<div role="status" className="flex items-center justify-between gap-3 rounded-xl bg-tint p-4 text-sm font-semibold text-night"><Mascot pose="07"/><p>{t('Report saved. It is now on the map as pending review.')}</p><button aria-label={t('Dismiss message')} className="min-h-11 px-3" onClick={()=>setNotice(false)}>×</button></div>}
   {!valid&&<div className="rounded-2xl border border-line bg-white p-6"><Mascot pose={request.state.status==="error"?"09":"04"} size={85}/><p>{t('Opening the project map…')}</p><RequestFeedback state={selection.state}/><RequestFeedback state={request.state}/>{selection.state.status==='idle'||selection.state.status==='loading'?null:<button className="mt-3 min-h-11 rounded-xl border border-line px-4" onClick={()=>void selection.load()}>{t('Try again')}</button>}</div>}
   {valid&&<>
   <div className="mq-filters">{!planning&&page!=='Issues'&&<><label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={showSimulation} onChange={event=>setShowSimulation(event.target.checked)}/>{t('Simulated observations')}</label><label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={showPending} onChange={event=>setShowPending(event.target.checked)}/>{t('New reports · pending review')}</label><label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={showReviewed} onChange={event=>setShowReviewed(event.target.checked)}/>{t('Approved reports')}</label></>}<select aria-label={t('Filter problem type')} className="min-h-11 rounded-xl border border-line px-3" value={filter} onChange={event=>setFilter(event.target.value)}><option value="">{t('All problem types')}</option>{['Pothole','Cracking','Uneven paving','Obstruction','Surface wear','Other'].map(value=><option key={value} value={value}>{t(value)}</option>)}</select><select aria-label={t('Filter street')} className="min-h-11 max-w-full rounded-xl border border-line px-3" value={street} onChange={event=>{setStreet(event.target.value);setSelectedId(undefined);}}><option value="">{t('All streets')}</option>{streets.map(value=><option key={value} value={value}>{value}</option>)}</select><span role="status">{pins.length} {t('matching reports')}</span><button className="min-h-11 rounded-xl border border-line px-3" onClick={()=>{setDirectory('all');setSearch('');setFilter('');setStreet('');setFocus(undefined);setShowSimulation(true);setShowPending(true);setShowReviewed(true);setAreaBounds(undefined);setSelectedId(undefined);}}>{t('Clear filters and selection')}</button><button aria-label={t("Refresh reports")} className="ms-auto min-h-11 rounded-xl border border-line px-3" onClick={()=>setRefresh(value=>value+1)}><span aria-label={t('Refresh reports')} title={t('Refresh reports')}>↻</span></button></div>
   {planning&&demoStops.length===3&&demoStops.every(id=>approved.some(p=>p.id===id&&p.testOnly))&&<div className="mq-flex"><button className="mq-btn" onClick={()=>{setFilter('');setStreet('');setSelectedId(undefined);setAreaBounds(undefined);setTourIds(demoStops)}}><Mascot pose="11" size={33}/>{l('اختيار محطات العرض A وB وC','Select demo stops A, B and C')}</button><span className="mq-note">{l('ثلاثة بلاغات معتمدة للاختبار فقط','Three reports approved for testing only')}</span></div>}
   {page!=='Issues'&&<div className={planning?'mq-planning':'mq-map'}>   {valid&&page!=='Issues'&&<Suspense fallback={<p role="status">{t('Opening map…')}</p>}><ReportMap bounds={bounds!} pins={pins} focus={focus} selectedId={chosen?.id??winner?.id} onSelect={pin=>setSelectedId(pin.id)} areaBounds={areaBounds} compact tour={planning?tourResult:undefined} tourIds={planning?tourPins.map(pin=>pin.id):[]} onToggleTour={officer?toggleTour:undefined} onArea={box=>{setAreaBounds(box);setSelectedId(undefined);}}/></Suspense>}
    <section className="mq-strip mq-flex">
     <div className="min-w-0 flex-1">{winner&&<div className="mq-winner" role="status"><b>{l('الأولوية ضمن التحديد','First in this selection')} · {t(winner.category)} · {winner.street}</b><bdi>{spotlight?.score}/100</bdi><small>{winner.testOnly||winner.state!=='approved'?l('للعرض فقط','Simulation only'):t('Approved report')}</small></div>}<strong>{chosen?t(chosen.category):l('اسأل عن المنطقة','Ask about the area')}</strong>
      {chosen&&<> · {chosen.testOnly&&(chosen.state==='approved'?l('معتمد للاختبار','Approved for testing'):t('Pending review'))} {t(chosen.testOnly?'Test report · simulated conditions':chosen.state==='approved'?'Approved report':chosen.pending?'Pending review':'Simulation')}<p dir="auto">{[chosen.street,chosen.landmark,chosen.description].filter(Boolean).join(' · ')}</p></>}
      {!chosen&&<p>{t(areaBounds?'Selected map area':'Click a report, or zoom to an area and use the map area button.')}</p>}
     </div>
     <button className="mq-btn" onClick={onAsk}><Mascot size={32}/>{t(chosen?'Ask Mirqab about this report':'Ask Mirqab about these results')}</button>
     {chosen?.state==='approved'&&officer&&<button className="mq-btn" disabled={!tourIds.includes(chosen.id)&&tourPins.length>=8} onClick={()=>toggleTour(chosen)}>{t(tourIds.includes(chosen.id)?'Remove from tour':'Add to maintenance tour')}</button>}
     {officer&&!planning&&tourIds.length>0&&<button className="mq-primary" onClick={()=>onNavigate('Maintenance Plans')}>{t('Maintenance Plans')} ({tourIds.length})</button>}
     {chosen&&<button className="mq-btn" aria-label={l("إلغاء الاختيار","Deselect report")} onClick={()=>setSelectedId(undefined)}>×</button>}
    </section>
   </div>}
   {planning&&<MaintenanceTour selected={tourPins} availableCount={approved.length} routing={data?.routing} onRemove={id=>setTourIds(old=>old.filter(value=>value!==id))} onClear={()=>setTourIds([])} onResult={setTourResult} client={client}/>}
   {page==='Issues'&&<>
    <div className="mq-flex mq-pills">{groups.map(([key,title])=><button key={key} aria-pressed={directory===key} onClick={()=>setDirectory(key)}>{title} <b>{key==='all'?matches.length:matches.filter(p=>groupOf(p)===key).length}</b></button>)}
    <input value={search} type="search" aria-label={l('بحث في الملاحظات','Search reports')} placeholder={l('ابحث بالوصف أو الشارع…','Search street or description…')} onChange={e=>setSearch(e.target.value)}/></div>
    {!listed.length&&<p role="status">{l('ما في ملاحظات مطابقة. جرّب تغيير الفلاتر.','No matches. Try changing filters.')}</p>}
    <div className="mq-cards">{listed.map(pin=><article className="mq-record" data-state={groupOf(pin)} key={pin.id}>
    <div className="mq-flex"><span className="mq-category" aria-hidden>{['◉','ϟ','▥','⊘','◌','•'][['Pothole','Cracking','Uneven paving','Obstruction','Surface wear','Other'].indexOf(pin.category)]||'•'}</span>
    <h2>{t(pin.category)}</h2><small className="mq-badge">{groups.find(([key])=>key===groupOf(pin))?.[1]}</small></div>
    <strong dir="auto">{pin.street||pin.landmark||t('Unnamed street')}</strong>
    <p dir="auto" className="line-clamp-3">{pin.description}</p>
    {(pin.testOnly||groupOf(pin)==='sim')&&<small>{t('Test report · simulated conditions')}</small>}
    <button className="mq-btn" onClick={()=>{setFocus(pin.point);setShowReviewed(true);setShowPending(true);setShowSimulation(true);setSelectedId(pin.id);onNavigate('Map View');}}>⌖ {l('شاهد الموقع','View on map')}</button>
    </article>)}</div></>}
   {!pins.length&&<p className="mq-note">{l('ما في بلاغات مطابقة على الخريطة.','No matching reports on the map.')}</p>}
   <p className="mq-note">{l('خريطة من OpenStreetMap · البيانات التمثيلية للاختبار فقط. المعتمد خضع لمراجعة إدارية.','OpenStreetMap · Simulations are for testing. Approval means administrative review.')}</p>
   </>}
  </>}
 </div>;
}
