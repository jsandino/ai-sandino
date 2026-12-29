// The Transformers series data and the complete ⇒ page rule
// (docs/decisions/0030-transformer-sub-pages.md). One way only: a page may
// exist while its explainer is still coming soon, so it can be built over
// several PRs before it is linked.

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { explainerHref, explainers, type Explainer } from '@/data/transformers';

const DIR = join(import.meta.dirname, '../../../src/pages/transformers');

/** One remediation message per complete explainer without a page. */
function checkExplainerPages(
  list: Pick<Explainer, 'slug' | 'status'>[],
  hasPage: (slug: string) => boolean,
): string[] {
  return list
    .filter((e) => e.status === 'complete' && !hasPage(e.slug))
    .map(
      (e) => `COMPLETE EXPLAINER WITHOUT A PAGE: "${e.slug}"
  Rule: an explainer marked "complete" in src/data/transformers.ts is linked
        from the hub and the series navigation, so it must have a page.
  Fix:  add src/pages/transformers/${e.slug}.astro in this PR, or set its
        status back to "coming-soon".`,
    );
}

test('five explainers, in reading order, with unique slugs', () => {
  expect(explainers.map((e) => e.slug)).toEqual([
    'text-to-vectors',
    'attention',
    'residual-and-norm',
    'feed-forward',
    'prediction',
  ]);
});

test('every complete explainer has a page', () => {
  const problems = checkExplainerPages(explainers, (slug) =>
    existsSync(join(DIR, `${slug}.astro`)),
  );
  expect(problems, problems.join('\n\n')).toEqual([]);
});

test('the check fails for a complete explainer with no page (fixture)', () => {
  const problems = checkExplainerPages(
    [{ slug: 'attention', status: 'complete' }],
    () => false,
  );
  expect(problems).toHaveLength(1);
  expect(problems[0]).toContain('src/pages/transformers/attention.astro');
});

test('the check allows a page for a coming-soon explainer (fixture)', () => {
  expect(
    checkExplainerPages(
      [{ slug: 'attention', status: 'coming-soon' }],
      () => true,
    ),
  ).toEqual([]);
});

test('an explainer lives under /transformers', () => {
  expect(explainerHref({ slug: 'attention' })).toBe('/transformers/attention');
});
