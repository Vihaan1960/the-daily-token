import { useEffect, useRef } from 'react';
import { PAGE_KEYS, PAGE_TITLES, SECTION_KEYS, type Issue, type SectionKey, type SourceRef } from '../lib/types';
import { longDate } from '../lib/time';

/**
 * A story, opened large. Stories on the page carry `data-story` addresses:
 *   "front:lead" · "front:s:2" · "<section>:s:0" · "<section>:u:3" · "quick:u:5" · "quick:number"
 */
export interface CardContent {
  section: string;
  kicker?: string;
  headline?: string;
  deck?: string;
  body: string;
  sources: SourceRef[];
}

export function resolveStory(issue: Issue, path: string): CardContent | null {
  const [page, kind, n] = path.split(':');
  const i = Number(n);
  const p = issue.pages;
  const title = PAGE_KEYS.includes(page as never) ? PAGE_TITLES[page as keyof typeof PAGE_TITLES] : '';
  if (page === 'front') {
    const s = kind === 'lead' ? p.front.lead : p.front.stories[i];
    return s ? { section: title, kicker: s.kicker, headline: s.headline, deck: s.deck, body: s.body, sources: s.sources } : null;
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
        <button className="rcard__close btn btn--ink" onClick={onClose}>
          Close <kbd>Esc</kbd>
        </button>
      </article>
    </div>
  );
}
