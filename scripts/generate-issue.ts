/**
 * The Daily Token — issue generator.
 *
 *   npm run generate                 fetch sources, one model call, write today's issue (IST)
 *   npm run generate -- --mock       write a specimen issue with no network or API call
 *   npm run generate -- --mock --days 4      specimen issues for the last 4 days (fills the archive)
 *   npm run generate -- --date 2026-11-10    generate for a specific IST date
 *   npm run generate -- --check-sources      fetch every source and report, no model call
 *
 * On any failure the process exits non-zero and writes nothing, so a broken run is never published.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { IndexEntry, Issue } from '../src/lib/types';
import { validatePages } from '../src/lib/schema';
import { buildMockIssue, publishedAtFor } from './mock-issue';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = join(ROOT, 'public', 'issues');
const INDEX = join(OUT_DIR, 'index.json');

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const opt = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};

/** Today's calendar date in IST (UTC+5:30). */
const istToday = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);

function readIndex(): IndexEntry[] {
  if (!existsSync(INDEX)) return [];
  try {
    const data = JSON.parse(readFileSync(INDEX, 'utf8'));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function numberFor(date: string, index: IndexEntry[]): number {
  const existing = index.find((e) => e.date === date);
  if (existing) return existing.number;
  const earlier = index.filter((e) => e.date < date);
  return earlier.length ? Math.max(...earlier.map((e) => e.number)) + 1 : 1;
}

function write(issue: Issue, index: IndexEntry[]): IndexEntry[] {
  const errors = validatePages(issue.pages).filter((e) => e.kind === 'structure');
  if (errors.length) throw new Error(`Issue failed validation:\n${errors.map((e) => `  ${e.path}: ${e.message}`).join('\n')}`);
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(join(OUT_DIR, `${issue.date}.json`), JSON.stringify(issue, null, 2));
  const entry: IndexEntry = { date: issue.date, number: issue.number, publishedAt: issue.publishedAt, headline: issue.pages.front.lead.headline };
  const next = [entry, ...index.filter((e) => e.date !== issue.date)].sort((a, b) => (a.date < b.date ? 1 : -1));
  writeFileSync(INDEX, JSON.stringify(next, null, 2));
  console.log(`  wrote public/issues/${issue.date}.json  (No. ${issue.number}: "${entry.headline}")`);
  return next;
}

async function main() {
  const date = opt('date') ?? istToday();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`--date must be YYYY-MM-DD, got "${date}"`);
  let index = readIndex();

  if (flag('mock')) {
    const days = Math.max(1, Math.min(30, Number(opt('days') ?? 1)));
    console.log(`The Daily Token: writing ${days} specimen issue(s), no API call.`);
    for (let i = days - 1; i >= 0; i--) {
      const d = addDays(date, -i);
      index = write(buildMockIssue(d, numberFor(d, index), { stress: flag('stress') }), index);
    }
    return;
  }

  if (flag('check-sources')) {
    const { gather } = await import('./pipeline');
    const { items, clusters } = await gather(ROOT);
    console.log(`  ${items.length} recent items in ${clusters.length} stories. Top ten:`);
    clusters.slice(0, 10).forEach((c) => console.log(`    ${c.score.toFixed(1).padStart(4)}  ${c.items[0].title}  [${c.sources.map((x) => x.name).join(', ')}]`));
    return;
  }

  const { buildIssue } = await import('./pipeline');
  console.log(`The Daily Token: generating the issue for ${date} (IST).`);
  const issue = await buildIssue({ date, number: numberFor(date, index), publishedAt: publishedAtFor(date), root: ROOT });
  write(issue, index);
}

main().catch((err) => {
  console.error(`\nGeneration failed; nothing was published.\n${err instanceof Error ? err.message : err}`);
  process.exit(1);
});
