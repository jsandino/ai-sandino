// "From text to vectors" (docs/roadmap/phase-005.md, step 3), checked
// against the built site: the series navigation, the steppers, the toggles
// and accessibility.

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const URL = '/transformers/text-to-vectors';
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(URL);
});

test('the hero has the back link, the strip with 01 current, and the PDF', async ({
  page,
}) => {
  await expect(
    page.getByRole('link', { name: '← Transformers' }),
  ).toHaveAttribute('href', '/transformers');
  const strip = page.getByRole('navigation', { name: 'Transformers series' });
  await expect(strip.locator('[aria-current="page"]')).toHaveAttribute(
    'aria-label',
    '01 From text to vectors',
  );
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'From text to vectors',
  );
  await expect(
    page.getByRole('link', { name: 'Parts I–II in the guide (PDF)' }),
  ).toHaveAttribute('href', '/transformers.pdf');
});

test('the six sections appear in order', async ({ page }) => {
  const ids = await page
    .locator('main > section')
    .evaluateAll((s) => s.map((e) => e.id));
  expect(ids).toEqual([
    'hero',
    'parallel',
    'tokens',
    'embeddings',
    'order',
    'position',
    'rope',
  ]);
});

test('the lookup stepper copies rows of E into X, one per step', async ({
  page,
}) => {
  const section = page.locator('#embeddings');
  const xRows = section.locator('[data-m="X"] tr');
  const caption = section.locator('[data-caption]');
  await expect(section.locator('[data-count]')).toHaveText('1 / 4');
  await expect(xRows.nth(0)).toHaveClass(/pending/);
  await section.getByRole('button', { name: 'Next step' }).click();
  await expect(caption).toContainText('ID 2 picks row 2');
  await expect(xRows.nth(0)).not.toHaveClass(/pending/);
  await expect(section.locator('[data-m="E"] tr[data-row="2"]')).toHaveClass(
    /lit/,
  );
  await expect(xRows.nth(0)).toContainText('0.30');
  await section.getByRole('button', { name: 'Previous step' }).click();
  await expect(xRows.nth(0)).toHaveClass(/pending/);
});

test('the positional stepper ends with X_input shown and PE read by column', async ({
  page,
}) => {
  const section = page.locator('#position');
  const next = section.getByRole('button', { name: 'Next step' });
  for (let i = 0; i < 4; i++) await next.click();
  await expect(section.locator('[data-count]')).toHaveText('5 / 5');
  await expect(
    section.locator('[data-m="PE"] td[data-col="0"].lit'),
  ).toHaveCount(3);
  await expect(next).toBeDisabled();
  await expect(section.locator('[data-m="Xin"] tr.pending')).toHaveCount(0);
  await expect(section.locator('[data-m="Xin"] tr').nth(2)).toContainText(
    '-0.32',
  );
});

test('the order toggle swaps the sentence but not the set', async ({
  page,
}) => {
  const section = page.locator('#order');
  const set = await section.locator('.set').textContent();
  await section.getByRole('button', { name: 'man bites dog' }).click();
  await expect(
    section.getByRole('button', { name: 'man bites dog' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(section.locator('.sentence:visible')).toHaveText(
    /man\s*bites\s*dog/,
  );
  await expect(section.locator('.set')).toHaveText(set!);
});

test('RoPE: one Rotate turns both pairs, and both score −3', async ({
  page,
}) => {
  const section = page.locator('#rope');
  const scores = section.locator('[data-score]');
  await expect(scores).toHaveText(['4', '4']);
  await section.getByRole('button', { name: 'Rotate' }).click();
  await expect(scores).toHaveText(['−3', '−3']);
  await expect(section.locator('[data-qv]').nth(1)).toContainText('(−2, −1)');
  await section.getByRole('button', { name: 'Reset' }).click();
  await expect(scores).toHaveText(['4', '4']);
});

test('the pager leads on to Attention; there is no page before', async ({
  page,
}) => {
  await expect(page.locator('.pager a')).toHaveAttribute(
    'href',
    '/transformers/attention',
  );
  await expect(page.locator('.pager .arrow.off')).toHaveCount(1);
});

test('the hub links this page from its pipeline', async ({ page }) => {
  await page.goto('/transformers');
  await expect(
    page.getByRole('link', { name: '01 From text to vectors' }),
  ).toHaveAttribute('href', URL);
});

test('at 360px the page does not scroll sideways', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(URL);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test('the page has no accessibility violations', async ({ page }, testInfo) => {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  await testInfo.attach('axe-results', {
    body: JSON.stringify(results, null, 2),
    contentType: 'application/json',
  });
  expect(results.violations).toEqual([]);
});
