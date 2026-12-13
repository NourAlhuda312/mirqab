import { MapContainer } from 'react-leaflet';
import type { LatLngBoundsExpression } from 'leaflet';

// Accept only bounds supplied by a reviewed dataset. No guessed campus center.
export function MapPanel({ verifiedBounds }: { verifiedBounds: LatLngBoundsExpression | null }) {
  return <section className="panel map-panel"><h2>Study map</h2>{verifiedBounds
    ? <MapContainer bounds={verifiedBounds} style={{ minHeight: 320 }} />
    : <div className="map-empty"><strong>Awaiting verified study geometry</strong><p>Campus boundaries and connecting public roads need review before the map can be configured.</p></div>}
  </section>;
}
