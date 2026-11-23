# The Daily Token

*All the Tokens Fit to Print.*

An eight-page AI-news broadsheet, printed every morning at 5:00 a.m. IST. It lands folded on a walnut desk beside a cup of black coffee. Scroll to unfold it, drag the pages to turn them, and file it in the drawer when you are done. The coffee goes down as you read.

One codebase serves both a website on GitHub Pages and a desktop app that wraps it in Electron.

---

## Quick start

```bash
npm install
npm run generate -- --mock --days 4   # four specimen editions, no API call
npm run dev                           # http://localhost:5173
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with the editions in `public/issues/` |
| `npm run generate -- --mock` | Writes a specimen edition for today (IST). Add `--days N` for N days, or `--date YYYY-MM-DD` |
| `npm run generate` | The real edition: fetch sources, make one model call, validate, write. Needs `ANTHROPIC_API_KEY` |
| `npm run generate -- --check-sources` | Fetches every source and prints a report and the top stories. No model call |
| `npm run build` | Type-checks and builds the site into `dist/` |
| `npm run desktop` | Builds, then opens the desktop app |
| `npm run dist` | Builds an installer for the current OS into `release/` |
| `npm run assets` | Re-renders `build/icon.png`, `public/favicon.png` and `public/og.png` from the masthead type |

Proof view for checking a single page at full size: `http://localhost:5173/#/proof/3` (page 1–8; append `/2` to zoom).

## Publishing (GitHub Pages + the daily job)

1. Push this folder to a GitHub repository.
2. **Settings → Secrets and variables → Actions**
   - Secret `ANTHROPIC_API_KEY`: your Anthropic API key.
   - Optional variable `DT_MODEL`: the model ID (defaults to `claude-sonnet-5-5`).
3. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
4. **Actions → Daily edition → Run workflow** to print the first edition (tick *specimen* for a run with no API call).

The workflow (`.github/workflows/daily.yml`) runs at `30 22 * * *` UTC, which is 04:00 IST. It generates the edition, commits it to `public/issues/`, builds the site and deploys it. Each edition carries `publishedAt` = 05:00 IST, and the site hides it until then, so cron delays never show an edition early. **If generation fails, the job stops before committing or deploying**, and the site keeps yesterday's paper.

The four specimen editions in `public/issues/` are there so the app works out of the box. Delete them before your first real run if you want the real paper to start at No. 1.

## Desktop app

```bash
npm run desktop          # run it
npm run dist             # installer for this OS → release/
npm run dist:win         # Windows NSIS installer (run on Windows)
npm run dist:mac         # macOS .dmg (run on a Mac; signing/notarising needs your Apple certificates)
npm run dist:linux       # Linux AppImage (run on Linux, or in electronuserland/builder Docker)
```

Point the app at your deployed site in `config.json`:

```json
{ "issuesBaseUrl": "https://YOU.github.io/REPO/", "siteUrl": "https://YOU.github.io/REPO/" }
```

The `ISSUES_BASE_URL` environment variable overrides `issuesBaseUrl`. The app fetches from that URL and keeps the last 30 editions on disk, so it opens offline. With no URL set, it reads the editions bundled in the build. `siteUrl` is used by **Share**. Without it, a desktop share link points at the local file and is useless to anyone else.

The window opens at 1440×900 (minimum 1100×700), remembers its size and position, and hides the default menu. Story links open in your normal browser. `DT_SMOKE=1 npm run electron` loads the app, checks the desk rendered, prints a line and exits (handy in CI).

## Reading

| | |
| --- | --- |
| Unfold / refold | Scroll down or up over the desk (or Enter / → ) |
| Turn pages | Drag a page edge (velocity counts), click the outer edge of a page, or ← → / PageUp PageDown |
| Zoom | Double-click a page; Esc to leave |
| File it | On the last page, keep scrolling down for about 3 s, or press **File in archive** |
| Archive | The brass handle at the bottom opens the drawer; pick a folder to reopen an edition |
| Share | Copies `…/#/issue/YYYY-MM-DD`; that link lands on the desk with that edition folded |

The coffee starts about 90% full and steaming. It drains with `readProgress = (page + turn progress) / 7`, sloshes when you turn a page, and leaves a ring when the cup is empty. It refills for every edition, archived ones included. Once today's paper is filed, the desk shows an empty cup and a live countdown to the next edition. Any older edition you never filed moves to the drawer by itself, marked *unread*.

## How an edition is made

`scripts/generate-issue.ts` → `scripts/pipeline.ts`:

1. **Fetch** every source in `sources.json`: RSS/Atom feeds, Hacker News through the Algolia API, Hugging Face daily papers through its API, and AI Explained through its YouTube channel feed. Each source gets at most two attempts, with a 10 s timeout on each. The feed URL that works is written back to `sources.json`. Failed sources are skipped and listed in the edition's `meta.sourcesFailed`, which is printed small in the back-page colophon.
2. **Normalise** each item to `{title, url, source, publishedAt, snippet ≤ 300 chars}` and drop anything older than 36 h.
3. **Cluster** duplicate stories, using shared URLs or headline word overlap. **Rank** each cluster by how many outlets covered it, plus a bonus for first-party sources (lab blogs, HF papers), plus recency and HN points.
4. **One model call**, through the official `@anthropic-ai/sdk`. It sends only the ranked clusters' titles and snippets, never full articles, along with the eight page templates and their word budgets. The response is JSON constrained by a schema (structured outputs). The model cites clusters by id, and the pipeline turns those ids into real links, so every printed link is one we actually fetched.
5. **Validate** against the schema and the word budgets (`src/lib/schema.ts`). On failure it retries once, with the list of problems. Length overruns that remain after the retry are tolerated, because the renderer fits type to each box. Structural problems fail the run.

The model is `DT_MODEL`, default `claude-sonnet-5-5`, and the key is `ANTHROPIC_API_KEY`. The request also opts into Anthropic's server-side fallbacks (`fallbacks: "default"`, beta `server-side-fallback-2026-07-01`). If the requested model is overloaded, the API can then complete the request on a fallback model instead of failing the morning run. The model that actually wrote the edition is recorded in `meta.model`. Remove those two lines in `draft()` if you would rather fail than fall back.

The voice is serious, editorial and mostly tutorial: what changed, why it matters, how to try it. Dry wit appears at most once a page. There is no hype and there are no emojis, and everything is paraphrased.

## Decisions I made (the brief said not to ask)

- **Art direction:** warm newsprint, ink black, and one accent: oxblood (`#7b1e1e`), with brass only on the drawer hardware. All tokens are in `src/tokens.ts`.
- **Pictures are engraved plates, not photos.** There is no image generation, so each story gets a procedurally drawn, seeded line plate (ridgelines, networks, charts), in keeping with the period.
- **Text fitting:** every slot has a fixed box, and the renderer binary-searches a type scale per slot so the copy fills it. If copy is still too long at the minimum scale, it is clamped. A small soft-hyphenation pass keeps justified columns even where the browser has no hyphenation dictionary (Electron).
- **The unfold** is a single smoothed value from 0 to 1, driven by the wheel. First the right half swings open (rotateY), then the bottom half (rotateX), then the sheet settles flat and scales to fit. Faint creases stay on the paper.
- **The page turn** is a peel along a moving fold line, with a back-of-sheet flap, a sliding shadow and velocity-based snapping. It uses transforms and opacity only.
- **Weekly sources:** Import AI, The Batch and AI Explained publish weekly, so they get an 8-day window (`maxAgeHours` in `sources.json`) instead of 36 h, or the Deep Context page would usually be empty. Hugging Face daily papers get 4 days to cover weekends. Everything else uses 36 h.
- **Sources without a public feed** (on the first check: Anthropic, Meta AI, The Batch, Reuters, Superhuman and The Neuron) are skipped and logged rather than scraped. If they publish a feed later, add its URL to `candidates`.
- **The issue cache** is 30 editions in `localStorage` in the browser, and 30 files in the app's data folder on desktop.
- **Narrow screens** (< 900 px) get a simple stacked reader instead of the desk.
- **Reduced motion:** the paper appears already placed, turns are instant cuts, and the intro is a short fade.
- **Sound** is off by default. Paper rustle, page turn, drawer, cup clink and thud are all synthesised with WebAudio, with no audio files.
- **Time-of-day lighting:** the lamp warms in the evening and the room dims at night, based on your local clock. Publishing times are always IST.

## Layout

```
src/
  tokens.ts            colours, easings, durations
  lib/                 types, schema + budgets, issue loading/cache, store, time, textures, sound
  paper/               Page (8 templates), Plate (engravings), fit (type fitting), InkDefs (SVG filters)
  scene/               Desk (controller), Fold, Reader, Coffee, Drawer, Hud, Intro, Cursor, Stacked, Proof
  styles/              base, paper, scene, ui
scripts/               generate-issue.ts, pipeline.ts, mock-issue.ts, make-assets.cjs
electron/              main.cjs, preload.cjs
public/issues/         YYYY-MM-DD.json + index.json
sources.json           the beat
.github/workflows/     daily.yml
```

## Not verified here

- I never ran a real (non-mock) edition, because no API key was available in this environment. Fetching, clustering and ranking were run live (`--check-sources`: 13 of 18 sources answered, giving 40 stories). The model call, schema and retry path type-check against the SDK but have not been run.
- The workflow file has not been run on GitHub.
- The macOS and Linux installers were not built (each must be built on its own OS).
