/** Shared by the edition commands: paths, IST dates, issue numbering and the index. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { IndexEntry, Issue } from '../src/lib/types';
import { validatePages } from '../src/lib/schema';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const OUT_DIR = join(ROOT, 'public', 'issues');
export const INDEX = join(OUT_DIR, 'index.json');
export const MATERIAL = join(ROOT, 'editor', 'material.json');
export const DRAFT = join(ROOT, 'editor', 'draft.json');

const args = process.argv.slice(2);
export const flag = (name: string) => args.includes(`--${name}`);
export const opt = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};

/** Today's calendar date in IST (UTC+5:30). */
export const istToday = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
export const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);
export const publishedAtFor = (date: string) => new Date(`${date}T05:00:00+05:30`).toISOString();

export function readIndex(): IndexEntry[] {
  if (!existsSync(INDEX)) return [];
  try {
    const data = JSON.parse(readFileSync(INDEX, 'utf8'));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export function numberFor(date: string, index: IndexEntry[]): number {
  const existing = index.find((e) => e.date === date);
  if (existing) return existing.number;
  const earlier = index.filter((e) => e.date < date);
  return earlier.length ? Math.max(...earlier.map((e) => e.number)) + 1 : 1;
}

/** Writes an issue and its index entry. Refuses an issue with structural problems. */
export function writeIssue(issue: Issue, index: IndexEntry[]): IndexEntry[] {
  const errors = validatePages(issue.pages).filter((e) => e.kind === 'structure');
  if (errors.length) throw new Error(`Issue failed validation:\n${errors.map((e) => `  ${e.path}: ${e.message}`).join('\n')}`);
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(join(OUT_DIR, `${issue.date}.json`), `${JSON.stringify(issue, null, 2)}\n`);
  const entry: IndexEntry = { date: issue.date, number: issue.number, publishedAt: issue.publishedAt, headline: issue.pages.front.lead.headline };
  const next = [entry, ...index.filter((e) => e.date !== issue.date)].sort((a, b) => (a.date < b.date ? 1 : -1));
  writeFileSync(INDEX, `${JSON.stringify(next, null, 2)}\n`);
  console.log(`  wrote public/issues/${issue.date}.json  (No. ${issue.number}: "${entry.headline}")`);
  return next;
}

export function fail(message: string): never {
  console.error(`\n${message}\nNothing was published.`);
  process.exit(1);
}
