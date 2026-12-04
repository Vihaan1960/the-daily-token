/**
 * Draft → printable pages. The editor cites story clusters by id; this module attaches the
 * links of the outlets that covered each cluster (so every printed link was actually fetched),
 * places the "Today in 60 seconds" pointers, checks that every cluster is printed exactly once or
 * omitted with a reason, and checks the Number of the Day against the fetched text.
 */
import { BUDGETS, CAPACITY, STORY_EXTRA, UPDATE_EXTRA, UPDATE_LOAD, sectionLoad, validatePages, type ValidationError } from '../src/lib/schema';
import { PAGE_KEYS, PAGE_SCOPE, PAGE_TITLES, SECTION_KEYS, type Coverage, type IssuePages, type PageKey, type PrintedGraphic, type SectionKey, type SourceRef, type Story, type Update } from '../src/lib/types';
import { buildGraphics, type DraftGraphic, type Placed } from './graphics';

/* ── material (what the editor reads) ──────────────────────────────────── */

export interface MaterialItem {
  source: string;
  title: string;
  url: string;
  publishedAt: string;
  snippet: string;
  points?: number;
}
export interface MaterialCluster {
  id: string;
  score: number;
  groups: string[];
  sources: SourceRef[];
  items: MaterialItem[];
}
export interface Material {
  date: string;
  gatheredAt: string;
  windowHours: number;
  note: string;
  pages: Record<string, { title: string; scope: string }>;
  budgets: typeof BUDGETS;
  capacity: typeof CAPACITY & { storyExtra: number; updateExtra: number; quickLine: number };
  sourcesUsed: { name: string; url: string; items: number }[];
  sourcesFailed: { name: string; reason: string }[];
  clusters: MaterialCluster[];
}

export const materialPages = () => Object.fromEntries(PAGE_KEYS.map((k) => [k, { title: PAGE_TITLES[k], scope: PAGE_SCOPE[k] }]));
export const materialCapacity = () => ({ ...CAPACITY, storyExtra: STORY_EXTRA, updateExtra: UPDATE_EXTRA, quickLine: UPDATE_LOAD });

/* ── draft (what the editor writes; see editor/draft.schema.json) ──────── */

type Refs = string[];
interface DStory { kicker: string; headline: string; deck: string; body: string; refs: Refs }
interface DUpdate { text: string; refs: Refs }
interface DSection { stories: DStory[]; updates: DUpdate[] }
export interface Draft {
  front: { lead: DStory; stories: DStory[]; sixty: { text: string; ref: string }[] };
  models: DSection;
  products: DSection;
  policy: DSection;
  business: DSection;
  buzz: DSection;
  open: DSection;
  quick: { updates: (DUpdate & { section: SectionKey })[]; number: null | { figure: string; label: string; context: string; refs: Refs } };
  omitted: { ref: string; reason: string }[];
  graphics?: DraftGraphic[];
}

const PAGE_OF: Record<string, number> = Object.fromEntries(PAGE_KEYS.map((k, i) => [k, i + 1]));

/** The digits of a figure ("$2.1bn" → "2.1", "1,000,000" → "1000000"), for matching against source text. */
const digits = (s: string) => (s.match(/\d[\d,.]*/g) ?? []).map((d) => d.replace(/,/g, '').replace(/\.$/, ''));

/** True if every number in `figure` appears in the cited clusters' headlines or snippets. */
export function figureInSources(figure: string, clusters: MaterialCluster[]): boolean {
  const want = digits(figure);
  if (!want.length) return false;
  const text = clusters.flatMap((c) => c.items.flatMap((i) => [i.title, i.snippet])).join(' ');
  const have = new Set(digits(text));
  return want.every((d) => have.has(d));
}

export interface DraftResult {
  pages: IssuePages | null;
  graphics: Partial<Record<PageKey, PrintedGraphic>>;
  coverage: Coverage;
  errors: ValidationError[];
  /** Not fatal: graphics that were dropped because their data was not in the sources. */
  warnings: string[];
}

export function draftToPages(draft: Draft, material: Material): DraftResult {
  const errors: ValidationError[] = [];
  const placed: Placed[] = [];
  const byId = new Map(material.clusters.map((c) => [c.id, c]));
  const usedAt = new Map<string, string>(); // cluster id → where printed
  const pageOfRef = new Map<string, number>();

  const sources = (path: string, refs: Refs | undefined, page: number | null): SourceRef[] => {
    const out: SourceRef[] = [];
    const seen = new Set<string>();
    if (!Array.isArray(refs) || !refs.length) {
      errors.push({ path: `${path}.refs`, message: 'cite at least one cluster id', kind: 'structure' });
      return out;
    }
    for (const raw of refs) {
      const id = String(raw).trim();
      const c = byId.get(id);
      if (!c) {
        errors.push({ path: `${path}.refs`, message: `unknown cluster id "${id}"`, kind: 'structure' });
        continue;
      }
      if (page != null) {
        const prev = usedAt.get(id);
        if (prev) errors.push({ path: `${path}.refs`, message: `${id} is already printed at ${prev}: never print a story twice`, kind: 'structure' });
        else {
          usedAt.set(id, path);
          pageOfRef.set(id, page);
        }
      }
      for (const s of c.sources) if (!seen.has(s.name)) (seen.add(s.name), out.push(s));
    }
    return out.slice(0, 4);
  };
  const place = (page: number, label: string, refs: Refs | undefined) => placed.push({ page: PAGE_KEYS[page - 1], label, refs: (refs ?? []).map((r) => String(r).trim()) });
  const story = (path: string, s: DStory, page: number): Story => {
    place(page, s?.headline ?? '', s?.refs);
    return {
      kicker: s?.kicker?.trim() || undefined,
      headline: s?.headline?.trim() ?? '',
      deck: s?.deck?.trim() || undefined,
      body: s?.body?.trim() ?? '',
      sources: sources(path, s?.refs, page),
    };
  };
  const update = (path: string, u: DUpdate, page: number): Update => {
    place(page, u?.text ?? '', u?.refs);
    return { text: u?.text?.trim() ?? '', sources: sources(path, u?.refs, page) };
  };
  const section = (key: SectionKey) => {
    const d = draft?.[key];
    const page = PAGE_OF[key];
    return {
      stories: (d?.stories ?? []).map((s, i) => story(`${key}.stories[${i}]`, s, page)),
      updates: (d?.updates ?? []).map((u, i) => update(`${key}.updates[${i}]`, u, page)),
    };
  };

  let pages: IssuePages | null = null;
  try {
    const lead = story('front.lead', draft.front?.lead, 1);
    const frontStories = (draft.front?.stories ?? []).map((s, i) => story(`front.stories[${i}]`, s, 1));
    const secs = Object.fromEntries(SECTION_KEYS.map((k) => [k, section(k)])) as Record<SectionKey, { stories: Story[]; updates: Update[] }>;
    const quickUpdates = (draft.quick?.updates ?? []).map((u, i) => ({ ...update(`quick.updates[${i}]`, u, 8), section: u?.section }));
    const sixty = (draft.front?.sixty ?? []).map((l, i) => {
      const page = pageOfRef.get(String(l?.ref).trim());
      if (!page) errors.push({ path: `front.sixty[${i}].ref`, message: `"${l?.ref}" is not printed anywhere in this draft`, kind: 'structure' });
      return { text: l?.text?.trim() ?? '', page: page ?? 1 };
    });
    let number: IssuePages['quick']['number'];
    const n = draft.quick?.number;
    if (n) {
      const cited = (n.refs ?? []).map((r) => byId.get(String(r).trim())).filter((c): c is MaterialCluster => !!c);
      if (!figureInSources(n.figure ?? '', cited)) errors.push({ path: 'quick.number.figure', message: `"${n.figure}" does not appear in the cited clusters' text; pick a figure that does, or set number to null`, kind: 'structure' });
      number = { figure: n.figure?.trim(), label: n.label?.trim(), context: n.context?.trim(), sources: sources('quick.number', n.refs, null) };
    }
    pages = { front: { lead, stories: frontStories, sixty }, ...secs, quick: { updates: quickUpdates, number } };
  } catch (e) {
    errors.push({ path: 'draft', message: e instanceof Error ? e.message : 'unreadable draft', kind: 'structure' });
  }

  // coverage: every cluster printed once or omitted with a reason
  const omitted: Coverage['omitted'] = [];
  const omittedIds = new Set<string>();
  (draft?.omitted ?? []).forEach((o, i) => {
    const id = String(o?.ref).trim();
    const c = byId.get(id);
    if (!c) errors.push({ path: `omitted[${i}]`, message: `unknown cluster id "${id}"`, kind: 'structure' });
    else if (usedAt.has(id)) errors.push({ path: `omitted[${i}]`, message: `${id} is printed at ${usedAt.get(id)} and also listed as omitted`, kind: 'structure' });
    else if (!o?.reason?.trim()) errors.push({ path: `omitted[${i}]`, message: `${id} needs a reason`, kind: 'structure' });
    else {
      omittedIds.add(id);
      omitted.push({ title: c.items[0]?.title ?? id, source: c.sources.map((s) => s.name).join(', '), url: c.sources[0]?.url ?? '', reason: o.reason.trim() });
    }
  });
  const missing = material.clusters.filter((c) => !usedAt.has(c.id) && !omittedIds.has(c.id));
  if (missing.length) {
    errors.push({
      path: 'coverage',
      message: `${missing.length} cluster(s) are neither printed nor omitted: ${missing.slice(0, 12).map((c) => `${c.id} "${c.items[0]?.title.slice(0, 60)}"`).join('; ')}${missing.length > 12 ? '; …' : ''}`,
      kind: 'structure',
    });
  }
  if (pages) errors.push(...validatePages(pages));
  // no section page may be left thin while its own news sits in Quick Hits
  for (const key of SECTION_KEYS) {
    if (!pages) break;
    const load = sectionLoad(pages[key].stories, pages[key].updates);
    const waiting = pages.quick.updates.filter((u) => u.section === key).length;
    if (load < CAPACITY.fill && waiting) errors.push({ path: key, message: `${PAGE_TITLES[key]} is thin (${load} of ${CAPACITY.fill} at least) while ${waiting} of its items are in Quick Hits: move them back to the page, as stories where the material supports it`, kind: 'fill' });
  }
  const coverage: Coverage = { candidates: material.clusters.length, printed: usedAt.size, omitted };
  const { graphics, warnings } = pages ? buildGraphics(draft?.graphics, placed, material.clusters, pages) : { graphics: {}, warnings: [] };
  return { pages, graphics, coverage, errors, warnings };
}
