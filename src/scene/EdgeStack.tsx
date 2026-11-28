import type { CSSProperties } from 'react';

/**
 * The turned pages, seen edge-on at the left of the page: each sheet a rounded fold like the
 * folded edge of a newspaper, with its own highlight and shadow, rounded top and bottom corners
 * and a slightly uneven length; the bundle casts a soft shadow on the desk and grows by one sheet
 * per turned page. It sits flush against the page it belongs to (its right edge is the spine).
 */
const SHEET = 6; // page px of thickness per turned sheet

export function EdgeStack({ count, className = '', style }: { count: number; className?: string; style?: CSSProperties }) {
  if (count <= 0) return null;
  const n = Math.min(count, 7);
  return (
    <div className={`estack ${className}`} style={{ ...style, width: n * SHEET + 10 }} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => {
        // i = 0 is the newest sheet: on top, nearest the page
        const seed = (i * 37 + 11) % 7;
        return (
          <i
            key={i}
            style={{
              right: i * SHEET,
              top: 2 + (seed % 3) * 1.5,
              bottom: 2 + ((seed + 1) % 3) * 1.5,
              zIndex: n - i,
              '--lift': `${(seed % 2) * 0.6}px`,
            } as CSSProperties}
          />
        );
      })}
    </div>
  );
}
