import { expect, it } from 'vitest';
import { validateCatalog, readinessMessage } from './model';
import { catalog, record } from './fixtures';

it('preserves source metadata and historical unknown counts without inventing zeros', () => {
  const value = catalog(record()); const copy = structuredClone(value);
  expect(validateCatalog(value)).toBe(value); expect(value).toEqual(copy); expect(value.datasets[0].record_count).toBeNull();
});
it('permits multiple versions but rejects ambiguous duplicate ID/version pairs', () => {
  expect(validateCatalog(catalog(record(), record({ version: 'v2' }))).datasets).toHaveLength(2);
  expect(() => validateCatalog(catalog(record(), record({ state: 'verified_current', record_count: 0 })))).toThrow();
});
it.each([{ dataset_id: '' }, { version: '  ' }, { dataset_id: 'unconfigured' }, { version: 'unconfigured' }])('rejects unusable identifiers %s', override => {
  expect(() => validateCatalog(catalog(record(override)))).toThrow();
});
it('does not collide on identifiers containing separators', () => {
  expect(validateCatalog(catalog(record({ dataset_id: 'a:b', version: 'c' }), record({ dataset_id: 'a', version: 'b:c' }))).datasets).toHaveLength(2);
});
it('keeps availability, historical consent and missing AOI separate', () => {
  expect(readinessMessage(undefined, false)).toMatch(/Choose a dataset/);
  expect(readinessMessage(record({ state: 'not_acquired' }), false)).toMatch(/not been acquired/);
  expect(readinessMessage(record({ state: 'provisional' }), true)).toMatch(/verification/);
  expect(readinessMessage(record(), false)).toMatch(/explicitly include/);
  expect(readinessMessage(record(), true)).toMatch(/approved study area/);
  expect(readinessMessage(record({ state: 'verified_current' }), false)).toMatch(/approved study area/);
});
