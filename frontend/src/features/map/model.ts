import type { FeatureCollection, Geometry } from 'geojson';
import { ApiError } from '../../api/client';
import type { OperationInput, OperationOutput } from '../../api/client';

export type MapResult = OperationOutput<'search_assets'>;
export type MapContext = Omit<OperationInput<'search_assets'>, 'limit'>;
// Display input from a future reviewed AOI provider; this is not a new HTTP contract.
export type VerifiedBounds = [[number, number], [number, number]]; // Leaflet: latitude, longitude
export type ReviewedMapSelection = { context: MapContext; verifiedBounds: VerifiedBounds };

export function usableSelection(selection?: ReviewedMapSelection): selection is ReviewedMapSelection {
  if (!selection) return false;
  const { context, verifiedBounds: b } = selection;
  const id = (value: string) => typeof value === 'string' && !!value.trim() && value.trim().toLowerCase() !== 'unconfigured';
  return id(context.dataset_version) && id(context.aoi_id) && typeof context.include_historical === 'boolean'
    && Array.isArray(b) && b.length === 2 && b.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)
      && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180) && b[0][0] < b[1][0] && b[0][1] < b[1][1];
}

/** Rendering guard, not CRS verification, georeferencing, topology repair or GIS analysis. */
function readableGeometry(value: unknown, budget: { positions: number }, depth = 0): value is Geometry {
  if (!value || typeof value !== 'object' || depth > 8 || 'crs' in value) return false;
  const g = value as Record<string, unknown>;
  const position = (p: unknown): p is number[] => Array.isArray(p) && (p.length === 2 || p.length === 3)
    && ++budget.positions <= 100_000 && p.every(n => typeof n === 'number' && Number.isFinite(n))
    && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90;
  const list = (v: unknown, min: number, check: (item: unknown) => boolean): boolean => Array.isArray(v) && v.length >= min && v.every(check);
  const line = (v: unknown) => list(v, 2, position);
  const ring = (v: unknown) => list(v, 4, position) && Array.isArray(v)
    && (v[0] as number[]).length === (v[v.length - 1] as number[]).length
    && (v[0] as number[]).every((n, i) => n === (v[v.length - 1] as number[])[i]);
  const polygon = (v: unknown) => list(v, 1, ring);
  switch (g.type) {
    case 'Point': return position(g.coordinates);
    case 'MultiPoint': return list(g.coordinates, 1, position);
    case 'LineString': return line(g.coordinates);
    case 'MultiLineString': return list(g.coordinates, 1, line);
    case 'Polygon': return polygon(g.coordinates);
    case 'MultiPolygon': return list(g.coordinates, 1, polygon);
    case 'GeometryCollection': return list(g.geometries, 1, child => readableGeometry(child, budget, depth + 1));
    default: return false;
  }
}

export function prepareMap(result: MapResult) {
  const features = result.data.features.features;
  const invalid = () => new ApiError('INVALID_RESPONSE', { requestId: result.request_id });
  if (features.length > 1_000 || new Set(features.map(f => f.id)).size !== features.length) throw invalid();
  const unlocated = new Set(result.data.unlocated_record_ids);
  const rejectedIds: string[] = [];
  const collection: FeatureCollection<Geometry, { record_id: string }> = { type: 'FeatureCollection', features: [] };
  const budget = { positions: 0 };
  for (const feature of features) {
    if (feature.geometry === null || unlocated.has(feature.id)) { unlocated.add(feature.id); continue; }
    if (!readableGeometry(feature.geometry, budget)) { rejectedIds.push(feature.id); continue; }
    // Leaflet gets only the reviewed shape and an ID. Source properties remain untouched in the response.
    collection.features.push({ type: 'Feature', id: feature.id, geometry: feature.geometry, properties: { record_id: feature.id } });
  }
  return { collection, unlocatedIds: [...unlocated], rejectedIds };
}

export type PreparedMap = ReturnType<typeof prepareMap>;
