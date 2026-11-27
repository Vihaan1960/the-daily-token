/**
 * Step 1 of a real edition: fetch every source, merge duplicates, rank, and save the day's
 * material for the editor (editor/material.json), each story with an id. No model call.
 *
 *   npm run gather                     today (IST)
 *   npm run gather -- --date 2026-11-28
 *
 * Behind a proxy (the cloud task), Node's built-in fetch only uses HTTPS_PROXY when
 * NODE_USE_ENV_PROXY=1 is set at start-up (Node 22.21+); this script re-runs itself with it.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fail, istToday, MATERIAL, opt, ROOT } from './edition';

const proxy = process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy;
if (proxy && process.env.NODE_USE_ENV_PROXY !== '1') {
  const r = spawnSync(process.execPath, [...process.execArgv, ...process.argv.slice(1)], { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1' } });
  process.exit(r.status ?? 1);
}

async function main() {
  const date = opt('date') ?? istToday();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) fail(`--date must be YYYY-MM-DD, got "${date}"`);
  const [maj, min] = process.versions.node.split('.').map(Number);
  console.log(`The Daily Token: gathering the material for ${date} (IST).`);
  console.log(`  node ${process.versions.node}; proxy: ${proxy ? `${new URL(proxy).host} via NODE_USE_ENV_PROXY=${process.env.NODE_USE_ENV_PROXY ?? 'unset'}` : 'none'}`);
  if (proxy && (maj < 22 || (maj === 22 && min < 21))) console.warn('  warning: Node older than 22.21 ignores NODE_USE_ENV_PROXY; fetches may bypass the proxy and fail.');

  const { buildMaterial } = await import('./pipeline');
  const material = await buildMaterial(ROOT, date);
  const active = material.sourcesUsed.length;
  if (material.clusters.length < 8) fail(`Only ${material.clusters.length} distinct stories in the window from ${active} sources: not enough for a paper.`);
  mkdirSync(dirname(MATERIAL), { recursive: true });
  writeFileSync(MATERIAL, `${JSON.stringify(material, null, 2)}\n`);
  console.log(`  ${material.clusters.length} distinct stories from ${active} sources → editor/material.json`);
  if (material.sourcesFailed.length) console.log(`  not reached: ${material.sourcesFailed.map((f) => `${f.name} (${f.reason})`).join('; ')}`);
}

main().catch((err) => fail(`Gathering failed.\n${err instanceof Error ? err.stack ?? err.message : err}`));
