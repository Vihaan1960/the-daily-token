/**
 * Design tokens: the one place colour, easing and timing are defined.
 * `applyTokens()` mirrors them to CSS custom properties so stylesheets and GSAP agree.
 */
export const color = {
  paper: '#ebe2cd',
  paperShade: '#d9cdb0',
  ink: '#1c1814',
  inkSoft: '#4a4138',
  accent: '#7b1e1e', // oxblood: the single accent, used sparingly
  accentBright: '#a8322b',
  brass: '#b9975b', // drawer hardware only (a material, not a UI colour)
  walnut: '#2a180e',
  walnutDeep: '#150c07',
  night: '#0b0806',
  cream: '#f3ead6',
} as const;

/** Motion language: four easings, five durations. Nothing else is allowed to move differently. */
export const ease = {
  /** Default settle: things arriving at rest. */
  out: 'power3.out',
  /** Paper and wood: heavy start, long soft landing. */
  paper: 'expo.out',
  /** Scene changes that both leave and arrive. */
  inOut: 'power3.inOut',
  /** Small physical overshoot for magnetic and tactile controls. */
  spring: 'back.out(1.6)',
} as const;

export const easeCss = {
  out: 'cubic-bezier(0.22, 0.8, 0.26, 1)',
  paper: 'cubic-bezier(0.16, 1, 0.3, 1)',
  inOut: 'cubic-bezier(0.65, 0, 0.35, 1)',
  spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
} as const;

/** Seconds. */
export const dur = {
  micro: 0.16,
  short: 0.32,
  medium: 0.6,
  long: 1.0,
  scene: 1.5,
} as const;

export const PAGE_W = 1100;
export const PAGE_H = 1700;

let reduced = false;
export const prefersReducedMotion = () => reduced;
/** Duration helper: collapses movement when the reader asks for reduced motion. */
export const d = (seconds: number) => (reduced ? Math.min(seconds, 0.12) : seconds);

export function applyTokens() {
  const root = document.documentElement.style;
  for (const [k, v] of Object.entries(color)) root.setProperty(`--c-${k}`, v);
  for (const [k, v] of Object.entries(easeCss)) root.setProperty(`--e-${k}`, v);
  for (const [k, v] of Object.entries(dur)) root.setProperty(`--d-${k}`, `${v}s`);
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  const sync = () => {
    reduced = mq.matches;
    document.documentElement.classList.toggle('reduced-motion', reduced);
  };
  sync();
  mq.addEventListener('change', sync);
}
