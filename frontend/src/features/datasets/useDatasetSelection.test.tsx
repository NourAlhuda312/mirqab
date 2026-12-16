import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { createApiClient } from '../../api/client';
import { deferred, errorReply, reply } from '../../test/fixtures';
import { catalog, record, workspace } from './fixtures';
import { useDatasetSelection } from './useDatasetSelection';

function setup(fetchImpl: typeof fetch) {
  const client = createApiClient({ fetchImpl:async (url,init)=>String(url).endsWith('/v1/workspace')?reply(workspace()):fetchImpl(url,init) });
  return renderHook(() => useDatasetSelection(client));
}
it('loads on demand and requests fresh metadata without selecting a dataset automatically', async () => {
  const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(reply(catalog(record(), record({ version: 'v2' }))));
  const { result } = setup(fetchImpl); expect(fetchImpl).not.toHaveBeenCalled();
  await act(async () => { await result.current.load(); });
  expect(fetchImpl.mock.calls[0][1]).toMatchObject({ method: 'GET', cache: 'no-store' });
  expect(result.current.datasetIds).toEqual(['TEST_DATA_A']); expect(result.current.selected).toBeUndefined();
  act(() => result.current.chooseDataset('TEST_DATA_A')); expect(result.current.selected).toBeUndefined();
  expect(result.current.versions).toEqual(['v1','v2']);
  act(() => result.current.chooseVersion('v1')); expect(result.current.selected?.record_count).toBeNull();
  expect(result.current.analysisReady).toBe(false);
});
it('resets version and historical consent when switching datasets', async () => {
  const { result } = setup(vi.fn<typeof fetch>().mockResolvedValue(reply(catalog(record(), record({ dataset_id: 'TEST_DATA_B', state: 'verified_current' })))));
  await act(async () => { await result.current.load(); });
  act(() => result.current.chooseDataset('TEST_DATA_A')); act(() => result.current.chooseVersion('v1')); act(() => result.current.setIncludeHistorical(true));
  const before = result.current.scope;
  act(() => result.current.chooseDataset('TEST_DATA_B'));
  expect(result.current.version).toBe(''); expect(result.current.includeHistorical).toBe(false); expect(result.current.selected).toBeUndefined(); expect(result.current.scope).not.toBe(before);
});
it('invalidates scope even for partial selection before a version is chosen', async () => {
  const { result } = setup(vi.fn<typeof fetch>().mockResolvedValue(reply(catalog(record()))));
  await act(async () => { await result.current.load(); }); const before = result.current.scope;
  act(() => result.current.chooseDataset('TEST_DATA_A')); expect(result.current.scope).not.toBe(before); expect(result.current.selected).toBeUndefined();
});
it('withholds the old record during refresh and never silently switches to a newer version', async () => {
  const next = deferred<Response>(); const fetchImpl = vi.fn<typeof fetch>().mockResolvedValueOnce(reply(catalog(record()))).mockReturnValueOnce(next.promise);
  const { result } = setup(fetchImpl); await act(async () => { await result.current.load(); });
  act(() => result.current.chooseDataset('TEST_DATA_A')); act(() => result.current.chooseVersion('v1'));
  const before = result.current.scope; let refresh!: Promise<unknown>;
  act(() => { refresh = result.current.load(); }); expect(result.current.selected).toBeUndefined(); expect(result.current.scope).not.toBe(before);
  await act(async () => { next.resolve(reply(catalog(record({ version: 'v2' })))); await refresh; });
  expect(result.current.datasetId).toBe('TEST_DATA_A'); expect(result.current.version).toBe(''); expect(result.current.selected).toBeUndefined();
});
it('drops metadata when the service fails instead of keeping a stale selection active', async () => {
  const fetchImpl = vi.fn<typeof fetch>().mockResolvedValueOnce(reply(catalog(record()))).mockResolvedValueOnce(errorReply('NOT_IMPLEMENTED', 501));
  const { result } = setup(fetchImpl); await act(async () => { await result.current.load(); });
  act(() => result.current.chooseDataset('TEST_DATA_A')); act(() => result.current.chooseVersion('v1'));
  await act(async () => { await result.current.load(); });
  expect(result.current.state.status).toBe('unavailable'); expect(result.current.selected).toBeUndefined(); expect(result.current.datasetIds).toEqual([]);
});
it('ignores a previous catalogue request that resolves after its replacement', async () => {
  const first = deferred<Response>(); const fetchImpl = vi.fn<typeof fetch>().mockReturnValueOnce(first.promise).mockResolvedValueOnce(reply(catalog(record({ dataset_id: 'TEST_NEW' }))));
  const { result } = setup(fetchImpl); let old!: Promise<unknown>;
  act(() => { old = result.current.load(); }); await act(async () => { await result.current.load(); });
  await act(async () => { first.resolve(reply(catalog(record({ dataset_id: 'TEST_OLD' })))); await old; });
  expect(result.current.datasetIds).toEqual(['TEST_NEW']);
});
