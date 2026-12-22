import {safeSourceUrl} from '../chat/model';
import {useEffect,useState} from 'react';
import {apiClient} from '../../api/client';
import type {ApiClient,OperationInput,OperationOutput} from '../../api/client';
import {useApiRequest} from '../../hooks/useApiRequest';
import {RequestFeedback} from '../../components/RequestFeedback';
import {useLocale} from '../../i18n';
import type {ReportPin} from './ReportMap';
type Result=OperationOutput<'plan_maintenance_tour'>;
type Workspace=OperationOutput<'describe_workspace'>;
const control='min-h-11 rounded-xl border border-line bg-white px-3 text-sm';
export function MaintenanceTour({selected,availableCount,routing,onRemove,onClear,onResult,client=apiClient}:{selected:ReportPin[];availableCount:number;routing?:Workspace;onRemove:(id:string)=>void;onClear:()=>void;onResult:(result:Result|undefined)=>void;client?:ApiClient}){
 const {t}=useLocale();const [objective,setObjective]=useState<'priority'|'distance'>('priority');const [mode,setMode]=useState<'pedestrian'|'vehicle'>('pedestrian');const [start,setStart]=useState('');const [closed,setClosed]=useState(false);
 const network=routing?.networks.find(n=>n.network_version.startsWith('osm-maintenance-v1-'));
 const selectedStart=selected.some(s=>s.id===start)?start:selected[0]?.id??'';
 const mixedSelection=selected.some(stop=>stop.testOnly)&&selected.some(stop=>!stop.testOnly);
 const scope=JSON.stringify([routing?.dataset_version,network?.network_version,selected.map(stop=>[stop.id,!!stop.testOnly]),selectedStart,objective,mode,closed]);
 const request=useApiRequest<Result>(scope);const result='data' in request.state?request.state.data:undefined;
 useEffect(()=>onResult(result),[result,onResult]);
 const busy=request.state.status==='loading';
 async function plan(){
  if(!routing||!network||!routing.areas[0]||selected.length<2||selected.length>8||mixedSelection)return;
  await request.run(signal=>client.request('plan_maintenance_tour',{dataset_version:routing.dataset_version,aoi_id:routing.areas[0].aoi_id,network_version:network.network_version,
   observation_ids:selected.map(s=>s.id) as NonNullable<OperationInput<'plan_maintenance_tour'>['observation_ids']>,start_observation_id:selectedStart,objective,mode,return_to_start:closed},{signal,cache:'no-store'}));
 }
 return <section aria-label={t('Maintenance tour')} className="space-y-4 rounded-2xl border border-line bg-white p-4 text-night sm:p-5">
  <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold tracking-wide text-muted">{t('FROM REPORTS TO ACTION')}</p><h2 className="mt-1 text-lg font-bold">{t('Plan a maintenance tour')}</h2></div><span className="rounded-full bg-tint px-4 py-2 text-sm font-bold">{selected.length}/8 {t('stops selected')}</span></div>
  <p className="text-sm leading-7 text-muted">{t('Click an approved report with a check mark on the map, then add it to the tour. Choose two to eight reports and a starting report.')}</p>
  {availableCount<2&&<p className="rounded-xl bg-caution p-3 text-sm text-caution-ink">{t('Choose at least two approved reports from the same group: regular or test.')}</p>}
  {!network&&<p className="text-sm text-muted">{t('The OSM routing network is not ready yet.')}</p>}
  {!!selected.length&&<ol className="grid gap-2 sm:grid-cols-2">{selected.map((s,i)=><li key={s.id} className="flex min-w-0 items-center gap-3 rounded-xl bg-mist p-3"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-night text-sm font-bold text-white">{i+1}</span><div className="min-w-0 flex-1 text-sm"><strong>{t(s.category)}</strong>{s.testOnly&&<p className="text-xs font-semibold text-caution-ink">{t('Test report')}</p>}<p className="break-words text-xs text-muted">{s.street||t('Unnamed street')}</p></div><button aria-label={`${t('Remove tour stop')} ${i+1}`} className="min-h-11 px-3 text-xl" onClick={()=>onRemove(s.id)}>×</button></li>)}</ol>}
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><label className="grid gap-2 text-xs font-bold">{t('Tour objective')}<select className={control} value={objective} onChange={e=>setObjective(e.target.value as typeof objective)}><option value="priority">{t('Priority first')}</option><option value="distance">{t('Shortest network distance')}</option></select></label>
   <label className="grid gap-2 text-xs font-bold">{t('Start at')}<select className={control} value={selectedStart} disabled={!selected.length} onChange={e=>setStart(e.target.value)}>{!selected.length&&<option value="">{t('Choose approved reports')}</option>}{selected.map((s,i)=><option key={s.id} value={s.id}>{i+1} · {t(s.category)} · {s.street||t('Unnamed street')}</option>)}</select></label>
   <label className="grid gap-2 text-xs font-bold">{t('Travel mode')}<select className={control} value={mode} onChange={e=>setMode(e.target.value as typeof mode)}><option value="pedestrian">{t('Walking')}</option><option value="vehicle">{t('Vehicle')}</option></select></label>
   <label className="flex min-h-11 items-center gap-2 self-end text-sm"><input type="checkbox" checked={closed} onChange={e=>setClosed(e.target.checked)}/>{t('Return to the starting report')}</label>
  </div>
  <p className="text-xs leading-6 text-muted">{t(objective==='priority'?'After your chosen start, visits follow descending recorded priority.':'The shortest visit order is calculated exactly on this network for your selected stops and fixed start.')}</p>
  {mixedSelection&&<p role="alert" className="rounded-xl bg-caution p-3 text-sm text-caution-ink">{t('This tour mixes test and regular reports. Remove one group, or filter by the test tour street.')}</p>}
  <div className="flex flex-wrap gap-2"><button className="min-h-11 rounded-xl bg-night px-5 text-sm font-bold text-white disabled:opacity-40" disabled={busy||selected.length<2||selected.length>8||!network||mixedSelection} onClick={()=>void plan()}>{t(busy?'Planning the tour…':'Calculate maintenance tour')}</button><button className={control} disabled={!selected.length} onClick={onClear}>{t('Clear tour selection')}</button></div>
  <RequestFeedback state={request.state}/>
  {result?.status==='completed'&&<div data-route={result.data.objective} className="tour-summary space-y-3 rounded-xl p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="route-label text-sm font-bold">{t(result.data.objective==='priority'?'Priority first':'Shortest network distance')}</p><p className="text-xs font-semibold">{t('Distance on the road network')}</p><strong className="text-3xl">{result.data.total_distance_m!.toFixed(0)} <span className="text-sm">{t('metres')}</span></strong></div><span className="rounded-full bg-panel px-3 py-2 text-xs">{t(closed?'Round trip':'Open tour')}</span></div><ol className="grid gap-2 text-sm">{result.data.ordered_stops.map((s,i)=><li key={s.observation_id}><strong>{i+1} · {t(s.category)}</strong> · {s.street||t('Unnamed street')} <span className="text-xs text-bright">({(s.score*100).toFixed(1)}/100)</span></li>)}</ol><p className="text-xs leading-6">{t('The route is drawn on the map. Dashed links connect report points to nearby graph junctions; they are not verified travel paths and are excluded from the distance.')}</p></div>}
  {result?.status==='no_path'&&<div className="rounded-xl bg-caution p-4 text-sm text-caution-ink"><strong>{t('No complete tour is available for this selection.')}</strong><ul className="mt-2 grid gap-2">{result.data.excluded.map(row=><li key={row.observation_id}><span>{t(row.reason==='no_nearby_network'?'A report is too far from an available graph junction.':'The chosen mode or visit order cannot connect all stops.')}</span><button className="ms-2 min-h-11 underline" onClick={()=>onRemove(row.observation_id)}>{t('Remove this stop')}</button></li>)}</ul></div>}
  {result&&<details className="border-t border-line pt-2 text-xs"><summary className="min-h-11 cursor-pointer py-2 font-bold">{t('Route sources')}</summary><ul className="grid gap-2">{result.citations.map((source,i)=><li key={i} className="break-words">{safeSourceUrl(source.source_url)?<a href={safeSourceUrl(source.source_url)!} target="_blank" rel="noopener noreferrer" className="underline">{source.source_title}</a>:source.source_title}<bdi className="block text-[10px] text-muted">{source.source_id} · {source.locator}</bdi></li>)}</ul></details>}<p className="text-xs leading-6 text-caution-ink">{t('Planning uses an OSM-derived provisional access graph. Field closures and turn restrictions are not certified. Report approval does not verify road access.')}</p>
 </section>;
}
