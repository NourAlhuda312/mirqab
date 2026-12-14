import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useApiRequest } from './useApiRequest';
import { deferred } from '../test/fixtures';

it('ignores a late response from a previous selection even when transport ignores abort', async () => {
  const old = deferred<string>(); const fresh = deferred<string>();
  const { result, rerender } = renderHook(({ scope }) => useApiRequest<string>(scope), { initialProps: { scope: 'dataset-a' } });
  let previous!: Promise<unknown>;
  act(() => { previous = result.current.run(() => old.promise); });
  expect(result.current.state.status).toBe('loading');
  rerender({ scope: 'dataset-b' }); expect(result.current.state.status).toBe('idle');
  let latest!: Promise<unknown>;
  act(() => { latest = result.current.run(() => fresh.promise); });
  await act(async () => { fresh.resolve('new'); await latest; });
  expect(result.current.state).toEqual({ status: 'success', data: 'new' });
  await act(async () => { old.resolve('old'); expect(await previous).toBeUndefined(); });
  expect(result.current.state).toEqual({ status: 'success', data: 'new' });
});
it('cancels the active signal and suppresses a later successful completion', async () => {
  const task = deferred<string>(); let signal!: AbortSignal;
  const { result } = renderHook(() => useApiRequest<string>());
  let pending!: Promise<unknown>;
  act(() => { pending = result.current.run(value => { signal = value; return task.promise; }); });
  act(() => result.current.cancel()); expect(signal.aborted).toBe(true);
  expect(result.current.state.status).toBe('cancelled');
  await act(async () => { task.resolve('late'); expect(await pending).toBeUndefined(); });
  expect(result.current.state.status).toBe('cancelled');
});
it('invalidates a previous request within the same selection', async () => {
  const task = deferred<string>(); const { result } = renderHook(() => useApiRequest<string>());
  let pending!: Promise<unknown>; act(() => { pending = result.current.run(() => task.promise); });
  await act(async () => { await result.current.run(async () => 'second'); });
  await act(async () => { task.resolve('first'); await pending; });
  expect(result.current.state).toEqual({ status: 'success', data: 'second' });
});
it('aborts on unmount without updating a removed consumer', async () => {
  const task = deferred<string>(); let signal!: AbortSignal;
  const { result, unmount } = renderHook(() => useApiRequest<string>());
  const pending = result.current.run(value => { signal = value; return task.promise; });
  unmount(); expect(signal.aborted).toBe(true); task.resolve('late');
  expect(await pending).toBeUndefined();
});
