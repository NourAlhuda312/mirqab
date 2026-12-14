import { expect, it } from 'vitest';
import { completedState, failedState } from './requestState';
import { ApiError } from './client';
import { chatResult } from '../test/fixtures';

it('distinguishes empty successful data from absent/unavailable data', () => {
  expect(completedState({ datasets: [] }).status).toBe('empty');
  expect(failedState(new ApiError('DATA_NOT_READY')).status).toBe('unavailable');
  expect(failedState(new ApiError('NETWORK_ERROR')).status).toBe('error');
});
it('preserves no_path and insufficient_evidence before examining empty features', () => {
  expect(completedState(chatResult('', 'no_path')).status).toBe('no_path');
  expect(completedState(chatResult('', 'insufficient_evidence')).status).toBe('insufficient_evidence');
  expect(completedState(chatResult()).status).toBe('success');
});
it('does not hide unlocated records behind an empty map result', () => {
  expect(completedState({ data: { features: { features: [] }, unlocated_record_ids: [] } }).status).toBe('empty');
  expect(completedState({ data: { features: { features: [] }, unlocated_record_ids: ['unlocated-1'] } }).status).toBe('success');
});
