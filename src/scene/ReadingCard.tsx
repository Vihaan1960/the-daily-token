import { useEffect, useRef, useState } from 'react';
import { PAGE_KEYS, PAGE_TITLES, SECTION_KEYS, type Issue, type Recap, type SectionKey, type SourceRef } from '../lib/types';
import { longDate, shortDate } from '../lib/time';
import { creditList } from '../lib/schema';
import { toggleSaved, useStore } from '../lib/store';
import { sendCard } from '../lib/shareCard';

/**
 * A story, opened large. Stories on the page carry `data-story` addresses:
 *   "front:lead" · "front:s:2" · "<section>:s:0" · "<section>:u:3" · "<page>:r:1" (earlier this week) · "quick:u:5" · "quick:number"
 */
export interface CardContent {
  section: string;
  kicker?: string;
  headline?: string;
  deck?: string;
  body: string;
  sources: SourceRef[];
  /** Sources set as a list (graphics, Sources & Credits) rather than a "Reported by" line. */
  list?: { name: string; url: string; note?: string }[];
}

export function resolveStory(issue: Issue, path: string): CardContent | null {
  const [page, kind, n] = path.split(':');
  const i = Number(n);
  const p = issue.pages;
  if (page === 'gfx') {
    const g = issue.graphics?.[kind as keyof NonNullable<Issue['graphics']>];
    if (!g) return null;
    return {
      section: `${PAGE_TITLES[kind as keyof typeof PAGE_TITLES] ?? ''} · Graphic`,
      headline: g.title,
      body: g.computed ? `${g.caption} Counted by The Daily Token from today's feeds; the stories it counts link to their sources in their own cards.` : g.caption,
      sources: g.sources,
    };
  }
  if (page === 'quick' && kind === 'credits') {
    const credits = creditList(issue);
    return {
      section: 'Sources & Credits',
      headline: 'Where today’s paper came from',
      body: 'Every item is a paraphrase written from the headlines and summaries these outlets published. Follow the links for the original reporting.',
      sources: [],
      list: credits.map((c) => ({ name: c.name, url: c.url, note: `${c.count} item${c.count === 1 ? '' : 's'}` })),
    };
  }
  const earlier = (r: Recap | undefined, where: string): CardContent | null => (r ? { section: `${where} · From ${shortDate(r.date)}`, headline: r.headline, body: r.text, sources: r.sources } : null);
  const title = PAGE_KEYS.includes(page as never) ? PAGE_TITLES[page as keyof typeof PAGE_TITLES] : '';
  if (page === 'front') {
    const s = kind === 'lead' ? p.front.lead : p.front.stories[i];
    return s ? { section: title, kicker: s.kicker, headline: s.headline, deck: s.deck, body: s.body, sources: s.sources } : null;
  }
  if (kind === 'r' && (page === 'quick' || SECTION_KEYS.includes(page as SectionKey))) {
    const list = page === 'quick' ? p.quick.recap : p[page as SectionKey].recap;
    return earlier(list?.[i], title);
  }
  if (page === 'quick') {
    if (kind === 'number' && p.quick.number) {
      const n = p.quick.number;
      return { section: 'Number of the Day', headline: n.figure, deck: n.label, body: n.context, sources: n.sources };
    }
    const u = p.quick.updates[i];
    return u ? { section: u.section ? PAGE_TITLES[u.section] : title, body: u.text, sources: u.sources } : null;
  }
  if (!SECTION_KEYS.includes(page as SectionKey)) return null;
  const sec = p[page as SectionKey];
  if (kind === 's') {
    const s = sec.stories[i];
    return s ? { section: title, kicker: s.kicker, headline: s.headline, deck: s.deck, body: s.body, sources: s.sources } : null;
  }
  const u = sec.updates[i];
  return u ? { section: title, body: u.text, sources: u.sources } : null;
}

export function ReadingCard({ issue, path, onClose }: { issue: Issue; path: string; onClose(): void }) {
  const c = resolveStory(issue, path);
  const persist = useStore();
  const [sent, setSent] = useState('');
  const sheet = useRef<HTMLElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    sheet.current?.focus({ preventScroll: true }); // start at the headline, not at the Close button
    return () => prev?.focus?.({ preventScroll: true });
  }, []);
  if (!c) return null;
  const paras = c.body.split(/\n\s*\n/).filter(Boolean);
  return (
    <div className="rcard" role="dialog" aria-modal="true" aria-label={c.headline ?? c.section} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <article className="rcard__sheet" ref={sheet} tabIndex={-1}>
        <header className="rcard__head">
          <span>{c.section}</span>
          <span>The Daily Token · {longDate(issue.date)}</span>
        </header>
        {c.kicker && <div className="rcard__kicker">{c.kicker}</div>}
        {c.headline && <h2 className="rcard__hl">{c.headline}</h2>}
        {c.deck && <p className="rcard__deck">{c.deck}</p>}
        <div className="rcard__body">
          {paras.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        {c.list && (
          <ul className="rcard__list">
            {c.list.map((s) => (
              <li key={s.name}>
                <a href={s.url} target="_blank" rel="noopener noreferrer">
                  {s.name}
                </a>
                {s.note && <i>{s.note}</i>}
              </li>
            ))}
          </ul>
        )}
        {c.sources.length > 0 && (
          <footer className="rcard__src">
            Reported by{' '}
            {c.sources.map((s, i) => (
              <span key={s.name}>
                <a href={s.url} target="_blank" rel="noopener noreferrer">
                  {s.name}
                </a>
                {i < c.sources.length - 1 ? ', ' : ''}
              </span>
            ))}
          </footer>
        )}
        <div className="rcard__acts">
          {!c.list && (
            <>
              <button className="btn btn--ink" aria-pressed={`${issue.date}|${path}` in persist.saved} onClick={() => toggleSaved(`${issue.date}|${path}`)}>
                {`${issue.date}|${path}` in persist.saved ? 'Saved ✓' : 'Save'}
              </button>
              <button
                className="btn btn--ink"
                onClick={() =>
                  void sendCard({ id: `${issue.date}|${path}`, date: issue.date, path, section: c.section, kicker: c.kicker, headline: c.headline, deck: c.deck, body: c.body, sources: c.sources, story: !!c.headline })
                    .then((r) => setSent(r === 'saved' ? 'Picture saved' : ''))
                    .catch(() => setSent('Could not make the picture'))
                }
              >
                Share card
              </button>
            </>
          )}
          <button className="rcard__close btn btn--ink" onClick={onClose}>
            Close <kbd>Esc</kbd>
          </button>
        </div>
        {sent && <div className="rcard__sent">{sent}</div>}
      </article>
    </div>
  );
}
