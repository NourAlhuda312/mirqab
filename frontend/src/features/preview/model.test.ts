import { expect, it } from 'vitest';
import { filterIssues, issues } from './model';

it('keeps machine filter values stable while allowing translated search text', () => {
  const translate = (value: string) => value === 'Library Walk' ? 'ممر المكتبة' : value;
  expect(filterIssues(issues, { area: 'Central Campus' }, '', translate)).toHaveLength(3);
  const found = filterIssues(issues, { area: 'Central Campus' }, 'المكتبة', translate);
  expect(found.map(issue => issue.id)).toEqual(['MQ-0242']);
  expect(found[0].area).toBe('Central Campus'); expect(found[0].road).toBe('Library Walk');
});
it('combines preview filters and treats unmatched selection as empty', () => {
  expect(filterIssues(issues, { level: 'High', status: 'Open', date: 'Last 7 days' }, '', value => value)).toHaveLength(3);
  expect(filterIssues(issues, { area: 'no-such-area' }, '', value => value)).toEqual([]);
});
