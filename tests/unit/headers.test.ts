// Cloudflare Pages headers (docs/architecture.md#build-and-deploy). Without
// this rule Pages serves the hashed /_astro/ files with max-age=0,
// must-revalidate, so every navigation revalidates the CSS, fonts and
// scripts and Chrome often drops the page fade.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';

const HEADERS = join(import.meta.dirname, '../../public/_headers');

test('public/_headers caches the hashed /_astro/ files as immutable', () => {
  const lines = readFileSync(HEADERS, 'utf8').split('\n');
  const rule = lines.indexOf('/_astro/*');
  expect(rule, 'no /_astro/* rule').toBeGreaterThanOrEqual(0);
  expect(lines[rule + 1]?.trim()).toBe(
    'Cache-Control: public, max-age=31536000, immutable',
  );
});
