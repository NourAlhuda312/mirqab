import { circleMarker } from 'leaflet';
import { GeoJSON, MapContainer, TileLayer, ZoomControl } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { useLocale } from '../i18n';
import type { PreparedMap, VerifiedBounds } from '../features/map/model';

export default function MapPanel({ data, bounds }: { data: PreparedMap; bounds: VerifiedBounds }) {
  const { t } = useLocale();
  return <div role="region" aria-label={t('Service geometry map')} dir="ltr" className="relative isolate overflow-hidden rounded-xl border border-line">
    <MapContainer bounds={bounds} boundsOptions={{ padding: [24, 24], maxZoom: 18 }} maxZoom={20}
      zoomControl={false} preferCanvas style={{ height: 420, background: '#eef1e9', fontFamily: 'inherit' }}>
      <TileLayer url={import.meta.env.VITE_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'}
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · ODbL'
        maxZoom={19}/>
      <ZoomControl position="topright" zoomInTitle={t('Zoom in')} zoomOutTitle={t('Zoom out')}/>
      <GeoJSON data={data.collection} style={{ color: '#355b48', weight: 4, fillOpacity: 0.15 }}
        pointToLayer={(_feature, latlng) => circleMarker(latlng, { radius: 7, color: '#8f452d', fillColor: '#d8aa88', fillOpacity: 0.9 })}
        onEachFeature={(feature, layer) => {
          const label = document.createElement('span');
          label.textContent = String(feature.id ?? '');
          layer.bindTooltip(label, { sticky: true });
        }}/>
    </MapContainer>
  </div>;
}
