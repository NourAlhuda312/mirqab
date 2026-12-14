import { expect, it } from 'vitest';
import { prepareMap, usableSelection } from './model';
import { feature, mapResult, selection } from './fixtures';

it('requires explicit usable bounds and context, without deriving a study area', () => {
  expect(usableSelection()).toBe(false); expect(usableSelection(selection)).toBe(true);
  for (const b of [[[1, 0], [0, 1]], [[0, 0], [0, 1]], [[0, 0], [91, 1]], [[0, 0], [1, Infinity]], [[0, 0], [1, 181]]]) {
    expect(usableSelection({ ...selection, verifiedBounds: b as typeof selection.verifiedBounds })).toBe(false);
  }
  expect(usableSelection({ ...selection, context: { ...selection.context, aoi_id: ' ' } })).toBe(false);
  expect(usableSelection({ ...selection, context: { ...selection.context, dataset_version: 'unconfigured' } })).toBe(false);
});

it.each([
  { type: 'Point', coordinates: [0.1, 0.2, 3] },
  { type: 'MultiPoint', coordinates: [[0.1, 0.2]] },
  { type: 'LineString', coordinates: [[0.1, 0.2], [0.3, 0.4]] },
  { type: 'MultiLineString', coordinates: [[[0.1, 0.2], [0.3, 0.4]]] },
  { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] },
  { type: 'MultiPolygon', coordinates: [[[[0, 0], [1, 0], [1, 1], [0, 0]]]] },
  { type: 'GeometryCollection', geometries: [{ type: 'Point', coordinates: [0, 1] }] },
])('accepts supported GeoJSON shape $type without moving its coordinates', geometry => {
  const source = mapResult([feature('TEST_ONLY_SHAPE', geometry)]);
  const before = structuredClone(source);
  const prepared = prepareMap(source);
  expect(prepared.collection.features[0].geometry).toEqual(geometry);
  expect(source).toEqual(before); expect(prepared.rejectedIds).toEqual([]);
  expect(prepared.collection.features[0].properties).toEqual({ record_id: 'TEST_ONLY_SHAPE' });
});

it.each([
  { type: 'Point', coordinates: [250000, 170000] },
  { type: 'Point', coordinates: [0, 91] },
  { type: 'Point', coordinates: [0, NaN] },
  { type: 'Point', coordinates: ['0', 1] },
  { type: 'Point', coordinates: [0, 1, 2, 3] },
  { type: 'LineString', coordinates: [[0, 1]] },
  { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1]]] },
  { type: 'GeometryCollection', geometries: [{ type: 'Point', coordinates: [0, 181] }] },
  { type: 'Point', coordinates: [0, 1], crs: { name: 'legacy' } },
  { type: 'UnknownShape', coordinates: [0, 1] },
])('withholds invalid or ambiguous geometry without georeferencing it: %j', geometry => {
  const prepared = prepareMap(mapResult([feature('TEST_ONLY_INVALID', geometry)]));
  expect(prepared.collection.features).toEqual([]); expect(prepared.rejectedIds).toEqual(['TEST_ONLY_INVALID']);
});

it('deduplicates unlocated IDs and never plots a source marked unlocated even if it has coordinates', () => {
  const source = mapResult([feature('TEST_ONLY_NULL', null), feature('TEST_ONLY_UNLOCATED'), feature()]);
  source.data.unlocated_record_ids = ['TEST_ONLY_UNLOCATED', 'TEST_ONLY_UNLOCATED', 'TEST_ONLY_TABLE'];
  const prepared = prepareMap(source);
  expect(prepared.collection.features.map(f => f.id)).toEqual(['TEST_ONLY_LINE']);
  expect(prepared.unlocatedIds).toEqual(['TEST_ONLY_UNLOCATED', 'TEST_ONLY_TABLE', 'TEST_ONLY_NULL']);
});

it('rejects ambiguous duplicate feature IDs instead of joining different source rows', () => {
  expect(() => prepareMap(mapResult([feature(), feature()]))).toThrow('INVALID_RESPONSE');
});

it('bounds renderer work for excessive coordinates and geometry nesting', () => {
  expect(prepareMap(mapResult([feature('TEST_ONLY_LARGE', { type: 'MultiPoint', coordinates: Array.from({ length: 100_001 }, () => [0, 1]) })])).rejectedIds).toEqual(['TEST_ONLY_LARGE']);
  let geometry: Record<string, unknown> = { type: 'Point', coordinates: [0, 1] };
  for (let i = 0; i < 10; i++) geometry = { type: 'GeometryCollection', geometries: [geometry] };
  expect(prepareMap(mapResult([feature('TEST_ONLY_DEEP', geometry)])).rejectedIds).toEqual(['TEST_ONLY_DEEP']);
});
