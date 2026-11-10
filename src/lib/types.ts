export interface SourceRef {
  name: string;
  url: string;
}

export interface Story {
  kicker?: string;
  headline: string;
  deck?: string;
  byline?: string;
  /** Paragraphs separated by a blank line. */
  body: string;
  sources: SourceRef[];
}

export interface Brief {
  headline: string;
  body: string;
  sources: SourceRef[];
}

export interface IssuePages {
  front: { lead: Story; secondary: Story[]; briefs: Brief[] };
  labs: { main: Story; secondary: Story[] };
  research: { main: Story; notes: Story[] };
  howItWorks: { feature: Story; tryIt: { title: string; steps: string[] } };
  industry: { main: Story; secondary: Story[] };
  community: { main: Story; overheard: Brief[] };
  context: { features: Story[] };
  back: { briefs: Brief[]; token: { term: string; pronunciation?: string; definition: string } };
}

export interface IssueMeta {
  generatedAt: string;
  model: string;
  sourcesUsed: { name: string; url: string; items: number }[];
  sourcesFailed: { name: string; reason: string }[];
}

export interface Issue {
  date: string; // YYYY-MM-DD (IST calendar day)
  number: number;
  publishedAt: string; // ISO instant of 05:00 IST on `date`
  mock?: boolean;
  pages: IssuePages;
  meta: IssueMeta;
}

export interface IndexEntry {
  date: string;
  number: number;
  publishedAt: string;
  headline: string;
}

export const PAGE_KEYS = ['front', 'labs', 'research', 'howItWorks', 'industry', 'community', 'context', 'back'] as const;
export type PageKey = (typeof PAGE_KEYS)[number];
export const PAGE_COUNT = PAGE_KEYS.length;

export const PAGE_TITLES: Record<PageKey, string> = {
  front: 'Front Page',
  labs: 'Labs & Models',
  research: 'Research',
  howItWorks: 'How It Works',
  industry: 'Industry & Business',
  community: 'Community Pulse',
  context: 'Deep Context',
  back: 'The Back Page',
};
