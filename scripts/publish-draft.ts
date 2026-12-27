/**
 * Step 3 of a real edition: read the editor's draft (editor/draft.json) and the material it was
 * written from (editor/material.json), attach source links by cluster id (links come only from
 * fetched items), check coverage, budgets and graphics, then write public/issues/<date>.json and
 * index.json. No model call. Exits non-zero, writing nothing, if the draft cannot be printed;
 * the errors say what to fix.
 *
 *   npm run publish-draft
 */
import { existsSync, readFileSync } from 'node:fs';
import { DRAFT, fail, MATERIAL, numberFor, publishedAtFor, readIndex, writeIssue } from './edition';
import type { Draft, Material } from './draft';
import { issueFromDraft } from './pipeline';
import { addRecaps, readEditions } from './recap';

function read<T>(path: string, what: string): T {
  if (!existsSync(path)) fail(`${what} is missing (${path}).`);
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as T;
  } catch (e) {
    return fail(`${what} is not valid JSON: ${e instanceof Error ? e.message : e}`);
  }
}

const material = read<Material>(MATERIAL, 'editor/material.json (run npm run gather first)');
const draft = read<Draft>(DRAFT, 'editor/draft.json');
const index = readIndex();
const date = material.date;
console.log(`The Daily Token: setting the edition for ${date} from ${material.clusters.length} stories.`);

const { issue, errors } = issueFromDraft(draft, material, {
  date,
  number: numberFor(date, index),
  publishedAt: publishedAtFor(date),
  model: process.env.DT_EDITOR || 'Claude (scheduled task)',
});
if (!issue) {
  console.error(`  the draft cannot be printed (${errors.length} problem${errors.length === 1 ? '' : 's'}):`);
  for (const e of errors) console.error(`    ${e.path}: ${e.message}`);
  fail('Fix editor/draft.json and run npm run publish-draft again.');
}
// a quiet page is filled from the last few editions ("Earlier this week"), never with invented text
const printed = addRecaps(issue, readEditions());
const recapped = [...Object.entries(printed.pages)].filter(([, p]) => (p as { recap?: unknown[] }).recap?.length);
if (recapped.length) console.log(`  earlier this week added to: ${recapped.map(([k, p]) => `${k}(${(p as { recap?: unknown[] }).recap!.length})`).join(', ')}`);
writeIssue(printed, index);
const cov = issue.meta.coverage!;
console.log(`  coverage: ${cov.printed} of ${cov.candidates} stories printed, ${cov.omitted.length} left out`);
for (const o of cov.omitted) console.log(`    left out: "${o.title.slice(0, 80)}" (${o.source}): ${o.reason}`);
const g = Object.entries(issue.graphics ?? {});
console.log(`  graphics: ${g.map(([page, x]) => `${page}=${x!.kind}${x!.computed ? '(counted)' : ''}`).join(', ') || 'none'}`);
