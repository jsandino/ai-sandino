// "Prediction and model families" (docs/briefs/transformers/prediction.md),
// checked against the built site: the sections, the steppers, the page's
// links to it and accessibility.

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const URL = '/transformers/prediction';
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

test('the hero has the strip with 05 current, the title and the PDF', async ({
  page,
}) => {
  const strip = page.getByRole('navigation', { name: 'Transformers series' });
  await expect(strip.locator('[aria-current="page"]')).toHaveAttribute(
    'aria-label',
    '05 Prediction and model families',
  );
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Prediction and model families',
  );
  await expect(
    page.getByRole('link', { name: 'Parts IX–X in the guide (PDF)' }),
  ).toHaveAttribute('href', '/transformers.pdf');
});

test('the three sections appear in order', async ({ page }) => {
  const ids = await page
    .locator('main > section')
    .evaluateAll((s) => s.map((e) => e.id));
  expect(ids).toEqual(['hero', 'logits', 'next-token', 'families']);
});

test('the logits stepper ends with all six scores', async ({ page }) => {
  const section = page.locator('#logits');
  await expect(section.locator('[data-count]')).toHaveText('1 / 3');
  await expect(section.locator('[data-m="LG"] td[data-col="0"]')).toHaveClass(
    /pending/,
  );
  await stepToEnd(page, 'logits');
  await expect(section.locator('.pending')).toHaveCount(0);
  await expect(section.locator('[data-m="LG"] tbody td')).toHaveText([
    '0.80',
    '1.25',
    '0.86',
    '0.77',
    '1.25',
    '0.70',
  ]);
});

test('the next-token stepper ends on the probabilities', async ({ page }) => {
  const section = page.locator('#next-token');
  await expect(section.locator('[data-count]')).toHaveText('1 / 3');
  await stepToEnd(page, 'next-token');
  await expect(section.locator('.pending')).toHaveCount(0);
  await expect(section.locator('tbody .c-weight .value')).toHaveText([
    '0.61',
    '0.22',
    '0.14',
    '0.03',
  ]);
  await expect(section.locator('.l-weight dd')).toHaveText(
    '7.39 ÷ 12.12 = 0.61',
  );
});

test('the three families appear, each with its grid', async ({ page }) => {
  const cards = page.locator('#families [data-family]');
  await expect(cards).toHaveCount(3);
  await expect(cards.locator('h3')).toHaveText([
    'Encoder-only',
    'Decoder-only',
    'Encoder–decoder',
  ]);
  await expect(page.locator('[data-family="decoder"] rect.off')).toHaveCount(6);
});

test('the page is complete: the hub, the strip and Feed-forward link it', async ({
  page,
}) => {
  await page.goto('/transformers');
  await expect(
    page
      .getByRole('link', { name: '05 Prediction and model families' })
      .first(),
  ).toHaveAttribute('href', URL);
  await page.goto('/transformers/feed-forward');
  const strip = page.getByRole('navigation', { name: 'Transformers series' });
  await expect(
    strip.getByRole('link', { name: '05 Prediction and model families' }),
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
