/**
 * The Daily Token: specimen editions and source checks. (Real editions: see docs/TASK.md —
 * `npm run gather`, the editor writes editor/draft.json, then `npm run publish-draft`.)
 *
 *   npm run generate -- --mock                 a specimen edition for today (IST), no network
 *   npm run generate -- --mock --days 4        specimens for the last 4 days (fills the archive)
 *   npm run generate -- --mock --stress        a specimen filled to capacity (layout test)
 *   npm run generate -- --date 2026-11-10 ...  for a specific IST date
 *   npm run generate -- --check-sources        fetch every source and report
 */
import { addDays, fail, flag, istToday, numberFor, opt, readIndex, ROOT, writeIssue } from './edition';
import { buildMockIssue } from './mock-issue';

async function main() {
  const date = opt('date') ?? istToday();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`--date must be YYYY-MM-DD, got "${date}"`);

  if (flag('mock')) {
    let index = readIndex();
    const days = Math.max(1, Math.min(30, Number(opt('days') ?? 1)));
    console.log(`The Daily Token: writing ${days} specimen issue(s).`);
    for (let i = days - 1; i >= 0; i--) {
      const d = addDays(date, -i);
      index = writeIssue(buildMockIssue(d, numberFor(d, index), { stress: flag('stress') }), index);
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

  fail('Real editions are written by the scheduled task (see docs/TASK.md): npm run gather, write editor/draft.json, npm run publish-draft.\nFor a specimen, use: npm run generate -- --mock');
}

main().catch((err) => fail(`Generation failed.\n${err instanceof Error ? err.message : err}`));
