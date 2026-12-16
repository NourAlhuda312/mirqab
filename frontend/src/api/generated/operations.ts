// Generated from backend/app/schema. Run npm run api:generate; do not edit by hand.
import type { ApiSchemas } from './types';

export interface OperationMap {
  list_datasets: { input: undefined; output: ApiSchemas['DatasetResult'] };
  create_observation: { input: ApiSchemas['Observation']; output: ApiSchemas['ObservationResult'] };
  search_assets: { input: ApiSchemas['SearchInput']; output: ApiSchemas['SearchResult'] };
  find_nearby_issues: { input: ApiSchemas['NearbyInput']; output: ApiSchemas['SearchResult'] };
  rank_maintenance: { input: ApiSchemas['PriorityInput']; output: ApiSchemas['PriorityResult'] };
  compute_route: { input: ApiSchemas['RouteInput']; output: ApiSchemas['RouteResult'] };
  retrieve_evidence: { input: ApiSchemas['RagInput']; output: ApiSchemas['RagResult'] };
  query_chat: { input: ApiSchemas['ChatInput']; output: ApiSchemas['ChatResult'] };
  describe_workspace: { input: ApiSchemas['WorkspaceInput']; output: ApiSchemas['WorkspaceResult'] };
  list_report_reviews: { input: ApiSchemas['ReviewQueueInput']; output: ApiSchemas['ReviewQueueResult'] };
  get_report_review: { input: ApiSchemas['ReviewDetailInput']; output: ApiSchemas['ReviewDetailResult'] };
  decide_report_review: { input: ApiSchemas['ReviewDecisionInput']; output: ApiSchemas['ReviewResult'] };
  plan_maintenance_tour: { input: ApiSchemas['TourInput']; output: ApiSchemas['TourResult'] };
}
export type OperationId = keyof OperationMap;
export type OperationInput<K extends OperationId> = OperationMap[K]['input'];
export type OperationOutput<K extends OperationId> = OperationMap[K]['output'];
