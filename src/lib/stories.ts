import { PAGE_TITLES, SECTION_KEYS, type Issue, type SourceRef } from './types';
import { resolveStory } from '../scene/ReadingCard';

/** One printed item, flattened out of its page, for reading, searching and saving. */
export interface Item {
  /** `<date>|<address>`: stable, and the key a saved item is filed under. */
  id: string;
  date: string;
  path: string;
  section: string;
  kicker?: string;
  headline?: string;
  deck?: string;
  body: string;
  sources: SourceRef[];
  /** A full story (it has a headline) rather than a one-line update. */
  story: boolean;
}

/** Every printed address of an edition, in page order (the recap lines are other days' items and are left out). */
export function addresses(issue: Issue): string[] {
  const p = issue.pages;
  const out = ['front:lead', ...p.front.stories.map((_, i) => `front:s:${i}`)];
  for (const k of SECTION_KEYS) {
    p[k].stories.forEach((_, i) => out.push(`${k}:s:${i}`));
    p[k].updates.forEach((_, i) => out.push(`${k}:u:${i}`));
  }
  if (p.quick.number) out.push('quick:number');
  p.quick.updates.forEach((_, i) => out.push(`quick:u:${i}`));
  return out;
}

export function itemsOf(issue: Issue): Item[] {
  const items: Item[] = [];
  for (const path of addresses(issue)) {
    const c = resolveStory(issue, path);
    if (!c) continue;
    items.push({ id: `${issue.date}|${path}`, date: issue.date, path, section: c.section, kicker: c.kicker, headline: c.headline, deck: c.deck, body: c.body, sources: c.sources, story: !!c.headline });
  }
  return items;
}

/** Items grouped under the page they were printed on, in page order, skipping pages with nothing. */
export function bySection(items: Item[]): { section: string; items: Item[] }[] {
  const groups: { section: string; items: Item[] }[] = [];
  for (const it of items) {
    const name = it.path.startsWith('quick:') && it.path !== 'quick:number' ? it.section : it.path.startsWith('quick:') ? PAGE_TITLES.quick : it.section;
    const last = groups[groups.length - 1];
    if (last && last.section === name) last.items.push(it);
    else groups.push({ section: name, items: [it] });
  }
  return groups;
}

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');

/** Plain word search: every word must appear; a headline hit outranks a body hit; newer first on ties. */
export function search(items: Item[], query: string): Item[] {
  const words = norm(query).split(/[^a-z0-9$%.+#-]+/).filter(Boolean);
  if (!words.length) return [];
  const scored: { it: Item; score: number }[] = [];
  for (const it of items) {
    const head = norm(`${it.headline ?? ''} ${it.deck ?? ''}`);
    const rest = norm(`${it.body} ${it.section} ${it.sources.map((s) => s.name).join(' ')}`);
    let score = 0;
    let ok = true;
    for (const w of words) {
      if (head.includes(w)) score += 3;
      else if (rest.includes(w)) score += 1;
      else {
        ok = false;
        break;
      }
    }
    if (ok) scored.push({ it, score: score + (it.story ? 0.5 : 0) });
  }
  return scored.sort((a, b) => b.score - a.score || (a.it.date < b.it.date ? 1 : -1)).map((x) => x.it);
}

/** A week's reading: each day's lead and its next two front-page stories, newest day first. */
export function week(issues: Issue[]): { date: string; items: Item[] }[] {
  return [...issues]
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, 7)
    .map((i) => ({ date: i.date, items: itemsOf(i).filter((it) => it.path === 'front:lead' || /^front:s:[01]$/.test(it.path)) }));
}
