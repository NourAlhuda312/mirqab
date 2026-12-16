import type { OperationInput } from '../../api/client';
import { matchesSchema } from '../../api/validation';
import type { DatasetRecord } from '../datasets/model';

export type Observation = OperationInput<'create_observation'>;
const textFields = ['category', 'roadName', 'sourceId', 'sourceLocator', 'sourceRow', 'sourceRecord', 'assetId', 'direction', 'station', 'chainageStart', 'chainageEnd', 'directionReference', 'day', 'month', 'periodStart', 'periodEnd', 'sourceDateRaw', 'reportYear', 'publicationYear', 'latitude', 'longitude', 'sourceX', 'sourceY', 'sourceCrs', 'gpsAccuracy', 'photoReference'] as const;
export type Draft = Record<typeof textFields[number], string> & {
  kind: '' | 'road' | 'sidewalk'; origin: '' | 'field' | 'historical_document' | 'simulation';
  severity: '' | 'low' | 'medium' | 'high'; precision: Observation['date_precision'];
};
export type Field = keyof Draft;
export type DraftErrors = Partial<Record<Field, string>>;
export function emptyDraft(): Draft {
  return { ...Object.fromEntries(textFields.map(key => [key, ''])) as Record<typeof textFields[number], string>, kind: '', origin: '', severity: '', precision: 'unknown' };
}

const numeric = ['sourceRow', 'chainageStart', 'chainageEnd', 'reportYear', 'publicationYear', 'latitude', 'longitude', 'sourceX', 'sourceY', 'gpsAccuracy'] as const;
const optional = (value: string) => value.trim() ? value : null;
const number = (value: string) => value.trim() ? Number(value.trim()) : null;
function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export function validateDraft(d: Draft): DraftErrors {
  const errors: DraftErrors = {};
  if (!d.kind) errors.kind = 'Choose a road or a sidewalk.';
  if (!d.origin) errors.origin = 'Choose where the evidence came from.';
  if (!d.sourceLocator.trim()) errors.sourceLocator = 'Add a page, table, row or field-note reference.';
  for (const key of numeric) {
    if (!d[key].trim()) continue;
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(d[key].trim()) || !Number.isFinite(Number(d[key]))) errors[key] = 'Enter a finite number, or leave this unknown.';
  }
  for (const key of ['sourceRow', 'chainageStart', 'chainageEnd', 'gpsAccuracy'] as const) {
    if (number(d[key]) !== null && Number(d[key]) < 0) errors[key] = 'Use zero or a positive number.';
  }
  for (const key of ['sourceRow', 'reportYear', 'publicationYear'] as const) {
    if (number(d[key]) !== null && !Number.isInteger(Number(d[key]))) errors[key] = 'Enter a whole number.';
  }
  for (const key of ['reportYear', 'publicationYear'] as const) {
    if (number(d[key]) !== null && (Number(d[key]) < 1 || Number(d[key]) > 9999)) errors[key] = 'Enter a four-digit calendar year.';
  }
  if (d.latitude.trim() && Math.abs(Number(d.latitude)) > 90) errors.latitude = 'Latitude must be between -90 and 90.';
  if (d.longitude.trim() && Math.abs(Number(d.longitude)) > 180) errors.longitude = 'Longitude must be between -180 and 180.';
  for (const [a, b] of [['latitude', 'longitude'], ['sourceX', 'sourceY']] as const) {
    if (!!d[a].trim() !== !!d[b].trim()) errors[d[a].trim() ? b : a] = 'Enter both coordinates, or leave both unknown.';
  }
  if (number(d.chainageStart) !== null && number(d.chainageEnd) !== null && Number(d.chainageEnd) < Number(d.chainageStart)) errors.chainageEnd = 'The end must not precede the start. Keep the source direction separately.';
  if (d.precision === 'day' && !validDate(d.day)) errors.day = 'Choose a valid observation date.';
  if (d.precision === 'month' && (!/^\d{4}-(0[1-9]|1[0-2])$/.test(d.month) || d.month.startsWith('0000'))) errors.month = 'Choose the observed month and year.';
  if (d.precision === 'interval') {
    if (!validDate(d.periodStart)) errors.periodStart = 'Choose a valid period start.';
    if (!validDate(d.periodEnd)) errors.periodEnd = 'Choose a valid period end.';
    if (!errors.periodStart && !errors.periodEnd && d.periodEnd < d.periodStart) errors.periodEnd = 'The period end must not precede its start.';
  }
  return errors;
}

export function submissionBlocker(d: Draft, dataset?: DatasetRecord): string | null {
  if (!dataset || dataset.state === 'not_acquired') return 'Select an available dataset version in Settings before sending.';
  if (dataset.state === 'simulation' && d.origin !== 'simulation') return 'Choose simulation evidence for the simulation dataset.';
  if (dataset.state !== 'simulation' && d.origin === 'simulation') return 'Select the simulation dataset for generated observations.';
  if (d.origin === 'field' && dataset.dataset_id !== 'field-notes') return 'Select the field-notes dataset for an actual visit.';
  if (!dataset.source_ids.includes(d.sourceId) || !d.sourceId.trim() || d.sourceId.trim() === 'unconfigured') return 'Choose a registered source from the selected dataset before sending.';
  return null;
}

export function buildObservation(d: Draft, dataset: DatasetRecord, observationId: string): Observation {
  if (Object.keys(validateDraft(d)).length || submissionBlocker(d, dataset) || !observationId.trim()) throw new Error('Draft is not ready');
  const located = !!d.latitude.trim() && !!d.longitude.trim();
  const nativeXY = !!d.sourceX.trim() && !!d.sourceY.trim();
  const value: Observation = {
    observation_id: observationId, dataset_id: dataset.dataset_id, dataset_version: dataset.version, source_id: d.sourceId, source_locator: d.sourceLocator,
    source_row_order: number(d.sourceRow), source_record_id: optional(d.sourceRecord), asset_id: optional(d.assetId),
    road_name_raw: optional(d.roadName), category_raw: optional(d.category), severity: d.severity || null,
    source_direction_raw: optional(d.direction), source_station_raw: optional(d.station), direction_reference: optional(d.directionReference),
    chainage_start_m: number(d.chainageStart), chainage_end_m: number(d.chainageEnd),
    observation_date: d.precision === 'day' ? d.day : null,
    observed_period_start: d.precision === 'interval' ? d.periodStart : null, observed_period_end: d.precision === 'interval' ? d.periodEnd : null,
    date_precision: d.precision, source_date_raw: optional(d.sourceDateRaw) ?? (d.precision === 'month' ? d.month : null),
    report_year: number(d.reportYear), publication_year: number(d.publicationYear),
    latitude: number(d.latitude), longitude: number(d.longitude), source_x: number(d.sourceX), source_y: number(d.sourceY), source_crs_raw: optional(d.sourceCrs),
    georeference_status: located ? 'candidate' : 'unlocated',
    verification_status: dataset.state === 'simulation' ? 'synthetic_test_only' : d.origin === 'field' ? 'unreviewed_field_observation' : located ? 'historical_documented_provisional_georeference' : nativeXY ? 'historical_documented_crs_unconfirmed' : 'historical_documented_unmatched',
    gps_accuracy_m: number(d.gpsAccuracy), photo_reference: optional(d.photoReference), reviewer: null, reviewed_at: null,
    // Preserve entered text and the selected version without extending the shared HTTP model.
    raw_payload: { entry_kind: d.kind, evidence_origin: d.origin, selected_dataset_version: dataset.version, entered_values: { ...d } },
  };
  if (!matchesSchema('Observation', value)) throw new Error('Draft does not match the observation schema');
  return value;
}

export const firstStepFields: Field[] = ['kind', 'category', 'roadName', 'severity'];
