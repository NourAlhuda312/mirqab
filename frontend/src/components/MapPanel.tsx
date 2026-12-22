import { circleMarker } from 'leaflet';
import { GeoJSON, MapContainer, TileLayer, ZoomControl } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { useLocale } from '../i18n';
import type { PreparedMap, VerifiedBounds } from '../features/map/model';

export default function MapPanel({ data, bounds }: { data: PreparedMap; bounds: VerifiedBounds }) {
  const { t } = useLocale();
  return <div role="region" aria-label={t('Service geometry map')} dir="ltr" className="relative isolate overflow-hidden rounded-xl border border-line">
    <MapContainer bounds={bounds} boundsOptions={{ padding: [24, 24], maxZoom: 18 }} maxZoom={20}
      className="night-map" zoomControl={false} style={{ height: 420, background: 'var(--color-night)', fontFamily: 'inherit' }}>
      <TileLayer url={import.meta.env.VITE_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'}
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · ODbL'
        maxZoom={19}/>
      <ZoomControl position="topright" zoomInTitle={t('Zoom in')} zoomOutTitle={t('Zoom out')}/>
      <GeoJSON data={data.collection} style={{ color: 'var(--color-distance)', weight: 4, fillOpacity: 0.15 }}
        pointToLayer={(_feature, latlng) => circleMarker(latlng, { radius: 7, color: 'var(--color-night)', fillColor: 'var(--color-priority)', fillOpacity: 0.9 })}
        onEachFeature={(feature, layer) => {
          const label = document.createElement('span');
          label.textContent = String(feature.id ?? '');
          layer.bindTooltip(label, { sticky: true });
        }}/>
    </MapContainer>
  </div>;
}
