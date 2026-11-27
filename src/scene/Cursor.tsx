import { useEffect, useRef } from 'react';
import gsap from 'gsap';

/**
 * Custom cursor: a dot that tracks the pointer exactly and a ring that trails it.
 * The ring changes shape over what it is on: wide over draggable paper, tall over scrollable
 * things, filled over controls, arrowed at the page edges. Shapes cross-fade (opacity and
 * transform only). Fine pointers only; touch devices keep their own.
 */
export function Cursor() {
  const root = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const el = root.current!;
    document.documentElement.classList.add('has-cursor');
    const pos = { x: -100, y: -100, rx: -100, ry: -100, seen: false };
    const tick = () => {
      const k = 1 - Math.exp(-(gsap.ticker.deltaRatio(60) / 60) * 16);
      pos.rx += (pos.x - pos.rx) * k;
      pos.ry += (pos.y - pos.ry) * k;
      if (dot.current) dot.current.style.transform = `translate3d(${pos.x}px,${pos.y}px,0)`;
      if (ring.current) ring.current.style.transform = `translate3d(${pos.rx.toFixed(2)}px,${pos.ry.toFixed(2)}px,0)`;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pos.x = e.clientX;
      pos.y = e.clientY;
      if (!pos.seen) {
        pos.seen = true;
        pos.rx = pos.x;
        pos.ry = pos.y;
        el.classList.add('is-on');
      }
      const t = e.target as Element | null;
      const marked = t?.closest?.('[data-cursor]') as HTMLElement | null;
      const kind = t?.closest?.('a, button:not(:disabled)') ? (marked?.dataset.cursor === 'prev' || marked?.dataset.cursor === 'next' ? marked.dataset.cursor : 'click') : (marked?.dataset.cursor ?? '');
      if (el.dataset.kind !== kind) el.dataset.kind = kind;
    };
    const down = () => el.classList.add('is-down');
    const up = () => el.classList.remove('is-down');
    const leave = () => el.classList.remove('is-on');
    const enter = () => pos.seen && el.classList.add('is-on');
    gsap.ticker.add(tick);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    // Never leave the ring stuck "pressed": a cancelled pointer, a native drag or losing focus all release it.
    const release = ['pointercancel', 'dragend', 'blur'] as const;
    release.forEach((n) => window.addEventListener(n, up));
    const noDrag = (e: DragEvent) => e.preventDefault();
    window.addEventListener('dragstart', noDrag);
    document.documentElement.addEventListener('mouseleave', leave);
    document.documentElement.addEventListener('mouseenter', enter);
    return () => {
      gsap.ticker.remove(tick);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      release.forEach((n) => window.removeEventListener(n, up));
      window.removeEventListener('dragstart', noDrag);
      document.documentElement.removeEventListener('mouseleave', leave);
      document.documentElement.removeEventListener('mouseenter', enter);
      document.documentElement.classList.remove('has-cursor');
    };
  }, []);

  return (
    <div className="cursor" ref={root} aria-hidden="true">
      <div className="cursor__ring" ref={ring}>
        <i className="cursor__shape cursor__shape--round" />
        <i className="cursor__shape cursor__shape--wide" />
        <i className="cursor__shape cursor__shape--tall" />
        <i className="cursor__shape cursor__shape--arrow" />
      </div>
      <div className="cursor__dot" ref={dot}>
        <i />
      </div>
    </div>
  );
}
