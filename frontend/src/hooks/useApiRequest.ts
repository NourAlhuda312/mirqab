import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { completedState, failedState } from '../api/requestState';
import type { RequestState } from '../api/requestState';

/** Each selection scope owns its requests. Cancelling, replacing, or unmounting invalidates them. */
export function useApiRequest<T>(scope = '') {
  const [snapshot, setSnapshot] = useState<{ scope: string; value: RequestState<T> }>({ scope, value: { status: 'idle' } });
  const sequence = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const mounted = useRef(false);
  const activeScope = useRef(scope);

  const invalidate = useCallback(() => { sequence.current++; controller.current?.abort(); controller.current = null; }, []);
  useLayoutEffect(() => {
    mounted.current = true; activeScope.current = scope; invalidate();
    setSnapshot({ scope, value: { status: 'idle' } });
    return () => { mounted.current = false; invalidate(); };
  }, [scope, invalidate]);

  const cancel = useCallback(() => {
    invalidate();
    if (mounted.current) setSnapshot({ scope: activeScope.current, value: { status: 'cancelled' } });
  }, [invalidate]);
  const reset = useCallback(() => {
    invalidate();
    if (mounted.current) setSnapshot({ scope: activeScope.current, value: { status: 'idle' } });
  }, [invalidate]);
  const run = useCallback(async (task: (signal: AbortSignal) => Promise<T>): Promise<RequestState<T> | undefined> => {
    invalidate();
    const token = sequence.current;
    const requestScope = activeScope.current;
    const abort = new AbortController(); controller.current = abort;
    setSnapshot({ scope: requestScope, value: { status: 'loading' } });
    let result: RequestState<T>;
    try { result = completedState(await task(abort.signal)); }
    catch (error) { result = failedState(error); }
    if (!mounted.current || sequence.current !== token || activeScope.current !== requestScope) return undefined;
    controller.current = null;
    setSnapshot({ scope: requestScope, value: result });
    return result;
  }, [invalidate]);
  return { state: snapshot.scope === scope ? snapshot.value : { status: 'idle' } as RequestState<T>, run, cancel, reset };
}
