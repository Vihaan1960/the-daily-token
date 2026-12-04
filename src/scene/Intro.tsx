import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ease, prefersReducedMotion } from '../tokens';
import { EdgeStack } from './EdgeStack';

/**
 * About three seconds: the nameplate inks in on black, a rule draws, then the camera pulls
 * back and the black lifts to reveal the desk. Fonts, textures and the first edition load
 * behind it. Once the nameplate is drawn and still (`onHold`), the paper is set behind the
 * curtain, where a busy moment cannot be seen; the pull-back starts when it is ready.
 * Any click or key skips.
 */
export function Intro({ ready, onHold, onDone }: { ready: boolean; onHold(): void; onDone(): void }) {
  const root = useRef<HTMLDivElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const state = useRef({ ready, skip: false, held: false, finished: false });
  const [waiting, setWaiting] = useState(false);
  const [warm, setWarm] = useState(false);
  state.current.ready = ready;

  useLayoutEffect(() => {
    const el = root.current!;
    const st = state.current;
    const finish = () => {
      if (st.finished) return;
      st.finished = true;
      const desk = document.querySelector('.desk');
      if (desk) {
        gsap.killTweensOf(desk);
        gsap.set(desk, { clearProps: 'transform' });
      }
      onDone();
    };
    if (prefersReducedMotion()) {
      const t = gsap.timeline();
      t.to(el, { opacity: 0, duration: 0.3, delay: 0.4, onStart: () => void (st.held = true) });
      t.add(finish);
      t.pause();
      tl.current = t;
      gsap.delayedCall(0.2, () => {
        onHold();
        if (st.ready) t.play();
      });
      st.held = true;
      return () => void t.kill();
    }
    const letters = el.querySelectorAll('.intro__name span');
    const t = gsap.timeline();
    t.fromTo(letters, { opacity: 0, y: 18, scale: 1.08 }, { opacity: 1, y: 0, scale: 1, duration: 0.55, stagger: 0.05, ease: ease.out }, 0.2);
    t.fromTo(el.querySelectorAll('.intro__rule'), { scaleX: 0 }, { scaleX: 1, duration: 0.8, ease: ease.inOut, stagger: 0.08 }, 0.7);
    t.fromTo(el.querySelector('.intro__tag'), { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.6, ease: ease.out }, 1.05);
    t.addLabel('hold', 1.75);
    t.add(() => {
      setWarm(true);
      onHold();
      if (!st.ready && !st.finished) {
        st.held = true;
        setWaiting(true);
        t.pause();
      }
    }, 'hold');
    t.addLabel('out', 1.8);
    t.to(el.querySelector('.intro__inner'), { scale: 0.5, yPercent: -18, opacity: 0, duration: 1.0, ease: ease.inOut }, 'out');
    t.to(el, { opacity: 0, duration: 1.0, ease: ease.inOut }, 'out+=0.15');
    // The desk mounts once textures are ready, so look it up when the pull-back starts.
    t.add(() => {
      const desk = document.querySelector('.desk');
      if (desk) gsap.fromTo(desk, { scale: 1.2 }, { scale: 1, duration: 1.5, ease: ease.paper });
    }, 'out');
    t.add(finish, 'out+=1.15');
    tl.current = t;
    // start inking once the nameplate's type is in and the window has painted: nothing to stutter
    t.pause();
    let alive = true;
    const painted = new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    void Promise.all([painted, document.fonts.load('1em "Manufacturing Consent"').catch(() => [])]).then(() => {
      if (alive && !st.skip) t.play();
    });
    return () => {
      alive = false;
      t.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Released by readiness, or by a skip.
  useEffect(() => {
    const st = state.current;
    const t = tl.current;
    if (!t || !ready) return;
    if (st.skip) t.progress(1);
    else if (st.held) t.play();
  }, [ready]);

  useEffect(() => {
    const skip = () => {
      const st = state.current;
      st.skip = true;
      onHold();
      if (st.ready) tl.current?.progress(1);
    };
    window.addEventListener('pointerdown', skip);
    window.addEventListener('keydown', skip);
    return () => {
      window.removeEventListener('pointerdown', skip);
      window.removeEventListener('keydown', skip);
    };
  }, []);

  return (
    <div className="intro" ref={root} role="presentation">
      {/* drawn once, unseen, while the nameplate holds still: the graphics card sets up these
          effects now, not as the first page turns */}
      {warm && (
        <div className="intro__warm" aria-hidden="true">
          <EdgeStack count={7} />
        </div>
      )}
      <div className="intro__inner">
        <div className="intro__rule" />
        <div className="intro__name" aria-label="The Daily Token">
          {'The Daily Token'.split('').map((c, i) => (
            <span key={i} aria-hidden="true">
              {c === ' ' ? ' ' : c}
            </span>
          ))}
        </div>
        <div className="intro__rule intro__rule--thin" />
        <div className="intro__tag">All the Tokens Fit to Print</div>
      </div>
      <div className={`intro__wait${waiting && !ready ? ' is-on' : ''}`}>Setting type…</div>
      <div className="intro__skip">Click to skip</div>
    </div>
  );
}
