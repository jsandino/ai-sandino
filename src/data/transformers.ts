// The Transformers series: one record per explainer page, in reading order
// (docs/decisions/0030-transformer-sub-pages.md). The hub's pipeline graph
// and the series navigation read it. An explainer is "coming-soon" (shown,
// not linked) until the PR that finishes its page marks it "complete";
// tests/unit/transformers/series.test.ts enforces complete ⇒ page exists.

export type Explainer = {
  slug: string; // URL path under /transformers, e.g. "attention"
  title: string;
  parts: string; // the guide parts it covers, e.g. "Parts III–V"
  summary: string; // one line for the hub's card
  status: 'complete' | 'coming-soon';
};

export const explainers: Explainer[] = [
  {
    slug: 'text-to-vectors',
    title: 'From text to vectors',
    parts: 'Parts I–II',
    summary:
      'Text is split into tokens, each token becomes a vector, and every vector gets a sense of its position.',
    status: 'coming-soon',
  },
  {
    slug: 'attention',
    title: 'Attention',
    parts: 'Parts III–V',
    summary:
      'Every token looks at the earlier tokens and pulls in what is relevant, by comparing queries with keys and taking a weighted sum of values.',
    status: 'coming-soon',
  },
  {
    slug: 'residual-and-norm',
    title: 'Residual & norm',
    parts: 'Part VII',
    summary:
      "Each sub-layer's output is added back to its input, and normalization keeps the values in a stable range as blocks stack up.",
    status: 'coming-soon',
  },
  {
    slug: 'feed-forward',
    title: 'Feed-forward',
    parts: 'Parts VI and VIII',
    summary:
      "A small network expands each token's vector, applies a nonlinearity and compresses it back; with that, the block is complete, and the model stacks it L times.",
    status: 'coming-soon',
  },
  {
    slug: 'prediction',
    title: 'Prediction and model families',
    parts: 'Parts IX–X',
    summary:
      'The output head turns the last vector into a probability for every possible next token; encoders and decoders use the same blocks differently.',
    status: 'coming-soon',
  },
];

/** The page's URL, e.g. "/transformers/attention". */
export const explainerHref = (e: Pick<Explainer, 'slug'>) =>
  `/transformers/${e.slug}`;
