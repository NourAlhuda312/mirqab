import { expect, it } from 'vitest';
import { chatRecords, safeSourceUrl } from './model';
import { evidenceResult } from './fixtures';

it.each([null, '', 'javascript:alert(1)', 'data:text/html,<b>x</b>', '//example.org/report', '/report.pdf', 'https:\\example.org', 'https://', 'https://user:secret@example.org', 'https://user@example.org', 'https://example.org/a\nb', 'https://example.org/a\tb', ' https://example.org', 'https://example.org\\a'])('does not link an unsafe or ambiguous source URL %j', value => {
  expect(safeSourceUrl(value)).toBeNull();
});
it.each(['https://example.org/report.pdf?page=5#row-2', 'http://example.org/path%20with%20spaces'])('allows an explicit credential-free HTTP(S) source %s', value => {
  expect(safeSourceUrl(value)).toBe(value);
});
it('combines explicit unlocated IDs and null geometry without assigning or repairing a location', () => {
  const result = evidenceResult(); const before = structuredClone(result);
  const records = chatRecords(result);
  expect(records.unlocatedIds).toEqual(['TEST_ONLY_UNLOCATED', 'TEST_ONLY_NULL_GEOMETRY']);
  expect(records.features).toEqual([{ id: 'TEST_ONLY_NULL_GEOMETRY', locationLabel: 'No usable location returned' }, { id: 'TEST_ONLY_PROVIDED_GEOMETRY', locationLabel: 'Geometry supplied; not reviewed here' }]);
  expect(result).toEqual(before);
});
it('honors an explicit unlocated flag even if geometry was also supplied', () => {
  const result = evidenceResult(); result.data.unlocated_record_ids.push('TEST_ONLY_PROVIDED_GEOMETRY');
  expect(chatRecords(result).features[1].locationLabel).toBe('No usable location returned');
});
