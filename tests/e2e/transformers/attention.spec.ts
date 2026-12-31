// "Attention" (docs/briefs/transformers/attention.md), checked against the
// built site: the sections, the steppers, the scaling toggle, the page's
// links to it and accessibility.

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const URL = '/transformers/attention';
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

test('the hero has the strip with 02 current, the title and the PDF', async ({
  page,
}) => {
  const strip = page.getByRole('navigation', { name: 'Transformers series' });
  await expect(strip.locator('[aria-current="page"]')).toHaveAttribute(
    'aria-label',
    '02 Attention',
  );
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Attention');
  await expect(
    page.getByRole('link', { name: 'Parts III–V in the guide (PDF)' }),
  ).toHaveAttribute('href', '/transformers.pdf');
});

test('the eight sections appear in order', async ({ page }) => {
  const ids = await page
    .locator('main > section')
    .evaluateAll((s) => s.map((e) => e.id));
  expect(ids).toEqual([
    'hero',
    'qkv',
    'projections',
    'scores',
    'scaling',
    'softmax',
    'weighted-sum',
    'heads',
    'mask',
  ]);
});

test('the projection stepper ends with Q, K and V shown', async ({ page }) => {
  const section = page.locator('#projections');
  await expect(section.locator('[data-count]')).toHaveText('1 / 4');
  await expect(section.locator('[data-m="Q"] tr').first()).toHaveClass(
    /pending/,
  );
  await stepToEnd(page, 'projections');
  await expect(section.locator('[data-count]')).toHaveText('4 / 4');
  await expect(section.locator('.pending')).toHaveCount(0);
  await expect(section.locator('[data-m="Q"] tr').nth(1)).toContainText('0.90');
});

test('the score stepper fills QKᵀ cell by cell, then row by row', async ({
  page,
}) => {
  const section = page.locator('#scores');
  const cells = section.locator('[data-m="S"] tbody td');
  await expect(cells.nth(0)).not.toHaveClass(/pending/);
  await expect(cells.nth(1)).toHaveClass(/pending/);
  await stepToEnd(page, 'scores');
  await expect(section.locator('[data-m="S"] td.pending')).toHaveCount(0);
  await expect(section.locator('[data-m="S"] tbody tr').nth(1)).toContainText(
    '0.81',
  );
});

test('scaling shows both cases side by side, collapsed and spread', async ({
  page,
}) => {
  const panels = page.locator('#scaling .panel');
  await expect(panels).toHaveCount(2);
  await expect(panels.nth(0).locator('tbody .value')).toHaveText([
    '0.0003',
    '0.9997',
    '< 0.0001',
  ]);
  await expect(panels.nth(1).locator('tbody .value')).toHaveText([
    '0.25',
    '0.68',
    '0.07',
  ]);
  await expect(panels.nth(1).locator('.steps dd').first()).toHaveText(
    '4.00 ÷ 8 = 0.50',
  );
});

test('the softmax stepper reveals e^score, then the weights', async ({
  page,
}) => {
  const first = page.locator('#softmax');
  await expect(first.locator('tbody .c-weight').first()).toHaveClass(/pending/);
  const section = await stepToEnd(page, 'softmax');
  await expect(section.locator('.pending')).toHaveCount(0);
  await expect(section.locator('.l-weight dd')).toHaveText(
    '1.253 ÷ 3.885 = 0.322',
  );
  await expect(section.locator('[data-count]')).toHaveText('3 / 3');
  await expect(section.locator('tbody .value')).toHaveText([
    '0.322',
    '0.350',
    '0.328',
  ]);
});

test('the output equals A, whose row 0 is section 05’s result', async ({
  page,
}) => {
  const section = page.locator('#weighted-sum');
  const a0 = section.locator('[data-m="A"] tbody tr').first();
  await expect(a0).toHaveClass(/lit/);
  await expect(a0).toContainText('0.322');
  await expect(section.locator('[data-m="AV"] tr').first()).toContainText(
    '0.322',
  );
});

test('the heads flow runs from X through two heads to the output', async ({
  page,
}) => {
  const section = page.locator('#heads');
  const flow = section.locator('svg.flow:visible');
  await expect(flow.locator('.s2').first()).toHaveClass(/pending/);
  await stepToEnd(page, 'heads');
  await expect(section.locator('[data-count]')).toHaveText('5 / 5');
  await expect(section.locator('.pending')).toHaveCount(0);
  await expect(flow.locator('.box text')).toHaveText([
    'head 1: attention',
    'head 2: attention',
  ]);
  await expect(flow.locator('.label').last()).toHaveText('output 3 × 4');
});

test('the mask stepper ends on the masked weights', async ({ page }) => {
  const section = await stepToEnd(page, 'mask');
  await expect(section.locator('[data-count]')).toHaveText('4 / 4');
  await expect(section.locator('.pending')).toHaveCount(0);
  await expect(
    section.locator('[data-m="MS"] tbody tr').first().locator('td').nth(1),
  ).toHaveText('−∞');
  const row1 = section.locator('[data-m="AM"] tbody tr').nth(1);
  await expect(row1.locator('td')).toHaveText(['0.481', '0.519', '0.000']);
  await expect(section.locator('.l-weight dd')).toHaveText(
    '1.481 ÷ 3.077 = 0.481',
  );
});

test('the page is complete: the hub, the strip and page 01 link it', async ({
  page,
}) => {
  await page.goto('/transformers');
  await expect(
    page.getByRole('link', { name: '02 Attention' }).first(),
  ).toHaveAttribute('href', URL);
  await page.goto('/transformers/text-to-vectors');
  const strip = page.getByRole('navigation', { name: 'Transformers series' });
  await expect(
    strip.getByRole('link', { name: '02 Attention' }),
  ).toHaveAttribute('href', URL);
  await expect(page.locator('.pager a')).toHaveAttribute('href', URL);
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
