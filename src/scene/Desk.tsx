import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { PAGE_COUNT, type IndexEntry, type Issue } from '../lib/types';
import { loadIssue, shareUrl } from '../lib/issues';
import { fileIssue, markProgress, seeHint, useStore } from '../lib/store';
import { clamp01, easeInOut, lerp, motion, reading, seg, smooth } from '../lib/bus';
import { lightAt } from '../lib/time';
import { play } from '../lib/sound';
import { d, dur, ease, PAGE_H, PAGE_W, prefersReducedMotion } from '../tokens';
import { Coffee } from './Coffee';
import { Fold, type FoldHandle } from './Fold';
import { Reader, type ReaderHandle } from './Reader';
import { DrawerFront, DrawerInside } from './Drawer';
import { Hud, NextEdition, Notice } from './Hud';
import { ReadingCard } from './ReadingCard';

/**
 * The desk: one controller for the whole scene.
 *
 *   u      0..1   unfold progress (wheel-driven, smoothed). 0 = folded in quarters, 1 = flat and fitted.
 *   world  px     how far the camera has tilted down toward the drawer (0 = desk, vh-104 = archive).
 *   drop   0..1   the paper falling into / rising out of the drawer.
 *   arrive 0..1   a fresh paper landing on the desk.
 *   zoom   0..1   reading glass.
 *
 * A single ticker turns those numbers into transforms. React state only changes at coarse
 * boundaries (folded ↔ unfolded, page index, drawer open), never per frame.
 */
type Origin = 'today' | 'archive';
interface OnDesk {
  issue: Issue;
  origin: Origin;
}

const FRONT_H = 40;
const PEEK = 210;
const WHEEL_SPAN = 1500; // px of wheel travel for a full unfold
const FILE_SECONDS = 3;

interface DeskProps {
  entries: IndexEntry[];
  offline: boolean;
  initialDate: string | null;
  /** The intro curtain is still: set the paper behind it now. */
  staging: boolean;
  onStaged(): void;
  revealed: boolean;
  bootError: string | null;
  onRefresh(): void;
}

export function Desk({ entries, offline, initialDate, staging, onStaged, revealed, bootError, onRefresh }: DeskProps) {
  const persist = useStore();
  const latest = entries[0] ?? null;
  const today = latest && !persist.filed[latest.date] ? latest : null;
  const filed = entries.filter((e) => persist.filed[e.date]);
  const unread = filed.filter((e) => !(persist.progress[e.date] > 0)).length;

  const [onDesk, setOnDesk] = useState<OnDesk | null>(null);
  const [unfolded, setUnfolded] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [card, setCard] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [issueError, setIssueError] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  const [light, setLight] = useState(() => lightAt());
  const [foldIndex, setFoldIndex] = useState(0);

  const world = useRef<HTMLDivElement>(null);
  const rig = useRef<HTMLDivElement>(null);
  const shadow = useRef<HTMLDivElement>(null);
  const shadowWrap = useRef<HTMLDivElement>(null);
  const fold = useRef<FoldHandle>(null);
  const reader = useRef<ReaderHandle>(null);
  const fileHint = useRef<HTMLDivElement>(null);

  const S = useRef({
    u: 0, uT: 0, world: 0, drop: 0, arrive: 0,
    // zoom, and where the zoomed sheet sits (top-left, screen px): px/py follow pxT/pyT
    zoom: 0, zoomT: 0, px: 0, py: 0, pxT: 0, pyT: 0, restS: 1, restX: 0, restY: 0,
    fileP: 0, fileWheelAt: 0, wheelAt: 0, paperLeft: -1,
    vw: window.innerWidth, vh: window.innerHeight,
    dirty: true, unfolded: false, busy: false, loading: false, booted: false, movingUntil: 0, moving: false,
  }).current;
  const live = useRef({ onDesk, pageIndex, archiveOpen, zoomed, card });
  live.current = { onDesk, pageIndex, archiveOpen, zoomed, card };

  const mark = () => {
    S.dirty = true;
  };
  const lock = (on: boolean) => {
    S.busy = on;
    setBusy(on);
  };
  const say = useCallback((text: string) => {
    setToast(text);
    window.setTimeout(() => setToast((t) => (t === text ? '' : t)), 2200);
  }, []);

  /* ── geometry: numbers → transforms ─────────────────────────────────────── */
  const apply = () => {
    const { vw, vh, u } = S;
    const sR = Math.max(0.2, Math.min((vh - FRONT_H - 30) / PAGE_H, (vw - 400) / PAGE_W));
    // Folded once across the middle (masthead and headline face up), then opened, then settled.
    const sF = sR * 1.06;
    const e1 = 1;
    const e2 = easeInOut(seg(u, 0, 0.6));
    const settle = smooth(seg(u, 0.35, 1));
    let s = lerp(sF, sR, smooth(seg(u, 0.2, 1)));
    let rot = -5.5 * (1 - settle);
    const wv = 550 * (1 + e1);
    const hv = 850 * (1 + e2);
    const cx = vw / 2 - 24;
    const cy = (vh - FRONT_H) / 2 + 2;
    const Cx = lerp(cx - 16, cx, settle);
    let Cy = lerp(cy + 4, cy, settle);
    if (S.arrive > 0) {
      Cy -= S.arrive * vh * 0.95;
      rot -= S.arrive * 16;
    }
    if (S.drop > 0) {
      const t = S.drop * S.drop;
      Cy = lerp(Cy, vh + 86, t);
      s *= 1 - 0.45 * S.drop;
      rot *= 1 - S.drop;
    }
    const rad = (rot * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    let Tx = Cx - (cos * s * wv - sin * s * hv) / 2;
    let Ty = Cy - (sin * s * wv + cos * s * hv) / 2;
    S.restS = s;
    S.restX = Tx;
    S.restY = Ty;
    if (S.zoom > 0.0001) {
      // scale and position are both linear in z, so every point travels in a straight line
      const z = S.zoom;
      Tx = lerp(Tx, S.px, z);
      Ty = lerp(Ty, S.py, z);
      s *= 1 + z;
    }
    const transform = `translate3d(${Tx.toFixed(2)}px,${Ty.toFixed(2)}px,0) rotate(${rot.toFixed(3)}deg) scale(${s.toFixed(5)})`;
    const opacity = S.drop > 0.72 ? (1 - seg(S.drop, 0.72, 1)).toFixed(3) : '1';
    // Hints live in the margin beside the paper, never over it.
    const left = Math.max(0, Math.round(Math.min(Tx, Tx - Math.sin(rad) * s * hv)));
    // not during a zoom: a change on the root restyles the whole document, every frame
    if (S.zoom === S.zoomT && Math.abs(left - S.paperLeft) > 2) {
      S.paperLeft = left;
      document.documentElement.style.setProperty('--paper-left', `${left}px`);
    }
    for (const el of [rig.current, shadowWrap.current]) {
      if (!el) continue;
      el.style.transform = transform;
      el.style.opacity = opacity;
    }
    if (shadow.current) shadow.current.style.transform = `translate3d(${(14 - 6 * settle).toFixed(1)}px,${(26 - 8 * settle).toFixed(1)}px,0) scale(${(1 + e1).toFixed(4)},${(1 + e2).toFixed(4)})`;
    fold.current?.apply(e1, e2);
    if (world.current) world.current.style.transform = `translate3d(0,${(-S.world).toFixed(2)}px,0)`;
  };

  /* ── the reading glass: scroll, drag or arrow keys move the sheet under it ── */
  /** Keeps the zoomed sheet on screen: centred where it fits, edge to edge where it does not. */
  const clampPan = () => {
    const w = PAGE_W * S.restS * 2;
    const h = PAGE_H * S.restS * 2;
    const fit = (v: number, size: number, lo: number, hi: number) => (size <= hi - lo ? (lo + hi - size) / 2 : Math.min(lo, Math.max(hi - size, v)));
    S.pxT = fit(S.pxT, w, 16, S.vw - 16);
    S.pyT = fit(S.pyT, h, 16, S.vh - FRONT_H - 16);
  };
  const pan = (dx: number, dy: number, direct = false) => {
    if (!live.current.zoomed) return;
    S.pxT += dx;
    S.pyT += dy;
    clampPan();
    if (direct) {
      S.px = S.pxT;
      S.py = S.pyT;
    }
    mark();
  };

  /* ── actions ────────────────────────────────────────────────────────────── */
  const setZoom = (on: boolean, x?: number, y?: number) => {
    if (on === live.current.zoomed) return;
    if (on && (!S.unfolded || S.busy)) return;
    S.zoomT = on ? 1 : 0;
    if (on) {
      // the point that was double-clicked stays under the pointer
      const cx = x ?? S.vw / 2;
      const cy = y ?? S.vh / 2;
      S.pxT = 2 * S.restX - cx;
      S.pyT = 2 * S.restY - cy;
      clampPan();
      S.px = S.pxT;
      S.py = S.pyT;
    }
    setZoomed(on);
    mark();
  };

  const place = async (date: string, origin: Origin, how: 'arrive' | 'rise') => {
    S.loading = true;
    setIssueError(null);
    try {
      const issue = await loadIssue(date);
      reading.set(0);
      S.fileP = 0;
      S.zoom = S.zoomT = 0;
      setZoomed(false);
      setPageIndex(0);
      setFoldIndex(0);
      if (how === 'rise') {
        S.u = S.uT = 1;
        S.drop = 1;
        S.arrive = 0;
      } else {
        S.u = S.uT = 0;
        S.drop = 0;
        S.arrive = prefersReducedMotion() ? 0 : 1;
      }
      S.unfolded = how === 'rise';
      setUnfolded(S.unfolded);
      setOnDesk({ issue, origin });
      return true;
    } catch (err) {
      setIssueError(err instanceof Error ? err.message : 'The edition could not be loaded.');
      return false;
    } finally {
      S.loading = false;
    }
  };

  const archiveHeight = () => S.vh - 104;

  const toggleArchive = (open: boolean) => {
    if (S.busy || open === live.current.archiveOpen) return;
    setZoom(false);
    play('drawer');
    setArchiveOpen(open);
    gsap.to(S, { world: open ? archiveHeight() : 0, duration: d(dur.long * 0.85), ease: ease.paper, onUpdate: mark, overwrite: true });
  };

  const unfold = () => {
    if (S.busy || !live.current.onDesk || S.unfolded || S.arrive > 0.05) return;
    seeHint('unfold');
    play('rustle');
    if (prefersReducedMotion()) {
      S.u = S.uT = 1;
      mark();
    } else gsap.to(S, { uT: 1, duration: 1.3, ease: ease.inOut, overwrite: true });
  };

  /** Fold the paper, open the drawer, drop it in, close. `reopen` leaves the archive open afterwards. */
  const fileIt = (reopen = false) => {
    const cur = live.current.onDesk;
    if (!cur || S.busy) return;
    lock(true);
    setZoom(false);
    S.fileP = 0;
    fileHint.current?.style.setProperty('--p', '0');
    const date = cur.issue.date;
    const p = { v: S.u };
    // fold whichever page is facing up
    setFoldIndex(S.unfolded ? live.current.pageIndex : 0);
    const tl = gsap.timeline({ onUpdate: mark, delay: 0.08 });
    if (S.u > 0.02) {
      tl.add(() => play('rustle'));
      tl.to(p, { v: 0, duration: d(1.05), ease: ease.inOut, onUpdate: () => void (S.u = S.uT = p.v) });
    }
    tl.add(() => play('drawer'), '-=0.3');
    tl.to(S, { world: PEEK, duration: d(dur.medium), ease: ease.paper }, '<');
    tl.to(S, { drop: 1, duration: d(0.7), ease: 'power1.in' }, '-=0.2');
    tl.add(() => {
      play('thud');
      fileIssue(date);
    });
    tl.to(S, { world: reopen ? archiveHeight() : 0, duration: d(dur.medium), ease: ease.paper }, '+=0.18');
    tl.add(() => {
      if (!reopen) play('drawer');
      setOnDesk(null);
      S.drop = 0;
      S.u = S.uT = 0;
      S.unfolded = false;
      setUnfolded(false);
      setArchiveOpen(reopen);
      lock(false);
      if (!reopen) say('Filed in the archive');
    });
  };

  const pick = async (date: string) => {
    if (S.busy) return;
    lock(true);
    if (!(await place(date, 'archive', 'rise'))) lock(false);
  };

  const share = async () => {
    const date = live.current.onDesk?.issue.date ?? latest?.date;
    if (!date) return;
    const url = shareUrl(date);
    try {
      await navigator.clipboard.writeText(url);
      say('Link copied');
    } catch {
      window.prompt('Copy this link', url);
    }
    play('tick');
  };

  const api = useRef({ fileIt, unfold, toggleArchive, setZoom, pan, clampPan });
  api.current = { fileIt, unfold, toggleArchive, setZoom, pan, clampPan };

  /* ── entrances ──────────────────────────────────────────────────────────── */
  // A fresh paper waits just off the desk until the curtain is up, then lands.
  useEffect(() => {
    if (!onDesk || !revealed || S.arrive !== 1) return;
    play('rustle');
    gsap.to(S, { arrive: 0, duration: 1.15, ease: ease.paper, delay: 0.1, onUpdate: mark });
    gsap.delayedCall(0.55, () => play('thud'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onDesk, revealed]);

  useEffect(() => {
    if (!onDesk) return;
    mark();
    // two frames on, the pages are set and painted
    requestAnimationFrame(() => requestAnimationFrame(onStaged));
    if (S.drop > 0) {
      play('drawer');
      const tl = gsap.timeline({ onUpdate: mark, delay: 0.05 });
      tl.to(S, { world: 0, duration: d(dur.long * 0.8), ease: ease.paper });
      tl.to(S, { drop: 0, duration: d(dur.long * 0.9), ease: ease.paper }, '<0.08');
      tl.add(() => {
        setArchiveOpen(false);
        lock(false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onDesk]);

  /* ── delivery: what belongs on the desk right now ───────────────────────── */
  useEffect(() => {
    if (!staging || onDesk || S.loading || S.busy || archiveOpen) return;
    const lay = (date: string, origin: Origin) => void place(date, origin, 'arrive').then((ok) => ok || onStaged());
    if (!S.booted) {
      S.booted = true;
      if (initialDate && entries.some((e) => e.date === initialDate)) {
        lay(initialDate, initialDate === today?.date ? 'today' : 'archive');
        return;
      }
    }
    if (today) lay(today.date, 'today');
    else onStaged();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staging, onDesk, today?.date, busy, archiveOpen]);

  // Look for a new edition every minute and whenever the window comes back.
  useEffect(() => {
    const id = window.setInterval(onRefresh, 60_000);
    const vis = () => document.visibilityState === 'visible' && onRefresh();
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('online', onRefresh);
    const lightId = window.setInterval(() => setLight(lightAt()), 5 * 60_000);
    return () => {
      clearInterval(id);
      clearInterval(lightId);
      document.removeEventListener('visibilitychange', vis);
      window.removeEventListener('online', onRefresh);
    };
  }, [onRefresh]);

  useEffect(() => {
    if (onDesk && unfolded) markProgress(onDesk.issue.date, pageIndex + 1);
    if (unfolded) seeHint('unfold');
    if (pageIndex > 0) seeHint('turn');
  }, [onDesk, unfolded, pageIndex]);

  /* ── the ticker and raw input ───────────────────────────────────────────── */
  useEffect(() => {
    const tick = () => {
      const dt = Math.min(0.05, gsap.ticker.deltaRatio(60) / 60);
      const now = performance.now();
      if (window.innerWidth !== S.vw || window.innerHeight !== S.vh) onResize();
      if (S.u !== S.uT) {
        S.u = prefersReducedMotion() ? S.uT : S.u + (S.uT - S.u) * (1 - Math.exp(-dt * 9));
        if (Math.abs(S.uT - S.u) < 0.0005) S.u = S.uT;
        S.dirty = true;
      }
      if (S.zoom !== S.zoomT) {
        const k = prefersReducedMotion() ? 1 : 1 - Math.exp(-dt * 10);
        S.zoom = Math.abs(S.zoomT - S.zoom) < 0.001 ? S.zoomT : S.zoom + (S.zoomT - S.zoom) * k;
        S.movingUntil = now + 160;
        S.dirty = true;
      }
      if (S.px !== S.pxT || S.py !== S.pyT) {
        const k = prefersReducedMotion() ? 1 : 1 - Math.exp(-dt * 18);
        S.px = Math.abs(S.pxT - S.px) < 0.3 ? S.pxT : S.px + (S.pxT - S.px) * k;
        S.py = Math.abs(S.pyT - S.py) < 0.3 ? S.pyT : S.py + (S.pyT - S.py) * k;
        S.dirty = true;
      }
      // settle a half-finished unfold once the wheel goes quiet
      if (S.wheelAt && now - S.wheelAt > 340 && !S.busy) {
        if (S.uT > 0.8 && S.uT < 1) S.uT = 1;
        else if (S.uT > 0 && S.uT < 0.12) S.uT = 0;
        S.wheelAt = 0;
      }
      // the file-away gesture: about three seconds of continuous scrolling on the last page
      if (S.fileWheelAt || S.fileP > 0) {
        const active = now - S.fileWheelAt < 190;
        S.fileP = clamp01(S.fileP + (active ? dt / FILE_SECONDS : -dt / 0.8));
        if (!active && S.fileP === 0) S.fileWheelAt = 0;
        fileHint.current?.style.setProperty('--p', S.fileP.toFixed(4));
        if (S.fileP >= 1) {
          S.fileP = 0;
          S.fileWheelAt = 0;
          api.current.fileIt();
        }
      }
      const isUnfolded = S.u >= 0.9995;
      if (isUnfolded !== S.unfolded) {
        S.unfolded = isUnfolded;
        setUnfolded(isUnfolded);
      }
      if (S.dirty) {
        if (S.u !== S.uT || S.drop > 0 || S.arrive > 0) S.movingUntil = now + 160;
        apply();
        S.dirty = false;
      }
      const moving = now < S.movingUntil;
      if (moving) motion.hold(60);
      if (moving !== S.moving) {
        S.moving = moving;
        rig.current?.classList.toggle('rig--moving', moving);
      }
    };
    gsap.ticker.add(tick);

    const onWheel = (e: WheelEvent) => {
      const L = live.current;
      if (L.archiveOpen) {
        if (!(e.target as Element).closest?.('[data-scroll]')) e.preventDefault();
        return;
      }
      if (L.card) return; // the reading card scrolls itself
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? S.vh : 1;
      if (L.zoomed) {
        // shift turns a plain mouse wheel sideways; trackpads send deltaX themselves
        const sideways = e.shiftKey && !e.deltaX;
        api.current.pan(-(sideways ? e.deltaY : e.deltaX) * unit, -(sideways ? 0 : e.deltaY) * unit);
        return;
      }
      if (!L.onDesk || S.busy || S.arrive > 0.05) return;
      const dy = e.deltaY * unit;
      if (!S.unfolded || (dy < 0 && L.pageIndex === 0 && reading.get() < 0.001)) {
        if (S.uT === 0 && dy > 0) play('rustle');
        gsap.killTweensOf(S, 'uT');
        S.uT = clamp01(S.uT + dy / WHEEL_SPAN);
        S.wheelAt = performance.now();
      } else if (L.pageIndex === PAGE_COUNT - 1 && dy > 0) {
        S.fileWheelAt = performance.now();
      }
    };

    const onKey = (e: KeyboardEvent) => {
      const L = live.current;
      const tag = (e.target as HTMLElement).tagName;
      if (L.card) {
        if (e.key === 'Escape') setCard(null);
        return; // the reading card has the keyboard
      }
      if (e.key === 'Escape') {
        if (L.zoomed) api.current.setZoom(false);
        else if (L.archiveOpen) api.current.toggleArchive(false);
        return;
      }
      if (L.archiveOpen || !L.onDesk || S.busy) return;
      if (L.zoomed) {
        const page = S.vh * 0.75;
        const step: Record<string, [number, number]> = { ArrowUp: [0, 120], ArrowDown: [0, -120], ArrowLeft: [120, 0], ArrowRight: [-120, 0], PageUp: [0, page], PageDown: [0, -page] };
        if (step[e.key]) {
          e.preventDefault();
          api.current.pan(...step[e.key]);
        }
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        if (S.unfolded) reader.current?.turn(1);
        else api.current.unfold();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        if (S.unfolded) reader.current?.turn(-1);
      } else if ((e.key === 'Enter' || e.key === ' ') && tag !== 'BUTTON' && tag !== 'A' && !S.unfolded) {
        e.preventDefault();
        api.current.unfold();
      }
    };

    const onResize = () => {
      S.vw = window.innerWidth;
      S.vh = window.innerHeight;
      if (live.current.archiveOpen) S.world = S.vh - 104;
      S.dirty = true;
      if (live.current.zoomed) {
        apply();
        api.current.clampPan();
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      gsap.ticker.remove(tick);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onIndex = useCallback((i: number) => setPageIndex(i), []);
  const onZoom = useCallback((x: number, y: number) => api.current.setZoom(!live.current.zoomed, x, y), []);
  const onPick = useCallback((date: string) => void pick(date), []); // eslint-disable-line react-hooks/exhaustive-deps
  const onCloseArchive = useCallback(() => api.current.toggleArchive(false), []);
  const onToggleArchive = useCallback(() => api.current.toggleArchive(!live.current.archiveOpen), []);
  const onTurn = useCallback((dir: 1 | -1) => reader.current?.turn(dir), []);
  const onFile = useCallback(() => api.current.fileIt(false), []);
  const onBack = useCallback(() => api.current.fileIt(true), []);
  const onShare = useCallback(() => void share(), []); // eslint-disable-line react-hooks/exhaustive-deps
  const onPan = useCallback((dx: number, dy: number) => api.current.pan(dx, dy, true), []);
  const onStory = useCallback((path: string) => {
    if (path.startsWith('jump:')) {
      const page = Number(path.slice(5)) - 1;
      void import('../lib/goto').then(({ goTo }) => goTo((d) => reader.current?.turn(d), () => live.current.pageIndex, page));
      return;
    }
    setCard(path);
  }, []);
  const onCloseCard = useCallback(() => setCard(null), []);

  const date = onDesk?.issue.date;
  const idle = !onDesk && !S.loading && revealed && !today;

  return (
    <div className={`desk${archiveOpen ? ' desk--archive' : ''}${zoomed ? ' desk--zoom' : ''}`}>
      <div className="world" ref={world}>
        <div className="surface">
          <div className="surface__wood" />
          <div className="surface__lamp" style={{ opacity: 0.35 + 0.65 * light.lamp }} />
          <Coffee empty={!onDesk} />
          {idle && !issueError && !bootError && <NextEdition hasIssues={entries.length > 0} onDue={onRefresh} />}
          {bootError && entries.length === 0 && revealed && (
            <Notice kicker="Stop press" title="The newsroom is out of reach" action="Try again" onAction={onRefresh}>
              The list of editions could not be fetched and nothing is cached on this device yet. Check the connection and try again.
            </Notice>
          )}
          {issueError && (
            <Notice kicker="Stop press" title="This edition would not load" action="Try again" onAction={() => today && void place(today.date, 'today', 'arrive')}>
              {offline ? 'You appear to be offline and this edition is not in the local cache yet.' : issueError}
            </Notice>
          )}
          <div className="surface__edge" />
        </div>

        <DrawerInside open={archiveOpen} entries={entries} persist={persist} onPick={onPick} onClose={onCloseArchive} />

        <div className="stage">
          <div className="rigshadow" ref={shadowWrap}>{onDesk && <div className="rig__shadow" ref={shadow} />}</div>
          <div className="rig" ref={rig}>
            {onDesk && (
              <>
                <div
                  className="rig__paper"
                  data-cursor={unfolded ? undefined : 'scroll'}
                  onClick={unfolded ? undefined : () => api.current.unfold()}
                  role={unfolded ? undefined : 'button'}
                  tabIndex={unfolded || archiveOpen ? -1 : 0}
                  aria-label={unfolded ? undefined : 'Folded newspaper. Scroll, or press Enter, to unfold it.'}
                >
                  <Fold key={`f${date}`} ref={fold} issue={onDesk.issue} index={foldIndex} hidden={unfolded} />
                  <Reader key={`r${date}`} ref={reader} issue={onDesk.issue} hidden={!unfolded} locked={busy || !!card} crisp={zoomed} onIndex={onIndex} onZoom={onZoom} onPan={onPan} onStory={onStory} />
                </div>
              </>
            )}
          </div>
        </div>

        <div className="veil" style={{ background: `rgba(${light.tint.map(Math.round).join(',')},${(light.tintAlpha * 0.42).toFixed(3)})`, '--dim': light.dim } as React.CSSProperties} />
        {archiveOpen && <button className="surface__return" onClick={onCloseArchive} data-cursor="click" aria-label="Back to the desk" />}
      </div>

      {card && onDesk && <ReadingCard issue={onDesk.issue} path={card} onClose={onCloseCard} />}
      <DrawerFront open={archiveOpen} count={filed.length} unread={unread} onToggle={onToggleArchive} />
      <Hud
        issue={onDesk?.issue ?? null}
        fromArchive={onDesk?.origin === 'archive'}
        unfolded={unfolded}
        pageIndex={pageIndex}
        zoomed={zoomed}
        card={!!card}
        busy={busy}
        archiveOpen={archiveOpen}
        offline={offline}
        persist={persist}
        toast={toast}
        fileHint={fileHint}
        onShare={onShare}
        onFile={onFile}
        onBack={onBack}
        onTurn={onTurn}
      />
    </div>
  );
}
