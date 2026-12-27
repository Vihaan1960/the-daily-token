export interface SourceRef {
  name: string;
  url: string;
}

/** A story: what happened and why it matters, in two or three sentences (the lead runs longer). */
export interface Story {
  kicker?: string;
  headline: string;
  deck?: string;
  /** Paragraphs separated by a blank line. */
  body: string;
  sources: SourceRef[];
}

/** A one-line update with its link. */
export interface Update {
  text: string;
  sources: SourceRef[];
}

/** A line in the front page's "Today in 60 seconds": points at where the story is printed. */
export interface Sixty {
  text: string;
  page: number; // 1-based page the story is on
}

export interface NumberOfDay {
  figure: string; // as printed, e.g. "$2.1bn" or "1M tokens"
  label: string; // what it counts
  context: string; // one sentence
  sources: SourceRef[];
}

/**
 * An item from an earlier edition, set on a quiet page as "Earlier this week" (see scripts/recap.ts):
 * its headline (if it was a story), the first sentence or two, its date and its own source links.
 */
export interface Recap {
  date: string;
  headline?: string;
  text: string;
  sources: SourceRef[];
}

export interface Section {
  stories: Story[];
  updates: Update[];
  recap?: Recap[];
}

export const SECTION_KEYS = ['models', 'products', 'policy', 'business', 'buzz', 'open'] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

export interface IssuePages {
  front: { lead: Story; stories: Story[]; sixty: Sixty[] };
  models: Section;
  products: Section;
  policy: Section;
  business: Section;
  buzz: Section;
  open: Section;
  quick: { updates: (Update & { section?: SectionKey })[]; number?: NumberOfDay; recap?: Recap[] };
}

/**
 * A data graphic. Nothing in one is invented: `computed` graphics are counted by the pipeline
 * from the fetched feeds; the others were proposed by the editor and every figure and name in
 * them was found in the cited sources' text before printing.
 */
export type Graphic =
  | { kind: 'callout'; figures: { figure: string; label: string }[] }
  | { kind: 'bars'; unit: string; bars: { label: string; display: string; value: number }[] }
  | { kind: 'grid'; rows: { who: string; what: string }[] }
  | { kind: 'flow'; links: { from: string; relation: string; to: string }[] }
  | { kind: 'meter'; rows: { label: string; outlets: string[] }[] }
  | { kind: 'timeline'; points: { at: string; label: string }[] };

export type PrintedGraphic = Graphic & { title: string; caption: string; sources: SourceRef[]; computed: boolean };

export interface Coverage {
  /** Distinct stories in the day's window, after merging duplicates. */
  candidates: number;
  /** How many of them are printed (as a story or a one-line update). */
  printed: number;
  /** Left out, and why. */
  omitted: { title: string; source: string; url: string; reason: string }[];
}

export interface IssueMeta {
  generatedAt: string;
  model: string;
  sourcesUsed: { name: string; url: string; items: number }[];
  sourcesFailed: { name: string; reason: string }[];
  coverage?: Coverage;
}

export interface Issue {
  date: string; // YYYY-MM-DD (IST calendar day)
  number: number;
  publishedAt: string; // ISO instant of 05:00 IST on `date`
  mock?: boolean;
  pages: IssuePages;
  graphics?: Partial<Record<PageKey, PrintedGraphic>>;
  meta: IssueMeta;
}

export interface IndexEntry {
  date: string;
  number: number;
  publishedAt: string;
  headline: string;
}

export const PAGE_KEYS = ['front', 'models', 'products', 'policy', 'business', 'buzz', 'open', 'quick'] as const;
export type PageKey = (typeof PAGE_KEYS)[number];
export const PAGE_COUNT = PAGE_KEYS.length;

export const PAGE_TITLES: Record<PageKey, string> = {
  front: 'Front Page',
  models: 'Models & Labs',
  products: 'Products & Features',
  policy: 'Policy & Safety',
  business: 'Business & Chips',
  buzz: 'Buzz',
  open: 'Open Source, Tools & Research',
  quick: 'Quick Hits',
};

/** What belongs on each section page (shown under its title and given to the editor). */
export const PAGE_SCOPE: Record<PageKey, string> = {
  front: 'The biggest stories of the day',
  models: 'Model releases and lab announcements',
  products: 'New apps, features and updates to AI products',
  policy: 'Regulation, courts, safety and security incidents',
  business: 'Funding, deals, companies and hardware',
  buzz: 'What people are talking about, controversies included',
  open: 'Open releases, developer tools and notable results',
  quick: 'Every remaining update · Number of the Day · Sources',
};
