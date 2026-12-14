import { expect, it } from 'vitest';
import { buildObservation, emptyDraft, submissionBlocker, validateDraft } from './model';
import { dataset, draft, observationId } from './fixtures';
import { matchesSchema } from '../../api/validation';

it('keeps unknown optional values null and never invents review or current evidence', () => {
  const result = buildObservation(draft(), dataset, observationId);
  expect(matchesSchema('Observation', result)).toBe(true);
  expect([result.latitude, result.longitude, result.chainage_start_m, result.chainage_end_m, result.report_year, result.source_row_order, result.observation_date, result.photo_reference, result.gps_accuracy_m, result.reviewer, result.reviewed_at]).toEqual(Array(11).fill(null));
  expect(result.georeference_status).toBe('unlocated'); expect(result.verification_status).toBe('historical_documented_unmatched');
});
it('preserves source direction, station and native coordinates without transforming or normalizing them', () => {
  const d = { ...draft(), station: '  0+050 → 0+075 ', direction: ' TEST_ONLY_DIRECTION ', sourceX: '250000', sourceY: '170000', sourceCrs: 'TEST_ONLY_UNCONFIRMED_CRS', sourceRow: '0', chainageStart: '0', chainageEnd: '25' };
  const result = buildObservation(d, dataset, observationId);
  expect(result.source_station_raw).toBe(d.station); expect(result.source_direction_raw).toBe(d.direction);
  expect([result.source_x, result.source_y, result.latitude, result.longitude]).toEqual([250000, 170000, null, null]);
  expect([result.chainage_start_m, result.chainage_end_m, result.source_row_order]).toEqual([0, 25, 0]);
  expect(result.verification_status).toBe('historical_documented_crs_unconfirmed'); expect(result.raw_payload.entered_values).toEqual(d);
});
it('treats zero coordinates as supplied candidate geometry, never independently verified', () => {
  const result = buildObservation({ ...draft(), latitude: '0', longitude: '0', gpsAccuracy: '0' }, dataset, observationId);
  expect([result.latitude, result.longitude, result.gps_accuracy_m]).toEqual([0, 0, 0]);
  expect(result.georeference_status).toBe('candidate'); expect(result.verification_status).toBe('historical_documented_provisional_georeference');
});
it('preserves month precision without inventing the first day, and does not promote the report year to observation date', () => {
  const result = buildObservation({ ...draft(), precision: 'month', month: '2018-05', reportYear: '2024', publicationYear: '2025' }, dataset, observationId);
  expect([result.observation_date, result.observed_period_start, result.observed_period_end]).toEqual([null, null, null]);
  expect(result.source_date_raw).toBe('2018-05'); expect(result.report_year).toBe(2024);
});
it('keeps valid exact days and bounded periods distinct from raw source dates', () => {
  const day = buildObservation({ ...draft(), precision: 'day', day: '2024-02-29', sourceDateRaw: 'TEST_ONLY_RAW_DATE' }, dataset, observationId);
  expect(day.observation_date).toBe('2024-02-29'); expect(day.source_date_raw).toBe('TEST_ONLY_RAW_DATE');
  const period = buildObservation({ ...draft(), precision: 'interval', periodStart: '2018-01-01', periodEnd: '2018-02-01' }, dataset, observationId);
  expect([period.observation_date, period.observed_period_start, period.observed_period_end]).toEqual([null, '2018-01-01', '2018-02-01']);
});
it.each([
  [{ latitude: '91', longitude: '0' }, 'latitude'],
  [{ latitude: '0', longitude: '-181' }, 'longitude'],
  [{ latitude: '0' }, 'longitude'],
  [{ sourceY: '170000' }, 'sourceX'],
  [{ gpsAccuracy: '-1' }, 'gpsAccuracy'],
  [{ chainageStart: '-0.1' }, 'chainageStart'],
  [{ chainageStart: '100', chainageEnd: '50' }, 'chainageEnd'],
  [{ chainageEnd: 'NaN' }, 'chainageEnd'],
  [{ sourceX: 'Infinity', sourceY: '0' }, 'sourceX'],
  [{ sourceRow: '0x10' }, 'sourceRow'],
  [{ sourceRow: '1.5' }, 'sourceRow'],
  [{ publicationYear: '10000' }, 'publicationYear'],
  [{ precision: 'day', day: '2023-02-29' }, 'day'],
  [{ precision: 'month', month: '0000-01' }, 'month'],
  [{ precision: 'interval', periodStart: '2024-02-01', periodEnd: '2024-01-01' }, 'periodEnd'],
] as const)('rejects invalid input %j at %s rather than repairing it', (patch, key) => {
  const d = { ...draft(), ...patch }; expect(validateDraft(d)[key]).toBeTruthy();
  expect(() => buildObservation(d, dataset, observationId)).toThrow();
});
it('requires explicit kind, origin and source locator while allowing unknown optional details', () => {
  expect(validateDraft(emptyDraft())).toEqual({ kind: 'Choose a road or a sidewalk.', origin: 'Choose where the evidence came from.', sourceLocator: 'Add a page, table, row or field-note reference.' });
  expect(validateDraft(draft())).toEqual({});
});
it('blocks unacquired datasets, unregistered sources and unreviewed field notes without misclassifying them', () => {
  expect(submissionBlocker(draft())).toContain('available dataset');
  expect(submissionBlocker(draft(), { ...dataset, state: 'not_acquired' })).toContain('available dataset');
  expect(submissionBlocker({ ...draft(), sourceId: 'TEST_ONLY_OTHER_SOURCE' }, dataset)).toContain('registered source');
  expect(submissionBlocker({ ...draft(), origin: 'field' }, dataset)).toContain('Field-note submission');
  expect(() => buildObservation({ ...draft(), origin: 'field' }, dataset, observationId)).toThrow();
});
