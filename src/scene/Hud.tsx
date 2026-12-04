import { memo, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import gsap from 'gsap';
import { PAGE_COUNT, PAGE_KEYS, PAGE_TITLES, type Issue } from '../lib/types';
import { countdown, istClock, nextEditionAt } from '../lib/time';
import { setSound } from '../lib/sound';
import type { Persist } from '../lib/store';
import { dur, ease, prefersReducedMotion } from '../tokens';

/** Magnetic hover: the control leans toward the pointer and springs back. */
export function Magnetic({ children, strength = 0.3 }: { children: ReactNode; strength?: number }) {
  const el = useRef<HTMLSpanElement>(null);
  const move = (e: React.PointerEvent) => {
    if (prefersReducedMotion() || e.pointerType !== 'mouse' || !el.current) return;
    const r = el.current.getBoundingClientRect();
    gsap.to(el.current, { x: (e.clientX - (r.left + r.width / 2)) * strength, y: (e.clientY - (r.top + r.height / 2)) * strength, duration: dur.short, ease: ease.out, overwrite: true });
  };
  const leave = () => el.current && gsap.to(el.current, { x: 0, y: 0, duration: dur.medium, ease: ease.spring, overwrite: true });
  return (
    <span className="magnetic" ref={el} onPointerMove={move} onPointerLeave={leave}>
      {children}
    </span>
  );
}

function useNow(ms: number) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/** Empty desk: today's paper is filed (or none has been printed yet). Live countdown to 05:00 IST. */
export const NextEdition = memo(function NextEdition({ hasIssues, onDue }: { hasIssues: boolean; onDue(): void }) {
  const now = useNow(1000);
  const target = useRef(nextEditionAt());
  const left = target.current - now;
  useEffect(() => {
    if (left <= 0) {
      onDue();
      target.current = nextEditionAt(Date.now() + 60_000);
    }
  }, [left, onDue]);
  return (
    <div className="card card--next" role="status" aria-live="off">
      <div className="card__kicker">{hasIssues ? 'Today’s edition is filed' : 'The first edition is on the press'}</div>
      <div className="card__title">Next edition at 5:00 AM</div>
      <div className="card__count" aria-label={`Time until the next edition: ${countdown(left)}`}>
        {countdown(left)
          .split('')
          .map((c, i) => (
            <span key={i} className={c === ':' ? 'sep' : undefined}>
              {c}
            </span>
          ))}
      </div>
      <div className="card__foot">Indian Standard Time · now {istClock(now)}</div>
      {hasIssues && <div className="card__hint">The drawer below keeps every edition you have filed.</div>}
    </div>
  );
});

export function Notice({ kicker, title, children, action, onAction }: { kicker: string; title: string; children: ReactNode; action?: string; onAction?(): void }) {
  return (
    <div className="card card--notice" role="alert">
      <div className="card__kicker">{kicker}</div>
      <div className="card__title">{title}</div>
      <p className="card__body">{children}</p>
      {action && (
        <Magnetic>
          <button className="btn btn--ink" onClick={onAction} data-cursor="click">
            {action}
          </button>
        </Magnetic>
      )}
    </div>
  );
}

const SoundIcon = ({ on }: { on: boolean }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 9.5v5h3.5L12 18V6L7.5 9.5z" fill="currentColor" fillOpacity="0.15" />
    {on ? (
      <>
        <path d="M15.5 9.2a4 4 0 0 1 0 5.6" />
        <path d="M18 6.8a7.4 7.4 0 0 1 0 10.4" />
      </>
    ) : (
      <path d="M16 9.5l5 5m0-5l-5 5" />
    )}
  </svg>
);

interface HudProps {
  issue: Issue | null;
  fromArchive: boolean;
  unfolded: boolean;
  pageIndex: number;
  zoomed: boolean;
  card: boolean;
  busy: boolean;
  archiveOpen: boolean;
  offline: boolean;
  persist: Persist;
  toast: string;
  fileHint: RefObject<HTMLDivElement | null>;
  onShare(): void;
  onFile(): void;
  onBack(): void;
  onTurn(dir: 1 | -1): void;
}

export const Hud = memo(function Hud(p: HudProps) {
  const now = useNow(20_000);
  const last = p.pageIndex === PAGE_COUNT - 1;
  const reading = !!p.issue && p.unfolded && !p.archiveOpen;

  // The reading instructions show each time the paper is open, until the reader has zoomed in or
  // opened a section once this session.
  const [explored, setExplored] = useState(false);
  useEffect(() => {
    if (p.zoomed || p.card) setExplored(true);
  }, [p.zoomed, p.card]);

  let hint: ReactNode = null;
  if (p.issue && !p.busy && !p.archiveOpen && !p.card) {
    if (p.zoomed) hint = <>Scroll to pan · double-click or Esc to step back</>;
    else if (!p.unfolded && !p.persist.hints.unfold)
      hint = (
        <>
          <i className="glyph glyph--wheel" aria-hidden="true" />
          Scroll to unfold
        </>
      );
    else if (p.unfolded && !last && !p.persist.hints.turn)
      hint = (
        <>
          <i className="glyph glyph--drag" aria-hidden="true" />
          Drag the page to turn it · double-click to zoom · click a section to view it separately
        </>
      );
    else if (p.unfolded && !explored) hint = <>Double-click to zoom · click a section to view it separately</>;
  }

  return (
    <div className={`hud${p.archiveOpen ? ' hud--archive' : ''}`}>
      <div className="hud__tl">
        <span className="hud__mark">The Daily Token</span>
        <span className="hud__meta">
          {istClock(now)} IST{p.offline && <b> · Offline, reading from the last copy</b>}
        </span>
      </div>

      <div className="hud__tr">
        <Magnetic>
          <button className="btn" onClick={p.onShare} data-cursor="click" disabled={!p.issue && !p.archiveOpen}>
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
              <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
            </svg>
            Share
          </button>
        </Magnetic>
        <Magnetic>
          <button className="btn btn--icon" onClick={() => setSound(!p.persist.sound)} data-cursor="click" aria-pressed={p.persist.sound} aria-label={p.persist.sound ? 'Turn sound off' : 'Turn sound on'} title={p.persist.sound ? 'Sound on' : 'Sound off'}>
            <SoundIcon on={p.persist.sound} />
          </button>
        </Magnetic>
      </div>

      <div className={`hud__bl${reading ? ' is-on' : ''}`} aria-hidden={!reading}>
        <div className="pager">
          <div className="pager__num">
            <b>{String(p.pageIndex + 1).padStart(2, '0')}</b>
            <span>/ {String(PAGE_COUNT).padStart(2, '0')}</span>
          </div>
          <div className="pager__title">{PAGE_TITLES[PAGE_KEYS[p.pageIndex]]}</div>
          <div className="pager__dots">
            {PAGE_KEYS.map((k, i) => (
              <i key={k} className={i === p.pageIndex ? 'is-on' : i < p.pageIndex ? 'is-read' : undefined} />
            ))}
          </div>
          <div className="pager__keys">
            <button onClick={() => p.onTurn(-1)} disabled={!reading || p.pageIndex === 0} data-cursor="click" aria-label="Previous page" tabIndex={reading ? 0 : -1}>
              ←
            </button>
            <button onClick={() => p.onTurn(1)} disabled={!reading || last} data-cursor="click" aria-label="Next page" tabIndex={reading ? 0 : -1}>
              →
            </button>
          </div>
        </div>
      </div>

      <div className={`hud__br${reading && !p.busy ? ' is-on' : ''}`} aria-hidden={!reading}>
        {p.fromArchive && (
          <Magnetic>
            <button className="btn btn--ghost" onClick={p.onBack} data-cursor="click" tabIndex={reading ? 0 : -1}>
              Back to drawer
            </button>
          </Magnetic>
        )}
        <Magnetic>
          <button className="btn btn--accent" onClick={p.onFile} data-cursor="click" tabIndex={reading ? 0 : -1}>
            File in archive <span aria-hidden="true">↓</span>
          </button>
        </Magnetic>
      </div>

      <div className={`hud__hint${hint ? ' is-on' : ''}`} aria-live="polite">
        <span className="chip">{hint}</span>
      </div>

      <div className={`hud__file${reading && last && !p.zoomed && !p.busy ? ' is-on' : ''}`} ref={p.fileHint} aria-hidden="true">
        <span className="chip chip--file">
          <i className="chip__fill" />
          <span>
            <i className="glyph glyph--wheel" />
            Keep scrolling to file it away
          </span>
        </span>
      </div>

      <div className={`hud__toast${p.toast ? ' is-on' : ''}`} role="status">
        <span className="chip chip--solid">{p.toast}</span>
      </div>
    </div>
  );
});
