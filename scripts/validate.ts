/**
 * Checks every published edition before a deploy: each index entry has its file, numbers and
 * dates agree, and every issue's pages pass the structural checks. `npm run validate`.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Issue } from '../src/lib/types';
import { validatePages } from '../src/lib/schema';
import { fail, OUT_DIR, readIndex } from './edition';

const index = readIndex();
const problems: string[] = [];
if (!index.length) problems.push('index.json is empty or missing');
const numbers = new Set<number>();
for (const e of index) {
  const file = join(OUT_DIR, `${e.date}.json`);
  if (!existsSync(file)) {
    problems.push(`${e.date}: listed in index.json but the file is missing`);
    continue;
  }
  let issue: Issue;
  try {
    issue = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    problems.push(`${e.date}: not valid JSON`);
    continue;
  }
  if (issue.date !== e.date || issue.number !== e.number || issue.publishedAt !== e.publishedAt) problems.push(`${e.date}: date, number or publishedAt differ from index.json`);
  if (numbers.has(e.number)) problems.push(`${e.date}: issue number ${e.number} is used twice`);
  numbers.add(e.number);
  for (const err of validatePages(issue.pages).filter((x) => x.kind === 'structure')) problems.push(`${e.date}: ${err.path}: ${err.message}`);
}
const listed = new Set(index.map((e) => `${e.date}.json`));
for (const f of readdirSync(OUT_DIR).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))) if (!listed.has(f)) problems.push(`${f}: not listed in index.json`);

if (problems.length) {
  for (const p of problems) console.error(`  ${p}`);
  fail(`${problems.length} problem(s) in public/issues.`);
}
console.log(`  ${index.length} edition(s) valid.`);
