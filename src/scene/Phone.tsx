import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PAGE_COUNT, PAGE_KEYS, PAGE_TITLES, type IndexEntry, type Issue } from '../lib/types';
import { loadIssue, shareUrl } from '../lib/issues';
import { markProgress, seeHint, useStore } from '../lib/store';
import { motion, reading } from '../lib/bus';
import { longDate } from '../lib/time';
import { PAGE_H, PAGE_W } from '../tokens';
import { Reader, type ReaderHandle } from './Reader';
import { ReadingCard } from './ReadingCard';
import { Read } from './Read';
import { goTo } from '../lib/goto';
import { tellSeen } from '../lib/alerts';

/**
 * The paper on a phone: the same printed pages and the same turning sheet, without the desk.
 * Swipe to turn, pinch or double-tap to zoom, drag to move about, tap a story to read it large.
 *
 * The sheet's place (scale and top-left corner, screen px) lives in a ref and is written straight
 * to the element, so a gesture never waits on React.
 */
interface View {
  s: number;
  x: number;
  y: number;
}

const EDGE = 8;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

interface PhoneProps {
  entries: IndexEntry[];
  offline: boolean;
  initialDate: string | null;
  error: string | null;
  onRefresh(): void;
  /** The first page is set: the intro may lift. */
  onStaged(): void;
}

export function Phone({ entries, offline, initialDate, error, onRefresh, onStaged }: PhoneProps) {
  const persist = useStore();
  const latest = entries[0]?.date ?? '';
  const [date, setDate] = useState(() => (initialDate && entries.some((e) => e.date === initialDate) ? initialDate : latest));
  const [issue, setIssue] = useState<Issue | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [index, setIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [card, setCard] = useState<string | null>(null);
  const [list, setList] = useState(false);
  const [reading_, setReadingView] = useState(false);
  const indexRef = useRef(0);
  const walk = useRef<() => void>(() => {});
  const [toast, setToast] = useState('');
  const [fresh, setFresh] = useState('');

  const stage = useRef<HTMLDivElement>(null);
  const rig = useRef<HTMLDivElement>(null);
  const reader = useRef<ReaderHandle>(null);
  const view = useRef<View>({ s: 0.3, x: 0, y: 0 });
  const zoomedRef = useRef(false);
  const settle = useRef(0);
  const fling = useRef({ frame: 0, vx: 0, vy: 0, t: 0 });

  /* ── where the sheet sits ──────────────────────────────────────────────── */
  const box = () => {
    const r = stage.current!.getBoundingClientRect();
    const fit = Math.max(0.1, Math.min((r.width - EDGE * 2) / PAGE_W, (r.height - EDGE) / PAGE_H));
    // zoomed: about one column and a half across the screen
    // (on its side, the page width fills the screen)
    const read = Math.max(fit * 1.5, Math.min(1.1, r.width > r.height ? (r.width - EDGE * 2) / PAGE_W : r.width / 520));
    return { r, w: r.width, h: r.height, fit, read, max: Math.max(read * 1.5, 1.4) };
  };

  /** Centred where the sheet fits, edge to edge where it does not. */
  const bound = (v: View): View => {
    const { w, h } = box();
    const place = (at: number, size: number, room: number) => (size <= room - EDGE * 2 ? (room - size) / 2 : clamp(at, room - EDGE - size, EDGE));
    return { s: v.s, x: place(v.x, PAGE_W * v.s, w), y: place(v.y, PAGE_H * v.s, h) };
  };

  /** Moves the sheet. `glide` animates there; otherwise it follows the finger exactly. */
  const move = (next: View, glide = false) => {
    const el = rig.current;
    if (!el || !stage.current) return;
    const v = (view.current = bound(next));
    el.style.transition = glide ? 'transform 280ms cubic-bezier(0.22, 0.61, 0.36, 1)' : 'none';
    el.style.transform = `translate3d(${v.x.toFixed(2)}px,${v.y.toFixed(2)}px,0) scale(${v.s.toFixed(5)})`;
    const on = v.s > box().fit * 1.04;
    if (on !== zoomedRef.current) {
      zoomedRef.current = on;
      setZoomed(on);
    }
  };

  /** While it travels the sheet is a picture being stretched; shortly after it stops, sharp text. */
  const travelling = (ms = 200) => {
    motion.hold(ms);
    rig.current?.classList.add('rig--moving');
    clearTimeout(settle.current);
    settle.current = window.setTimeout(() => rig.current?.classList.remove('rig--moving'), ms);
  };

  const stopFling = () => cancelAnimationFrame(fling.current.frame);

  const home = (glide = true) => {
    stopFling();
    if (glide) travelling(320);
    move({ s: box().fit, x: 0, y: 0 }, glide);
  };

  /** Double-tap: in to reading size around the tapped point, or back to the whole page. */
  const toggleZoom = useCallback((cx: number, cy: number) => {
    stopFling();
    if (zoomedRef.current) return home();
    const { r, read } = box();
    const v = view.current;
    const px = (cx - r.left - v.x) / v.s;
    const py = (cy - r.top - v.y) / v.s;
    travelling(320);
    seeHint('phone');
    move({ s: read, x: r.width / 2 - px * read, y: r.height / 2 - py * read }, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onPan = useCallback((dx: number, dy: number) => {
    stopFling();
    const now = performance.now();
    const f = fling.current;
    const dt = Math.max(8, now - f.t);
    f.vx = (now - f.t > 80 ? 0 : f.vx * 0.5) + (dx / dt) * 0.5;
    f.vy = (now - f.t > 80 ? 0 : f.vy * 0.5) + (dy / dt) * 0.5;
    f.t = now;
    travelling();
    const v = view.current;
    move({ s: v.s, x: v.x + dx, y: v.y + dy });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── pinch, and the glide after a drag ─────────────────────────────────── */
  useEffect(() => {
    const el = stage.current!;
    let pinch: { d: number; s: number; px: number; py: number } | null = null;
    const spread = (e: TouchEvent) => {
      const [a, b] = [e.touches[0], e.touches[1]];
      const r = el.getBoundingClientRect();
      return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2 - r.left, y: (a.clientY + b.clientY) / 2 - r.top };
    };
    const start = (e: TouchEvent) => {
      stopFling();
      fling.current.vx = fling.current.vy = 0;
      if (e.touches.length !== 2) return;
      reader.current?.cancel();
      const m = spread(e);
      const v = view.current;
      pinch = { d: Math.max(1, m.d), s: v.s, px: (m.x - v.x) / v.s, py: (m.y - v.y) / v.s };
    };
    const during = (e: TouchEvent) => {
      if (!pinch || e.touches.length < 2) return;
      e.preventDefault();
      const m = spread(e);
      const { fit, max } = box();
      const s = clamp((pinch.s * m.d) / pinch.d, fit, max);
      travelling();
      move({ s, x: m.x - pinch.px * s, y: m.y - pinch.py * s });
    };
    const end = (e: TouchEvent) => {
      if (pinch) {
        if (e.touches.length < 2) {
          pinch = null;
          if (view.current.s < box().fit * 1.12) home();
          else seeHint('phone');
        }
        return;
      }
      if (e.touches.length || !zoomedRef.current || performance.now() - fling.current.t > 60) return;
      let last = performance.now();
      const glide = (now: number) => {
        const f = fling.current;
        const dt = Math.min(40, now - last);
        last = now;
        const k = Math.pow(0.995, dt);
        f.vx *= k;
        f.vy *= k;
        if (Math.hypot(f.vx, f.vy) < 0.03) return;
        const v = view.current;
        travelling();
        move({ s: v.s, x: v.x + f.vx * dt, y: v.y + f.vy * dt });
        f.frame = requestAnimationFrame(glide);
      };
      fling.current.frame = requestAnimationFrame(glide);
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', during, { passive: false });
    el.addEventListener('touchend', end, { passive: true });
    el.addEventListener('touchcancel', end, { passive: true });
    return () => {
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchmove', during);
      el.removeEventListener('touchend', end);
      el.removeEventListener('touchcancel', end);
      stopFling();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // fit the page now, and again whenever the screen turns or its bars come and go
  useLayoutEffect(() => {
    home(false);
    const ro = new ResizeObserver(() => home(false));
    ro.observe(stage.current!);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [issue]);

  /* ── editions ──────────────────────────────────────────────────────────── */
  useEffect(() => {
    if (!date && latest) setDate(latest);
  }, [date, latest]);

  useEffect(() => {
    if (!date) return;
    let alive = true;
    setFailed(false);
    loadIssue(date).then(
      (i) => {
        if (!alive) return;
        reading.set(0);
        setIndex(0);
        setCard(null);
        setIssue(i);
      },
      () => alive && setFailed(true),
    );
    return () => void (alive = false);
  }, [date, attempt]);

  useEffect(() => {
    if (!issue && !failed && !error) return;
    const id = requestAnimationFrame(() => requestAnimationFrame(onStaged));
    return () => cancelAnimationFrame(id);
  }, [issue, failed, error, onStaged]);

  useEffect(() => {
    if (issue) markProgress(issue.date, index + 1);
    if (index > 0) seeHint('phone');
  }, [issue, index]);

  // a newer edition that arrives while reading is offered, not forced
  const seen = useRef(latest);
  useEffect(() => {
    if (seen.current && latest > seen.current) setFresh(latest);
    seen.current = latest;
  }, [latest]);

  useEffect(() => {
    const look = () => document.visibilityState === 'visible' && onRefresh();
    const id = window.setInterval(look, 5 * 60_000);
    document.addEventListener('visibilitychange', look);
    window.addEventListener('online', look);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', look);
      window.removeEventListener('online', look);
    };
  }, [onRefresh]);

  const open = (next: string) => {
    setList(false);
    setFresh('');
    if (next !== date) setDate(next);
  };

  const turn = (dir: 1 | -1) => {
    if (zoomedRef.current) {
      home(false);
      requestAnimationFrame(() => requestAnimationFrame(() => reader.current?.turn(dir)));
    } else reader.current?.turn(dir);
  };

  const share = async () => {
    if (!issue) return;
    const url = shareUrl(issue.date);
    try {
      if (navigator.share) await navigator.share({ title: 'The Daily Token', text: longDate(issue.date), url });
      else {
        await navigator.clipboard.writeText(url);
        setToast('Link copied');
        window.setTimeout(() => setToast(''), 2200);
      }
    } catch {
      /* the share sheet was closed */
    }
  };

  const onIndex = useCallback((i: number) => {
    indexRef.current = i;
    setIndex(i);
  }, []);

  /** Turn the paper to a 1-based page, sheet by sheet. */
  const toPage = useCallback((page: number) => {
    walk.current();
    if (zoomedRef.current) home(false);
    walk.current = goTo(
      (d) => reader.current?.turn(d),
      () => indexRef.current,
      page - 1,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => walk.current(), []);

  const onStory = useCallback(
    (path: string) => {
      seeHint('phone');
      if (path.startsWith('jump:')) return toPage(Number(path.slice(5)));
      setCard(path);
    },
    [toPage],
  );

  // tell the background worker which edition has been shown, so only a newer one alerts
  useEffect(() => {
    if (latest) tellSeen(latest);
  }, [latest]);

  const broken = failed || (!!error && entries.length === 0);

  return (
    <main className={`phone${zoomed ? ' phone--zoom' : ''}`} onKeyDown={(e) => e.key === 'Escape' && (setCard(null), setList(false), setReadingView(false))}>
      <header className="phone__top">
        <div>
          <div className="phone__name">The Daily Token</div>
          <div className="phone__date">
            {issue ? longDate(issue.date) : ''}
            {offline && <b> · Offline</b>}
          </div>
        </div>
        <div className="phone__tools">
          <button className="btn" onClick={() => setReadingView(true)} disabled={!issue}>
            Read
          </button>
          <button className="btn" onClick={() => setList(true)} disabled={!entries.length}>
            Editions
          </button>
        </div>
      </header>

      <div className="phone__stage" ref={stage}>
        <div className="rig" ref={rig}>
          {issue && <Reader key={issue.date} ref={reader} issue={issue} hidden={false} locked={!!card || list || reading_} crisp={zoomed} onIndex={onIndex} onZoom={toggleZoom} onPan={onPan} onStory={onStory} span={0.8} />}
        </div>
        {!issue && !broken && <p className="phone__note">Setting type…</p>}
        {broken && (
          <p className="phone__note">
            This edition could not be loaded. Check your connection.
            <button
              className="btn"
              onClick={() => {
                onRefresh();
                setAttempt((n) => n + 1);
              }}
            >
              Try again
            </button>
          </p>
        )}
        {fresh && fresh !== date && (
          <button className="phone__fresh btn btn--accent" onClick={() => open(fresh)}>
            A new edition is here
          </button>
        )}
        {issue && !persist.hints.phone && <div className="phone__hint">Swipe to turn · double-tap to zoom · tap a story to read it</div>}
        {toast && <div className="phone__hint">{toast}</div>}
      </div>

      <nav className="phone__bar">
        <button className="btn btn--icon" onClick={() => turn(-1)} disabled={!issue || index === 0} aria-label="Previous page">
          ←
        </button>
        <div className="phone__page">
          <b>
            {index + 1} / {PAGE_COUNT}
          </b>
          <span>{PAGE_TITLES[PAGE_KEYS[index]]}</span>
        </div>
        <button className="btn btn--icon" onClick={() => turn(1)} disabled={!issue || index === PAGE_COUNT - 1} aria-label="Next page">
          →
        </button>
        <button className="btn" onClick={() => void share()} disabled={!issue}>
          Share
        </button>
      </nav>

      {list && (
        <div className="phone__list" role="dialog" aria-modal="true" aria-label="Editions">
          <header>
            <h2>Editions</h2>
            <button className="btn" onClick={() => setList(false)}>
              Close
            </button>
          </header>
          <ol>
            {entries.map((e) => {
              const read = persist.progress[e.date] ?? 0;
              return (
                <li key={e.date}>
                  <button onClick={() => open(e.date)} aria-current={e.date === date}>
                    <small>
                      {longDate(e.date)} · No. {e.number}
                    </small>
                    <strong>{e.headline}</strong>
                    <i className={read ? undefined : 'is-unread'}>{read >= PAGE_COUNT ? 'Read' : read ? `Read to p. ${read}` : 'Unread'}</i>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {reading_ && issue && (
        <Read
          issue={issue}
          entries={entries}
          onClose={() => setReadingView(false)}
          onOpen={(d) => {
            setReadingView(false);
            open(d);
          }}
          onPage={(p) => {
            setReadingView(false);
            window.setTimeout(() => toPage(p), 120);
          }}
        />
      )}

      {card && issue && <ReadingCard issue={issue} path={card} onClose={() => setCard(null)} />}
    </main>
  );
}
