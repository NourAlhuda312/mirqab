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
export function PublicWorkspace({selection,page,onNavigate,onContext,onAsk,refreshKey=0,client=apiClient}:{selection:DatasetSelection;page:string;onNavigate:(page:string)=>void;onContext?:(context:ChatContext)=>void;onAsk?:()=>void;refreshKey?:number;client?:ApiClient}){
 const {t}=useLocale();const catalog='data' in selection.state?selection.state.data.datasets:[];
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
 const pins=[...(showSimulation?initial:[]),...(showPending?pending:[]),...(showReviewed?approved:[])].filter(row=>(!filter||row.category===filter)&&(!street||(row.street||'')===street)&&(!areaBounds||inBounds(row.point,areaBounds)));
 const chosen=pins.find(pin=>pin.id===selectedId);
 const visibleApproved=pins.filter(pin=>pin.state==='approved');
 const tourPins=tourIds.map(id=>visibleApproved.find(pin=>pin.id===id)).filter((pin):pin is ReportPin=>!!pin);
 const visibleTourKey=JSON.stringify(tourPins.map(pin=>pin.id));
 useEffect(()=>{if(tourPins.length!==tourIds.length)setTourIds(tourPins.map(pin=>pin.id));},[visibleTourKey,tourIds.length]);
 function toggleTour(pin:ReportPin){if(pin.state!=='approved')return;setTourIds(old=>old.includes(pin.id)?old.filter(id=>id!==pin.id):old.length<8?[...old,pin.id]:old);}

 const streets=[...new Set([...initial,...pending,...approved].map(pin=>pin.street).filter((value):value is string=>!!value))].sort();
 const currentContext:ChatContext|undefined=valid&&simulation&&area?{dataset_version:simulation.version,aoi_id:area.aoi_id,include_historical:false,map_context:{include_simulation:showSimulation,include_pending:showPending,include_reviewed:showReviewed,...(chosen?{report_id:chosen.id}:{}),...(filter?{category:filter as NonNullable<ChatContext['map_context']>['category']}:{}),...(street?{street}:{}),...(areaBounds?{bounds:[areaBounds[0][1],areaBounds[0][0],areaBounds[1][1],areaBounds[1][0]]}: {})}}:undefined;
 const contextKey=JSON.stringify(currentContext);
 useEffect(()=>{if(currentContext)onContext?.(currentContext);},[contextKey,onContext]);
 useEffect(()=>{if(selectedId&&!chosen)setSelectedId(undefined);},[selectedId,chosen]);
 const publicPage=['Map View','Dashboard','Add observation','Issues'].includes(page);
 if(!publicPage)return null;
 return <div className="space-y-4" aria-label={t('Community workspace')}>
  {page==='Add observation'?<>
   {valid&&field?<SimpleReport bounds={bounds!} dataset={field} streets={data?.map.street_names??[]} client={client} onCancel={()=>onNavigate('Map View')} onSaved={pin=>{setConfirmed(old=>[...old,pin]);setFocus(pin.point);setShowPending(true);setFilter('');setStreet('');setAreaBounds(undefined);setSelectedId(pin.id);setNotice(true);setRefresh(value=>value+1);onNavigate('Map View');}}/>:<div className="rounded-2xl bg-white p-6"><p>{t('Reporting is unavailable right now. Try again shortly.')}</p><RequestFeedback state={request.state}/></div>}
  </>:<>
   <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dfd4b8] bg-[#fbf4e2] p-4 text-sm"><p>{t('Demo view: real OSM map with simulated maintenance observations. New reports stay pending review.')}</p><button className="min-h-11 rounded-xl bg-forest px-5 font-bold text-white" disabled={!valid||!field} onClick={()=>onNavigate('Add observation')}>＋ {t('Report a problem')}</button></div>
   {notice&&<div role="status" className="flex items-center justify-between gap-3 rounded-xl bg-[#e8f0e7] p-4 text-sm font-semibold text-forest"><p>{t('Report saved. It is now on the map as pending review.')}</p><button aria-label={t('Dismiss message')} className="min-h-11 px-3" onClick={()=>setNotice(false)}>×</button></div>}
   {page==='Dashboard'&&<div className="grid grid-cols-2 gap-3"><div className="rounded-xl border border-line bg-white p-4"><p className="text-sm text-muted">{t('Simulated observations')}</p><strong className="text-3xl text-forest">{initial.length}</strong></div><div className="rounded-xl border border-line bg-white p-4"><p className="text-sm text-muted">{t('Pending review')}</p><strong className="text-3xl text-forest">{pending.length}</strong></div></div>}
   <div className="flex flex-wrap items-center gap-4 rounded-xl border border-line bg-white p-3 text-sm text-forest"><label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={showSimulation} onChange={event=>setShowSimulation(event.target.checked)}/>{t('Simulated observations')}</label><label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={showPending} onChange={event=>setShowPending(event.target.checked)}/>{t('New reports · pending review')}</label><label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={showReviewed} onChange={event=>setShowReviewed(event.target.checked)}/>{t('Approved reports')}</label><select aria-label={t('Filter problem type')} className="min-h-11 rounded-xl border border-line px-3" value={filter} onChange={event=>setFilter(event.target.value)}><option value="">{t('All problem types')}</option>{['Pothole','Cracking','Uneven paving','Obstruction','Surface wear','Other'].map(value=><option key={value} value={value}>{t(value)}</option>)}</select><select aria-label={t('Filter street')} className="min-h-11 max-w-full rounded-xl border border-line px-3" value={street} onChange={event=>{setStreet(event.target.value);setSelectedId(undefined);}}><option value="">{t('All streets')}</option>{streets.map(value=><option key={value} value={value}>{value}</option>)}</select><span role="status">{pins.length} {t('matching reports')}</span><button className="min-h-11 rounded-xl border border-line px-3" onClick={()=>{setFilter('');setStreet('');setAreaBounds(undefined);setSelectedId(undefined);}}>{t('Clear filters and selection')}</button><button className="ms-auto min-h-11 rounded-xl border border-line px-3" onClick={()=>setRefresh(value=>value+1)}>{t('Refresh reports')}</button></div>
   {valid&&<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-[#e8f0e7] p-4 text-sm text-forest"><div><strong>{t(chosen?'Selected report':'Ask about this map')}</strong>{chosen&&<p>{t(chosen.category)} · {t(chosen.state==='approved'?'Approved report':chosen.pending?'Pending review':'Simulation')}{chosen.street?` · ${chosen.street}`:''}</p>}<p className="mt-1 text-xs">{t(areaBounds?'Selected map area':'Click a report, or zoom to an area and use the map area button.')}</p></div><button className="min-h-11 rounded-xl bg-forest px-5 font-bold text-white" onClick={onAsk}>{t(chosen?'Ask Mirqab about this report':'Ask Mirqab about these results')}</button></div>}
   {valid&&<MaintenanceTour selected={tourPins} availableCount={approved.length} routing={data?.routing} onRemove={id=>setTourIds(old=>old.filter(value=>value!==id))} onClear={()=>setTourIds([])} onResult={setTourResult} client={client}/>}
   {!valid&&<div className="rounded-2xl border border-line bg-white p-6"><p>{t('Opening the project map…')}</p><RequestFeedback state={selection.state}/><RequestFeedback state={request.state}/>{selection.state.status==='idle'||selection.state.status==='loading'?null:<button className="mt-3 min-h-11 rounded-xl border border-line px-4" onClick={()=>void selection.load()}>{t('Try again')}</button>}</div>}
   {valid&&<Suspense fallback={<p role="status">{t('Opening map…')}</p>}><ReportMap bounds={bounds!} pins={pins} focus={focus} selectedId={chosen?.id} onSelect={pin=>setSelectedId(pin.id)} areaBounds={areaBounds} tour={tourResult} tourIds={tourPins.map(pin=>pin.id)} onToggleTour={toggleTour} onArea={box=>{setAreaBounds(box);setSelectedId(undefined);}}/></Suspense>}
   <p className="text-xs text-muted">{t('Green pins: approved reports. Dashed pins: pending review. Terracotta pins: simulation.')}</p>
   {page==='Issues'&&<div className="grid gap-3 sm:grid-cols-2">{pins.map(pin=><button key={pin.id} className="rounded-xl border border-line bg-white p-4 text-start text-forest" onClick={()=>{setFocus(pin.point);setSelectedId(pin.id);onNavigate('Map View');}}><strong>{t(pin.category)}</strong><p className="mt-1 text-sm text-muted">{t(pin.state==='approved'?'Approved report':pin.pending?'Pending review':'Simulation')}</p>{pin.street&&<p>{pin.street}</p>}</button>)}</div>}
  </>}
 </div>;
}
