import { lazy, Suspense, useEffect, useState } from 'react';
import { apiClient,ApiError } from '../../api/client';
import type { ApiClient, OperationOutput } from '../../api/client';
import { RequestFeedback } from '../../components/RequestFeedback';
import { useApiRequest } from '../../hooks/useApiRequest';
import { useLocale } from '../../i18n';
import { ServiceMapPanel } from '../map/ServiceMapPanel';
import { prepareMap } from '../map/model';
import type { DatasetSelection } from '../datasets/useDatasetSelection';

const MapPanel=lazy(()=>import('../../components/MapPanel'));
const card='rounded-2xl border border-line bg-white p-4 shadow-[0_2px_5px_#233b3106] sm:p-5';
const button='min-h-11 rounded-lg border border-line bg-white px-4 text-sm font-semibold text-forest hover:bg-[#eef2ec] disabled:opacity-40';
const input='min-h-11 min-w-0 rounded-lg border border-line bg-white px-3 text-sm';

function download(name:string,rows:unknown[][]){
  const cell=(value:unknown)=>{let text=String(value??'');if(/^[=+@-]/.test(text))text="'"+text;return '"'+text.replaceAll('"','""')+'"';};
  const text='\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));
  const anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();URL.revokeObjectURL(url);
}

export function LiveWorkspace({selection,page,onChooseData,client=apiClient}:{selection:DatasetSelection;page:string;onChooseData:()=>void;client?:ApiClient}){
  const {t}=useLocale();
  const workspace=selection.workspace!;
  const scope=selection.mapSelection!;
  const simulation=selection.selected?.state==='simulation';
  const [query,setQuery]=useState('');
  const [network,setNetwork]=useState('');const [start,setStart]=useState('');const [end,setEnd]=useState('');
  const [mode,setMode]=useState<'pedestrian'|'vehicle'>('pedestrian');
  const [cohort,setCohort]=useState<'synthetic_test_only'|'historical_2018_network'|'historical_2024_sections'|'verified_current'>(simulation?'synthetic_test_only':'historical_2024_sections');
  const [condition,setCondition]=useState(0.5);const [exposure,setExposure]=useState(0.25);
  const [radius,setRadius]=useState(100);const [anchor,setAnchor]=useState('');
  const rank=useApiRequest<OperationOutput<'rank_maintenance'>>(JSON.stringify([selection.scope,cohort,condition,exposure]));
  const route=useApiRequest<OperationOutput<'compute_route'>>(JSON.stringify([selection.scope,network,start,end,mode]));
  const nearby=useApiRequest<OperationOutput<'find_nearby_issues'>>(JSON.stringify([selection.scope,anchor,radius]));
  const selectedNetwork=workspace.networks.find(item=>item.network_version===network);
  const records=workspace.observations.filter(row=>JSON.stringify(row).toLowerCase().includes(query.toLowerCase()));
  const ranked='data' in rank.state?rank.state.data:undefined;
  const routed='data' in route.state?route.state.data:undefined;
  const neighbours='data' in nearby.state?nearby.state.data:undefined;
  useEffect(()=>{setNetwork('');setStart('');setEnd('');setAnchor('');},[selection.scope]);
  const checkVersion=<T extends {provenance:{dataset_version:string|null}}>(value:T)=>{
    if(value.provenance.dataset_version!==scope.context.dataset_version)throw new ApiError('INVALID_RESPONSE');return value;
  };
  const loadRank=()=>void rank.run(async signal=>checkVersion(await client.request('rank_maintenance',{
    dataset_version:scope.context.dataset_version,aoi_id:scope.context.aoi_id,cohort,
    weights:{condition,exposure,accessibility:Math.max(0,1-condition-exposure)},method_version:'weighted-v1',limit:100,
  },{signal,cache:'no-store'})));
  const loadRoute=()=>void route.run(async signal=>checkVersion(await client.request('compute_route',{
    dataset_version:scope.context.dataset_version,network_version:network,start_vertex_id:Number(start),end_vertex_id:Number(end),mode,cost_profile:'distance_m',
  },{signal,cache:'no-store'})));
  const loadNearby=()=>void nearby.run(async signal=>checkVersion(await client.request('find_nearby_issues',{
    ...scope.context,observation_id:anchor,radius_m:radius,
  },{signal,cache:'no-store'})));
  const warnings=(values:string[])=>values.length>0&&<ul className="mt-3 list-inside list-disc text-sm text-muted">{values.map((value,index)=><li key={index}>{t(value)}</li>)}</ul>;
  const resultsMap=(value:OperationOutput<'compute_route'>|OperationOutput<'find_nearby_issues'>)=>{
    const prepared=prepareMap(value as OperationOutput<'search_assets'>);
    return prepared.collection.features.length>0&&<Suspense fallback={<p>{t('Opening map…')}</p>}><MapPanel key={value.request_id} data={prepared} bounds={scope.verifiedBounds}/></Suspense>;
  };
  return <div className="space-y-5" aria-label={t('Connected workspace')}>
    <div role="note" className="rounded-xl border border-[#dfd4b8] bg-[#fbf4e2] p-4 text-sm leading-7 text-[#695329]">
      <strong>{t(simulation?'Simulation · no field survey':'Source-backed workspace')}</strong>
      <p>{t(simulation?'Conditions, urgency factors and access assumptions are generated for demonstration. Road geometry comes from OSM.':'Historical evidence and mapped attributes are not proof of current road conditions.')}</p>
      <p className="break-all"><bdi>{workspace.dataset_id}</bdi> · <bdi>{workspace.dataset_version}</bdi></p>
    </div>
    {page==='Dashboard'&&<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Object.entries(workspace.counts).map(([name,value])=><div key={name} className={card}><p className="text-sm text-muted">{t(({assets:'Mapped assets',observations:'Observations',pending:'Pending review',historical_assessments:'Historical assessments'} as Record<string,string>)[name])}</p><p className="mt-2 text-3xl font-bold text-forest">{value}</p></div>)}</div>}
    {['Dashboard','Map View'].includes(page)&&<ServiceMapPanel selection={scope} selectionScope={selection.scope} onChooseData={onChooseData} client={client}/>}
    {['Dashboard','Issues','Reports'].includes(page)&&<section className={card}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="font-bold text-forest">{t('Source observations')}</h2><div className="flex flex-wrap gap-2"><input className={input} aria-label={t('Search observations')} value={query} onChange={event=>setQuery(event.target.value)} placeholder={t('Search observations')}/><button className={button} onClick={()=>download('mirqab-observations.csv',[
        ['dataset_id','dataset_version','evidence_mode','observation_id','source_id','category','severity','latitude','longitude','station_raw','direction_raw'],
        ...records.map(row=>[workspace.dataset_id,workspace.dataset_version,row.verification_status,row.observation_id,row.source_id,row.category_raw,row.severity,row.latitude,row.longitude,row.source_station_raw,row.source_direction_raw]),
      ])}>{t('Download CSV')}</button></div></div>
      <div className="overflow-x-auto"><table className="w-full text-start text-sm"><thead><tr>{['Record ID','Category','Observed severity','Evidence status','Source references'].map(label=><th key={label} className="p-3 text-start">{t(label)}</th>)}</tr></thead><tbody>{records.map(row=><tr key={row.observation_id} className="border-t border-line"><td className="p-3"><bdi>{row.observation_id}</bdi></td><td className="p-3">{row.category_raw?t(row.category_raw):t('Unknown')}</td><td className="p-3">{row.severity?t({low:'Low',medium:'Medium',high:'High'}[row.severity]):t('Unknown')}</td><td className="p-3">{t(row.verification_status==='synthetic_test_only'?'Simulation · no field survey':row.latitude===null?'No approved location':'Location still needs review')}</td><td className="p-3"><bdi>{row.source_id}</bdi></td></tr>)}</tbody></table></div>
      {records.length===0&&<p className="py-6 text-sm text-muted">{t('No observations match this selection.')}</p>}
    </section>}
    {['Issues','Reports'].includes(page)&&(workspace.assessments?.length??0)>0&&<section className={card}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="font-bold text-forest">{t('Historical assessment register')}</h2>
      <button className={button} onClick={()=>download('mirqab-historical-assessments.csv',[
        ['dataset_version','assessment_id','source_id','road_raw','direction_raw','station_raw','start_m','end_m','pci','priority_index','grain','method','source_locator','date_raw'],
        ...workspace.assessments!.map(row=>[workspace.dataset_version,row.assessment_id,row.source_id,row.road_name_raw,row.source_direction_raw,row.source_station_raw,row.chainage_start_m,row.chainage_end_m,row.pci,row.priority_index,row.grain,row.method_version,row.source_locator,row.source_date_raw]),
      ])}>{t('Export historical assessments')}</button></div>
      <p className="mb-3 text-sm text-muted">{t('Historical methods are shown separately. Unknown locations stay off the map.')}</p>
      <div className="max-h-[600px] overflow-auto"><table className="w-full text-start text-sm"><thead><tr>{['Record ID','Road or place','Source direction','Chainage (m)','PCI','Assessment method','Source location'].map(label=><th key={label} className="p-3 text-start">{t(label)}</th>)}</tr></thead>
      <tbody>{workspace.assessments!.map(row=><tr key={row.assessment_id} className="border-t border-line"><td className="p-3"><bdi>{row.assessment_id}</bdi></td><td className="p-3">{row.road_name_raw||t('Unknown')}</td><td className="p-3">{row.source_direction_raw}</td><td className="whitespace-nowrap p-3" dir="ltr">{row.chainage_start_m??t('Unknown')} → {row.chainage_end_m??t('Unknown')}</td><td className="p-3">{row.pci??t('Unknown')}</td><td className="p-3"><bdi>{row.method_version}</bdi><p className="text-xs text-muted">{row.grain}</p></td><td className="p-3">{row.source_locator}</td></tr>)}</tbody></table></div>
    </section>}
    {['Analytics','Maintenance Plans'].includes(page)&&<>
      <section className={card}><h2 className="font-bold text-forest">{t('Maintenance priorities')}</h2><p className="mt-2 text-sm text-muted">{t('Adjust the weights. Missing factors exclude a record; historical methods stay separate.')}</p>
        <div className="my-4 grid gap-3 sm:grid-cols-3"><label className="grid gap-2 text-sm">{t('Evidence cohort')}<select aria-label={t('Evidence cohort')} className={input} value={cohort} onChange={event=>setCohort(event.target.value as typeof cohort)}>{(simulation?['synthetic_test_only']:selection.selected?.state==='verified_current'?['verified_current']:['historical_2018_network','historical_2024_sections']).map(value=><option key={value} value={value}>{t(value)}</option>)}</select></label>
          <label className="grid gap-2 text-sm">{t('Condition weight')} · {condition.toFixed(2)}<input type="range" min="0" max="1" step="0.05" value={condition} onChange={event=>{const next=Number(event.target.value);setCondition(next);setExposure(Math.min(exposure,1-next));}}/></label>
          <label className="grid gap-2 text-sm">{t('Exposure weight')} · {exposure.toFixed(2)}<input type="range" min="0" max={1-condition} step="0.05" value={exposure} onChange={event=>setExposure(Number(event.target.value))}/></label>
        </div><p className="mb-3 text-sm">{t('Accessibility weight')}: {Math.max(0,1-condition-exposure).toFixed(2)}</p>
        <button className={button} disabled={rank.state.status==='loading'} onClick={loadRank}>{t('Calculate priorities')}</button><RequestFeedback state={rank.state} className="mt-3 text-sm"/>
        {ranked&&<><ol className="mt-4 grid gap-2">{ranked.data.ranked_items.map(row=><li key={row.asset_id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-3"><bdi>{row.rank}. {row.asset_id}</bdi><strong>{row.score.toFixed(3)}</strong><span className="break-all text-xs text-muted">{row.evidence_ids.join(' · ')}</span></li>)}</ol>{warnings(ranked.warnings)}<button className={button+' mt-3'} onClick={()=>download('mirqab-priority-plan.csv',[
          ['dataset_version','evidence_cohort','method_version','rank','asset_id','score','evidence_ids'],
          ...ranked.data.ranked_items.map(row=>[workspace.dataset_version,cohort,ranked.provenance.method_version,row.rank,row.asset_id,row.score,row.evidence_ids.join(';')]),
        ])}>{t('Export priority plan')}</button></>}
      </section>
      <section className={card}><h2 className="font-bold text-forest">{t('Route explorer')}</h2><p className="mt-2 text-sm text-muted">{t('Routes use directed graph costs in metres. Simulation access is assumed, not surveyed.')}</p>
        <div className="my-4 grid gap-3 sm:grid-cols-2"><label className="grid gap-2 text-sm">{t('Network version')}<select aria-label={t('Network version')} className={input} value={network} onChange={event=>{setNetwork(event.target.value);setStart('');setEnd('');}}><option value="">{t('Choose a network')}</option>{workspace.networks.map(row=><option key={row.network_version}>{row.network_version}</option>)}</select></label>
          <label className="grid gap-2 text-sm">{t('Travel mode')}<select aria-label={t('Travel mode')} className={input} value={mode} onChange={event=>setMode(event.target.value as typeof mode)}><option value="pedestrian">{t('Walking')}</option><option value="vehicle">{t('Vehicle')}</option></select></label>
          {([['Start vertex',start,setStart],['End vertex',end,setEnd]] as const).map(([label,value,update])=><label key={label} className="grid gap-2 text-sm">{t(label)}<select aria-label={t(label)} className={input} value={value} disabled={!selectedNetwork} onChange={event=>update(event.target.value)}><option value="">{t('Choose a graph point')}</option>{selectedNetwork?.vertices.map(row=><option key={row.vertex_id} value={row.vertex_id}>{row.vertex_id} · {row.latitude.toFixed(5)}, {row.longitude.toFixed(5)}</option>)}</select></label>)}
        </div><button className={button} disabled={!network||!start||!end||route.state.status==='loading'} onClick={loadRoute}>{t('Calculate route')}</button><RequestFeedback state={route.state} className="mt-3 text-sm"/>
        {routed&&<div className="mt-4 space-y-3"><p>{t('Distance (m)')}: {routed.data.total_cost_m===null?t('No path'):routed.data.total_cost_m.toFixed(1)}</p>{resultsMap(routed)}{warnings(routed.warnings)}</div>}
      </section>
    </>}
    {page==='Issues'&&<section className={card}><h2 className="font-bold text-forest">{t('Nearby observations')}</h2><div className="my-4 flex flex-wrap gap-3"><select className={input} aria-label={t('Anchor observation')} value={anchor} onChange={event=>setAnchor(event.target.value)}><option value="">{t('Choose a located observation')}</option>{workspace.observations.filter(row=>row.latitude!==null).map(row=><option key={row.observation_id}>{row.observation_id}</option>)}</select><label className="flex items-center gap-2 text-sm">{t('Radius (m)')}<input className={input+' w-24'} type="number" min="1" max="2000" value={radius} onChange={event=>setRadius(Number(event.target.value))}/></label><button className={button} disabled={!anchor||radius<1||radius>2000||nearby.state.status==='loading'} onClick={loadNearby}>{t('Find nearby')}</button></div><RequestFeedback state={nearby.state} className="text-sm"/>{neighbours&&<div className="mt-4">{resultsMap(neighbours)}{warnings(neighbours.warnings)}</div>}</section>}
    <p className="text-xs text-muted">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline">OpenStreetMap contributors · ODbL</a></p>
  </div>;
}
