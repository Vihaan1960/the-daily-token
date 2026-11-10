import type { Brief, Issue, IssuePages, Story } from './types';

/** Word budgets per slot. The renderer is laid out for these; the generator validates against them. */
export const BUDGETS = {
  front: { lead: 230, secondary: { count: 2, words: 110 }, briefs: { count: 4, words: 35 } },
  labs: { main: 200, secondary: { count: 3, words: 110 } },
  research: { main: 200, notes: { count: 3, words: 90 } },
  howItWorks: { feature: 350, steps: { count: 3, words: 20 } },
  industry: { main: 200, secondary: { count: 3, words: 100 } },
  community: { main: 180, overheard: { count: 4, words: 50 } },
  context: { features: { count: 3, words: 180 } },
  back: { briefs: { count: 6, words: 40 }, token: 60 },
} as const;

export const MAX_OVER = 1.22; // hard ceiling relative to the budget
export const MIN_UNDER = 0.5;

export const wordCount = (s: string) => (s.trim().match(/\S+/g) ?? []).length;

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u;

export interface ValidationError {
  path: string;
  message: string;
  kind: 'structure' | 'length';
}

function checkText(path: string, text: unknown, budget: number, errs: ValidationError[]) {
  if (typeof text !== 'string' || !text.trim()) {
    errs.push({ path, message: 'missing text', kind: 'structure' });
    return;
  }
  if (EMOJI.test(text)) errs.push({ path, message: 'contains emoji', kind: 'structure' });
  const n = wordCount(text);
  if (n > Math.ceil(budget * MAX_OVER)) errs.push({ path, message: `${n} words, budget ${budget} (max ${Math.ceil(budget * MAX_OVER)})`, kind: 'length' });
  if (n < Math.floor(budget * MIN_UNDER)) errs.push({ path, message: `${n} words, budget ${budget} (min ${Math.floor(budget * MIN_UNDER)})`, kind: 'length' });
}

function checkSources(path: string, item: { sources?: unknown }, errs: ValidationError[]) {
  const s = item?.sources;
  if (!Array.isArray(s) || s.length === 0) {
    errs.push({ path: `${path}.sources`, message: 'at least one source required', kind: 'structure' });
    return;
  }
  s.forEach((x, i) => {
    if (!x || typeof x.name !== 'string' || typeof x.url !== 'string' || !/^https?:\/\//.test(x.url)) {
      errs.push({ path: `${path}.sources[${i}]`, message: 'needs {name, url} with an http(s) url', kind: 'structure' });
    }
  });
}

function checkStory(path: string, s: Story | undefined, budget: number, errs: ValidationError[]) {
  if (!s || typeof s !== 'object') {
    errs.push({ path, message: 'missing story', kind: 'structure' });
    return;
  }
  if (typeof s.headline !== 'string' || !s.headline.trim()) errs.push({ path: `${path}.headline`, message: 'missing headline', kind: 'structure' });
  else if (wordCount(s.headline) > 16) errs.push({ path: `${path}.headline`, message: 'headline longer than 16 words', kind: 'length' });
  checkText(`${path}.body`, s.body, budget, errs);
  checkSources(path, s, errs);
}

function checkList<T>(path: string, list: T[] | undefined, count: number, errs: ValidationError[], each: (p: string, x: T) => void) {
  if (!Array.isArray(list) || list.length !== count) {
    errs.push({ path, message: `expected exactly ${count} items, got ${Array.isArray(list) ? list.length : 'none'}`, kind: 'structure' });
    if (!Array.isArray(list)) return;
  }
  list.slice(0, count).forEach((x, i) => each(`${path}[${i}]`, x));
}

/** Validates the editorial part of an issue. Returns [] when it is fit to print. */
export function validatePages(p: IssuePages | undefined): ValidationError[] {
  const errs: ValidationError[] = [];
  if (!p || typeof p !== 'object') return [{ path: 'pages', message: 'missing', kind: 'structure' }];
  const B = BUDGETS;
  const brief = (budget: number) => (path: string, b: Brief) => checkStory(path, b as Story, budget, errs);
  const story = (budget: number) => (path: string, s: Story) => checkStory(path, s, budget, errs);

  checkStory('front.lead', p.front?.lead, B.front.lead, errs);
  checkList('front.secondary', p.front?.secondary, B.front.secondary.count, errs, story(B.front.secondary.words));
  checkList('front.briefs', p.front?.briefs, B.front.briefs.count, errs, brief(B.front.briefs.words));

  checkStory('labs.main', p.labs?.main, B.labs.main, errs);
  checkList('labs.secondary', p.labs?.secondary, B.labs.secondary.count, errs, story(B.labs.secondary.words));

  checkStory('research.main', p.research?.main, B.research.main, errs);
  checkList('research.notes', p.research?.notes, B.research.notes.count, errs, story(B.research.notes.words));

  checkStory('howItWorks.feature', p.howItWorks?.feature, B.howItWorks.feature, errs);
  if (!p.howItWorks?.tryIt || typeof p.howItWorks.tryIt.title !== 'string') {
    errs.push({ path: 'howItWorks.tryIt', message: 'missing', kind: 'structure' });
  } else {
    checkList('howItWorks.tryIt.steps', p.howItWorks.tryIt.steps, B.howItWorks.steps.count, errs, (path, s) =>
      checkText(path, s, B.howItWorks.steps.words, errs),
    );
  }

  checkStory('industry.main', p.industry?.main, B.industry.main, errs);
  checkList('industry.secondary', p.industry?.secondary, B.industry.secondary.count, errs, story(B.industry.secondary.words));

  checkStory('community.main', p.community?.main, B.community.main, errs);
  checkList('community.overheard', p.community?.overheard, B.community.overheard.count, errs, brief(B.community.overheard.words));

  checkList('context.features', p.context?.features, B.context.features.count, errs, story(B.context.features.words));

  checkList('back.briefs', p.back?.briefs, B.back.briefs.count, errs, brief(B.back.briefs.words));
  if (!p.back?.token || typeof p.back.token.term !== 'string') errs.push({ path: 'back.token', message: 'missing', kind: 'structure' });
  else checkText('back.token.definition', p.back.token.definition, B.back.token, errs);

  return errs;
}

/** Every story-like item in page order (used for credits and for trimming). */
export function allItems(p: IssuePages): (Story | Brief)[] {
  return [
    p.front.lead, ...p.front.secondary, ...p.front.briefs,
    p.labs.main, ...p.labs.secondary,
    p.research.main, ...p.research.notes,
    p.howItWorks.feature,
    p.industry.main, ...p.industry.secondary,
    p.community.main, ...p.community.overheard,
    ...p.context.features,
    ...p.back.briefs,
  ];
}

/** Unique sources credited anywhere in the issue, with how many items cite each. */
export function creditList(issue: Issue): { name: string; url: string; count: number }[] {
  const map = new Map<string, { name: string; url: string; count: number }>();
  for (const item of allItems(issue.pages)) {
    for (const s of item.sources ?? []) {
      const cur = map.get(s.name);
      if (cur) cur.count++;
      else map.set(s.name, { name: s.name, url: s.url, count: 1 });
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}
