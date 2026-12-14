import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { LocaleProvider } from '../../i18n';
import { chatResult, requestId } from '../../test/fixtures';
import { ChatEvidence } from './ChatEvidence';
import { evidenceLabels } from './model';
import { citation, evidenceResult } from './fixtures';

function view(result = evidenceResult(), language = 'en') {
  localStorage.setItem('mirqab.language', language);
  return render(<LocaleProvider><ChatEvidence result={result}/></LocaleProvider>);
}
it('distinguishes source observation period, publication year and source locator without translating them', () => {
  view();
  expect(screen.getByText('TEST_ONLY_OBSERVED_PERIOD_2017')).toBeTruthy(); expect(screen.getByText('2018')).toBeTruthy();
  expect(screen.getByText('TEST_ONLY_PAGE_5 · 0+050 → 0+075')).toBeTruthy();
  expect(screen.getByText('Historical · coordinate system unconfirmed')).toBeTruthy();
  expect(screen.getByText('Historical evidence does not establish current conditions. Publication year is separate from observation time.')).toBeTruthy();
});
it('shows all provenance versions, raw computation timestamp and cache flag in an optional section', async () => {
  const result = evidenceResult(); view(result);
  const details = screen.getByText('Result provenance').closest('details')!;
  expect(details.open).toBe(false); await userEvent.click(screen.getByText('Result provenance'));
  for (const value of Object.values(result.provenance).filter(value => typeof value === 'string')) expect(within(details).getByText(value)).toBeTruthy();
  expect(within(details).getByText(requestId)).toBeTruthy(); expect(within(details).getByText('Returned from cache')).toBeTruthy();
  expect(within(details).getByText('Computation time is not observation time. Cache status does not establish data freshness.')).toBeTruthy();
});
it('preserves unknown version/date fields and zero publication year rather than inferring an observation date', async () => {
  const result = chatResult(); result.citations = [citation({ observation_period_raw: null, publication_year: 0, source_url: null })]; view(result);
  expect(screen.getByText('0')).toBeTruthy(); expect(screen.queryByRole('link')).toBeNull();
  await userEvent.click(screen.getByText('Result provenance'));
  expect(screen.getAllByText('Not supplied').length).toBe(5);
  expect(screen.getByText('Not returned from cache')).toBeTruthy();
});
it('labels missing citations and does not treat missing warnings as proof of complete data', async () => {
  view(chatResult());
  expect(screen.getByText('No source references were returned. This answer cannot be checked against cited evidence.')).toBeTruthy();
  expect(screen.queryByRole('region', { name: 'Source warnings' })).toBeNull();
  await userEvent.click(screen.getByText('Result provenance'));
  expect(screen.getByText('No source warnings were returned; this does not establish completeness.')).toBeTruthy();
});
it('escapes source titles, warnings and locators and only links safe HTTP(S) URLs', () => {
  const result = evidenceResult(); result.citations.push(citation({ source_id: 'TEST_ONLY_BAD_LINK', source_title: '<img src=x onerror=alert(1)>', source_url: 'javascript:alert(1)' }));
  const { container } = view(result);
  const link = screen.getByRole('link', { name: 'TEST_ONLY_TITLE <b>literal</b>' });
  expect(link.getAttribute('href')).toBe('https://example.org/TEST_ONLY_REPORT.pdf'); expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeTruthy(); expect(screen.getByText('TEST_ONLY_WARNING <img src=x onerror=alert(1)>')).toBeTruthy();
  expect(container.querySelector('img, script, b.literal')).toBeNull(); expect(screen.getAllByRole('link')).toHaveLength(1);
});
it.each(Object.keys(evidenceLabels) as Array<keyof typeof evidenceLabels>)('retains a distinct label for the returned evidence class %s', evidence_class => {
  const result = chatResult(); result.citations = [citation({ evidence_class })]; view(result);
  expect(screen.getByText(evidenceLabels[evidence_class])).toBeTruthy();
});
it('shows unlocated IDs, supplied features and trace statuses without claiming locations were verified', async () => {
  view(); await userEvent.click(screen.getByText('Records in this response'));
  expect(within(screen.getByRole('list', { name: 'Records without a location' })).getAllByRole('listitem')).toHaveLength(2);
  expect(screen.getByText('Geometry supplied; not reviewed here')).toBeTruthy();
  await userEvent.click(screen.getByText('Result provenance'));
  expect(screen.getByText('TEST_ONLY_SEARCH').closest('li')?.textContent).toContain('Completed · 0 ms');
  expect(screen.getByText('TEST_ONLY_ROUTE').closest('li')?.textContent).toContain('No permitted path · 10 ms');
});
it('uses Arabic interface labels while preserving the source text and original timestamp', async () => {
  const result = evidenceResult(); view(result, 'ar');
  expect(screen.getByRole('heading', { name: 'المصادر' })).toBeTruthy(); expect(screen.getByText('TEST_ONLY_OBSERVED_PERIOD_2017')).toBeTruthy();
  expect(screen.getByText('تاريخي · نظام الإحداثيات غير مؤكّد')).toBeTruthy();
  await userEvent.click(screen.getByText('مصدر النتيجة وإصداراتها'));
  expect(screen.getByText(result.provenance.computed_at)).toBeTruthy(); expect(screen.getByText('أُعيدت من النتائج المحفوظة')).toBeTruthy();
  expect(screen.queryByText('Publication year')).toBeNull(); expect(screen.queryByText('Result provenance')).toBeNull();
});
