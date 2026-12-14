import { ApiError } from './client';

export type RequestState<T> =
  | { status: 'idle' | 'loading' | 'cancelled' }
  | { status: 'success' | 'empty' | 'no_path' | 'insufficient_evidence'; data: T }
  | { status: 'unavailable' | 'error'; error: ApiError };

export function failedState<T>(error: unknown): RequestState<T> {
  const failure = error instanceof ApiError ? error : new ApiError('NETWORK_ERROR');
  if (failure.code === 'CANCELLED') return { status: 'cancelled' };
  return { status: ['NOT_IMPLEMENTED', 'DATA_NOT_READY', 'PROVIDER_UNAVAILABLE', 'SELECTION_REQUIRED'].includes(failure.code) ? 'unavailable' : 'error', error: failure };
}

/** Interpret status before checking for empty collections: no_path is never a zero-issue success. */
export function completedState<T>(data: T): RequestState<T> {
  if (data && typeof data === 'object') {
    if ('status' in data && (data.status === 'no_path' || data.status === 'insufficient_evidence')) return { status: data.status, data };
    if ('datasets' in data && Array.isArray(data.datasets) && data.datasets.length === 0) return { status: 'empty', data };
    // ChatResult also has features; an empty map is not an empty answer.
    if ('data' in data && data.data && typeof data.data === 'object' && !('answer' in data.data) && 'features' in data.data) {
      const collection = data.data.features;
      if (collection && typeof collection === 'object' && 'features' in collection && Array.isArray(collection.features) && collection.features.length === 0 && 'unlocated_record_ids' in data.data && Array.isArray(data.data.unlocated_record_ids) && data.data.unlocated_record_ids.length === 0) return { status: 'empty', data };
    }
  }
  return { status: 'success', data };
}
