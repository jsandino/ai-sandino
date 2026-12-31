// "Residual & norm" (docs/briefs/transformers/residual-and-norm.md), checked
// against the built site: the sections, the steppers, the page's links to
// it and accessibility.

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const URL = '/transformers/residual-and-norm';
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(URL);
});

/** Click a section's Next button until its stepper reaches the last step. */
async function stepToEnd(page: import('@playwright/test').Page, id: string) {
  const section = page.locator(`#${id}`);
  const next = section.getByRole('button', { name: 'Next step' });
  while (await next.isEnabled()) await next.click();
  return section;
}

test('the hero has the strip with 03 current, the title and the PDF', async ({
  page,
}) => {
  const strip = page.getByRole('navigation', { name: 'Transformers series' });
  await expect(strip.locator('[aria-current="page"]')).toHaveAttribute(
    'aria-label',
    '03 Residual & norm',
  );
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Residual & norm',
  );
  await expect(
    page.getByRole('link', { name: 'Part VII in the guide (PDF)' }),
  ).toHaveAttribute('href', '/transformers.pdf');
});

test('the four sections appear in order', async ({ page }) => {
  const ids = await page
    .locator('main > section')
    .evaluateAll((s) => s.map((e) => e.id));
  expect(ids).toEqual(['hero', 'residual', 'gradient', 'norm', 'placement']);
});

test('the gradient stepper ends at 100 layers: 10⁻²⁰⁰ against 2.705', async ({
  page,
}) => {
  const section = page.locator('#gradient');
  await expect(section.locator('[data-count]')).toHaveText('1 / 4');
  await expect(section.locator('tbody tr.pending')).toHaveCount(3);
  await stepToEnd(page, 'gradient');
  await expect(section.locator('[data-count]')).toHaveText('4 / 4');
  await expect(section.locator('.pending')).toHaveCount(0);
  const last = section.locator('tbody tr').last();
  await expect(last.locator('td')).toHaveText(['10−200', '2.705']);
});

test('the norm stepper ends on LayerNorm of (2, −1, 0, 5)', async ({
  page,
}) => {
  const section = page.locator('#norm');
  await expect(section.locator('[data-count]')).toHaveText('1 / 3');
  await expect(section.locator('td.c-n').first()).toHaveClass(/pending/);
  await stepToEnd(page, 'norm');
  await expect(section.locator('.pending')).toHaveCount(0);
  await expect(section.locator('td.c-n')).toHaveText([
    '0.218',
    '−1.091',
    '−0.655',
    '1.528',
  ]);
  await expect(section.locator('.l-out dd')).toHaveText('0.5 ÷ 2.291 = 0.218');
});

test('the placement shows post-norm and pre-norm side by side', async ({
  page,
}) => {
  const section = page.locator('#placement');
  await expect(section.locator('figcaption')).toHaveText([
    'Post-norm (original)',
    'Pre-norm (modern)',
  ]);
  const top = await section
    .locator('figure')
    .evaluateAll((f) => f.map((e) => e.getBoundingClientRect().top));
  expect(top[0]).toBe(top[1]);
});

test('the page is complete: the hub, the strip and Attention link it', async ({
  page,
}) => {
  await page.goto('/transformers');
  await expect(
    page.getByRole('link', { name: '03 Residual & norm' }).first(),
  ).toHaveAttribute('href', URL);
  await page.goto('/transformers/attention');
  const strip = page.getByRole('navigation', { name: 'Transformers series' });
  await expect(
    strip.getByRole('link', { name: '03 Residual & norm' }),
  ).toHaveAttribute('href', URL);
  await expect(page.locator('.pager a[href="' + URL + '"]')).toHaveCount(1);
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
