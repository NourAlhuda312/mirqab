import type {OperationOutput} from '../../api/client';
import type {GeoJsonObject} from 'geojson';
import { useEffect,useRef,useState } from 'react';
import { divIcon,geoJSON } from 'leaflet';
import type { Map as LeafletMap } from 'leaflet';
import { MapContainer,TileLayer,Marker,Popup,Rectangle,GeoJSON,Polyline,ZoomControl,useMap,useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { useLocale } from '../../i18n';
import type { VerifiedBounds } from '../map/model';

export type Point=[number,number];
export type ReportPin={id:string;point:Point;category:string;pending:boolean;testOnly?:boolean;state?:'pending_review'|'approved'|'rejected';street?:string|null;description?:string|null;landmark?:string|null};
const symbols:Record<string,string>={Pothole:'◉',Cracking:'ϟ','Uneven paving':'▥',Obstruction:'⊘','Surface wear':'◌',Other:'•'};
function pin(category:string,pending=false,selected=false,approved=false,tourNumber?:number){
  const state=category==='location'?'location':approved?'approved':pending?'pending':'simulation';
  const classes=['report-symbol',state,selected?'selected':'',tourNumber?'stop':''].join(' ');
  return divIcon({
    className:'mirqab-report-pin',
    html:`<span class="${classes}"><b>${tourNumber||symbols[category]||'•'}</b></span>`,
    iconSize:[34,34],iconAnchor:[17,34],
  });
}
function Events({onPick,focus}:{onPick?:(point:Point)=>void;focus?:Point}){
 const map=useMap();
 useEffect(()=>{if(typeof ResizeObserver==='undefined')return;const observer=new ResizeObserver(()=>map.invalidateSize({pan:false}));observer.observe(map.getContainer());return()=>observer.disconnect()},[map]);
 useMapEvents({click:event=>onPick?.([event.latlng.lat,event.latlng.lng])});
 useEffect(()=>{map.invalidateSize();if(focus){if(matchMedia('(prefers-reduced-motion: reduce)').matches||!map.flyTo)map.setView(focus,17,{animate:false});else map.flyTo(focus,17,{duration:.85});}},[map,focus]);return null;
}
function TourFit({result}:{result:OperationOutput<'plan_maintenance_tour'>}){
 const map=useMap();useEffect(()=>{if(result.status!=='completed')return;const box=geoJSON(result.data.features as unknown as GeoJsonObject).getBounds();for(const stop of result.data.ordered_stops){box.extend([stop.latitude,stop.longitude]);box.extend([stop.network_latitude,stop.network_longitude]);}if(box.isValid())map.fitBounds(box,{padding:[45,45],maxZoom:17});},[map,result]);return null;
}
function StreetLayer(){
 const {language}=useLocale();
 const demo=import.meta.env.VITE_API_BASE_URL==='same-origin';
 const [fallback,setFallback]=useState(demo&&!navigator.onLine);
 const [roads,setRoads]=useState<GeoJsonObject>();
 useEffect(()=>{
   if(!fallback)return;
   const controller=new AbortController();
   fetch('/demo/roads.geojson',{signal:controller.signal})
    .then(res=>{if(!res.ok)throw Error();return res.json()})
    .then(setRoads).catch(()=>{if(!controller.signal.aborted)setFallback(false)});
   return ()=>controller.abort();
 },[fallback]);
 const by='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · ODbL';
 if(fallback&&roads)return <GeoJSON data={roads} interactive={false}
  attribution={by+' · '+(language==='ar'?'شبكة محلية':'Local streets')}
  style={f=>({color:f?.geometry.type==='Polygon'?'var(--teal)':'var(--color-muted)',weight:f?.geometry.type==='Polygon'?2:1.5,fillOpacity:.15})}/>;
 return <TileLayer url={import.meta.env.VITE_TILE_URL||'https://tile.openstreetmap.org/{z}/{x}/{y}.png'}
   eventHandlers={{tileerror:()=>{if(demo)setFallback(true)}}} attribution={by} maxZoom={19}/>;
}
export default function ReportMap({compact,bounds,pins=[],selected,onPick,focus,onSelect,onArea,areaBounds,selectedId,tour,tourIds=[],onToggleTour}:{compact?:boolean;bounds:VerifiedBounds;pins?:ReportPin[];selected?:Point;onPick?:(point:Point)=>void;focus?:Point;onSelect?:(pin:ReportPin)=>void;onArea?:(bounds:VerifiedBounds)=>void;areaBounds?:VerifiedBounds;selectedId?:string;tour?:OperationOutput<'plan_maintenance_tour'>;tourIds?:string[];onToggleTour?:(pin:ReportPin)=>void}){
 const {t,language}=useLocale();const map=useRef<LeafletMap|null>(null);
 const route=tour?.status==='completed'?tour.data.objective:undefined;
 const displayed=pins.reduce<VerifiedBounds>((box,pin)=>[[Math.min(box[0][0],pin.point[0]),Math.min(box[0][1],pin.point[1])],[Math.max(box[1][0],pin.point[0]),Math.max(box[1][1],pin.point[1])]],bounds);
 return <div dir="ltr" data-route={route} className="relative isolate overflow-hidden rounded-2xl border border-line" aria-label={t(onPick?'Choose the problem location':'Reports map')}>
  <MapContainer className="night-map" ref={map} bounds={displayed} boundsOptions={{padding:[24,24]}} zoomControl={false} style={{height:onPick?360:480,background:'var(--color-night)'}}>
   <StreetLayer/>
   <ZoomControl key={t('Zoom in')} position="topright" zoomInTitle={t('Zoom in')} zoomOutTitle={t('Zoom out')}/>
   <Events onPick={onPick} focus={focus}/>
   {pins.map(item=><Marker key={item.id} position={item.point} title={`${t(item.category)} · ${item.testOnly?t("Test report · simulated conditions")+" · ":""}${t(item.state==='approved'?'Approved report':item.pending?'Pending review':'Simulation')}`} zIndexOffset={item.id===selectedId?1200:tourIds.includes(item.id)?1000:0} icon={pin(item.category,item.pending,item.id===selectedId,item.state==='approved',(tour?.status==='completed'?tour.data.ordered_stops.map(s=>s.observation_id):tourIds).indexOf(item.id)+1||undefined)} eventHandlers={{click:()=>onSelect?.(item),popupopen:()=>onSelect?.(item)}}>{!compact&&<Popup><div dir={language==='ar'?'rtl':'ltr'} className="space-y-2 text-start"><strong>{t(item.category)}</strong><p>{t(item.state==='approved'?'Approved report':item.pending?'Pending review':'Simulation')}</p>{item.testOnly&&<p className="font-semibold text-caution-ink">{t('Test report · simulated conditions')}</p>}{item.street&&<p>{item.street}</p>}{item.landmark&&<p>{item.landmark}</p>}{item.description&&<p>{item.description}</p>}{item.state==='approved'&&onToggleTour&&<button className="min-h-11 rounded-lg border border-line px-3" disabled={!tourIds.includes(item.id)&&tourIds.length>=8} onClick={()=>onToggleTour(item)}>{t(tourIds.includes(item.id)?'Remove from tour':'Add to maintenance tour')}</button>}{onSelect&&<button className="min-h-11 rounded-lg bg-night px-3 text-white" onClick={()=>onSelect(item)}>{t('Select this report')}</button>}</div></Popup>}</Marker>)}
   {tour?.status==='completed'&&<><GeoJSON key={tour.request_id} data={tour.data.features as unknown as GeoJsonObject} style={{color:'var(--route)',weight:6,opacity:1,className:'tour-line'}}/>{tour.data.ordered_stops.map(stop=><Polyline key={stop.observation_id} positions={[[stop.latitude,stop.longitude],[stop.network_latitude,stop.network_longitude]]} pathOptions={{color:'var(--color-mist)',weight:3,dashArray:'5 7'}}/>)}<TourFit result={tour}/></>}
   {areaBounds&&<Rectangle bounds={areaBounds} pathOptions={{color:'var(--color-bright)',weight:2,fillOpacity:.04,dashArray:'6 6'}} interactive={false}/>}
   {selected&&<Marker position={selected} icon={pin('location',false,true)} draggable={!!onPick} eventHandlers={{dragend:event=>{const p=event.target.getLatLng();onPick?.([p.lat,p.lng]);}}}><Popup>{t('Selected location')}</Popup></Marker>}
  </MapContainer>
  {route&&<span className="route-label map-route-key" dir="auto">{t(route==='priority'?'Priority first':'Shortest network distance')}</span>}
  {onArea&&<button type="button" className="absolute bottom-8 left-1/2 w-max max-w-[70%] -translate-x-1/2 z-[500] min-h-11 rounded-xl border border-line bg-white px-4 text-sm font-bold text-night shadow" onClick={()=>{const b=map.current?.getBounds();if(b)onArea([[b.getSouth(),b.getWest()],[b.getNorth(),b.getEast()]]);}}>{t('Use visible map area')}</button>}
  {onPick&&<button type="button" className="absolute bottom-8 left-1/2 w-max max-w-[70%] -translate-x-1/2 z-[500] min-h-11 rounded-xl border border-line bg-white px-4 text-sm font-bold text-night shadow" onClick={()=>{const centre=map.current?.getCenter();if(centre)onPick([centre.lat,centre.lng]);}}>{t('Use the map centre')}</button>}
 </div>;
}
