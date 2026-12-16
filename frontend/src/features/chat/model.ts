import type { ApiSchemas, OperationOutput } from '../../api/client';

export type ChatResult = OperationOutput<'query_chat'>;
export type Citation = ApiSchemas['Citation'];

/** Presentation labels describe the service's classification, not a UI verification. */
export const evidenceLabels: Record<Citation['evidence_class'], string> = {
  historical_documented_unmatched: 'Historical · spatial match not established',
  historical_documented_crs_unconfirmed: 'Historical · coordinate system unconfirmed',
  historical_documented_provisional_georeference: 'Historical · provisional location',
  osm_mapped_attribute_not_field_verified: 'OSM attribute · not field verified',
  verified_current: 'Current verification reported by the service',
  unverified_osm_map_feedback_not_maintenance_observation: 'OSM feedback · not a maintenance observation',
  synthetic_test_only: 'Synthetic · test only',
  reviewed_report_not_field_verified:'Reviewed report · field verification not established',
  unreviewed_field_observation:'Unreviewed field observation',
};

/** Do not turn ambiguous, credential-bearing or non-HTTP source text into a link. */
export function safeSourceUrl(value: string | null): string | null {
  if (!value || !/^https?:\/\//i.test(value) || /[\u0000-\u0020\u007f\\]/.test(value)) return null;
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol) || !url.hostname || url.username || url.password) return null;
    return url.href;
  } catch { return null; }
}

export function chatRecords(result: ChatResult) {
  const unlocated = new Set(result.data.unlocated_record_ids);
  for (const feature of result.data.features.features) if (feature.geometry === null) unlocated.add(feature.id);
  return {
    unlocatedIds: [...unlocated],
    features: result.data.features.features.map(feature => ({
      id: feature.id, locationLabel: unlocated.has(feature.id) ? 'No usable location returned' : 'Geometry supplied; not reviewed here',
    })),
  };
}
