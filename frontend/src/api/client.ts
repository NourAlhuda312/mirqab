import operations from './generated/operations.json';
import type { OperationId, OperationInput, OperationOutput } from './generated/operations';
import type { ApiSchemas } from './generated/types';
import { matchesSchema } from './validation';

export type { OperationId, OperationInput, OperationOutput, ApiSchemas };
export type ApiErrorCode = ApiSchemas['Error']['error']['code'] | 'NETWORK_ERROR' | 'CANCELLED' | 'INVALID_REQUEST' | 'INVALID_RESPONSE' | 'HTTP_ERROR' | 'SELECTION_REQUIRED';

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status?: number;
  readonly requestId?: string;
  constructor(code: ApiErrorCode, options: { status?: number; requestId?: string } = {}) {
    super(code); this.name = 'ApiError'; this.code = code;
    this.status = options.status; this.requestId = options.requestId;
  }
}

export type RequestOptions = { signal?: AbortSignal; timeoutMs?: number; cache?: RequestCache; reviewerToken?: string };
type ClientOptions = { baseUrl?: string; timeoutMs?: number; fetchImpl?: typeof fetch };
type DefinitionName = keyof ApiSchemas;
const configuredBase = import.meta.env.VITE_API_BASE_URL;
const defaultBase = configuredBase === 'same-origin' ? window.location.origin : configuredBase || 'http://localhost:8000';

function timeoutValue(value: number) {
  if (!Number.isFinite(value) || value <= 0 || value > 2_147_483_647) throw new RangeError('timeoutMs must be a positive finite timer duration');
  return value;
}

export function createApiClient({ baseUrl = defaultBase, timeoutMs = 30_000, fetchImpl = (...args) => globalThis.fetch(...args) }: ClientOptions = {}) {
  const base = baseUrl.trim().replace(/\/+$/, '');
  if (!/^https?:\/\/[^\s/?#]+(?:\/[^?#]*)?$/i.test(base) && !/^\/(?!\/)[^?#\s]*$/.test(base)) throw new Error('API base URL must be HTTP(S) or an origin-relative path');
  timeoutValue(timeoutMs);

  async function request<K extends OperationId>(operation: K, input: OperationInput<K>, options: RequestOptions = {}): Promise<OperationOutput<K>> {
    const declaration = operations.find(item => item.id === operation);
    if (!declaration || (declaration.input ? !matchesSchema(declaration.input as DefinitionName, input) : input !== undefined)) throw new ApiError('INVALID_REQUEST');
    let body: string | undefined;
    try { body = declaration.input ? JSON.stringify(input) : undefined; }
    catch { throw new ApiError('INVALID_REQUEST'); }
    const duration = timeoutValue(options.timeoutMs ?? timeoutMs);
    const controller = new AbortController();
    let abortCode: 'CANCELLED' | 'TIMEOUT' = 'CANCELLED';
    let rejectAbort: (error: ApiError) => void = () => {};
    const interrupted = new Promise<never>((_, reject) => { rejectAbort = reject; });
    function interrupt(code: 'CANCELLED' | 'TIMEOUT') {
      if (controller.signal.aborted) return;
      abortCode = code; controller.abort(); rejectAbort(new ApiError(code));
    }
    const externalAbort = () => interrupt('CANCELLED');
    options.signal?.addEventListener('abort', externalAbort, { once: true });
    const timer = setTimeout(() => interrupt('TIMEOUT'), duration);
    try {
      if (options.signal?.aborted) interrupt('CANCELLED');
      // The race spans reading/validating the response body, even with a fetch implementation
      // that ignores AbortSignal. Consumers also guard against stale results at the hook boundary.
      const task = async (): Promise<OperationOutput<K>> => {
        if (controller.signal.aborted) throw new ApiError(abortCode);
        const response = await fetchImpl(base + declaration.path, {
          method: declaration.method, signal: controller.signal, ...(options.cache ? { cache: options.cache } : {}), credentials: 'omit',
          headers: { Accept: 'application/json', ...(options.reviewerToken ? { Authorization: `Bearer ${options.reviewerToken}` } : {}), ...(declaration.input ? { 'Content-Type': 'application/json' } : {}) },
          ...(declaration.input ? { body } : {}),
        });
        let payload: unknown;
        try { payload = await response.json(); }
        catch { throw new ApiError(response.ok ? 'INVALID_RESPONSE' : 'HTTP_ERROR', { status: response.status }); }
        if (!response.ok) {
          if (matchesSchema('Error', payload)) throw new ApiError(payload.error.code, { status: response.status, requestId: payload.error.request_id });
          throw new ApiError('HTTP_ERROR', { status: response.status });
        }
        if (!/^application\/(?:[\w.-]+\+)?json(?:;|$)/i.test(response.headers.get('content-type') || '') || !matchesSchema(declaration.output as DefinitionName, payload)) throw new ApiError('INVALID_RESPONSE', { status: response.status });
        // The operation lookup and runtime validation above tie this value to the generated map.
        return payload as OperationOutput<K>;
      };
      return await Promise.race([task(), interrupted]);
    } catch (error) {
      if (controller.signal.aborted) throw new ApiError(abortCode);
      if (error instanceof ApiError) throw error;
      throw new ApiError('NETWORK_ERROR');
    } finally {
      clearTimeout(timer); options.signal?.removeEventListener('abort', externalAbort);
    }
  }
  return { request };
}

export type ApiClient = ReturnType<typeof createApiClient>;
export const apiClient = createApiClient();
