import { describe, expect, it, vi } from 'vitest';
import { createApiClient } from './client';
import { chatInput, chatResult, deferred, errorReply, reply, requestId } from '../test/fixtures';

describe('API boundary', () => {
  it('uses the declared method/path and validates GET metadata without inventing data', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(reply({ request_id: requestId, datasets: [] }));
    const client = createApiClient({ baseUrl: 'https://example.test/api///', fetchImpl });
    expect(await client.request('list_datasets', undefined)).toEqual({ request_id: requestId, datasets: [] });
    expect(fetchImpl).toHaveBeenCalledWith('https://example.test/api/v1/datasets', expect.objectContaining({ method: 'GET', credentials: 'omit' }));
    expect(fetchImpl.mock.calls[0][1]).not.toHaveProperty('body');
  });
  it('sends selected language/context and returns the complete validated response', async () => {
    const payload = chatResult(); const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(reply(payload));
    const client = createApiClient({ fetchImpl });
    expect(await client.request('query_chat', { ...chatInput, language: 'ar' })).toEqual(payload);
    expect(JSON.parse(String(fetchImpl.mock.calls[0][1]?.body))).toEqual({ ...chatInput, language: 'ar' });
    expect(fetchImpl.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal);
  });
  it('rejects invalid or unknown request arguments before network I/O', async () => {
    const fetchImpl = vi.fn<typeof fetch>(); const client = createApiClient({ fetchImpl });
    await expect(client.request('query_chat', { ...chatInput, question: '' })).rejects.toMatchObject({ code: 'INVALID_REQUEST' });
    await expect(client.request('query_chat', { ...chatInput, extra: 'not in schema' } as typeof chatInput)).rejects.toMatchObject({ code: 'INVALID_REQUEST' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it.each([['NOT_IMPLEMENTED', 501], ['DATA_NOT_READY', 409], ['INVALID_ARGUMENT', 422], ['PROVIDER_UNAVAILABLE', 503]] as const)('preserves %s and a verified request reference', async (code, status) => {
    const client = createApiClient({ fetchImpl: vi.fn<typeof fetch>().mockResolvedValue(errorReply(code, status)) });
    await expect(client.request('query_chat', chatInput)).rejects.toMatchObject({ code, status, requestId });
  });
  it('rejects an answer-only success, malformed dates and missing provenance', async () => {
    const invalidDate = chatResult(); invalidDate.provenance.computed_at = 'not-a-date';
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValueOnce(reply({ data: { answer: 'Looks successful' } })).mockResolvedValueOnce(reply(invalidDate));
    const client = createApiClient({ fetchImpl });
    await expect(client.request('query_chat', chatInput)).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
    await expect(client.request('query_chat', chatInput)).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });
  it('does not display arbitrary HTML or non-schema error payloads as backend messages', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response('<html>gateway error</html>', { status: 502 })).mockResolvedValueOnce(reply({ error: { code: 'NOT_IMPLEMENTED', request_id: 'unverified' } }, 501));
    const client = createApiClient({ fetchImpl });
    await expect(client.request('query_chat', chatInput)).rejects.toMatchObject({ code: 'HTTP_ERROR', status: 502, requestId: undefined });
    await expect(client.request('query_chat', chatInput)).rejects.toMatchObject({ code: 'HTTP_ERROR', status: 501, requestId: undefined });
  });
  it('distinguishes offline from a service error', async () => {
    const client = createApiClient({ fetchImpl: vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch')) });
    await expect(client.request('query_chat', chatInput)).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  });
  it('cancels a fetch that ignores AbortSignal and does not start an already-aborted request', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockImplementation(() => new Promise(() => {}));
    const client = createApiClient({ fetchImpl }); const controller = new AbortController();
    const pending = client.request('query_chat', chatInput, { signal: controller.signal });
    const assertion = expect(pending).rejects.toMatchObject({ code: 'CANCELLED' }); controller.abort(); await assertion;
    await expect(client.request('query_chat', chatInput, { signal: controller.signal })).rejects.toMatchObject({ code: 'CANCELLED' });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
  it('keeps the timeout active while reading a stalled response body', async () => {
    vi.useFakeTimers();
    const body = deferred<unknown>();
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue({ ok: true, status: 200, json: () => body.promise } as Response);
    const client = createApiClient({ fetchImpl, timeoutMs: 50 });
    const pending = client.request('query_chat', chatInput);
    const assertion = expect(pending).rejects.toMatchObject({ code: 'TIMEOUT' });
    await vi.advanceTimersByTimeAsync(51); await assertion;
    body.resolve(chatResult()); await Promise.resolve();
  });
  it.each(['javascript:alert(1)', '//other-host.test', 'https://example.test?token=x'])('rejects unsafe/ambiguous base configuration %s', baseUrl => {
    expect(() => createApiClient({ baseUrl })).toThrow();
  });
});
