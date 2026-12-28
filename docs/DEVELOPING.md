# Running and publishing The Daily Token

## Quick start

```bash
npm install
npm run generate -- --mock --days 4   # four specimen editions
npm run dev                           # http://localhost:5173
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with the editions in `public/issues/` |
| `npm run gather` | Fetches every feed in `sources.json`, merges duplicates, ranks, filters for AI, and writes `editor/material.json` (every story in the window, each with an id). No model call |
| `npm run publish-draft` | Reads the editor's `editor/draft.json`, attaches source links by id, checks coverage, budgets and graphics, and writes `public/issues/<date>.json` and `index.json`. No model call |
| `npm run recap` | Rebuilds the "Earlier this week" lines on thin pages of every published edition from the editions before it (`-- --check` only lists what would change). `publish-draft` does this for the new edition itself |
| `npm run validate` | Checks every published edition (run by the deploy workflow) |
| `npm run generate -- --mock` | A specimen edition for today (IST). `--days N`, `--date YYYY-MM-DD`, `--stress` (fills every page to capacity) |
| `npm run generate -- --check-sources` | Fetches every source and prints a report |
| `npm run build` | Type-checks and builds the site into `dist/` |
| `npm run desktop` | Builds, then opens the desktop app |
| `npm run dist` | Builds an installer for the current OS into `release/` |
| `npm run assets` | Re-renders the app icon, favicon and link-preview image |

Page proofs: `http://localhost:5173/#/proof/3` (pages 1–8; append `/2` to zoom).

## Publishing (one-time setup)

1. Put the repository on GitHub. GitHub Pages needs a **public** repository on a free plan (private repositories need GitHub Pro or a paid organisation).
2. **Settings → Pages → Build and deploy → Source: GitHub Actions.**
3. Create the routine. [`TASK.md`](TASK.md) has the instructions to paste and every setting: Sonnet, daily at 3:47 AM IST, no connectors, no API key, and custom network access to the 18 feed hosts.
4. Do the first run as [`TASK.md`](TASK.md) §3 describes, reading the transcript as well as the status.

## Desktop app

```bash
npm run desktop          # run it
npm run dist             # installer for this OS → release/
npm run dist:win         # Windows NSIS installer (run on Windows)
npm run dist:mac         # macOS .dmg (run on a Mac)
npm run dist:linux       # Linux AppImage (run on Linux)
```

Point the app at the published site in `config.json`:

```json
{ "issuesBaseUrl": "https://YOU.github.io/REPO/", "siteUrl": "https://YOU.github.io/REPO/" }
```

The `ISSUES_BASE_URL` environment variable overrides `issuesBaseUrl`. The app keeps the last 30 editions on disk and opens offline. With no URL set, it reads the editions bundled in the build.

For testing, `DT_SMOKE=1 npm run electron` loads the app, checks that the desk rendered and exits.

## Design decisions

- **Page turn:** each page is drawn to a bitmap while idle and bent on a WebGL mesh. The sheet lifts where it is held, swings over the spine, shows its back as newsprint with the print showing through, lands on the left and tucks under the page. At rest the live page is shown, so text is sharp and links work. With reduced motion, or without WebGL, the reader falls back to a flat peel.
- **Ink bleed** is a text-shadow halo. The old SVG displacement filter cost 50–140 ms a frame whenever a page had to be repainted mid-turn.
- **Drag-to-turn freeze (fixed):** pressing on a source link and dragging used to start the browser's native link drag, which froze the page and the cursor.
- **Title font:** Manufacturing Consent. The app icon is a "DT" monogram, because a lone blackletter T in this face reads as another newspaper's icon.
- **Anthropic** publishes no official feed, so its news reaches the paper through other outlets' coverage; no site is scraped. Superhuman, The Neuron, Reuters, The Batch and the Meta AI blog are disabled in `sources.json`, each with the reason.
- **Inner pages** use lighter paper with no ageing, so the news reads first. Evening lighting dims the desk, never the page.

## Reading features (phone)

- **Read** (button beside Editions): the printed items set in one column. Tabs: Today (with a spoken briefing from the device's own voice), Week (leads of the last seven editions), Search (every edition, in the browser), Saved. Code: `src/scene/Read.tsx`, `src/lib/stories.ts`, `src/lib/speak.ts`.
- **Save** and **Share card** are on every reading card and in Read. Saved items live in this browser only (`saved` in `src/lib/store.ts`). The share card is drawn on a canvas (`src/lib/shareCard.ts`).
- **Tap a line in "Today in 60 Seconds"** on the paper to turn to its page (`src/lib/goto.ts`).
- **Edition alerts** use the browser's periodic background sync from the service worker (`src/sw.js`, `src/lib/alerts.ts`): installed Chrome/Edge only. There is no push server, so iOS cannot be alerted in the background.
