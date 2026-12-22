import {Mascot} from '../../components/Mascot';
import { lazy,Suspense,useRef,useState } from 'react';
import { apiClient,ApiError } from '../../api/client';
import type { ApiClient } from '../../api/client';
import { useApiRequest } from '../../hooks/useApiRequest';
import { RequestFeedback } from '../../components/RequestFeedback';
import { useLocale } from '../../i18n';
import { buildObservation,emptyDraft } from '../observations/model';
import type { DatasetRecord } from '../datasets/model';
import type { VerifiedBounds } from '../map/model';
import type { Point,ReportPin } from './ReportMap';
const ReportMap=lazy(()=>import('./ReportMap'));
const kinds=['Pothole','Cracking','Uneven paving','Obstruction','Surface wear','Other'];
const button='min-h-11 rounded-xl border border-line bg-white px-4 font-semibold text-night disabled:opacity-40';
const primary=button+' !bg-night !text-white';
export function inBounds(point:Point,bounds:VerifiedBounds){return point.every(Number.isFinite)&&point[0]>=bounds[0][0]&&point[0]<=bounds[1][0]&&point[1]>=bounds[0][1]&&point[1]<=bounds[1][1];}

export function SimpleReport({bounds,dataset,streets,onTextSaved,onSaved,onCancel,client=apiClient}:{bounds:VerifiedBounds;dataset:DatasetRecord;streets:string[];onTextSaved?:(id:string)=>void;onSaved:(pin:ReportPin)=>void;onCancel:()=>void;client?:ApiClient}){
 const {t,language}=useLocale();const l=(ar:string,en:string)=>language==='ar'?ar:en;const [step,setStep]=useState(0);const [point,setPoint]=useState<Point>();
 const [category,setCategory]=useState('');const [kind,setKind]=useState<'road'|'sidewalk'>('road');
 const [street,setStreet]=useState('');const [landmark,setLandmark]=useState('');const [description,setDescription]=useState('');
 const [testOnly,setTestOnly]=useState(false);
 const [error,setError]=useState('');const [locating,setLocating]=useState(false);const [method,setMethod]=useState('map');
 const [id]=useState(()=>crypto.randomUUID());const lock=useRef(false);
 const request=useApiRequest<{id:string}>('public-report-'+id);const busy=request.state.status==='loading';
 const text=method==='text';
 const ready=text?Math.max(street.trim().length,landmark.trim().length)>=3:!!point;
 function pick(value:Point){if(!inBounds(value,bounds)){setPoint(undefined);setError('Choose a location inside the project area.');return;}setPoint(value);setMethod('map');setError('');request.reset();}
 function locate(){
  setPoint(undefined);setMethod("map");setError('');if(!navigator.geolocation){setError('Location is unavailable. Choose a point on the map.');return;}
  setLocating(true);navigator.geolocation.getCurrentPosition(value=>{
   const p:Point=[value.coords.latitude,value.coords.longitude];setLocating(false);
   if(!inBounds(p,bounds)){setError('Your location is outside the project area. Choose a point on the map.');return;}
   setPoint(p);setMethod('gps');
  },()=>{setLocating(false);setError('Location access was unavailable. You can still choose a point on the map.');},{enableHighAccuracy:true,timeout:10000,maximumAge:60000});
 }
 async function send(){
  if(!ready||!category||(text&&!description.trim())||lock.current)return;lock.current=true;
  try{
   const draft={...emptyDraft(),kind,origin:'field' as const,sourceId:'FIELD-NOTES',sourceLocator:testOnly?'Presentation test only':text?'User location description':'User map report',roadName:street,category,latitude:point?String(point[0]):'',longitude:point?String(point[1]):''};
   const payload=buildObservation(draft,dataset,id);
   const reportDescription=testOnly?[t('Test report · simulated conditions'),description.trim()].filter(Boolean).join(' — '):description;
   if(testOnly)payload.verification_status='synthetic_test_only';
   payload.raw_payload={...payload.raw_payload,entry_mode:'public_report',description:reportDescription,
     nearby_landmark:landmark,location_method:method,
     ...(testOnly?{test_only:true,evidence_origin:'simulation'}:{})};
   const outcome=await request.run(async signal=>{const receipt=await client.request('create_observation',payload,{signal});if(receipt.observation_id!==id||receipt.state!=='pending_review')throw new ApiError('INVALID_RESPONSE');return {id:receipt.observation_id};});
   if(outcome?.status==='success'&&!point)onTextSaved?.(outcome.data.id);
   if(outcome?.status==='success'&&point)onSaved({id:outcome.data.id,point,category,pending:true,street,landmark,description:reportDescription,testOnly});
  }finally{lock.current=false;}
 }
 return <section className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-6" aria-label={t('Report a problem')}>
  <ol className="mb-6 flex gap-2" aria-label={t('Reporting steps')}>{['Where is it?','What did you notice?','Review and send'].map((label,index)=><li key={label} aria-current={step===index?'step':undefined} className={'flex-1 rounded-xl px-3 py-3 text-sm '+(step===index?'bg-night text-white':'bg-mist text-muted')}>{index+1}. {t(label)}</li>)}</ol>
  <h2 tabIndex={-1} className="mb-2 text-2xl font-bold text-night">{t(['Where is the problem?','Tell us what you noticed.','Ready to send?'][step])}</h2>
  {step===0&&<div className="space-y-4"><p className="text-sm leading-7 text-muted">{l('نخدم محيط حرمَي جامعة النجاح في نابلس. حدّد موقع المشكلة أو اوصفه بأي لغة.','We cover the An-Najah campus corridor in Nablus. Pick the location or describe it in any language.')}</p>
   <div className="flex flex-wrap items-center gap-2"><Mascot pose="05" size={62}/><button className={button} disabled={locating} onClick={locate}>{t(locating?'Finding your location…':'Use my location')}</button>
   <button className={button+' aria-pressed:bg-tint'} disabled={locating} aria-pressed={text} onClick={()=>{setMethod(text?'map':'text');setPoint(undefined);setError('');request.reset()}}>{text?l('اختيار من الخريطة','Show map'):l('أوصف المكان','Describe the place')}</button></div>
   {text?<p className="rounded-xl bg-tint p-3">{l('اكتب الشارع أو معلم قريب. قبل ظهور البلاغ على الخريطة بيتأكد المراجع من الموقع، وأي موقع خارج النطاق ما بنعتمده.','Enter a street or landmark. A reviewer must locate it inside the study area before it can appear on the map.')}</p>:<Suspense fallback={<p>{t('Opening map…')}</p>}><ReportMap bounds={bounds} selected={point} focus={method==='gps'?point:undefined} onPick={locating?undefined:pick}/></Suspense>}
   {point&&<p role="status" className="rounded-xl bg-tint p-3 text-sm text-night">{t('Location selected. Drag the pin to adjust it.')}</p>}
   <div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-2 text-sm font-semibold text-night">{text?l('الشارع أو الحي','Street or neighbourhood'):t('Street (optional)')}<input dir="auto" maxLength={180} className="min-h-11 rounded-xl border border-line px-3" list="project-streets" value={street} onChange={event=>setStreet(event.target.value)}/><datalist id="project-streets">{streets.map(name=><option key={name} value={name}/>)}</datalist></label>
   <label className="grid gap-2 text-sm font-semibold text-night">{t('Near which landmark? (optional)')}<input className="min-h-11 rounded-xl border border-line px-3" dir="auto" maxLength={180} value={landmark} onChange={event=>setLandmark(event.target.value)} placeholder={t('For example, near a shop or entrance')}/></label></div>
  </div>}
  {step===1&&<div className="space-y-4"><div className="flex gap-2" role="group" aria-label={t('Problem place')}>{(['road','sidewalk'] as const).map(value=><button className={button+(kind===value?' ring-2 ring-night':'')} aria-pressed={kind===value} key={value} onClick={()=>setKind(value)}>{t(value==='road'?'Road':'Sidewalk')}</button>)}</div>
   <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" role="group" aria-label={t('Problem type')}>{kinds.map((value,index)=><button className={'min-h-24 rounded-2xl border p-4 text-start font-bold '+(category===value?'border-night bg-tint text-night':'border-line text-night')} aria-pressed={category===value} key={value} onClick={()=>setCategory(value)}><span aria-hidden="true" className="mb-2 block text-2xl">{['◉','ϟ','▥','⊘','◌','•'][index]}</span>{t(value)}</button>)}</div>
   <label className="flex min-h-11 items-center gap-2 text-sm font-semibold text-night"><input type="checkbox" checked={testOnly} onChange={event=>setTestOnly(event.target.checked)}/>{t('Test report for the presentation')}</label>
   <label className="grid gap-2 text-sm font-semibold text-night">{text?l('اوصف المشكلة','Describe the problem'):t('Anything else? (optional)')}<textarea dir="auto" className="min-h-24 rounded-xl border border-line p-3" maxLength={1000} value={description} onChange={event=>setDescription(event.target.value)}/></label>
  </div>}
  {step===2&&ready&&<div className="space-y-4"><div className="rounded-xl bg-mist p-4"><strong className="text-lg text-night">{t(category)}</strong>{testOnly&&<p className="text-sm font-bold text-caution-ink">{t('Test report · simulated conditions')}</p>}<p>{t(kind==='road'?'Road':'Sidewalk')}{street?' · '+street:''}</p>{landmark&&<p>{landmark}</p>}{description&&<p className="mt-2">{description}</p>}</div>
   {point?<><Suspense fallback={<p>{t('Opening map…')}</p>}><ReportMap bounds={bounds} selected={point} focus={point}/></Suspense>
   <p className="text-sm leading-7 text-muted">{t('After saving, your report will appear on the map as pending review.')}</p></>:<p>{l('رح يصل وصفك للمراجعة بدون نقطة على الخريطة.','Your description will go to review without a map pin.')}</p>}
  </div>}
  {error&&<p role="alert" className="mt-4 rounded-xl bg-caution p-3 text-sm"><Mascot pose="09"/> {t(error)} {l("ممكن توصف المكان بدل تحديده.","You can also describe the place.")}</p>}
  <RequestFeedback state={request.state} className="mt-3 text-sm"/>
  <footer className="mt-6 flex flex-wrap justify-between gap-3 border-t border-line pt-4"><button className={button} disabled={busy} onClick={()=>step?setStep(step-1):onCancel()}>{t(step?'Back':'Cancel')}</button>
  {step<2?<button className={primary} disabled={step===0?!ready||locating:!category||(text&&!description.trim())} onClick={()=>{setError('');setStep(step+1);}}>{t('Continue')}</button>:<button className={primary} disabled={busy} onClick={()=>void send()}>{t(busy?'Sending…':'Send report')}</button>}</footer>
 </section>;
}
