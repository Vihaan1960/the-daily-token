# The Daily Token

*All the Tokens Fit to Print.*

An eight-page broadsheet of everything that happened in AI since yesterday, printed every morning at 5:00 a.m. IST. It lands folded on a walnut desk beside a cup of black coffee. Scroll to unfold it, drag the pages to turn them, click a story to read it large, and file it in the drawer when you are done. The coffee goes down as you read.

One codebase serves both a website on GitHub Pages and a desktop app that wraps it in Electron. A Claude cloud routine writes each edition on your Claude plan; GitHub only publishes it. **No API key is used anywhere.**

---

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
| `npm run validate` | Checks every published edition (run by the deploy workflow) |
| `npm run generate -- --mock` | A specimen edition for today (IST). `--days N`, `--date YYYY-MM-DD`, `--stress` (fills every page to capacity) |
| `npm run generate -- --check-sources` | Fetches every source and prints a report |
| `npm run build` | Type-checks and builds the site into `dist/` |
| `npm run desktop` | Builds, then opens the desktop app |
| `npm run dist` | Builds an installer for the current OS into `release/` |
| `npm run assets` | Re-renders the app icon, favicon and link-preview image |

Page proofs: `http://localhost:5173/#/proof/3` (pages 1–8; append `/2` to zoom). The page-turn prototype is at `#/proof/turn`.

## How an edition is made

1. **Gather** (`npm run gather`): every enabled feed in `sources.json` is fetched (at most two attempts, 10 s each). Hacker News comes through the Algolia API, Hugging Face papers through its API, and AI Explained through its YouTube feed. Items older than 36 hours are dropped (weekly sources 8 days, Hugging Face papers 4 days). Broad feeds keep only AI items. Duplicates are merged by URL or headline overlap, and stories are ranked by how many outlets covered them, a first-party bonus and recency. Everything in the window goes to the editor, with no shortlist.
2. **Write** (the routine, following `editor/EDITOR.md`): Claude reads `editor/material.json` (titles and snippets only) and writes `editor/draft.json` in the format `editor/draft.schema.json` describes. It cites stories by cluster id and never writes a URL.
3. **Set** (`npm run publish-draft`): the draft becomes an edition, or is refused with a list of problems. The checks:
   - every cluster is printed exactly once, or omitted with a reason
   - nothing is printed twice
   - word budgets and page capacity are respected
   - the Number of the Day and every figure or name in a graphic appear in the cited sources' text
   - every link is one that was fetched
4. **Publish**: the routine pushes the edition to `main`, and `.github/workflows/daily.yml` validates, builds and deploys GitHub Pages. If anything fails, nothing is pushed or deployed, and the site keeps the previous paper. Each edition carries `publishedAt` = 05:00 IST, and the site shows it only from then.

The editor's voice is serious and editorial: what happened and why it matters, in two or three sentences. Dry wit is rare, there is no hype and there are no emojis, and everything is paraphrased.

## The eight pages

| Page | Section | What goes in it |
|---|---|---|
| 1 | Front Page | The lead (about 120 words), up to four big stories, and **Today in 60 Seconds**, which points to the page each item is on |
| 2 | Models & Labs | Model releases and lab announcements |
| 3 | Products & Features | New apps, features and updates to AI products |
| 4 | Policy & Safety | Regulation, courts, safety and security incidents |
| 5 | Business & Chips | Funding, deals, companies and hardware |
| 6 | Buzz | What people are talking about, controversies included |
| 7 | Open Source, Tools & Research | Releases, developer tools, notable results |
| 8 | Quick Hits | Every remaining update, the **Number of the Day**, and Sources & Credits |

Each page carries one data graphic. If the editor proposes one, it can be a figure callout, a bar comparison, a "who shipped what" grid or a partnership diagram, and every figure and name must be found in the cited sources or the graphic is dropped. Otherwise the pipeline counts one from the feeds: how many outlets covered each story, when the stories broke, or how many items each section carried.

## Publishing (one-time setup)

1. Put the repository on GitHub. GitHub Pages needs a **public** repository on a free plan (private repositories need GitHub Pro or a paid organisation).
2. **Settings → Pages → Build and deploy → Source: GitHub Actions.**
3. Create the routine. `TASK.md` has the instructions to paste and every setting: Sonnet, daily at 3:47 AM IST, no connectors, no API key, and custom network access to the 18 feed hosts.
4. Do the first run as `TASK.md` §3 describes, reading the transcript as well as the status.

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

For testing:
- `DT_SMOKE=1 npm run electron` loads the app, checks the desk rendered and exits.
- `DT_DRIVE=scripts/drive/<script>.cjs npm run electron` drives the real app with native mouse and keyboard input and saves screenshots to `Claude outputs/shots/`. The scripts in `scripts/drive/` cover drag-to-turn, page-turn frames and timing, fonts, page proofs and the design checks.

## Reading

| | |
| --- | --- |
| Unfold | Scroll down over the folded paper (or Enter / →). Folded, it shows the whole masthead and lead headline |
| Turn pages | Drag anywhere on the page (flick speed counts), click the outer edge, or ← → / PageUp PageDown. Turned pages tuck under, and their edges stack on the left |
| Read a story | Click it to open it large in a reading card; Esc closes |
| Zoom | Double-click a page; Esc to leave |
| File it | On the last page, keep scrolling down for about 3 s, or press **File in archive** |
| Archive | The brass handle opens the drawer; pick a folder to reopen an edition |
| Share | Copies `…/#/issue/YYYY-MM-DD`, a link that opens that edition |

## Decisions

- **Page turn:** each page is drawn to a bitmap while idle and bent on a WebGL mesh. The sheet lifts where it is held, swings over the spine, shows its back as newsprint with the print showing through, lands on the left and tucks under the page. At rest the live page is shown, so text is sharp and links work. With reduced motion, or without WebGL, the reader falls back to a flat peel.
- **Ink bleed** is a text-shadow halo. The old SVG displacement filter cost 50–140 ms a frame whenever a page had to be repainted mid-turn.
- **Drag-to-turn freeze (fixed):** pressing on a source link and dragging used to start the browser's native link drag, which froze the page and the cursor.
- **Title font:** Manufacturing Consent. The app icon is a "DT" monogram, because a lone blackletter T in this face reads as another newspaper's icon.
- **Anthropic** publishes no official feed, so its news reaches the paper through other outlets' coverage; no site is scraped. Superhuman, The Neuron, Reuters, The Batch and the Meta AI blog are disabled in `sources.json`, each with the reason.
- **Inner pages** use lighter paper with no ageing, so the news reads first. Evening lighting dims the desk, never the page.
