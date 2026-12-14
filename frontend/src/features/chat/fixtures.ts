// Synthetic source metadata and positions exclusively for tests, not campus evidence.
import { chatResult } from '../../test/fixtures';
import type { Citation } from './model';

export const citation = (changes: Partial<Citation> = {}): Citation => ({
  source_id: 'TEST_ONLY_SOURCE_2018', source_title: 'TEST_ONLY_TITLE <b>literal</b>', source_url: 'https://example.org/TEST_ONLY_REPORT.pdf',
  locator: ' TEST_ONLY_PAGE_5 · 0+050 → 0+075 ', evidence_class: 'historical_documented_crs_unconfirmed',
  observation_period_raw: 'TEST_ONLY_OBSERVED_PERIOD_2017', publication_year: 2018, ...changes,
});
export function evidenceResult() {
  const result = chatResult('TEST_ONLY_CITED_ANSWER');
  result.citations = [citation()];
  result.warnings = ['TEST_ONLY_WARNING <img src=x onerror=alert(1)>'];
  result.provenance = { ...result.provenance, method_version: 'TEST_ONLY_METHOD_V2', corpus_version: 'TEST_ONLY_CORPUS_V3', embedding_version: 'TEST_ONLY_EMBEDDING_V4', network_version: 'TEST_ONLY_NETWORK_V5', aoi_version: 'TEST_ONLY_AREA_V6', cache_hit: true };
  result.data.unlocated_record_ids = ['TEST_ONLY_UNLOCATED', 'TEST_ONLY_UNLOCATED'];
  result.data.features.features = [{ type: 'Feature', id: 'TEST_ONLY_NULL_GEOMETRY', geometry: null, properties: {} },
    { type: 'Feature', id: 'TEST_ONLY_PROVIDED_GEOMETRY', geometry: { type: 'Point', coordinates: [0, 0] }, properties: {} }];
  result.data.tool_trace = [{ tool: 'TEST_ONLY_SEARCH', status: 'completed', duration_ms: 0 }, { tool: 'TEST_ONLY_ROUTE', status: 'no_path', duration_ms: 10 }];
  return result;
}
