# The Daily Token — build plan

One codebase: Vite + React + TypeScript web app (the product), wrapped by Electron, fed by a Node generator.

## Reference notes (written once; use these instead of re-opening the images)

**reference/page 1.png — front page layout (broadsheet template)**
- Portrait page, roughly 1 : 1.55. Generous but tight outer margin (~4% of width).
- Masthead: blackletter nameplate centred, about 60% of page width, cap height ~4% of page height.
  Flanked by two small boxed "ears" (left and right, ~15% width each) set in tiny serif/sans caps.
- Directly under it: a thin rule, then a dateline bar in small tracked caps
  (`VOL. 1, No. 4` left · centre slug · website · `PRICE` right), closed by a heavier rule. Bar height ~1.5% of page.
- Banner headline: one line, full width, very heavy, caps — the largest type on the page (~7% of page height).
  Under it a single-line deck in tracked caps (~1.6% of page height), centred.
- Body grid reads as 3 broad columns (6 narrow): a large picture spans the left two thirds (about 30% of page height);
  the right third starts with a smaller picture, a tiny caps "picture caption", then a "Related title" story
  (bold serif head ~2.2%, two-line caps byline, justified single column) running the full height of the body.
- Under the big picture: a bold serif story headline (~2.2%), two-line caps byline, then justified text in two columns.
- Column gutters are narrow (~2% width); paragraphs are justified, no indents on first paragraph.
- Bottom: a full-width boxed strip with a double (thick + thin) border, ~10% of page height.
- Rules: hairlines between dateline and content; heavier rule above the bottom box; everything is ink on grey-white newsprint.
- Hierarchy (largest → smallest): banner > nameplate > story heads > deck > body > bylines/captions/dateline.

**reference/page 2.jpg — folded state on a desk**
- A real broadsheet lying on a dark red-brown walnut desk with visible long grain, shot from above at a slight angle.
- Paper rotated about 8–10° anticlockwise; folded so the nameplate half faces up.
- Newsprint is warm, slightly yellow-grey, not white; ink is soft charcoal, not pure black.
- Thickness is visible: several page edges fan out at the right and bottom, each a pixel or two offset, with a soft
  contact shadow on the wood. The fold edge is rounded and catches a light highlight.
- Six-column grid with hairline column rules, mixed roman/italic serif headlines of different sizes, a large photo top-left.
- A second paper peeks out underneath (depth cue).

**How we adapt it (no photographs are allowed):** pictures become procedural engraved "plates" (SVG line art with a
halftone screen). The bottom boxed strip becomes "Briefly". The right-hand running column carries the two secondary stories.

## Architecture
- `src/tokens.ts` — colour, easing, duration tokens (single source; mirrored to CSS variables).
- `src/paper/*` — 1100×1700 page renderer (8 templates), text fitting, plates, paper textures.
- `src/scene/*` — intro, desk, coffee, fold/unfold rig, reader (page turn), drawer/archive, HUD, cursor.
- `src/lib/*` — issue loading + cache, delivery/IST time logic, localStorage store, WebAudio sound, progress bus.
- `scripts/generate-issue.ts` — fetch → normalise → cluster → rank → one model call → validate → write JSON. `--mock` for no API.
- `electron/*` — desktop shell: remote issue fetch with 30-issue disk cache, window state, hidden menu.
- `.github/workflows/daily.yml` — 04:00 IST cron: generate, commit, build, deploy to Pages.

## Milestones
- [x] 1. Mock issue JSON + page renderer with full paper realism
- [x] 2. Page-turn drag + desk scene with coffee cup tied to reading progress
- [x] 3. Unfold on scroll, file-to-archive gesture, archive drawer, delivery state logic
- [x] 4. Intro, custom cursor, micro-interactions, sound toggle, empty/error states
- [x] 5. Generator pipeline, workflow, Electron shell, share link, README

## Cut order if short on budget
OG image → sound → time-of-day lighting → refold-on-scroll-up → cursor flourishes.
Never cut: paper realism, the unfold, the coffee, the archive.

## Upgrade (daily-token-upgrade-prompt.md, 27 Nov 2026)
- [x] 1. Drag-to-turn freeze fixed (native link drag blocked; cancel/lost-capture settle; per-frame moves)
- [x] 2. Newspaper page turn: WebGL bent sheet from page bitmaps, edge stack on the left
- [x] 3. Manufacturing Consent title font everywhere; DT monogram icon
- [x] 4. Eight news sections, Today in 60 Seconds, Quick Hits, coverage accounting
- [x] 5. Data graphics, every figure verified against fetched text
- [x] 6. Seven new feeds, AI filter, failing sources disabled with reasons
- [x] 7. Reading card, title-first fold, cleaner inner pages, hints off the page, ragged-right text
- [ ] 8. Cloud-routine publishing: gather / publish-draft / validate, publish-only workflow, TASK.md, public repo and Pages live (github.com/Vihaan1960/the-daily-token), installer rebuilt. Waiting on the owner: create the routine, Run now, check the first edition together
