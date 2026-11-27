/**
 * Data graphics, one per page at most, and never invented:
 *  - The editor may propose a callout, a bar comparison, a "who shipped what" grid or a
 *    relationship diagram. Every figure must appear (as digits) and every company or product
 *    name must appear (as text) in the cited clusters' headlines or snippets; a proposal that
 *    fails is dropped with a warning.
 *  - Otherwise the pipeline computes one from the feeds themselves: how many outlets covered
 *    each story (meter), when the page's stories broke (timeline), or, on Quick Hits, how many
 *    items each section carried today.
 */
import { PAGE_KEYS, PAGE_TITLES, SECTION_KEYS, type Graphic, type IssuePages, type PageKey, type PrintedGraphic, type SourceRef } from '../src/lib/types';
import type { MaterialCluster } from './draft';

export interface DraftGraphic {
  page: PageKey;
  kind: 'callout' | 'bars' | 'grid' | 'flow';
  title: string;
  caption: string;
  refs: string[];
  /** callout: label + figure · bars: label + figure · grid: who + what · flow: from + to + relation */
  items: { label: string; value: string; relation: string }[];
}

/** A printed item and the clusters behind it. */
export interface Placed {
  page: PageKey;
  label: string;
  refs: string[];
}

const digits = (s: string) => (s.match(/\d[\d,.]*/g) ?? []).map((d) => d.replace(/,/g, '').replace(/\.$/, ''));
const textOf = (cs: MaterialCluster[]) => cs.flatMap((c) => c.items.flatMap((i) => [i.title, i.snippet])).join(' ');
const hasFigure = (figure: string, text: string) => {
  const want = digits(figure);
  const have = new Set(digits(text));
  return want.length > 0 && want.every((d) => have.has(d));
};
const hasName = (name: string, text: string) => name.trim().length > 1 && text.toLowerCase().includes(name.trim().toLowerCase());

const MULT: Record<string, number> = { k: 1e3, thousand: 1e3, m: 1e6, mn: 1e6, million: 1e6, b: 1e9, bn: 1e9, billion: 1e9, t: 1e12, tn: 1e12, trillion: 1e12 };
/** "$2.1bn" → 2.1e9, "400 million" → 4e8, "45%" → 45. Null when there is no number. */
export function quantity(display: string): number | null {
  const m = /(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|mn|m|million|bn|b|billion|tn|t|trillion)?\b/i.exec(display);
  if (!m) return null;
  return parseFloat(m[1].replace(/,/g, '')) * (m[2] ? MULT[m[2].toLowerCase()] : 1);
}

const short = (s: string, n = 64) => (s.length <= n ? s : `${s.slice(0, n - 1).replace(/\s+\S*$/, '')}…`);
const sourcesOf = (cs: MaterialCluster[]): SourceRef[] => {
  const seen = new Set<string>();
  const out: SourceRef[] = [];
  for (const c of cs) for (const s of c.sources) if (!seen.has(s.name)) (seen.add(s.name), out.push(s));
  return out.slice(0, 4);
};

function fromEditor(g: DraftGraphic, byId: Map<string, MaterialCluster>): { graphic: PrintedGraphic | null; problem?: string } {
  const cited = (g.refs ?? []).map((r) => byId.get(String(r).trim())).filter((c): c is MaterialCluster => !!c);
  if (!cited.length) return { graphic: null, problem: 'cites no known cluster' };
  const text = textOf(cited);
  const items = (g.items ?? []).filter((i) => i && i.label?.trim());
  const head = { title: g.title?.trim() || PAGE_TITLES[g.page], caption: g.caption?.trim() ?? '', sources: sourcesOf(cited), computed: false };
  let graphic: Graphic;
  switch (g.kind) {
    case 'callout': {
      if (!items.length || items.length > 3) return { graphic: null, problem: 'a callout needs 1-3 figures' };
      const bad = items.find((i) => !hasFigure(i.value, text));
      if (bad) return { graphic: null, problem: `figure "${bad.value}" is not in the cited text` };
      graphic = { kind: 'callout', figures: items.map((i) => ({ figure: i.value.trim(), label: i.label.trim() })) };
      break;
    }
    case 'bars': {
      if (items.length < 2 || items.length > 7) return { graphic: null, problem: 'a bar comparison needs 2-7 bars' };
      const bad = items.find((i) => !hasFigure(i.value, text));
      if (bad) return { graphic: null, problem: `figure "${bad.value}" is not in the cited text` };
      const bars = items.map((i) => ({ label: i.label.trim(), display: i.value.trim(), value: quantity(i.value) ?? NaN }));
      if (bars.some((b) => !Number.isFinite(b.value))) return { graphic: null, problem: 'a bar has no readable number' };
      // "$400 million" and "$2.1bn" share a unit ("$"); "$5" and "45%" do not.
      const unit = (s: string) => s.toLowerCase().replace(/\d[\d,.]*/g, '').replace(/\b(k|thousand|mn|m|million|bn|b|billion|tn|t|trillion)\b/g, '').replace(/\s+/g, '');
      if (new Set(bars.map((b) => unit(b.display))).size > 1) return { graphic: null, problem: 'bars mix different units' };
      graphic = { kind: 'bars', unit: '', bars };
      break;
    }
    case 'grid': {
      if (items.length < 2 || items.length > 8) return { graphic: null, problem: 'a grid needs 2-8 rows' };
      const bad = items.find((i) => !hasName(i.label, text));
      if (bad) return { graphic: null, problem: `"${bad.label}" is not named in the cited text` };
      graphic = { kind: 'grid', rows: items.map((i) => ({ who: i.label.trim(), what: short(i.value.trim(), 70) })) };
      break;
    }
    case 'flow': {
      if (!items.length || items.length > 5) return { graphic: null, problem: 'a diagram needs 1-5 links' };
      const bad = items.find((i) => !hasName(i.label, text) || !hasName(i.value, text));
      if (bad) return { graphic: null, problem: `"${bad.label}" or "${bad.value}" is not named in the cited text` };
      graphic = { kind: 'flow', links: items.map((i) => ({ from: i.label.trim(), relation: (i.relation || 'with').trim(), to: i.value.trim() })) };
      break;
    }
    default:
      return { graphic: null, problem: `unknown kind "${(g as { kind: string }).kind}"` };
  }
  return { graphic: { ...graphic, ...head } as PrintedGraphic };
}

function computed(page: PageKey, placed: Placed[], byId: Map<string, MaterialCluster>, pages: IssuePages): PrintedGraphic | null {
  if (page === 'quick') {
    const counts = SECTION_KEYS.map((k) => {
      const onPage = pages[k].stories.length + pages[k].updates.length;
      const inQuick = pages.quick.updates.filter((u) => u.section === k).length;
      return { label: PAGE_TITLES[k], value: onPage + inQuick };
    }).filter((c) => c.value > 0);
    if (counts.length < 2) return null;
    return { kind: 'bars', unit: 'items', bars: counts.map((c) => ({ label: c.label, display: String(c.value), value: c.value })), title: 'Today by Section', caption: 'Stories and updates printed in each section, counted by The Daily Token.', sources: [], computed: true };
  }
  const here = placed.filter((p) => p.page === page);
  const clustersOf = (p: Placed) => p.refs.map((r) => byId.get(r)).filter((c): c is MaterialCluster => !!c);
  const rows = here
    .map((p) => ({ label: short(p.label, 54), outlets: [...new Set(clustersOf(p).flatMap((c) => c.sources.map((s) => s.name)))] }))
    .sort((a, b) => b.outlets.length - a.outlets.length)
    .slice(0, 5);
  if (rows.length >= 2 && rows[0].outlets.length >= 2) {
    return { kind: 'meter', rows, title: 'Who Covered What', caption: 'Outlets in today’s feeds that reported each story, counted by The Daily Token.', sources: [], computed: true };
  }
  const points = here
    .map((p) => ({ at: clustersOf(p).flatMap((c) => c.items.map((i) => i.publishedAt)).sort()[0], label: short(p.label, 40) }))
    .filter((p) => p.at && !Number.isNaN(Date.parse(p.at)))
    .sort((a, b) => a.at.localeCompare(b.at))
    .slice(0, 6);
  if (new Set(points.map((p) => p.at.slice(0, 13))).size >= 3) {
    return { kind: 'timeline', points, title: 'When It Broke', caption: 'First appearance of each story in today’s feeds, in Indian Standard Time.', sources: [], computed: true };
  }
  return null;
}

export function buildGraphics(drafts: DraftGraphic[] | undefined, placed: Placed[], clusters: MaterialCluster[], pages: IssuePages) {
  const byId = new Map(clusters.map((c) => [c.id, c]));
  const out: Partial<Record<PageKey, PrintedGraphic>> = {};
  const warnings: string[] = [];
  for (const g of drafts ?? []) {
    if (!PAGE_KEYS.includes(g?.page)) {
      warnings.push(`graphic "${g?.title}": unknown page "${g?.page}"`);
      continue;
    }
    if (out[g.page]) {
      warnings.push(`graphic "${g.title}": ${g.page} already has a graphic`);
      continue;
    }
    const { graphic, problem } = fromEditor(g, byId);
    if (graphic) out[g.page] = graphic;
    else warnings.push(`graphic "${g.title}" on ${g.page} dropped: ${problem}`);
  }
  for (const page of PAGE_KEYS) {
    if (out[page]) continue;
    const c = computed(page, placed, byId, pages);
    if (c) out[page] = c;
  }
  return { graphics: out, warnings };
}
