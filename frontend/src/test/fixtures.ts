import type { OperationInput, OperationOutput } from '../api/client';

export const requestId = '4e9f4bc0-4f3c-4b3e-a27d-5e3c66ad4331';
export const context = { dataset_version: 'TEST_ONLY_DATASET_V1', aoi_id: 'TEST_ONLY_AOI', include_historical: false };
export const chatInput: OperationInput<'query_chat'> = { ...context, question: 'Test question', language: 'en' };
export function chatResult(answer = 'TEST_ONLY_ANSWER', status: 'completed' | 'no_path' | 'insufficient_evidence' = 'completed'): OperationOutput<'query_chat'> {
  return { request_id: requestId, status, data: { answer, features: { type: 'FeatureCollection', features: [] }, unlocated_record_ids: [], tool_trace: [] }, citations: [], warnings: [], provenance: { dataset_version: context.dataset_version, method_version: 'TEST_ONLY', corpus_version: null, embedding_version: null, network_version: null, aoi_version: null, computed_at: '2026-12-13T00:00:00Z', cache_hit: false } };
}
export function reply(payload: unknown, status = 200) { return new Response(JSON.stringify(payload), { status, headers: { 'Content-Type': 'application/json' } }); }
export function errorReply(code: string, status: number, message = 'Do not display this internal detail') { return reply({ error: { code, message, request_id: requestId } }, status); }
export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
