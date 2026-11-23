import { memo, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { clamp01, reading } from '../lib/bus';
import { play } from '../lib/sound';
import { dur, ease, prefersReducedMotion } from '../tokens';

/**
 * The cup, seen from above. It is the progress bar:
 *   level = 0.9 × (1 − readProgress)
 * As the level drops the liquid's surface shrinks down the tapered wall, the wall falls into
 * shadow, tide marks appear, and the steam thins. Empty, it leaves a ring on the saucer.
 * Only transforms and opacity are animated.
 */
const FULL = 0.9;

export const Coffee = memo(function Coffee({ empty }: { empty: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const cup = useRef<SVGGElement>(null);
  const liquid = useRef<SVGGElement>(null);
  const glint = useRef<SVGGElement>(null);
  const depth = useRef<SVGCircleElement>(null);
  const mark1 = useRef<SVGCircleElement>(null);
  const mark2 = useRef<SVGCircleElement>(null);
  const steam = useRef<SVGGElement>(null);
  const ring = useRef<SVGGElement>(null);
  const state = useRef({ level: empty ? 0 : FULL, target: empty ? 0 : FULL, slosh: 0, sloshV: 0, running: false });

  useEffect(() => {
    const st = state.current;
    const draw = () => {
      const t = clamp01(st.level / FULL);
      const scale = 0.6 + 0.4 * Math.pow(t, 0.85);
      if (liquid.current) {
        liquid.current.style.transform = `scale(${scale.toFixed(4)})`;
        liquid.current.style.opacity = clamp01(st.level / 0.06).toFixed(3);
      }
      if (glint.current) glint.current.style.transform = `translate(${(st.slosh * 9).toFixed(2)}px, ${(-Math.abs(st.slosh) * 3).toFixed(2)}px) rotate(${(st.slosh * 5).toFixed(2)}deg)`;
      if (depth.current) depth.current.style.opacity = (0.12 + 0.62 * (1 - t)).toFixed(3);
      if (mark1.current) mark1.current.style.opacity = clamp01((0.66 - t) * 6).toFixed(3);
      if (mark2.current) mark2.current.style.opacity = clamp01((0.36 - t) * 6).toFixed(3);
      if (steam.current) {
        steam.current.style.opacity = (Math.pow(t, 1.25) * 0.95).toFixed(3);
        steam.current.dataset.density = t > 0.72 ? '4' : t > 0.5 ? '3' : t > 0.28 ? '2' : t > 0.08 ? '1' : '0';
      }
      if (ring.current) ring.current.style.opacity = st.level < 0.004 ? '1' : '0';
    };
    const tick = () => {
      const dt = gsap.ticker.deltaRatio(60) / 60;
      st.level += (st.target - st.level) * (1 - Math.exp(-dt * 7));
      // the surface is a damped spring kicked by how fast the page is moving
      st.sloshV += (-st.slosh * 60 - st.sloshV * 7) * dt;
      st.slosh += st.sloshV * dt;
      draw();
      if (Math.abs(st.target - st.level) < 0.0005 && Math.abs(st.slosh) < 0.002 && Math.abs(st.sloshV) < 0.01) {
        st.level = st.target;
        st.slosh = 0;
        draw();
        st.running = false;
        gsap.ticker.remove(tick);
      }
    };
    const wake = () => {
      if (!st.running) {
        st.running = true;
        gsap.ticker.add(tick);
      }
    };
    const set = (progress: number, velocity: number) => {
      st.target = empty ? 0 : FULL * (1 - progress);
      if (velocity && !prefersReducedMotion()) st.sloshV += gsap.utils.clamp(-3, 3, velocity) * 0.35;
      wake();
    };
    set(reading.get(), 0);
    const off = reading.subscribe(set);
    draw();
    return () => {
      off();
      gsap.ticker.remove(tick);
      st.running = false;
    };
  }, [empty]);

  const nudge = () => {
    play('clink');
    if (prefersReducedMotion() || !cup.current) return;
    state.current.sloshV += 2.2;
    gsap.fromTo(cup.current, { rotation: 0 }, { rotation: 7, duration: dur.micro, ease: ease.out, yoyo: true, repeat: 1, svgOrigin: '150 165' });
    gsap.fromTo(root.current, { y: 0 }, { y: -5, duration: dur.micro, ease: ease.out, yoyo: true, repeat: 1 });
    reading.set(reading.get(), 2);
  };

  return (
    <div className="coffee" ref={root}>
      <button className="coffee__hit" onClick={nudge} data-cursor="click" aria-label={empty ? 'Coffee cup, empty' : 'Coffee cup. The level falls as you read.'} />
      <svg viewBox="0 0 320 340" aria-hidden="true">
        <defs>
          <radialGradient id="cf-saucer" cx="36%" cy="30%" r="80%">
            <stop offset="0" stopColor="#fdf9ee" />
            <stop offset="0.55" stopColor="#ece3d0" />
            <stop offset="1" stopColor="#bfb198" />
          </radialGradient>
          <radialGradient id="cf-well" cx="50%" cy="50%" r="50%">
            <stop offset="0.6" stopColor="#8b7a5c" stopOpacity="0.32" />
            <stop offset="0.82" stopColor="#8b7a5c" stopOpacity="0.1" />
            <stop offset="1" stopColor="#8b7a5c" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="cf-wall" cx="42%" cy="38%" r="62%">
            <stop offset="0" stopColor="#a2937a" />
            <stop offset="0.62" stopColor="#d6cab3" />
            <stop offset="1" stopColor="#f6efdf" />
          </radialGradient>
          <radialGradient id="cf-liquid" cx="38%" cy="34%" r="75%">
            <stop offset="0" stopColor="#5a3319" />
            <stop offset="0.45" stopColor="#2a140a" />
            <stop offset="1" stopColor="#0f0603" />
          </radialGradient>
          <linearGradient id="cf-handle" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fbf6ea" />
            <stop offset="1" stopColor="#c9bca3" />
          </linearGradient>
          <filter id="cf-blur" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="9" />
          </filter>
          <filter id="cf-soft" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
          <filter id="cf-steam" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="6" />
          </filter>
        </defs>

        <ellipse cx="170" cy="192" rx="122" ry="118" fill="#000" opacity="0.55" filter="url(#cf-blur)" />
        <circle cx="150" cy="165" r="118" fill="url(#cf-saucer)" />
        <circle cx="150" cy="165" r="117" fill="none" stroke="#fffdf6" strokeOpacity="0.7" strokeWidth="1.6" />
        <circle cx="150" cy="165" r="108" fill="none" stroke="#7d6c4f" strokeOpacity="0.16" strokeWidth="1" />
        <circle cx="150" cy="165" r="100" fill="url(#cf-well)" />

        {/* the ring the cup leaves behind */}
        <g ref={ring} className="coffee__ring" filter="url(#stain)">
          <circle cx="136" cy="178" r="76" fill="none" stroke="#5b3413" strokeOpacity="0.5" strokeWidth="2.6" />
          <circle cx="136" cy="178" r="73" fill="none" stroke="#5b3413" strokeOpacity="0.16" strokeWidth="5" />
          <circle cx="58" cy="214" r="3.2" fill="#5b3413" fillOpacity="0.4" />
        </g>

        <g ref={cup}>
          <circle cx="158" cy="175" r="80" fill="#2b1c0c" opacity="0.42" filter="url(#cf-soft)" />
          <g transform="rotate(32 150 165)">
            <rect x="218" y="151" width="66" height="28" rx="14" fill="url(#cf-handle)" stroke="#a89a80" strokeWidth="1" />
            <rect x="232" y="159" width="40" height="12" rx="6" fill="#8d7d62" opacity="0.5" />
          </g>
          <circle cx="150" cy="165" r="79" fill="#f7f1e3" />
          <circle cx="150" cy="165" r="79" fill="none" stroke="#9c8d72" strokeOpacity="0.5" strokeWidth="1" />
          <circle cx="150" cy="165" r="70" fill="url(#cf-wall)" />
          <circle cx="150" cy="165" r="42" fill="#e6dbc4" />
          <circle cx="150" cy="165" r="42" fill="none" stroke="#6b4a26" strokeOpacity="0.28" strokeWidth="2" />
          <path d="M132 176 q18 14 38 -2 q-8 20 -26 16 q-10 -3 -12 -14z" fill="#4a2a10" opacity="0.5" />
          <circle ref={mark1} cx="150" cy="165" r="61" fill="none" stroke="#6b4420" strokeOpacity="0.4" strokeWidth="1.4" strokeDasharray="60 7 110 4" />
          <circle ref={mark2} cx="150" cy="165" r="52" fill="none" stroke="#6b4420" strokeOpacity="0.34" strokeWidth="1.2" strokeDasharray="40 5 90 9" />
          <g ref={liquid} className="coffee__liquid">
            <circle cx="150" cy="165" r="67.5" fill="url(#cf-liquid)" />
            <circle cx="150" cy="165" r="67" fill="none" stroke="#7a4a22" strokeOpacity="0.55" strokeWidth="1.4" />
            <g ref={glint} className="coffee__glint">
              <path d="M104 150 q10 -34 46 -42 q-28 14 -34 46z" fill="#fff" opacity="0.2" />
              <ellipse cx="176" cy="196" rx="15" ry="5" fill="#fff" opacity="0.07" transform="rotate(-30 176 196)" />
              <circle cx="186" cy="142" r="2.2" fill="#c89b6a" opacity="0.5" />
              <circle cx="191" cy="147" r="1.3" fill="#c89b6a" opacity="0.45" />
            </g>
          </g>
          <circle ref={depth} cx="150" cy="165" r="63" fill="none" stroke="#1d1206" strokeWidth="15" filter="url(#cf-soft)" />
          <circle cx="150" cy="165" r="74.5" fill="none" stroke="#fffaf0" strokeWidth="9" />
          <path d="M92 132 a74.5 74.5 0 0 1 86 -37" fill="none" stroke="#fff" strokeOpacity="0.8" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="150" cy="165" r="70" fill="none" stroke="#8c7c60" strokeOpacity="0.35" strokeWidth="1" />
        </g>

        <g ref={steam} className="coffee__steam" filter="url(#cf-steam)">
          <path className="wisp wisp--1" d="M132 150 q-16 -26 4 -48 q18 -22 -2 -48" />
          <path className="wisp wisp--2" d="M162 156 q18 -24 -2 -46 q-18 -24 4 -50" />
          <path className="wisp wisp--3" d="M148 142 q-10 -30 8 -52 q14 -20 -4 -44" />
          <path className="wisp wisp--4" d="M172 140 q14 -22 -4 -42 q-12 -18 6 -40" />
        </g>
      </svg>
    </div>
  );
});
