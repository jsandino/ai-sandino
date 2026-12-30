// The series navigation of the Transformers explainers
// (docs/design-system.md#transformers-series-navigation): the strip under
// the back link, and the previous/next arrows at the end of the page. The
// current page is drawn as complete even while it is still coming soon, so
// a page being built looks finished; it is reachable only by its URL until
// it is marked complete.

import { explainerHref, explainers, type Explainer } from '@/data/transformers';

const pad = (i: number) => String(i + 1).padStart(2, '0');

export type Step = {
  slug: string;
  num: string; // "01"
  label: string; // accessible name, e.g. "03 Residual & norm, coming soon"
  tip?: string; // tooltip; none for the current page
  href?: string; // only for a complete page that isn't the current one
  complete: boolean;
  current: boolean;
};

export function strip(current: string, list: Explainer[] = explainers) {
  return list.map((e, i): Step => {
    const isCurrent = e.slug === current;
    const complete = isCurrent || e.status === 'complete';
    return {
      slug: e.slug,
      num: pad(i),
      label: `${pad(i)} ${e.title}${complete ? '' : ', coming soon'}`,
      ...(isCurrent ? {} : { tip: complete ? e.title : `${e.title} · soon` }),
      ...(complete && !isCurrent ? { href: explainerHref(e) } : {}),
      complete,
      current: isCurrent,
    };
  });
}

export type Arrow = { title: string; href: string };

/** The nearest complete pages before and after the current one. */
export function pager(
  current: string,
  list: Explainer[] = explainers,
): { prev?: Arrow; next?: Arrow } {
  const at = list.findIndex((e) => e.slug === current);
  const arrow = (e?: Explainer) =>
    e ? { title: e.title, href: explainerHref(e) } : undefined;
  const done = (e: Explainer) => e.status === 'complete';
  const prev = arrow(list.slice(0, at).reverse().find(done));
  const next = arrow(list.slice(at + 1).find(done));
  return { ...(prev ? { prev } : {}), ...(next ? { next } : {}) };
}
