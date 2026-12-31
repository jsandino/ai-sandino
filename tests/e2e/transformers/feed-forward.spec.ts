// "Feed-forward" (docs/briefs/transformers/feed-forward.md), checked against
// the built site: the sections, the activation stepper, the page's links to
// it and accessibility.

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const URL = '/transformers/feed-forward';
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(URL);
});

test('the hero has the strip with 04 current, the title and the PDF', async ({
  page,
}) => {
  const strip = page.getByRole('navigation', { name: 'Transformers series' });
  await expect(strip.locator('[aria-current="page"]')).toHaveAttribute(
    'aria-label',
    '04 Feed-forward',
  );
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Feed-forward',
  );
  await expect(
    page.getByRole('link', { name: 'Parts VI and VIII in the guide (PDF)' }),
  ).toHaveAttribute('href', '/transformers.pdf');
});

test('the three sections appear in order', async ({ page }) => {
  const ids = await page
    .locator('main > section')
    .evaluateAll((s) => s.map((e) => e.id));
  expect(ids).toEqual(['hero', 'ffn', 'activation', 'block']);
});

test('the activation stepper ends with both panels: flat without ReLU, |x| with it', async ({
  page,
}) => {
  const section = page.locator('#activation');
  const linear = section.locator('[data-panel="linear"]');
  const relu = section.locator('[data-panel="relu"]');
  await expect(section.locator('[data-count]')).toHaveText('1 / 4');
  await expect(relu.locator('td.c-o').first()).toHaveClass(/pending/);
  const next = section.getByRole('button', { name: 'Next step' });
  while (await next.isEnabled()) await next.click();
  await expect(section.locator('[data-count]')).toHaveText('4 / 4');
  await expect(section.locator('.pending')).toHaveCount(0);
  await expect(linear.locator('td.c-o')).toHaveText(['0', '0', '0', '0']);
  await expect(relu.locator('td.c-o')).toHaveText(['2', '1', '1', '2']);
  await expect(linear.locator('.l-o dd').first()).toHaveText(
    'h₁ × 1 + h₂ × 1 = −1 × 1 + 1 × 1 = 0',
  );
  await expect(relu.locator('.l-o dd').first()).toHaveText(
    'h₁ × 1 + h₂ × 1 = 0 × 1 + 1 × 1 = 1',
  );
});

test('the page is complete: the hub, the strip and Residual & norm link it', async ({
  page,
}) => {
  await page.goto('/transformers');
  await expect(
    page.getByRole('link', { name: '04 Feed-forward' }).first(),
  ).toHaveAttribute('href', URL);
  await page.goto('/transformers/residual-and-norm');
  const strip = page.getByRole('navigation', { name: 'Transformers series' });
  await expect(
    strip.getByRole('link', { name: '04 Feed-forward' }),
  ).toHaveAttribute('href', URL);
  await expect(page.locator(`.pager a[href="${URL}"]`)).toHaveCount(1);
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
