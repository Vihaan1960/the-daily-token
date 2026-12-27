const IST_OFFSET = 5.5 * 3600_000;
const DAY = 86400_000;

const utcDate = (date: string) => new Date(`${date}T00:00:00Z`);

export const longDate = (date: string) =>
  utcDate(date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

export const shortDate = (date: string) => utcDate(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

export const tabDate = (date: string) => {
  const d = utcDate(date);
  return {
    day: d.toLocaleDateString('en-US', { day: '2-digit', timeZone: 'UTC' }),
    month: d.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }),
    weekday: d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
    year: d.getUTCFullYear(),
  };
};

/** Calendar date in IST for an instant. */
export const istDate = (now = Date.now()) => new Date(now + IST_OFFSET).toISOString().slice(0, 10);

/** The next 05:00 IST strictly after `now`, as a UTC timestamp. */
export function nextEditionAt(now = Date.now()): number {
  const shifted = new Date(now + IST_OFFSET);
  const istMidnight = Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) - IST_OFFSET;
  let t = istMidnight + 5 * 3600_000;
  if (t <= now) t += DAY;
  return t;
}

export function countdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

export const istClock = (now = Date.now()) =>
  new Date(now).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true });

/**
 * Lighting for the viewer's local hour. Returns a tint colour laid over the desk and
 * how strong the lamp reads against it. Keyframes are interpolated so it never jumps.
 */
export interface Light {
  tint: [number, number, number];
  tintAlpha: number;
  lamp: number;
  dim: number;
}
const KEYS: [number, Light][] = [
  [0, { tint: [18, 28, 70], tintAlpha: 0.34, lamp: 1, dim: 0.3 }],
  [4.5, { tint: [28, 52, 120], tintAlpha: 0.36, lamp: 0.95, dim: 0.24 }],
  [6.5, { tint: [120, 110, 160], tintAlpha: 0.2, lamp: 0.8, dim: 0.12 }],
  [8.5, { tint: [255, 196, 120], tintAlpha: 0.16, lamp: 0.6, dim: 0.02 }],
  [12, { tint: [255, 244, 224], tintAlpha: 0.08, lamp: 0.42, dim: 0 }],
  [16.5, { tint: [255, 180, 96], tintAlpha: 0.16, lamp: 0.6, dim: 0.04 }],
  [19, { tint: [120, 70, 90], tintAlpha: 0.22, lamp: 0.85, dim: 0.16 }],
  [21.5, { tint: [22, 30, 76], tintAlpha: 0.32, lamp: 1, dim: 0.28 }],
  [24, { tint: [18, 28, 70], tintAlpha: 0.34, lamp: 1, dim: 0.3 }],
];

export function lightAt(date = new Date()): Light {
  const h = date.getHours() + date.getMinutes() / 60;
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++;
  const [h0, a] = KEYS[i];
  const [h1, b] = KEYS[i + 1];
  const t = Math.min(1, Math.max(0, (h - h0) / (h1 - h0)));
  const mix = (x: number, y: number) => x + (y - x) * t;
  return {
    tint: [mix(a.tint[0], b.tint[0]), mix(a.tint[1], b.tint[1]), mix(a.tint[2], b.tint[2])],
    tintAlpha: mix(a.tintAlpha, b.tintAlpha),
    lamp: mix(a.lamp, b.lamp),
    dim: mix(a.dim, b.dim),
  };
}
