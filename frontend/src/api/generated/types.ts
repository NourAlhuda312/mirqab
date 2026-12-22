// Generated from backend/app/schema. Run npm run api:generate; do not edit by hand.

export type EvidenceClass =
  | 'historical_documented_unmatched'
  | 'historical_documented_crs_unconfirmed'
  | 'historical_documented_provisional_georeference'
  | 'osm_mapped_attribute_not_field_verified'
  | 'verified_current'
  | 'unverified_osm_map_feedback_not_maintenance_observation'
  | 'synthetic_test_only'
  | 'unreviewed_field_observation'
  | 'reviewed_report_not_field_verified';

export interface ApiSchemas {
  EvidenceClass: EvidenceClass;
  Error: Error;
  Provenance: Provenance;
  Citation: Citation;
  FeatureCollection: FeatureCollection;
  Observation: Observation;
  SearchInput: SearchInput;
  NearbyInput: NearbyInput;
  PriorityInput: PriorityInput;
  RouteInput: RouteInput;
  RagInput: RagInput;
  ChatInput: ChatInput;
  SearchResult: SearchResult;
  PriorityResult: PriorityResult;
  RouteResult: RouteResult;
  RagResult: RagResult;
  ChatResult: ChatResult;
  DatasetResult: DatasetResult;
  ObservationResult: ObservationResult;
  Health: Health;
  WorkspaceInput: WorkspaceInput;
  WorkspaceResult: WorkspaceResult;
  MapChatContext: MapChatContext;
  ReviewDecisionInput: ReviewDecisionInput;
  ReviewDecision: ReviewDecision;
  ReviewRecord: ReviewRecord;
  ReviewQueueInput: ReviewQueueInput;
  ReviewQueueResult: ReviewQueueResult;
  ReviewDetailInput: ReviewDetailInput;
  ReviewResult: ReviewResult;
  ReviewDetailResult: ReviewDetailResult;
  TourInput: TourInput;
  TourResult: TourResult;
}
export interface Error {
  error: {
    code:
      | 'NOT_IMPLEMENTED'
      | 'INVALID_ARGUMENT'
      | 'DATA_NOT_READY'
      | 'INSUFFICIENT_EVIDENCE'
      | 'PROVIDER_UNAVAILABLE'
      | 'TIMEOUT'
      | 'NOT_FOUND'
      | 'AUTH_REQUIRED'
      | 'CONFLICT';
    message: string;
    request_id: string;
  };
}
export interface Provenance {
  dataset_version: string;
  method_version: string;
  corpus_version: string | null;
  embedding_version: string | null;
  network_version: string | null;
  aoi_version: string | null;
  computed_at: string;
  cache_hit: boolean;
}
export interface Citation {
  source_id: string;
  source_title: string;
  source_url: string | null;
  locator: string;
  evidence_class: EvidenceClass;
  observation_period_raw: string | null;
  publication_year: number | null;
}
export interface FeatureCollection {
  type: 'FeatureCollection';
  features: {
    type: 'Feature';
    id: string;
    geometry: {
      [k: string]: unknown;
    } | null;
    properties: {
      [k: string]: unknown;
    };
  }[];
}
export interface Observation {
  observation_id: string;
  dataset_id: string;
  source_id: string;
  source_locator: string;
  source_row_order: number | null;
  source_record_id: string | null;
  asset_id: string | null;
  road_name_raw: string | null;
  source_direction_raw: string | null;
  source_station_raw: string | null;
  chainage_start_m: number | null;
  chainage_end_m: number | null;
  direction_reference: string | null;
  category_raw: string | null;
  severity: 'low' | 'medium' | 'high' | null;
  observation_date: string | null;
  observed_period_start: string | null;
  observed_period_end: string | null;
  date_precision: 'day' | 'month' | 'interval' | 'unknown';
  source_date_raw: string | null;
  report_year: number | null;
  publication_year: number | null;
  latitude: number | null;
  longitude: number | null;
  source_x: number | null;
  source_y: number | null;
  source_crs_raw: string | null;
  georeference_status: 'unlocated' | 'candidate' | 'verified';
  verification_status: EvidenceClass;
  gps_accuracy_m: number | null;
  photo_reference: string | null;
  reviewer: string | null;
  reviewed_at: string | null;
  raw_payload: {
    [k: string]: unknown;
  };
  dataset_version?: string;
}
export interface SearchInput {
  dataset_version: string;
  aoi_id: string;
  include_historical: boolean;
  limit: number;
}
export interface NearbyInput {
  dataset_version: string;
  aoi_id: string;
  observation_id: string;
  radius_m: number;
  include_historical: boolean;
}
export interface PriorityInput {
  dataset_version: string;
  aoi_id: string;
  cohort: 'verified_current' | 'historical_2018_network' | 'historical_2024_sections' | 'synthetic_test_only';
  weights: {
    condition: number;
    exposure: number;
    accessibility: number;
  };
  method_version: string;
  limit: number;
}
export interface RouteInput {
  dataset_version: string;
  network_version: string;
  start_vertex_id: number;
  end_vertex_id: number;
  mode: 'pedestrian' | 'vehicle';
  cost_profile: 'distance_m';
}
export interface RagInput {
  question: string;
  corpus_version: string;
  top_k: number;
  language: 'ar' | 'en';
}
export interface ChatInput {
  question: string;
  dataset_version: string;
  aoi_id: string;
  language: 'ar' | 'en';
  include_historical: boolean;
  map_context?: MapChatContext;
  /**
   * @maxItems 4
   */
  previous_questions?: [] | [string] | [string, string] | [string, string, string] | [string, string, string, string];
}
export interface MapChatContext {
  report_id?: string;
  street?: string;
  category?: 'Pothole' | 'Cracking' | 'Uneven paving' | 'Obstruction' | 'Surface wear' | 'Other';
  /**
   * @minItems 4
   * @maxItems 4
   */
  bounds?: [number, number, number, number];
  include_simulation: boolean;
  include_pending: boolean;
  include_reviewed?: boolean;
}
export interface SearchResult {
  request_id: string;
  status: 'completed' | 'insufficient_evidence' | 'no_path';
  data: {
    features: FeatureCollection;
    unlocated_record_ids: string[];
    next_cursor: string | null;
  };
  citations: Citation[];
  warnings: string[];
  provenance: Provenance;
}
export interface PriorityResult {
  request_id: string;
  status: 'completed' | 'insufficient_evidence' | 'no_path';
  data: {
    ranked_items: {
      asset_id: string;
      rank: number;
      score: number;
      components: {
        [k: string]: number;
      };
      evidence_ids: string[];
    }[];
    excluded_record_ids: string[];
    features: FeatureCollection;
  };
  citations: Citation[];
  warnings: string[];
  provenance: Provenance;
}
export interface RouteResult {
  request_id: string;
  status: 'completed' | 'insufficient_evidence' | 'no_path';
  data: {
    vertex_ids: number[];
    edge_ids: number[];
    total_cost_m: number | null;
    features: FeatureCollection;
  };
  citations: Citation[];
  warnings: string[];
  provenance: Provenance;
}
export interface RagResult {
  request_id: string;
  status: 'completed' | 'insufficient_evidence' | 'no_path';
  data: {
    passages: {
      chunk_id: string;
      text: string;
      citation: Citation;
      retrieval_score: number;
    }[];
  };
  citations: Citation[];
  warnings: string[];
  provenance: Provenance;
}
export interface ChatResult {
  request_id: string;
  status: 'completed' | 'insufficient_evidence' | 'no_path';
  data: {
    answer: string;
    features: FeatureCollection;
    unlocated_record_ids: string[];
    tool_trace: {
      tool: string;
      status: 'completed' | 'insufficient_evidence' | 'no_path';
      duration_ms: number;
    }[];
    answer_mode?: 'local' | 'groq' | 'local_fallback';
    generation_model?: string | null;
    /**
     * @maxItems 20
     */
    grounded_facts?:
      | []
      | [
          {
            id: string;
            text: string;
          }
        ]
      | [
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          }
        ]
      | [
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          }
        ]
      | [
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          }
        ]
      | [
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          }
        ]
      | [
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          }
        ]
      | [
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          }
        ]
      | [
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          }
        ]
      | [
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          }
        ]
      | [
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          }
        ]
      | [
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          }
        ]
      | [
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          }
        ]
      | [
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          }
        ]
      | [
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          }
        ]
      | [
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          }
        ]
      | [
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          }
        ]
      | [
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          }
        ]
      | [
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          }
        ]
      | [
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          }
        ]
      | [
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          },
          {
            id: string;
            text: string;
          }
        ];
    presentation?: {
      kind: 'priority' | 'status' | 'scope' | 'identity';
      summary: string;
      status_label: string;
      status_kind: 'pending' | 'reviewed' | 'simulation' | 'scope';
      /**
       * @maxItems 4
       */
      metrics:
        | []
        | [
            {
              label: string;
              value: string;
            }
          ]
        | [
            {
              label: string;
              value: string;
            },
            {
              label: string;
              value: string;
            }
          ]
        | [
            {
              label: string;
              value: string;
            },
            {
              label: string;
              value: string;
            },
            {
              label: string;
              value: string;
            }
          ]
        | [
            {
              label: string;
              value: string;
            },
            {
              label: string;
              value: string;
            },
            {
              label: string;
              value: string;
            },
            {
              label: string;
              value: string;
            }
          ];
      /**
       * @maxItems 3
       */
      factors:
        | []
        | [
            {
              label: string;
              value: number;
              weight: number;
              contribution: number;
            }
          ]
        | [
            {
              label: string;
              value: number;
              weight: number;
              contribution: number;
            },
            {
              label: string;
              value: number;
              weight: number;
              contribution: number;
            }
          ]
        | [
            {
              label: string;
              value: number;
              weight: number;
              contribution: number;
            },
            {
              label: string;
              value: number;
              weight: number;
              contribution: number;
            },
            {
              label: string;
              value: number;
              weight: number;
              contribution: number;
            }
          ];
      caveat: string;
      /**
       * @maxItems 3
       */
      suggested_questions: [] | [string] | [string, string] | [string, string, string];
    };
  };
  citations: Citation[];
  warnings: string[];
  provenance: Provenance;
}
export interface DatasetResult {
  request_id: string;
  datasets: {
    dataset_id: string;
    version: string;
    state: 'not_acquired' | 'provisional' | 'historical' | 'verified_current' | 'simulation';
    record_count: number | null;
    source_ids: string[];
  }[];
}
export interface ObservationResult {
  request_id: string;
  observation_id: string;
  state: 'pending_review';
}
export interface Health {
  status: 'scaffold_alive';
  features_implemented: false;
  contract_version: '0.1.0';
}
export interface WorkspaceInput {
  dataset_version: string;
}
export interface WorkspaceResult {
  request_id: string;
  dataset_id: string;
  dataset_version: string;
  areas: {
    aoi_id: string;
    version: string;
    label: string;
    /**
     * @minItems 2
     * @maxItems 2
     */
    bounds: [[number, number], [number, number]];
  }[];
  networks: {
    network_version: string;
    modes: ('pedestrian' | 'vehicle')[];
    vertices: {
      vertex_id: number;
      latitude: number;
      longitude: number;
    }[];
  }[];
  observations: {
    observation_id: string;
    asset_id: string | null;
    source_id: string;
    category_raw: string | null;
    severity: 'low' | 'medium' | 'high' | null;
    verification_status: EvidenceClass;
    latitude: number | null;
    longitude: number | null;
    source_station_raw: string | null;
    source_direction_raw: string | null;
    source_x?: number | null;
    source_y?: number | null;
    source_crs_raw?: string | null;
    source_date_raw?: string | null;
    street?: string | null;
  }[];
  counts: {
    assets: number;
    observations: number;
    pending: number;
    historical_assessments: number;
  };
  warnings: string[];
  assessments?: {
    assessment_id: string | null;
    source_id: string | null;
    road_name_raw: string | null;
    source_direction_raw: string | null;
    source_station_raw: string | null;
    grain: string | null;
    method_version: string | null;
    source_locator: string | null;
    source_date_raw: string | null;
    chainage_start_m: number | null;
    chainage_end_m: number | null;
    pci: number | null;
    priority_index: number | null;
  }[];
  pending_reports?: {
    observation_id: string;
    category: string | null;
    street: string | null;
    latitude: number;
    longitude: number;
    description: string | null;
    landmark: string | null;
    review_state?: 'pending_review' | 'approved' | 'rejected';
    test_only?: boolean;
  }[];
  street_names?: string[];
}
export interface ReviewDecisionInput {
  decision_id: string;
  observation_id: string;
  decision: 'approved' | 'rejected';
  reason: string;
  location_checked: boolean;
  evidence_checked: boolean;
  duplicate_checked: boolean;
  evidence_summary: string;
  duplicate_of: string | null;
  latitude: number | null;
  longitude: number | null;
  condition: number | null;
  exposure: number | null;
  accessibility: number | null;
}
export interface ReviewDecision {
  decision_id: string;
  decision: 'approved' | 'rejected';
  reason: string;
  location_checked: boolean;
  evidence_checked: boolean;
  duplicate_checked: boolean;
  evidence_summary: string;
  duplicate_of: string | null;
  latitude: number | null;
  longitude: number | null;
  condition: number | null;
  exposure: number | null;
  accessibility: number | null;
  reviewer_name: string;
  decided_at: string;
}
export interface ReviewRecord {
  observation_id: string;
  source_id: string;
  category: string;
  street: string | null;
  latitude: number | null;
  longitude: number | null;
  description: string | null;
  landmark: string | null;
  source_locator: string | null;
  submitted_at: string;
  state: 'pending_review' | 'approved' | 'rejected';
  review: ReviewDecision | null;
}
export interface ReviewQueueInput {
  state: 'all' | 'pending_review' | 'approved' | 'rejected';
  limit: number;
}
export interface ReviewQueueResult {
  request_id: string;
  reviewer_name: string;
  reports: ReviewRecord[];
  has_more: boolean;
}
export interface ReviewDetailInput {
  observation_id: string;
  latitude?: number | null;
  longitude?: number | null;
}
export interface ReviewResult {
  request_id: string;
  reviewer_name: string;
  report: ReviewRecord;
}
export interface ReviewDetailResult {
  request_id: string;
  reviewer_name: string;
  report: ReviewRecord;
  duplicate_candidates: {
    observation_id: string;
    category: string | null;
    street: string | null;
    state: 'pending_review' | 'approved' | 'rejected';
    distance_m: number;
    description: string | null;
    submitted_at: string;
  }[];
  bounds: [[number, number], [number, number]] | null;
}
export interface TourInput {
  dataset_version: string;
  aoi_id: string;
  network_version: string;
  /**
   * @minItems 2
   * @maxItems 8
   */
  observation_ids:
    | [string, string]
    | [string, string, string]
    | [string, string, string, string]
    | [string, string, string, string, string]
    | [string, string, string, string, string, string]
    | [string, string, string, string, string, string, string]
    | [string, string, string, string, string, string, string, string];
  start_observation_id: string;
  objective: 'priority' | 'distance';
  mode: 'pedestrian' | 'vehicle';
  return_to_start: boolean;
}
export interface TourResult {
  request_id: string;
  status: 'completed' | 'no_path';
  data: {
    objective: 'priority' | 'distance';
    mode: 'pedestrian' | 'vehicle';
    return_to_start: boolean;
    algorithm: 'fixed-priority-order' | 'exact-directed-held-karp';
    /**
     * @maxItems 8
     */
    ordered_stops:
      | []
      | [
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          }
        ]
      | [
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          }
        ]
      | [
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          }
        ]
      | [
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          }
        ]
      | [
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          }
        ]
      | [
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          }
        ]
      | [
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          }
        ]
      | [
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          },
          {
            observation_id: string;
            review_decision_id: string;
            category: string;
            street: string | null;
            latitude: number;
            longitude: number;
            vertex_id: number;
            network_latitude: number;
            network_longitude: number;
            connection_distance_m: number;
            score: number;
          }
        ];
    /**
     * @maxItems 8
     */
    legs:
      | []
      | [
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          }
        ]
      | [
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          }
        ]
      | [
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          }
        ]
      | [
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          }
        ]
      | [
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          }
        ]
      | [
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          }
        ]
      | [
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          }
        ]
      | [
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          },
          {
            from_observation_id: string;
            to_observation_id: string;
            distance_m: number;
          }
        ];
    excluded: {
      observation_id: string;
      reason: 'no_nearby_network' | 'no_permitted_tour';
      distance_m: number | null;
    }[];
    total_distance_m: number | null;
    connection_distance_m: number;
    features: FeatureCollection;
  };
  citations: Citation[];
  warnings: string[];
  provenance: Provenance;
}
