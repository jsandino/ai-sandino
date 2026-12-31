// The Transformers hub (docs/roadmap/phase-005.md, step 2), checked
// against the built site.

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { explainers } from '@/data/transformers';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const PROMPT = 'Pick a stage to see what it covers.';

test('the three sections appear in order', async ({ page }) => {
  await page.goto('/transformers');
  const ids = await page
    .locator('main > section')
    .evaluateAll((s) => s.map((e) => e.id));
  expect(ids).toEqual(['hero', 'pdf', 'graph']);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'The Transformer architecture a deep dive',
  );
});

test('the PDF link points to the guide', async ({ page, request }) => {
  await page.goto('/transformers');
  const pdf = page.getByRole('link', { name: 'Download the guide (PDF)' });
  await expect(pdf).toHaveAttribute('href', '/transformers.pdf');
  expect((await request.get('/transformers.pdf')).status()).toBe(200);
});

test('the pipeline shows the five explainers in order, linking only complete ones', async ({
  page,
}) => {
  await page.goto('/transformers');
  const nodes = page.locator('.pipeline:visible .node');
  expect(await nodes.evaluateAll((n) => n.map((e) => e.dataset.node))).toEqual(
    explainers.map((e) => e.slug),
  );
  await expect(page.locator('.pipeline:visible a.node')).toHaveCount(
    explainers.filter((e) => e.status === 'complete').length,
  );
  // Every explainer is complete, so every stage is a link.
  await expect(page.locator('.pipeline:visible a.node')).toHaveCount(
    explainers.length,
  );
});

test('focusing a stage fills the card; leaving restores the prompt', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/transformers');
  const card = page.locator('[data-card]');
  await expect(card).toHaveAttribute('aria-live', 'polite');
  await expect(card).toHaveText(PROMPT);
  await page
    .locator('.pipeline:visible')
    .getByRole('link', { name: /^05 Prediction/ })
    .focus();
  await expect(card).toContainText('05 · Parts IX–X');
  await expect(card).toContainText('Prediction and model families');
  await expect(card).toContainText('Live');
  await page.getByRole('link', { name: 'Download the guide (PDF)' }).focus();
  await expect(card).toHaveText(PROMPT);
});

test('the graph enters on scroll, and is settled under reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/transformers');
  const graph = page.locator('[data-pipeline-graph]');
  await graph.scrollIntoViewIfNeeded();
  await expect(graph).toHaveAttribute('data-anim', 'ready');
  await expect
    .poll(() =>
      page
        .locator('.pipeline:visible [data-node="prediction"] .body')
        .evaluate((e) => getComputedStyle(e).opacity),
    )
    .toBe('1');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/transformers');
  await expect(graph).not.toHaveAttribute('data-anim', 'ready');
  await expect(
    page.locator('.pipeline:visible [data-node="prediction"] .body'),
  ).toHaveCSS('opacity', '1');
});

test('at 360px the pipeline runs top to bottom with no sideways scroll', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/transformers');
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await expect(page.locator('.graph-phone')).toBeVisible();
  await expect(page.locator('.graph-wide')).toBeHidden();
  const ys = await Promise.all(
    explainers.map(
      async (e) =>
        (await page
          .locator(`.pipeline:visible [data-node="${e.slug}"] .ring`)
          .boundingBox())!.y,
    ),
  );
  expect(ys).toEqual([...ys].sort((a, b) => a - b));
});

test('the hub has no accessibility violations', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/transformers');
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  await testInfo.attach('axe-results', {
    body: JSON.stringify(results, null, 2),
    contentType: 'application/json',
  });
  expect(results.violations).toEqual([]);
});
