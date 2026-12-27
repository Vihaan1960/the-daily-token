/**
 * "Earlier this week": a quiet page is filled with items from the last few editions, never with
 * anything new or invented. Each line is an earlier headline and its first sentence (or an earlier
 * one-line update), carried with its own date and its own source links. Only pages that would
 * otherwise be thin get any, and the page trims them to what fits at the normal type size.
 *
 *   npm run recap            recompute the recap of every published edition (from the editions before it)
 *   npm run recap -- --check list what each edition would get, write nothing
 *
 * `publish-draft` calls addRecaps for the edition it writes, so the daily routine needs nothing more.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CAPACITY, UPDATE_EXTRA, UPDATE_LOAD, sectionLoad, wordCount } from '../src/lib/schema';
import { SECTION_KEYS, type Issue, type Recap, type SectionKey, type SourceRef } from '../src/lib/types';
import { flag, OUT_DIR } from './edition';

const WINDOW = 6; // editions looked back over
const PER_DAY = 3; // at most this many from one edition for one page
const QUICK_BELOW = 360; // Quick Hits carries a recap below this load (of CAPACITY.quick)
const QUICK_LINES = 14;

interface Cand extends Recap {
  words: number;
}

const squash = (s: string) => s.replace(/\s+/g, ' ').trim();
const sentences = (t: string) => squash(t).split(/(?<=[.!?]["”')]?)\s+(?=[A-Z0-9"“'(])/);

/** Whole sentences up to about `max` words; a single long sentence is cut at a word. */
export function clip(text: string, max: number): string {
  let out = '';
  for (const s of sentences(text)) {
    const next = out ? `${out} ${s}` : s;
    if (out && wordCount(next) > max) break;
    out = next;
  }
  if (wordCount(out) <= max + 16) return out;
  // one very long sentence: end it at the last comma that leaves a whole clause, else at a word
  const cut = out.split(' ').slice(0, max + 6).join(' ');
  const comma = Math.max(cut.lastIndexOf(', '), cut.lastIndexOf('; '));
  return comma > cut.length * 0.55 ? `${cut.slice(0, comma)}.` : `${cut.replace(/[,;:\s]+$/, '')}…`;
}

const urlsOf = (issue: Issue) => {
  const urls = new Set<string>();
  const take = (xs?: { sources?: SourceRef[] }[]) => xs?.forEach((x) => x.sources?.forEach((s) => urls.add(s.url)));
  const p = issue.pages;
  take([p.front.lead, ...p.front.stories]);
  for (const k of SECTION_KEYS) take([...p[k].stories, ...p[k].updates]);
  take(p.quick.updates);
  return urls;
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();

/** What an earlier edition printed for a section, as recap candidates (stories first). */
function poolFor(e: Issue, key: SectionKey | null): Cand[] {
  const p = e.pages;
  const out: Cand[] = [];
  const add = (c: Omit<Cand, 'words' | 'date'>) => out.push({ ...c, date: e.date, words: wordCount(c.text) + wordCount(c.headline ?? '') });
  if (key) {
    for (const s of p[key].stories) add({ headline: s.headline, text: clip(s.body, 30), sources: s.sources });
    for (const u of p[key].updates) add({ text: clip(u.text, 36), sources: u.sources });
    for (const u of p.quick.updates) if (u.section === key) add({ text: clip(u.text, 36), sources: u.sources });
  } else {
    // Quick Hits: one-liners of any section
    for (const u of p.quick.updates) add({ text: clip(u.text, 30), sources: u.sources });
    for (const k of SECTION_KEYS) for (const u of p[k].updates) add({ text: clip(u.text, 30), sources: u.sources });
  }
  return out;
}

function choose(pools: Cand[][], taken: Set<string>, stop: (loadSoFar: number, n: number) => boolean): Recap[] {
  const chosen: Cand[] = [];
  const seen = new Set<string>();
  const used = new Map<number, number>();
  let load = 0;
  for (let round = 0; round < PER_DAY; round++) {
    for (let i = 0; i < pools.length; i++) {
      if (stop(load, chosen.length)) break;
      const c = pools[i].find((x) => {
        if (chosen.includes(x) || (used.get(i) ?? 0) > round) return false;
        const key = norm(x.headline ?? x.text);
        return !seen.has(key) && !x.sources.some((s) => taken.has(s.url));
      });
      if (!c) continue;
      chosen.push(c);
      used.set(i, (used.get(i) ?? 0) + 1);
      seen.add(norm(c.headline ?? c.text));
      c.sources.forEach((s) => taken.add(s.url));
      load += c.words + UPDATE_EXTRA;
    }
  }
  // newest day first, the order within a day as it was printed
  return chosen.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).map(({ words: _w, ...r }) => ({ ...r, sources: r.sources.slice(0, 3) }));
}

/** Returns the issue with `recap` set on every thin page (and cleared on the others). */
export function addRecaps(issue: Issue, editions: Issue[]): Issue {
  const earlier = editions
    .filter((e) => e.date < issue.date && !e.mock)
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, WINDOW);
  const pages = { ...issue.pages };
  const taken = urlsOf(issue);
  for (const key of SECTION_KEYS) {
    const sec = { ...pages[key] };
    delete sec.recap;
    if (sectionLoad(sec.stories, sec.updates) < CAPACITY.fill) {
      const recap = choose(earlier.map((e) => poolFor(e, key)), taken, (load) => sectionLoad(sec.stories, sec.updates) + load >= CAPACITY.section);
      if (recap.length) sec.recap = recap;
    }
    pages[key] = sec;
  }
  const quick = { ...pages.quick };
  delete quick.recap;
  if (quick.updates.length * UPDATE_LOAD < QUICK_BELOW) {
    const recap = choose(earlier.map((e) => poolFor(e, null)), taken, (load, n) => n >= QUICK_LINES || load >= CAPACITY.quick * 0.6);
    if (recap.length) quick.recap = recap;
  }
  pages.quick = quick;
  return { ...issue, pages };
}

export function readEditions(): Issue[] {
  return readdirSync(OUT_DIR)
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
    .map((f) => JSON.parse(readFileSync(join(OUT_DIR, f), 'utf8')) as Issue);
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/recap.ts')) {
  const all = readEditions().sort((a, b) => (a.date < b.date ? -1 : 1));
  let changed = 0;
  for (const issue of all) {
    const next = addRecaps(issue, all);
    const lines = [...SECTION_KEYS.map((k) => `${k}:${next.pages[k].recap?.length ?? 0}`), `quick:${next.pages.quick.recap?.length ?? 0}`].join(' ');
    const before = JSON.stringify(issue);
    const after = JSON.stringify(next);
    if (before !== after) changed++;
    console.log(`  ${issue.date}  ${lines}${before !== after ? '  (updated)' : ''}`);
    if (!flag('check') && before !== after) writeFileSync(join(OUT_DIR, `${issue.date}.json`), `${JSON.stringify(next, null, 2)}\n`);
  }
  console.log(flag('check') ? `  ${changed} edition(s) would change.` : `  ${changed} edition(s) updated.`);
}
