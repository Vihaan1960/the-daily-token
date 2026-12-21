# The Daily Token

*All the Tokens Fit to Print.*

An eight-page broadsheet of everything that happened in AI since yesterday, printed every morning at 5:00 a.m. IST. It lands folded on a walnut desk beside a cup of black coffee. Scroll to unfold it, drag the pages to turn them, click a story to read it large, and file it in the drawer when you are done. The coffee goes down as you read.

**[Read today's edition →](https://vihaan1960.github.io/the-daily-token/)**

![Today's edition unfolded on the desk, beside a cup of coffee](docs/screenshot.jpg)

One codebase serves both a website on GitHub Pages and a desktop app that wraps it in Electron. A Claude cloud routine writes each edition on your Claude plan; GitHub only publishes it. **No API key is used anywhere.**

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

## Running it yourself

[docs/DEVELOPING.md](docs/DEVELOPING.md) covers local setup, publishing your own paper, the desktop app and the design decisions.

## Licence

[MIT](LICENSE).
