/**
 * The real edition: fetch → normalise → cluster → rank → ONE model call → validate (retry once).
 *
 * The model only ever sees titles and short snippets, never full articles. It writes in its own
 * words and cites stories by cluster id; the pipeline turns those ids into real source links, so
 * every link in the paper is one we actually fetched.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import type { Brief, Issue, IssueMeta, IssuePages, SourceRef, Story } from '../src/lib/types';
import { BUDGETS, validatePages, type ValidationError } from '../src/lib/schema';

/* ── sources ──────────────────────────────────────────────────────────────── */

type Kind = 'rss' | 'hn' | 'hf' | 'youtube';
interface SourceDef {
  name: string;
  group: string;
  kind: Kind;
  home: string;
  candidates: string[];
  feed: string | null;
  primary?: boolean;
  maxAgeHours?: number;
  lastOk?: string;
}
interface SourcesFile {
  _help?: string;
  sources: SourceDef[];
}

interface Item {
  title: string;
  url: string;
  source: string;
  group: string;
  primary: boolean;
  publishedAt: string;
  snippet: string;
  points?: number;
}

const TIMEOUT = 10_000;
const MAX_AGE_H = 36;
const UA = 'Mozilla/5.0 (compatible; DailyTokenBot/1.0; daily AI news digest)';

async function get(url: string, accept = 'application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.8, */*;q=0.5'): Promise<string> {
  const res = await fetch(url, { headers: { 'user-agent': UA, accept }, signal: AbortSignal.timeout(TIMEOUT), redirect: 'follow' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

/* ── tiny feed parser (RSS 2.0 + Atom), no dependencies ───────────────────── */

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' };
const decode = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
const strip = (html: string) =>
  decode(decode(html))
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const clip = (s: string, n = 300) => (s.length <= n ? s : `${s.slice(0, n - 1).replace(/\s+\S*$/, '')}…`);
const tag = (xml: string, name: string) => {
  const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i').exec(xml);
  return m ? m[1] : '';
};

function parseFeed(xml: string): { title: string; url: string; date: string; snippet: string }[] {
  if (!/<(rss|feed|rdf:RDF)[\s>]/i.test(xml)) throw new Error('not a feed');
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) ?? [];
  return blocks.map((b) => {
    let url = strip(tag(b, 'link'));
    if (!url) {
      const alt = /<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i.exec(b) ?? /<link[^>]*href=["']([^"']+)["']/i.exec(b);
      url = alt ? decode(alt[1]) : '';
    }
    const date = strip(tag(b, 'pubDate') || tag(b, 'published') || tag(b, 'updated') || tag(b, 'dc:date'));
    const snippet = strip(tag(b, 'description') || tag(b, 'summary') || tag(b, 'media:description') || tag(b, 'content:encoded') || tag(b, 'content'));
    return { title: strip(tag(b, 'title')), url: url || strip(tag(b, 'guid')), date, snippet };
  });
}

/** Finds a feed advertised by a page's <link rel="alternate"> tags. */
async function discover(home: string): Promise<string> {
  const html = await get(home, 'text/html');
  const m = /<link[^>]+type=["']application\/(?:rss|atom)\+xml["'][^>]*>/i.exec(html);
  const href = m && /href=["']([^"']+)["']/i.exec(m[0]);
  if (href) return new URL(decode(href[1]), home).toString();
  return new URL('feed', home.endsWith('/') ? home : `${home}/`).toString();
}

async function youtubeFeed(home: string): Promise<string> {
  const html = await get(home, 'text/html');
  const id = /"channelId":"(UC[\w-]{22})"/.exec(html)?.[1] ?? /channel\/(UC[\w-]{22})/.exec(html)?.[1];
  if (!id) throw new Error('channel id not found');
  return `https://www.youtube.com/feeds/videos.xml?channel_id=${id}`;
}

/* ── per-kind fetchers ────────────────────────────────────────────────────── */

const AI_RE = /\b(A\.?I\.?|AGI|LLMs?|GPT[-\w]*|ChatGPT|Claude|Gemini|Llama|Mistral|DeepSeek|Qwen|OpenAI|Anthropic|DeepMind|Hugging ?Face|transformers?|neural|diffusion|inference|fine-?tun\w*|RLHF|agents?|agentic|embeddings?|tokens?|chatbots?|machine learning|deep learning|copilot|Nvidia|GPUs?)\b/i;

async function fetchRss(url: string, now: number) {
  const items = parseFeed(await get(url));
  if (!items.length) throw new Error('feed has no items');
  return items.map((x) => ({ ...x, date: x.date ? new Date(x.date).toISOString() : '' })).filter((x) => x.title && x.url && x.date && Date.parse(x.date) <= now + 3600_000);
}

async function fetchHn(url: string, now: number) {
  const since = Math.floor(now / 1000) - MAX_AGE_H * 3600;
  const data = JSON.parse(await get(`${url}?tags=story&hitsPerPage=400&numericFilters=created_at_i>${since},points>25`, 'application/json'));
  return (data.hits as { title?: string; url?: string; objectID: string; created_at: string; points: number; num_comments: number; story_text?: string }[])
    .filter((h) => h.title && AI_RE.test(h.title))
    .sort((a, b) => b.points - a.points)
    .slice(0, 25)
    .map((h) => ({
      title: h.title!,
      url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
      date: new Date(h.created_at).toISOString(),
      snippet: `${h.points} points and ${h.num_comments} comments on Hacker News. ${h.story_text ? strip(h.story_text) : ''}`.trim(),
      points: h.points,
    }));
}

async function fetchHf(url: string) {
  const data = JSON.parse(await get(url, 'application/json')) as { publishedAt?: string; title?: string; paper: { id: string; title: string; summary?: string; publishedAt?: string; upvotes?: number } }[];
  if (!Array.isArray(data) || !data.length) throw new Error('no papers');
  return data
    .sort((a, b) => (b.paper.upvotes ?? 0) - (a.paper.upvotes ?? 0))
    .slice(0, 15)
    .map((d) => ({
      title: d.title ?? d.paper.title,
      url: `https://huggingface.co/papers/${d.paper.id}`,
      date: new Date(d.publishedAt ?? d.paper.publishedAt ?? Date.now()).toISOString(),
      snippet: strip(d.paper.summary ?? ''),
      points: d.paper.upvotes,
    }));
}

interface FetchResult {
  def: SourceDef;
  items: Item[];
  error?: string;
}

/** At most two attempts per source, ten seconds each. The URL that works is remembered. */
async function fetchSource(def: SourceDef, now: number): Promise<FetchResult> {
  const first = def.feed ?? def.candidates[0];
  const attempts: (() => Promise<string>)[] = [
    async () => first,
    async () => {
      if (def.kind === 'youtube') return youtubeFeed(def.home);
      if (def.kind === 'rss') {
        const alt = def.candidates.find((c) => c !== first);
        return alt ?? discover(def.home);
      }
      return def.candidates[0];
    },
  ];
  let lastErr = 'no attempt';
  for (const resolve of attempts) {
    try {
      const url = await resolve();
      const raw =
        def.kind === 'hn' ? await fetchHn(url, now) : def.kind === 'hf' ? await fetchHf(url) : await fetchRss(url, now);
      def.feed = url;
      def.lastOk = new Date(now).toISOString().slice(0, 10);
      const maxAge = (def.maxAgeHours ?? MAX_AGE_H) * 3600_000;
      const items: Item[] = raw
        .filter((x) => now - Date.parse(x.date) <= maxAge)
        .map((x) => ({
          title: clip(x.title, 200),
          url: x.url,
          source: def.name,
          group: def.group,
          primary: !!def.primary,
          publishedAt: x.date,
          snippet: clip(x.snippet),
          points: 'points' in x ? (x.points as number | undefined) : undefined,
        }));
      return { def, items };
    } catch (err) {
      lastErr = err instanceof Error ? (err.name === 'TimeoutError' ? 'timed out after 10s' : err.message) : String(err);
    }
  }
  return { def, items: [], error: lastErr };
}

/* ── clustering and ranking ───────────────────────────────────────────────── */

const STOP = new Set('a an the and or of to in on for with by from at as is are was were be its it this that new how why what who your you we our their into over after about than more just now says said will can could not no vs via up out amid'.split(' '));
const words = (t: string) =>
  new Set(
    t
      .toLowerCase()
      .replace(/[’']/g, '')
      .split(/[^a-z0-9.]+/)
      .map((w) => w.replace(/\.$/, '').replace(/(ing|es|s)$/, ''))
      .filter((w) => w.length > 1 && !STOP.has(w)),
  );
const canon = (u: string) => {
  try {
    const x = new URL(u);
    return `${x.hostname.replace(/^www\./, '')}${x.pathname.replace(/\/$/, '')}`;
  } catch {
    return u;
  }
};

interface Cluster {
  id: string;
  items: Item[];
  score: number;
  sources: SourceRef[];
}

function cluster(items: Item[], now: number): Cluster[] {
  const groups: { items: Item[]; words: Set<string>; urls: Set<string> }[] = [];
  for (const it of items) {
    const w = words(it.title);
    const u = canon(it.url);
    let best: (typeof groups)[number] | null = null;
    let bestSim = 0;
    for (const g of groups) {
      if (g.urls.has(u)) {
        best = g;
        bestSim = 1;
        break;
      }
      let inter = 0;
      for (const x of w) if (g.words.has(x)) inter++;
      const sim = inter / Math.max(1, Math.min(w.size, g.words.size));
      if (inter >= 3 && sim >= 0.55 && sim > bestSim) {
        best = g;
        bestSim = sim;
      }
    }
    if (best) {
      best.items.push(it);
      best.urls.add(u);
      for (const x of w) best.words.add(x);
    } else groups.push({ items: [it], words: w, urls: new Set([u]) });
  }
  return groups
    .map((g) => {
      const names = new Set(g.items.map((i) => i.source));
      const newest = Math.max(...g.items.map((i) => Date.parse(i.publishedAt)));
      const ageH = (now - newest) / 3600_000;
      const pts = Math.max(0, ...g.items.map((i) => i.points ?? 0));
      const score = names.size * 2 + (g.items.some((i) => i.primary) ? 1.5 : 0) + Math.max(0, 1 - ageH / MAX_AGE_H) + (pts ? Math.log10(pts) / 2 : 0);
      const seen = new Set<string>();
      const sources: SourceRef[] = [];
      for (const i of g.items) {
        if (seen.has(i.source)) continue;
        seen.add(i.source);
        sources.push({ name: i.source, url: i.url });
      }
      return { id: '', items: g.items, score, sources };
    })
    .sort((a, b) => b.score - a.score)
    .map((c, i) => ({ ...c, id: `c${i + 1}` }));
}

/** A fair shortlist: the best overall, plus the best few from every group so each page has material. */
function shortlist(clusters: Cluster[]): Cluster[] {
  const picked = new Map<string, Cluster>();
  clusters.slice(0, 30).forEach((c) => picked.set(c.id, c));
  const groups = ['lab', 'research', 'industry', 'community', 'context', 'newsletter', 'aggregator'];
  for (const g of groups) clusters.filter((c) => c.items.some((i) => i.group === g)).slice(0, 6).forEach((c) => picked.set(c.id, c));
  return [...picked.values()].slice(0, 60);
}

/* ── the model call ───────────────────────────────────────────────────────── */

const str = { type: 'string' } as const;
const refs = { type: 'array', items: str } as const;
const obj = (props: Record<string, unknown>) => ({ type: 'object', properties: props, required: Object.keys(props), additionalProperties: false });
const arr = (items: unknown) => ({ type: 'array', items });
const STORY = obj({ kicker: str, headline: str, deck: str, body: str, refs });
const BRIEF = obj({ headline: str, body: str, refs });
const SCHEMA = obj({
  front: obj({ lead: STORY, secondary: arr(STORY), briefs: arr(BRIEF) }),
  labs: obj({ main: STORY, secondary: arr(STORY) }),
  research: obj({ main: STORY, notes: arr(STORY) }),
  howItWorks: obj({ feature: STORY, tryIt: obj({ title: str, steps: arr(str) }) }),
  industry: obj({ main: STORY, secondary: arr(STORY) }),
  community: obj({ main: STORY, overheard: arr(BRIEF) }),
  context: obj({ features: arr(STORY) }),
  back: obj({ briefs: arr(BRIEF), token: obj({ term: str, pronunciation: str, definition: str }) }),
});

const B = BUDGETS;
const SYSTEM = `You are the editor of The Daily Token, an eight-page broadsheet about AI, printed at 5:00 a.m. IST.

Voice: serious and editorial, mostly tutorial: say what changed, why it matters, and how a reader could try or apply it. No hype, no superlatives, no emojis, no exclamation marks. Light, dry wit is allowed at most once per page, and only where it fits.

Sourcing rules (strict):
- You are given story clusters, each with an id (c1, c2…), headlines and short snippets from the outlets that covered it. That is all you know about today's news.
- Paraphrase entirely in your own words. Never copy phrases from the snippets. Never quote anyone.
- Do not invent facts, figures, names, dates or quotes that are not in the material. When the material is thin, write less about the news and more about the context and the practical meaning, which you may explain from general knowledge.
- Every story and brief cites the clusters it draws on in "refs" (at least one id, only ids that exist). The paper prints the outlets for you.

Layout: bodies are plain text; separate paragraphs with a blank line. Headlines are at most 12 words, in title case for main stories. "kicker" is a 1–3 word section label in plain words; "deck" is one sentence (use "" for secondary stories if none). Stay close to each word budget; the page is set in fixed columns.

Pages and word budgets (body text):
1. front: lead ${B.front.lead} words (the day's most important story, with a deck); exactly ${B.front.secondary.count} secondary of ${B.front.secondary.words}; exactly ${B.front.briefs.count} briefs of ${B.front.briefs.words}.
2. labs (Labs & Models: OpenAI, Anthropic, Google DeepMind, Meta and other model makers): main ${B.labs.main}; exactly ${B.labs.secondary.count} secondary of ${B.labs.secondary.words}.
3. research (from Hugging Face daily papers and similar): main ${B.research.main}; exactly ${B.research.notes.count} "Paper of note" items of ${B.research.notes.words}. Explain the idea plainly.
4. howItWorks: a tutorial feature of ${B.howItWorks.feature} words that explains the technique behind one of today's stories, plus "tryIt": a short title and exactly ${B.howItWorks.steps.count} concrete steps of about ${B.howItWorks.steps.words} words each.
5. industry (Industry & Business: money, deals, chips, policy, companies): main ${B.industry.main}; exactly ${B.industry.secondary.count} secondary of ${B.industry.secondary.words}.
6. community (Community Pulse: what developers are discussing, e.g. Hacker News): main ${B.community.main}; exactly ${B.community.overheard.count} "overheard" briefs of ${B.community.overheard.words}, each summarising a discussion in your own words (no quotes).
7. context (Deep Context: longer-view analysis, drawing on Import AI, The Batch, AI Explained where present): exactly ${B.context.features.count} features of ${B.context.features.words}.
8. back: exactly ${B.back.briefs.count} briefs of ${B.back.briefs.words}; "token": a Token of the Day glossary entry for a term from today's news, with a pronunciation hint (or "") and a definition of about ${B.back.token} words.

Use each cluster at most once across the paper unless it truly anchors a follow-up. If a section has little dedicated material, choose the most relevant remaining clusters.`;

type RawStory = { kicker: string; headline: string; deck: string; body: string; refs: string[] };
type RawBrief = { headline: string; body: string; refs: string[] };
interface RawPages {
  front: { lead: RawStory; secondary: RawStory[]; briefs: RawBrief[] };
  labs: { main: RawStory; secondary: RawStory[] };
  research: { main: RawStory; notes: RawStory[] };
  howItWorks: { feature: RawStory; tryIt: { title: string; steps: string[] } };
  industry: { main: RawStory; secondary: RawStory[] };
  community: { main: RawStory; overheard: RawBrief[] };
  context: { features: RawStory[] };
  back: { briefs: RawBrief[]; token: { term: string; pronunciation: string; definition: string } };
}

function material(list: Cluster[], now: number): string {
  return list
    .map((c) => {
      const ageH = Math.round((now - Math.max(...c.items.map((i) => Date.parse(i.publishedAt)))) / 3600_000);
      const lines = c.items.slice(0, 3).map((i) => `  - [${i.source}] ${i.title}${i.snippet ? ` — ${clip(i.snippet, 260)}` : ''}`);
      const groups = [...new Set(c.items.map((i) => i.group))].join(', ');
      return `${c.id} (covered by ${c.sources.length}; ${groups}; ${ageH}h ago)\n${lines.join('\n')}`;
    })
    .join('\n\n');
}

/** Converts the model's draft into printable pages; unknown refs become structure errors. */
function toPages(raw: RawPages, byId: Map<string, Cluster>, errs: ValidationError[]): IssuePages {
  const src = (path: string, ids: string[] | undefined): SourceRef[] => {
    const out: SourceRef[] = [];
    const seen = new Set<string>();
    for (const id of ids ?? []) {
      const c = byId.get(id.trim());
      if (!c) {
        errs.push({ path: `${path}.refs`, message: `unknown cluster id "${id}"`, kind: 'structure' });
        continue;
      }
      for (const s of c.sources) if (!seen.has(s.name)) (seen.add(s.name), out.push(s));
    }
    return out.slice(0, 4);
  };
  const story = (path: string, s: RawStory): Story => ({
    kicker: s?.kicker?.trim() || undefined,
    headline: s?.headline?.trim(),
    deck: s?.deck?.trim() || undefined,
    body: s?.body?.trim(),
    sources: src(path, s?.refs),
  });
  const brief = (path: string, b: RawBrief): Brief => ({ headline: b?.headline?.trim(), body: b?.body?.trim(), sources: src(path, b?.refs) });
  const list = <T, U>(path: string, xs: T[] | undefined, f: (p: string, x: T) => U) => (xs ?? []).map((x, i) => f(`${path}[${i}]`, x));
  return {
    front: { lead: story('front.lead', raw.front?.lead), secondary: list('front.secondary', raw.front?.secondary, story), briefs: list('front.briefs', raw.front?.briefs, brief) },
    labs: { main: story('labs.main', raw.labs?.main), secondary: list('labs.secondary', raw.labs?.secondary, story) },
    research: { main: story('research.main', raw.research?.main), notes: list('research.notes', raw.research?.notes, story) },
    howItWorks: {
      feature: story('howItWorks.feature', raw.howItWorks?.feature),
      tryIt: { title: raw.howItWorks?.tryIt?.title?.trim() ?? '', steps: (raw.howItWorks?.tryIt?.steps ?? []).map((s) => s.trim()) },
    },
    industry: { main: story('industry.main', raw.industry?.main), secondary: list('industry.secondary', raw.industry?.secondary, story) },
    community: { main: story('community.main', raw.community?.main), overheard: list('community.overheard', raw.community?.overheard, brief) },
    context: { features: list('context.features', raw.context?.features, story) },
    back: {
      briefs: list('back.briefs', raw.back?.briefs, brief),
      token: { term: raw.back?.token?.term?.trim(), pronunciation: raw.back?.token?.pronunciation?.trim() || undefined, definition: raw.back?.token?.definition?.trim() },
    },
  };
}

async function draft(client: Anthropic, model: string, messages: Anthropic.Beta.Messages.BetaMessageParam[]) {
  const stream = client.beta.messages.stream({
    model,
    max_tokens: 32000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: SYSTEM,
    output_config: { format: { type: 'json_schema', schema: SCHEMA } },
    messages,
  });
  const msg = await stream.finalMessage();
  if (msg.stop_reason === 'refusal') throw new Error('the model declined to write this edition');
  if (msg.stop_reason === 'max_tokens') throw new Error('the draft was cut off (max_tokens)');
  const text = msg.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
  return { text, model: msg.model };
}

/* ── entry point ──────────────────────────────────────────────────────────── */

/** Fetches every source, prints a report, and remembers the feed URLs that worked. */
export async function gather(root: string, now = Date.now()) {
  const sourcesPath = join(root, 'sources.json');
  const file = JSON.parse(readFileSync(sourcesPath, 'utf8')) as SourcesFile;
  console.log(`  fetching ${file.sources.length} sources…`);
  const results = await Promise.all(file.sources.map((s) => fetchSource(s, now)));
  for (const r of results) console.log(`    ${r.error ? '✗' : '✓'} ${r.def.name.padEnd(22)} ${r.error ?? `${r.items.length} recent items`}`);
  writeFileSync(sourcesPath, `${JSON.stringify(file, null, 2)}\n`);
  const items = results.flatMap((r) => r.items);
  return { results, items, clusters: cluster(items, now) };
}

export async function buildIssue({ date, number, publishedAt, root }: { date: string; number: number; publishedAt: string; root: string }): Promise<Issue> {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY is not set (use --mock for a specimen issue)');
  const model = process.env.DT_MODEL || 'claude-sonnet-5-5';
  const now = Date.now();
  const { results, items, clusters } = await gather(root, now);
  if (clusters.length < 12) throw new Error(`only ${clusters.length} distinct stories in the last ${MAX_AGE_H}h; not enough to fill a paper`);
  const list = shortlist(clusters);
  const byId = new Map(list.map((c) => [c.id, c]));
  console.log(`  ${items.length} items → ${clusters.length} stories → ${list.length} on the editor's desk`);

  const client = new Anthropic();
  const ask = `Today is ${date}. Here are today's story clusters, ranked by how widely they were covered (highest first):\n\n${material(list, now)}\n\nWrite the full edition as JSON matching the schema.`;
  const messages: Anthropic.Beta.Messages.BetaMessageParam[] = [{ role: 'user', content: ask }];

  let pages: IssuePages | null = null;
  let usedModel = model;
  for (let attempt = 1; attempt <= 2; attempt++) {
    console.log(`  writing the edition with ${model} (attempt ${attempt})…`);
    const { text, model: m } = await draft(client, model, messages);
    usedModel = m;
    const errs: ValidationError[] = [];
    let candidate: IssuePages | null = null;
    try {
      candidate = toPages(JSON.parse(text) as RawPages, byId, errs);
      errs.push(...validatePages(candidate));
    } catch (e) {
      errs.push({ path: 'json', message: e instanceof Error ? e.message : 'unparseable', kind: 'structure' });
    }
    const structural = errs.filter((e) => e.kind === 'structure');
    if (!errs.length || (attempt === 2 && !structural.length && candidate)) {
      if (errs.length) console.warn(`  accepted with ${errs.length} length warnings (the renderer fits type to the box)`);
      pages = candidate;
      break;
    }
    console.warn(`  draft ${attempt} has ${errs.length} problems:\n${errs.map((e) => `    ${e.path}: ${e.message}`).join('\n')}`);
    if (attempt === 2) throw new Error('the edition failed validation twice');
    messages.push({ role: 'assistant', content: text });
    messages.push({
      role: 'user',
      content: `The layout desk found problems. Fix every one and return the complete corrected edition as JSON:\n${errs.map((e) => `- ${e.path}: ${e.message}`).join('\n')}`,
    });
  }

  const usedNames = new Map<string, number>();
  for (const it of items) usedNames.set(it.source, (usedNames.get(it.source) ?? 0) + 1);
  const meta: IssueMeta = {
    generatedAt: new Date().toISOString(),
    model: usedModel,
    sourcesUsed: results.filter((r) => !r.error && r.items.length).map((r) => ({ name: r.def.name, url: r.def.home, items: r.items.length })),
    sourcesFailed: results.filter((r) => r.error).map((r) => ({ name: r.def.name, reason: r.error! })),
  };
  return { date, number, publishedAt, pages: pages!, meta };
}
