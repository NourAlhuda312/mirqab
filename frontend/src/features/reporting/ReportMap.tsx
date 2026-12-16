import type {OperationOutput} from '../../api/client';
import type {GeoJsonObject} from 'geojson';
import { useEffect,useRef } from 'react';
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
  return divIcon({className:'mirqab-report-pin',html:`<span style="display:grid;place-items:center;width:34px;height:34px;border-radius:14px 14px 14px 3px;transform:rotate(-45deg);background:${selected?'#243b32':approved?'#456d53':pending?'#fff':'#ad573d'};border:${pending?'2px dashed #243b32':'2px solid white'};box-shadow:0 3px 10px #243b3233;color:${pending?'#243b32':'white'}"><b style="transform:rotate(45deg);font-size:21px">${tourNumber||symbols[category]||'•'}</b></span>`,iconSize:[34,34],iconAnchor:[17,34]});
}
function Events({onPick,focus}:{onPick?:(point:Point)=>void;focus?:Point}){
 const map=useMap();useMapEvents({click:event=>onPick?.([event.latlng.lat,event.latlng.lng])});
 useEffect(()=>{map.invalidateSize();if(focus)map.setView(focus,17,{animate:false});},[map,focus]);return null;
}
function TourFit({result}:{result:OperationOutput<'plan_maintenance_tour'>}){
 const map=useMap();useEffect(()=>{if(result.status!=='completed')return;const box=geoJSON(result.data.features as unknown as GeoJsonObject).getBounds();for(const stop of result.data.ordered_stops){box.extend([stop.latitude,stop.longitude]);box.extend([stop.network_latitude,stop.network_longitude]);}if(box.isValid())map.fitBounds(box,{padding:[45,45],maxZoom:17});},[map,result]);return null;
}
export default function ReportMap({bounds,pins=[],selected,onPick,focus,onSelect,onArea,areaBounds,selectedId,tour,tourIds=[],onToggleTour}:{bounds:VerifiedBounds;pins?:ReportPin[];selected?:Point;onPick?:(point:Point)=>void;focus?:Point;onSelect?:(pin:ReportPin)=>void;onArea?:(bounds:VerifiedBounds)=>void;areaBounds?:VerifiedBounds;selectedId?:string;tour?:OperationOutput<'plan_maintenance_tour'>;tourIds?:string[];onToggleTour?:(pin:ReportPin)=>void}){
 const {t}=useLocale();const map=useRef<LeafletMap|null>(null);
 const displayed=pins.reduce<VerifiedBounds>((box,pin)=>[[Math.min(box[0][0],pin.point[0]),Math.min(box[0][1],pin.point[1])],[Math.max(box[1][0],pin.point[0]),Math.max(box[1][1],pin.point[1])]],bounds);
 return <div dir="ltr" className="relative overflow-hidden rounded-2xl border border-line" aria-label={t(onPick?'Choose the problem location':'Reports map')}>
  <MapContainer ref={map} bounds={displayed} boundsOptions={{padding:[24,24]}} zoomControl={false} style={{height:onPick?360:480,background:'#eef1e9'}}>
   <TileLayer url={import.meta.env.VITE_TILE_URL||'https://tile.openstreetmap.org/{z}/{x}/{y}.png'} attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · ODbL' maxZoom={19}/>
   <ZoomControl key={t('Zoom in')} position="topright" zoomInTitle={t('Zoom in')} zoomOutTitle={t('Zoom out')}/>
   <Events onPick={onPick} focus={focus}/>
   {pins.map(item=><Marker key={item.id} position={item.point} title={`${t(item.category)} · ${t(item.state==='approved'?'Approved report':item.pending?'Pending review':'Simulation')}`} zIndexOffset={item.id===selectedId?1000:0} icon={pin(item.category,item.pending,item.id===selectedId,item.state==='approved',(tour?.status==='completed'?tour.data.ordered_stops.map(s=>s.observation_id):tourIds).indexOf(item.id)+1||undefined)} eventHandlers={{click:()=>onSelect?.(item),popupopen:()=>onSelect?.(item)}}><Popup><div className="space-y-2 text-start"><strong>{t(item.category)}</strong><p>{t(item.state==='approved'?'Approved report':item.pending?'Pending review':'Simulation')}</p>{item.testOnly&&<p className="font-semibold text-[#695329]">{t('Test report · simulated conditions')}</p>}{item.street&&<p>{item.street}</p>}{item.landmark&&<p>{item.landmark}</p>}{item.description&&<p>{item.description}</p>}{item.state==='approved'&&onToggleTour&&<button className="min-h-11 rounded-lg border border-line px-3" disabled={!tourIds.includes(item.id)&&tourIds.length>=8} onClick={()=>onToggleTour(item)}>{t(tourIds.includes(item.id)?'Remove from tour':'Add to maintenance tour')}</button>}{onSelect&&<button className="min-h-11 rounded-lg bg-forest px-3 text-white" onClick={()=>onSelect(item)}>{t('Select this report')}</button>}</div></Popup></Marker>)}
   {tour?.status==='completed'&&<><GeoJSON key={tour.request_id} data={tour.data.features as unknown as GeoJsonObject} style={{color:'#243b32',weight:5,opacity:.9}}/>{tour.data.ordered_stops.map(stop=><Polyline key={stop.observation_id} positions={[[stop.latitude,stop.longitude],[stop.network_latitude,stop.network_longitude]]} pathOptions={{color:'#ad573d',weight:2,dashArray:'5 7'}}/>)}<TourFit result={tour}/></>}
   {areaBounds&&<Rectangle bounds={areaBounds} pathOptions={{color:'#243b32',weight:2,fillOpacity:.04,dashArray:'6 6'}} interactive={false}/>}
   {selected&&<Marker position={selected} icon={pin('Other',false,true)} draggable={!!onPick} eventHandlers={{dragend:event=>{const p=event.target.getLatLng();onPick?.([p.lat,p.lng]);}}}><Popup>{t('Selected location')}</Popup></Marker>}
  </MapContainer>
  {onArea&&<button type="button" className="absolute bottom-7 start-3 z-[500] min-h-11 rounded-xl border border-line bg-white px-4 text-sm font-bold text-forest shadow" onClick={()=>{const b=map.current?.getBounds();if(b)onArea([[b.getSouth(),b.getWest()],[b.getNorth(),b.getEast()]]);}}>{t('Use visible map area')}</button>}
  {onPick&&<button type="button" className="absolute bottom-7 start-3 z-[500] min-h-11 rounded-xl border border-line bg-white px-4 text-sm font-bold text-forest shadow" onClick={()=>{const centre=map.current?.getCenter();if(centre)onPick([centre.lat,centre.lng]);}}>{t('Use the map centre')}</button>}
 </div>;
}
