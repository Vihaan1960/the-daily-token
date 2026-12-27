import { PAGE_TITLES, SECTION_KEYS, type Issue, type IssuePages, type SectionKey, type SourceRef, type Story, type Update } from './types';

/**
 * Word budgets and page capacities. Stories explain their headline in plain words (what
 * happened, what it means, why it matters); the lead runs to about 120 words; everything else
 * is a one-sentence update. A page's load is measured in words of column space: each story or
 * update costs its words plus a fixed allowance for its headline, credit line and spacing;
 * a section page holds CAPACITY of load at the one body size, and should carry at least `fill`
 * of it when the day has the news.
 */
export const BUDGETS = {
  lead: { min: 80, max: 130 },
  story: { min: 40, max: 110 },
  frontStory: { min: 22, max: 60 }, // the front's four stories share one row
  update: { min: 5, max: 40 },
  headline: { max: 14 },
  deck: { max: 26 },
  sixty: { min: 3, max: 10, words: 16 },
  front: { stories: 3 },
  numberContext: { max: 40 },
} as const;

export const UPDATE_LOAD = 20; // one Quick Hits line (short) on the quick page
/** Column space beyond the words themselves, on section pages. */
export const STORY_EXTRA = 30; // headline, kicker, credit line, rule
export const UPDATE_EXTRA = 12; // bullet, inline credit, spacing
export const CAPACITY = {
  section: 680, // per section page (2-7) at the fixed 17.5px body, with the page's graphic
  fill: 520, // a section page below this should take its Quick Hits back
  quick: 600, // page 8: updates only (plus the Number of the Day and credits, laid out separately)
} as const;

export const wordCount = (s: string) => (s.trim().match(/\S+/g) ?? []).length;

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u;

export interface ValidationError {
  path: string;
  message: string;
  kind: 'structure' | 'length' | 'capacity' | 'fill';
}

function checkText(path: string, text: unknown, min: number, max: number, errs: ValidationError[]) {
  if (typeof text !== 'string' || !text.trim()) {
    errs.push({ path, message: 'missing text', kind: 'structure' });
    return;
  }
  if (EMOJI.test(text)) errs.push({ path, message: 'contains emoji', kind: 'structure' });
  const n = wordCount(text);
  if (n > max) errs.push({ path, message: `${n} words (max ${max})`, kind: 'length' });
  if (n < min) errs.push({ path, message: `${n} words (min ${min})`, kind: 'length' });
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

function checkStory(path: string, s: Story | undefined, min: number, max: number, errs: ValidationError[]) {
  if (!s || typeof s !== 'object') {
    errs.push({ path, message: 'missing story', kind: 'structure' });
    return;
  }
  if (typeof s.headline !== 'string' || !s.headline.trim()) errs.push({ path: `${path}.headline`, message: 'missing headline', kind: 'structure' });
  else if (wordCount(s.headline) > BUDGETS.headline.max) errs.push({ path: `${path}.headline`, message: `headline longer than ${BUDGETS.headline.max} words`, kind: 'length' });
  if (s.deck && wordCount(s.deck) > BUDGETS.deck.max) errs.push({ path: `${path}.deck`, message: `deck longer than ${BUDGETS.deck.max} words`, kind: 'length' });
  checkText(`${path}.body`, s.body, min, max, errs);
  checkSources(path, s, errs);
}

function checkUpdate(path: string, u: Update | undefined, errs: ValidationError[]) {
  if (!u || typeof u !== 'object') {
    errs.push({ path, message: 'missing update', kind: 'structure' });
    return;
  }
  checkText(`${path}.text`, u.text, BUDGETS.update.min, BUDGETS.update.max, errs);
  checkSources(path, u, errs);
}

/** Room a section's content needs, in words of column space. */
export const sectionLoad = (stories: Story[], updates: Update[]) =>
  stories.reduce((a, s) => a + wordCount(s.body ?? '') + STORY_EXTRA, 0) + updates.reduce((a, u) => a + wordCount(u.text ?? '') + UPDATE_EXTRA, 0);

/** A recap (earlier items on a quiet page) only has to be well formed: the page trims it to fit. */
function checkRecap(path: string, recap: unknown, errs: ValidationError[]) {
  if (recap == null) return;
  if (!Array.isArray(recap)) {
    errs.push({ path, message: 'recap must be a list', kind: 'structure' });
    return;
  }
  recap.forEach((r, i) => {
    if (!r || typeof r.text !== 'string' || !r.text.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(r.date ?? '')) errs.push({ path: `${path}[${i}]`, message: 'needs text and a date', kind: 'structure' });
    else checkSources(`${path}[${i}]`, r, errs);
  });
}

/** Validates the editorial part of an issue. Returns [] when it is fit to print. */
export function validatePages(p: IssuePages | undefined): ValidationError[] {
  const errs: ValidationError[] = [];
  if (!p || typeof p !== 'object') return [{ path: 'pages', message: 'missing', kind: 'structure' }];

  checkStory('front.lead', p.front?.lead, BUDGETS.lead.min, BUDGETS.lead.max, errs);
  const fs = p.front?.stories;
  if (!Array.isArray(fs)) errs.push({ path: 'front.stories', message: 'missing', kind: 'structure' });
  else {
    if (fs.length > BUDGETS.front.stories) errs.push({ path: 'front.stories', message: `${fs.length} stories; the front page holds ${BUDGETS.front.stories} besides the lead`, kind: 'capacity' });
    fs.forEach((s, i) => checkStory(`front.stories[${i}]`, s, BUDGETS.frontStory.min, BUDGETS.frontStory.max, errs));
  }
  const sixty = p.front?.sixty;
  if (!Array.isArray(sixty)) errs.push({ path: 'front.sixty', message: 'missing', kind: 'structure' });
  else {
    if (sixty.length > BUDGETS.sixty.max) errs.push({ path: 'front.sixty', message: `${sixty.length} lines (max ${BUDGETS.sixty.max})`, kind: 'capacity' });
    sixty.forEach((l, i) => {
      checkText(`front.sixty[${i}].text`, l?.text, 3, BUDGETS.sixty.words, errs);
      if (!Number.isInteger(l?.page) || l.page < 1 || l.page > 8) errs.push({ path: `front.sixty[${i}].page`, message: 'page must be 1-8', kind: 'structure' });
    });
  }

  for (const key of SECTION_KEYS) {
    const sec = p[key];
    if (!sec || !Array.isArray(sec.stories) || !Array.isArray(sec.updates)) {
      errs.push({ path: key, message: 'needs stories[] and updates[] (either may be empty)', kind: 'structure' });
      continue;
    }
    checkRecap(`${key}.recap`, sec.recap, errs);
    sec.stories.forEach((s, i) => checkStory(`${key}.stories[${i}]`, s, BUDGETS.story.min, BUDGETS.story.max, errs));
    sec.updates.forEach((u, i) => checkUpdate(`${key}.updates[${i}]`, u, errs));
    const load = sectionLoad(sec.stories, sec.updates);
    if (load > CAPACITY.section) {
      errs.push({ path: key, message: `${PAGE_TITLES[key]} is over capacity (${load} of ${CAPACITY.section}): turn its smallest stories into one-line updates, or move updates to Quick Hits`, kind: 'capacity' });
    }
  }

  const q = p.quick;
  if (!q || !Array.isArray(q.updates)) errs.push({ path: 'quick.updates', message: 'missing', kind: 'structure' });
  else {
    q.updates.forEach((u, i) => {
      checkUpdate(`quick.updates[${i}]`, u, errs);
      if (u?.section && !SECTION_KEYS.includes(u.section)) errs.push({ path: `quick.updates[${i}].section`, message: `unknown section "${u.section}"`, kind: 'structure' });
    });
    const load = q.updates.length * UPDATE_LOAD;
    if (load > CAPACITY.quick) errs.push({ path: 'quick', message: `Quick Hits is over capacity (${q.updates.length} lines, max ${Math.floor(CAPACITY.quick / UPDATE_LOAD)}): the day does not fit in 8 pages`, kind: 'capacity' });
  }
  checkRecap('quick.recap', q?.recap, errs);
  if (q?.number) {
    const n = q.number;
    if (!n.figure?.trim() || !n.label?.trim()) errs.push({ path: 'quick.number', message: 'needs figure and label', kind: 'structure' });
    checkText('quick.number.context', n.context, 4, BUDGETS.numberContext.max, errs);
    checkSources('quick.number', n, errs);
  }
  return errs;
}

/** Every printed item in page order (used for credits). */
export function allItems(p: IssuePages): { sources: SourceRef[] }[] {
  return [p.front.lead, ...p.front.stories, ...SECTION_KEYS.flatMap((k) => [...p[k].stories, ...p[k].updates]), ...p.quick.updates, ...(p.quick.number ? [p.quick.number] : [])];
}

/** How many distinct items are printed: stories plus updates (the 60-second lines point at them). */
export const printedCount = (p: IssuePages) => 1 + p.front.stories.length + SECTION_KEYS.reduce((a, k) => a + p[k].stories.length + p[k].updates.length, 0) + p.quick.updates.length;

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

export type { SectionKey };
