/**
 * Reading progress, 0..1, published every frame of a page turn:
 *   readProgress = (pageIndex + flipProgress) / (pages - 1)
 * The coffee cup listens to this directly (no React re-render per frame).
 */
type Listener = (value: number, velocity: number) => void;

let value = 0;
const listeners = new Set<Listener>();

export const reading = {
  get: () => value,
  set(v: number, velocity = 0) {
    value = Math.min(1, Math.max(0, v));
    listeners.forEach((l) => l(value, velocity));
  },
  subscribe(l: Listener) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
};

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Progress of x through [a, b], clamped. */
export const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
