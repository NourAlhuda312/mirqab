import { expect, it } from 'vitest';
import { matchesSchema } from './validation';
import examples from '../../../tests/fixtures/requests.json';

it('keeps native historical nulls and rejects non-finite geographic values without coercion', () => {
  const observation: Record<string, unknown> = structuredClone(examples.create_observation);
  expect(matchesSchema('Observation', observation)).toBe(true);
  expect(observation.latitude).toBeNull();
  observation.latitude = Number.NaN;
  expect(matchesSchema('Observation', observation)).toBe(false);
  expect(Number.isNaN(observation.latitude)).toBe(true);
});
