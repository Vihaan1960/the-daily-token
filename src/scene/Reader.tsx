import { forwardRef, memo, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { PAGE_COUNT, type Issue } from '../lib/types';
import { clamp01, motion, reading, whenStill } from '../lib/bus';
import { play } from '../lib/sound';
import { PAGE_W, prefersReducedMotion } from '../tokens';
import { Page } from '../paper/Page';
import { prepareRaster, rasterPage } from '../paper/raster';
import { CURL_BOX, CurlRenderer, TURN_SECONDS, turnPose } from './curl';
import { EdgeStack } from './EdgeStack';

/**
 * One turn is a single number P in 0..1 per leaf: the sheet lifts where it is held, swings over
 * the spine and, as it lands, rolls into a narrow bundle on top of the turned pages at the left
 * (turnPose in curl.ts). Going back plays the same motion in reverse. Coffee, dragging and
 * releasing all work on P, whatever draws it.
 */

/**
 * The reader: eight leaves stacked, one visible. A turning page is a bitmap of that page bent
 * on a WebGL mesh (see curl.ts): it lifts where it is held, swings over the spine and rolls onto
 * the bundle of turned pages at the left (EdgeStack). At rest the live DOM page is
 * shown, so text is sharp and links work. Without WebGL (or before a page's bitmap is ready,
 * or with reduced motion) the older flat peel is used.
 */
export interface ReaderHandle {
  turn(dir: 1 | -1): void;
  /** Drops whatever the pointer is doing (a second finger came down to pinch). */
  cancel(): void;
}

interface LeafEls {
  root: HTMLDivElement;
  clip: HTMLDivElement;
  page: HTMLDivElement;
  flap: HTMLDivElement;
  edge: HTMLDivElement;
  fold: HTMLDivElement;
  cast: HTMLDivElement;
}

const Leaf = memo(function Leaf({ issue, k, far, current, register }: { issue: Issue; k: number; far: boolean; current: boolean; register: (k: number, els: LeafEls | null) => void }) {
  const root = useRef<HTMLDivElement>(null);
  const clip = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const flap = useRef<HTMLDivElement>(null);
  const edge = useRef<HTMLDivElement>(null);
  const fold = useRef<HTMLDivElement>(null);
  const cast = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    register(k, { root: root.current!, clip: clip.current!, page: page.current!, flap: flap.current!, edge: edge.current!, fold: fold.current!, cast: cast.current! });
    return () => register(k, null);
  }, [k, register]);
  return (
    <div className={`leaf${far ? ' leaf--far' : ''}${current ? ' leaf--current' : ''}`} ref={root} style={{ zIndex: PAGE_COUNT - k }}>
      <div className="leaf__clip" ref={clip}>
        <div className="leaf__page" ref={page}>
          <Page issue={issue} index={k} />
        </div>
        <div className="leaf__edge" ref={edge} />
        <div className="leaf__flap" ref={flap} />
        <div className="leaf__fold" ref={fold} />
      </div>
      <div className="leaf__cast" ref={cast} />
    </div>
  );
});

interface ReaderProps {
  issue: Issue;
  hidden: boolean;
  locked: boolean;
  crisp: boolean;
  onIndex(index: number): void;
  onZoom(x: number, y: number): void;
  /** Zoomed in, dragging moves the sheet by this many screen pixels. */
  onPan(dx: number, dy: number): void;
  /** A plain click on a story: open it in the reading card. */
  onStory?(path: string): void;
  /** Page widths a drag covers to turn a sheet all the way (less on a small screen). */
  span?: number;
}

export const Reader = forwardRef<ReaderHandle, ReaderProps>(function Reader({ issue, hidden, locked, crisp, onIndex, onZoom, onPan, onStory, span = 1.5 }, ref) {
  const [index, setIndex] = useState(0);
  const [mounted, setMounted] = useState(1);
  const els = useRef(new Map<number, LeafEls>());
  const el = useRef<HTMLDivElement>(null);
  const s = useRef({
    index: 0,
    leaf: -1,
    p: 0,
    tween: null as gsap.core.Tween | null,
    drag: null as null | { id: number; x0: number; y0: number; panning: boolean; scale: number; base: number; leaf: number; active: boolean; v: number; t: number; moved: boolean; resume: number | null },
    swallowClick: false,
    grab: 0.62,
    /** where the running tween is headed: a press that does not move lets it carry on there */
    target: 0,
  });
  const [stack, setStackState] = useState(0);
  const stackRef = useRef(0);
  const setStack = (n: number) => {
    if (stackRef.current === n) return;
    stackRef.current = n;
    setStackState(n);
  };
  const props = useRef({ locked, onIndex, onZoom, onPan, onStory });
  props.current = { locked, onIndex, onZoom, onPan, onStory };
  const storyTimer = useRef(0);
  const lastTap = useRef({ t: 0, x: 0, y: 0 });
  const touching = useRef(false);
  const crispRef = useRef(crisp);
  crispRef.current = crisp;

  const register = useRef((k: number, e: LeafEls | null) => {
    if (e) els.current.set(k, e);
    else els.current.delete(k);
  }).current;

  /* -- WebGL sheet ------------------------------------------------------- */
  const curlEl = useRef<HTMLCanvasElement>(null);
  const gl = useRef<CurlRenderer | null | false>(null); // false: unavailable
  const bitmaps = useRef(new Map<number, HTMLCanvasElement>());
  const glLeaf = useRef(-1); // the leaf the canvas currently shows

  const renderer = () => {
    if (gl.current === null && curlEl.current) {
      try {
        gl.current = new CurlRenderer(curlEl.current);
      } catch {
        gl.current = false;
      }
    }
    return gl.current || null;
  };

  const usesGl = (k: number) => !prefersReducedMotion() && bitmaps.current.has(k) && !!renderer();

  /*
   * The live page and its bitmap trade places twice per turn. Text drawn inside an image comes
   * out a hair heavier than live text, so neither swap is a cut: the bitmap fades in over the
   * still-flat page as a turn begins, and fades out over the live page as it ends.
   */
  const FADE_IN = 120;
  const FADE_OUT = 150;
  const fadeTimer = useRef(0);
  const fadeInUntil = useRef(0);
  const fade = (c: HTMLCanvasElement, to: 0 | 1, ms: number) => {
    c.style.transition = 'none';
    if (to === 1) c.style.opacity = '0';
    void c.offsetWidth;
    c.style.transition = `opacity ${ms}ms linear`;
    c.style.opacity = String(to);
  };

  const hideCurl = () => {
    if (glLeaf.current < 0) return;
    glLeaf.current = -1;
    const c = curlEl.current;
    if (!c) return;
    clearTimeout(fadeTimer.current);
    fade(c, 0, FADE_OUT);
    fadeTimer.current = window.setTimeout(() => {
      if (glLeaf.current < 0) c.style.visibility = 'hidden';
    }, FADE_OUT + 20);
  };

  const drawGl = (k: number, P: number) => {
    const r = renderer()!;
    const e = els.current.get(k)!;
    if (glLeaf.current !== k) {
      // entering the sheet: size the buffer for the current on-screen scale
      const rect = el.current!.getBoundingClientRect();
      r.resize((rect.width / PAGE_W) * Math.min(2, window.devicePixelRatio || 1));
      glLeaf.current = k;
      clearTimeout(fadeTimer.current);
      const c = curlEl.current!;
      c.style.visibility = 'visible';
      fade(c, 1, prefersReducedMotion() ? 0 : FADE_IN);
      fadeInUntil.current = performance.now() + FADE_IN;
      e.clip.style.transform = e.page.style.transform = '';
      e.edge.style.opacity = e.fold.style.opacity = e.cast.style.opacity = '0';
    }
    // the live page stays under the fading-in bitmap, then gives way to it
    if (performance.now() >= fadeInUntil.current) e.root.style.visibility = 'hidden';
    else {
      const root = e.root;
      window.setTimeout(() => {
        if (glLeaf.current === k) root.style.visibility = 'hidden';
      }, fadeInUntil.current - performance.now() + 5);
    }
    r.clear();
    r.sheet(turnPose(P, s.current.grab, 'B'), bitmaps.current.get(k)!, null, { lift: 0.6 });
  };

  const setP = (k: number, p: number) => {
    if (p > 0.0005 && p < 0.9995 && usesGl(k)) {
      drawGl(k, p);
      return;
    }
    if (glLeaf.current === k) hideCurl();
    setPdom(k, p);
  };

  const setPdom = (k: number, p: number) => {
    const e = els.current.get(k);
    if (!e) return;
    const f = PAGE_W * (1 - p);
    const mid = p > 0.0005 && p < 0.9995;
    // A sheet lying flat carries no transforms and no peel parts: each would be a page-sized
    // layer, redrawn at every step of a zoom.
    const flat = p <= 0.0005;
    e.clip.style.transform = flat ? '' : `translate3d(${f - PAGE_W}px,0,0)`;
    e.page.style.transform = flat ? '' : `translate3d(${PAGE_W - f}px,0,0)`;
    e.flap.style.display = e.edge.style.display = e.fold.style.display = e.cast.style.display = mid ? '' : 'none';
    e.flap.style.transform = `translate3d(${f}px,0,0)`;
    e.edge.style.transform = `translate3d(${f - 110}px,0,0)`;
    e.cast.style.transform = `translate3d(${f}px,0,0)`;
    const k2 = mid ? (0.3 + 0.7 * Math.sin(Math.PI * p)).toFixed(3) : '0';
    e.edge.style.opacity = e.fold.style.opacity = e.cast.style.opacity = k2;
    e.root.style.visibility = p >= 0.9995 ? 'hidden' : 'visible';
  };

  const publish = (leaf: number, p: number, v = 0) => {
    // while a turned sheet is lifted back off the bundle, the bundle is one sheet thinner
    setStack(leaf < s.current.index ? leaf : s.current.index);
    s.current.leaf = leaf;
    s.current.p = p;
    setP(leaf, p);
    reading.set((leaf + p) / (PAGE_COUNT - 1), v);
  };

  const commit = (next: number) => {
    const st = s.current;
    st.leaf = -1;
    st.tween = null;
    if (next !== st.index) {
      st.index = next;
      setIndex(next);
      props.current.onIndex(next);
    }
    reading.set(next / (PAGE_COUNT - 1), 0);
    setStack(next);
  };


  /**
   * Plays the turn from `from` to `to`. A whole turn (click, arrow key) takes TURN_SECONDS with a
   * gentle start and finish. After a drag it carries on from the hand at the same unhurried pace,
   * a little quicker after a flick, and only slows at the end, so letting go never snaps.
   */
  const animate = (leaf: number, from: number, to: number, mode: 'whole' | 'release' = 'whole', velocity = 0) => {
    const st = s.current;
    st.tween?.kill();
    const o = { p: from };
    const dist = Math.abs(to - from);
    let duration = TURN_SECONDS * dist;
    if (mode === 'release') {
      const flick = Math.abs(velocity) > 0.2 && Math.sign(velocity) === Math.sign(to - from) ? dist / Math.abs(velocity) : Infinity;
      duration = gsap.utils.clamp(0.28, TURN_SECONDS, Math.min(TURN_SECONDS * dist * 0.85, flick * 1.6));
    }
    if (prefersReducedMotion()) duration = 0.01;
    const rate = (to - from) / duration;
    st.target = to;
    st.tween = gsap.to(o, {
      p: to,
      duration,
      ease: mode === 'whole' ? 'sine.inOut' : 'sine.out',
      onUpdate: () => publish(leaf, o.p, rate * (1 - (st.tween?.progress() ?? 1))),
      onComplete: () => {
        setP(leaf, to);
        commit(to === 1 ? leaf + 1 : leaf);
      },
    });
  };

  const turn = (dir: 1 | -1) => {
    const st = s.current;
    if (st.tween || st.drag?.active || props.current.locked || crispRef.current) return; // no turning while zoomed
    st.grab = 0.62;
    if (dir > 0 && st.index < PAGE_COUNT - 1) {
      play('turn');
      animate(st.index, 0, 1);
    } else if (dir < 0 && st.index > 0) {
      play('turn');
      animate(st.index - 1, 1, 0);
    }
  };
  const cancel = () => {
    clearTimeout(storyTimer.current);
    release(true);
  };
  useImperativeHandle(ref, () => ({ turn, cancel }));

  // Test hook (scripts/drive): pose the current leaf at P without animating, or put it back.
  useEffect(() => {
    const node = el.current as (HTMLDivElement & { __pose?: (P: number, back?: boolean, forceGl?: boolean) => boolean; __p?: () => { leaf: number; p: number; index: number; gl: boolean } }) | null;
    if (!node) return;
    node.__p = () => ({ leaf: s.current.leaf, p: s.current.p, index: s.current.index, gl: glLeaf.current >= 0 });
    node.__pose = (P, back = false, forceGl = false) => {
      const k = back ? s.current.index - 1 : s.current.index;
      if (k < 0) return false;
      // forceGl: draw the bitmap even at rest (P = 0 is perfectly flat), to compare it with the live page
      if (forceGl && usesGl(k)) drawGl(k, P);
      else setP(k, P);
      return usesGl(k);
    };
  });

  // Rest positions whenever the page changes: earlier leaves are turned (p = 1), the rest lie flat.
  useLayoutEffect(() => {
    for (const k of els.current.keys()) if (k !== s.current.leaf) setP(k, k < index ? 1 : 0);
  }, [index, mounted]);

  // Mount the remaining pages one at a time while idle, so no turn ever waits on layout.
  useEffect(() => {
    if (mounted >= PAGE_COUNT) return;
    let cancel = () => {};
    const step = () => {
      if (s.current.drag) cancel = whenStill(step, 250);
      else setMounted((m) => Math.min(PAGE_COUNT, m + 1));
    };
    cancel = whenStill(step, mounted < 2 ? 60 : 260);
    return () => cancel();
  }, [mounted]);

  useEffect(() => () => void s.current.tween?.kill(), []);

  // Bitmaps for the WebGL sheet, made one at a time while idle: nearest pages first.
  useEffect(() => {
    if (prefersReducedMotion() || !renderer()) return;
    let cancelled = false;
    let id = 0;
    const step = async () => {
      if (cancelled) return;
      const at = s.current.index;
      const order = [...Array(PAGE_COUNT).keys()].sort((a, b) => Math.abs(a - at) - Math.abs(b - at));
      const k = order.find((i) => !bitmaps.current.has(i) && els.current.has(i));
      if (k == null) return;
      if (s.current.drag || motion.busy()) {
        id = window.setTimeout(step, 300);
        return;
      }
      const page = els.current.get(k)!.page.querySelector<HTMLElement>('.page');
      if (page) {
        try {
          await prepareRaster();
          const rect = el.current!.getBoundingClientRect();
          // exactly the on-screen pixel scale: at rest one bitmap pixel lands on one screen pixel
          const scale = Math.min(2, Math.max(0.4, (rect.width / PAGE_W) * Math.min(2, window.devicePixelRatio || 1)));
          const bmp = await rasterPage(page, scale);
          if (cancelled) return;
          bitmaps.current.set(k, bmp);
          // upload now, while idle, so a turn never stalls on its first frame
          const r = renderer();
          if (r) {
            r.resize((rect.width / PAGE_W) * Math.min(2, window.devicePixelRatio || 1));
            r.texture(bmp);
          }
        } catch {
          gl.current = false; // rasterising is not possible here: keep the flat peel
          return;
        }
      }
      id = window.setTimeout(step, 120);
    };
    id = window.setTimeout(step, 700);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, issue]);

  // A new edition: drop the old bitmaps and their textures.
  useEffect(() => {
    const maps = bitmaps.current;
    return () => {
      const r = gl.current;
      for (const c of maps.values()) if (r) r.forget(c);
      maps.clear();
    };
  }, [issue]);

  /*
   * Dragging. pointerdown always calls preventDefault: otherwise a press on a source link or on
   * text starts Chromium's native drag (a ghost image of the text), which swallows every pointer
   * event until it ends and leaves the page and the ring cursor frozen. A plain click still
   * reaches links, because click is not cancelled by preventing pointerdown.
   * Moves are applied once per animation frame, however many pointer events arrive.
   */
  const frame = useRef(0);
  const pending = useRef<number | null>(null);

  const applyMove = () => {
    frame.current = 0;
    const st = s.current;
    const drag = st.drag;
    const x = pending.current;
    pending.current = null;
    if (!drag?.active || x == null) return;
    const dx = (x - drag.x0) / drag.scale;
    drag.moved = true;
    const p = clamp01(drag.base - dx / (PAGE_W * span));
    const now = performance.now();
    const dt = Math.max(1, now - drag.t) / 1000;
    drag.v = drag.v * 0.6 + ((p - st.p) / dt) * 0.4;
    drag.t = now;
    publish(drag.leaf, p, drag.v);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || props.current.locked) return;
    touching.current = e.pointerType === 'touch';
    e.preventDefault();
    window.getSelection()?.removeAllRanges();
    const st = s.current;
    st.swallowClick = false;
    const rect = el.current!.getBoundingClientRect();
    const drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, panning: false, scale: rect.width / PAGE_W, base: 0, leaf: -1, active: false, v: 0, t: performance.now(), moved: false, resume: null as number | null };
    if (!st.tween) st.grab = clamp01((e.clientY - rect.top) / rect.height);
    if (st.tween) {
      // caught mid-turn: the sheet stops in the hand, exactly where it is (same grab, same P)
      st.tween.kill();
      st.tween = null;
      drag.active = true;
      drag.leaf = st.leaf;
      drag.base = st.p;
      drag.resume = st.target;
    }
    st.drag = drag;
    if (drag.active) capture(e.pointerId);
  };

  // Capture only once a drag has begun: a captured pointer's click goes to the reader, not the link.
  const capture = (id: number) => {
    try {
      el.current!.setPointerCapture(id);
    } catch {
      /* pointer already gone */
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const st = s.current;
    const drag = st.drag;
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.active) {
      if (crispRef.current) {
        // zoomed: a drag moves the sheet under the glass, it never turns a page
        if (!drag.panning) {
          if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return;
          drag.panning = true;
          st.swallowClick = true;
          capture(e.pointerId);
        }
        props.current.onPan(e.clientX - drag.x0, e.clientY - drag.y0);
        drag.x0 = e.clientX;
        drag.y0 = e.clientY;
        return;
      }
      const dx = (e.clientX - drag.x0) / drag.scale;
      if (Math.abs(dx) < 6) return;
      if (dx < 0 && st.index < PAGE_COUNT - 1) {
        drag.leaf = st.index;
        drag.base = 0;
      } else if (dx > 0 && st.index > 0) {
        drag.leaf = st.index - 1;
        drag.base = 1;
      } else {
        st.drag = null;
        return;
      }
      drag.active = true;
      capture(e.pointerId);
      drag.x0 = e.clientX;
      drag.t = performance.now();
      st.swallowClick = true; // a drag that starts on a link must not open it
      play('rustle');
      return;
    }
    pending.current = e.clientX;
    if (!frame.current) frame.current = requestAnimationFrame(applyMove);
  };

  /** Lets go of a drag: flick speed decides, otherwise whichever side is nearer. */
  const release = (cancelled: boolean) => {
    const st = s.current;
    const drag = st.drag;
    if (!drag) return;
    if (frame.current) {
      cancelAnimationFrame(frame.current);
      applyMove();
    }
    st.drag = null;
    if (!drag.active || drag.leaf < 0) return;
    const stale = cancelled || performance.now() - drag.t > 120;
    const v = stale ? 0 : drag.v;
    // held without moving during a turn: let it go on to where it was going
    const to = !drag.moved && drag.resume != null ? drag.resume : v > 1 ? 1 : v < -1 ? 0 : st.p > 0.5 ? 1 : 0;
    if (to === 1 && drag.moved && !cancelled) play('turn');
    animate(drag.leaf, st.p, to, 'release', v);
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const st = s.current;
    const drag = st.drag;
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.active) {
      st.drag = null;
      if (drag.panning) return;
      if ((e.target as Element).closest('a')) return; // the click opens the link
      // two taps in quick succession zoom (touch screens do not send a reliable double-click)
      if (e.pointerType === 'touch') {
        const last = lastTap.current;
        const now = performance.now();
        if (now - last.t < 300 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 30) {
          lastTap.current = { t: 0, x: 0, y: 0 };
          clearTimeout(storyTimer.current);
          props.current.onZoom(e.clientX, e.clientY);
          return;
        }
        lastTap.current = { t: now, x: e.clientX, y: e.clientY };
      }
      // A plain click: the outer eighth of the page turns it; a story opens in the reading card,
      // after a beat, so that a double-click can still zoom instead.
      const rect = el.current!.getBoundingClientRect();
      const rel = (e.clientX - rect.left) / rect.width;
      // (zoomed in, the page edges are not turn zones: any click on a story reads it)
      // (nor on a touch screen, where a swipe turns and every tap reads)
      const edges = !crispRef.current && e.pointerType !== 'touch';
      if (rel > 0.875 && edges) turn(1);
      else if (rel < 0.125 && edges) turn(-1);
      else {
        const story = (e.target as Element).closest<HTMLElement>('.leaf [data-story]')?.dataset.story;
        clearTimeout(storyTimer.current);
        if (story && props.current.onStory) storyTimer.current = window.setTimeout(() => props.current.onStory?.(story), 240);
      }
      return;
    }
    release(false);
  };

  // Cancelled pointers and lost capture (alt-tab, a system dialog) always settle the page.
  const onPointerCancel = (e: React.PointerEvent) => {
    if (s.current.drag?.id === e.pointerId) release(true);
  };

  useEffect(() => {
    const settle = () => release(true);
    window.addEventListener('blur', settle);
    return () => {
      window.removeEventListener('blur', settle);
      cancelAnimationFrame(frame.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  // Pages within reach stay painted (under the current one), so a turn never waits on paint. The
  // reach moves on a beat after a turn lands, so painting the new page never snags the landing.
  const [reach, setReach] = useState(0);
  useEffect(() => whenStill(() => setReach(index), 350), [index]);
  const lo = Math.max(0, reach - 1);
  const hi = Math.min(PAGE_COUNT - 1, reach + 2);
  return (
    <div
      className={`reader${hidden ? ' reader--hidden' : ''}${crisp ? ' reader--crisp' : ''}`}
      ref={el}
      data-cursor={crisp ? 'zoom' : 'drag'}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      // (a touch is first captured by the text under the finger; losing that is not a cancel)
      onLostPointerCapture={(e) => e.target === e.currentTarget && onPointerCancel(e)}
      onDragStart={(e) => e.preventDefault()}
      onClickCapture={(e) => {
        if (s.current.swallowClick) {
          s.current.swallowClick = false;
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onDoubleClick={(e) => {
        if (touching.current) return; // handled as two taps
        clearTimeout(storyTimer.current);
        if (!(e.target as Element).closest('a')) props.current.onZoom(e.clientX, e.clientY);
      }}
    >
      <EdgeStack count={stack} className="reader__stack" style={{ right: 'calc(100% - 2px)' }} />
      {Array.from({ length: Math.max(mounted, Math.min(PAGE_COUNT, index + 2)) }, (_, k) => (
        <Leaf key={k} issue={issue} k={k} far={k < lo || k > hi} current={k === index} register={register} />
      ))}
      <canvas
        ref={curlEl}
        className="reader__curl"
        aria-hidden="true"
        style={{ left: CURL_BOX.left, top: CURL_BOX.top, width: CURL_BOX.right - CURL_BOX.left, height: CURL_BOX.bottom - CURL_BOX.top }}
      />
      {!crisp && index > 0 && <div className="reader__zone reader__zone--prev" data-cursor="prev" />}
      {!crisp && index < PAGE_COUNT - 1 && <div className="reader__zone reader__zone--next" data-cursor="next" />}
    </div>
  );
});
