// Synthetic geometry near an arbitrary origin. Never campus observations or production data.
import { context, chatResult } from '../../test/fixtures';
import type { MapResult, ReviewedMapSelection } from './model';
export const selection: ReviewedMapSelection = { context, verifiedBounds: [[0, 0], [1, 1]] };
export function feature(id = 'TEST_ONLY_LINE', geometry: Record<string, unknown> | null = { type: 'LineString', coordinates: [[0.1, 0.2], [0.3, 0.4]] }): MapResult['data']['features']['features'][number] {
  return { type: 'Feature', id, geometry, properties: { source_station_raw: '0+050', source_direction_raw: 'TEST_ONLY_DIRECTION', native_x: null } };
}
export function mapResult(features = [feature()]): MapResult {
  const { data: _chat, ...base } = chatResult();
  return { ...base, data: { features: { type: 'FeatureCollection', features }, unlocated_record_ids: [], next_cursor: null } };
}
