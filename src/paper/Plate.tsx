import { memo, useId, type ReactNode } from 'react';

/**
 * Engraved "plates": the paper carries no photographs, so pictures are procedural line art
 * with a halftone screen, drawn in ink. Each plate is seeded by its story so an issue always
 * prints the same way.
 */
export type Motif = 'ridgeline' | 'network' | 'orbits' | 'tokens' | 'chart' | 'threads';

function rng(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Draw = (r: () => number, W: number, H: number, fill: { hatch: string; dots: string }) => ReactNode;
const f = (n: number) => n.toFixed(1);

const ridgeline: Draw = (r, W, H, fill) => {
  const n = 26;
  const bumps = Array.from({ length: 3 }, () => ({ c: W * (0.2 + 0.6 * r()), s: W * (0.07 + 0.09 * r()), a: H * (0.16 + 0.2 * r()) }));
  const lines: ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const y0 = H * 0.3 + (i * H * 0.68) / n;
    const p1 = r() * 6.3;
    const p2 = r() * 6.3;
    const env = 0.35 + 0.65 * Math.sin((Math.PI * (i + 1)) / (n + 1));
    let dPath = '';
    for (let x = -10; x <= W + 10; x += 9) {
      let amp = 0;
      for (const b of bumps) amp += b.a * Math.exp(-((x - b.c + (i - n / 2) * 5) ** 2) / (2 * b.s * b.s));
      const wob = 0.5 + 0.3 * Math.sin(x * 0.013 + p1) + 0.2 * Math.sin(x * 0.041 + p2);
      const y = y0 - amp * wob * env - 2.5 * Math.sin(x * 0.06 + i);
      dPath += `${x === -10 ? 'M' : 'L'}${f(x)} ${f(y)}`;
    }
    lines.push(<path key={i} d={`${dPath}L${W + 10} ${H + 10}L-10 ${H + 10}Z`} fill="#fff" stroke="currentColor" strokeWidth={1.5} />);
  }
  return (
    <>
      <circle cx={W * (0.25 + 0.5 * r())} cy={H * 0.2} r={H * 0.13} fill={fill.dots} />
      {lines}
    </>
  );
};

const network: Draw = (r, W, H, fill) => {
  const layers = [3, 5, 6, 5, 3];
  const pts = layers.map((count, i) =>
    Array.from({ length: count }, (_, j) => ({ x: W * (0.12 + 0.19 * i), y: H / 2 + (j - (count - 1) / 2) * H * 0.135 })),
  );
  const edges: ReactNode[] = [];
  const nodes: ReactNode[] = [];
  for (let i = 0; i < pts.length - 1; i++)
    for (const a of pts[i])
      for (const b of pts[i + 1]) {
        const w = r() ** 3;
        edges.push(<line key={edges.length} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="currentColor" strokeWidth={0.4 + 2.6 * w} opacity={0.3 + 0.7 * w} />);
      }
  pts.flat().forEach((p, k) => {
    const on = r() > 0.62;
    nodes.push(<circle key={k} cx={p.x} cy={p.y} r={H * 0.026} fill={on ? 'currentColor' : '#fff'} stroke="currentColor" strokeWidth={2} />);
  });
  return (
    <>
      <rect width={W} height={H} fill={fill.hatch} opacity={0.14} />
      {edges}
      {nodes}
    </>
  );
};

const orbits: Draw = (r, W, H, fill) => {
  const cx = W / 2;
  const cy = H / 2;
  const out: ReactNode[] = [];
  const base = Math.min(W, H);
  for (let i = 0; i < 10; i++) {
    const rx = base * (0.12 + 0.075 * i);
    const ry = rx * (0.3 + 0.55 * r());
    const rot = r() * 180;
    out.push(<ellipse key={`e${i}`} cx={cx} cy={cy} rx={rx} ry={ry} transform={`rotate(${f(rot)} ${cx} ${cy})`} fill="none" stroke="currentColor" strokeWidth={0.8 + r() * 0.9} />);
    const dots = 1 + Math.floor(r() * 3);
    for (let k = 0; k < dots; k++) {
      const t = r() * Math.PI * 2;
      const a = (rot * Math.PI) / 180;
      const x = cx + rx * Math.cos(t) * Math.cos(a) - ry * Math.sin(t) * Math.sin(a);
      const y = cy + rx * Math.cos(t) * Math.sin(a) + ry * Math.sin(t) * Math.cos(a);
      out.push(<circle key={`d${i}-${k}`} cx={x} cy={y} r={3 + r() * 7} fill={r() > 0.4 ? 'currentColor' : '#fff'} stroke="currentColor" strokeWidth={1.5} />);
    }
  }
  return (
    <>
      {out}
      <circle cx={cx} cy={cy} r={base * 0.1} fill="#fff" />
      <circle cx={cx} cy={cy} r={base * 0.1} fill={fill.dots} stroke="currentColor" strokeWidth={1.5} />
    </>
  );
};

const tokens: Draw = (r, W, H, fill) => {
  const rows = 7;
  const th = H * 0.075;
  const breakRow = 3 + Math.floor(r() * 2);
  const breakX = W * (0.38 + 0.25 * r());
  const out: ReactNode[] = [];
  let endX = breakX;
  for (let row = 0; row < rows; row++) {
    const y = H * 0.12 + row * H * 0.115;
    let x = W * 0.06;
    while (x < W * 0.9) {
      const w = Math.min(26 + r() * 96, W * 0.94 - x);
      const cached = row < breakRow || (row === breakRow && x + w < breakX);
      if (row === breakRow && !cached && endX === breakX) endX = x - 5;
      const solid = r() > 0.86;
      out.push(
        <rect key={out.length} x={x} y={y} width={w} height={th} rx={5} fill={cached ? (solid ? 'currentColor' : fill.hatch) : '#fff'} stroke="currentColor" strokeWidth={1.5} strokeDasharray={cached ? undefined : '5 4'} />,
      );
      x += w + 9;
    }
  }
  const by = H * 0.12 + breakRow * H * 0.115;
  return (
    <>
      {out}
      <line x1={endX} y1={by - 14} x2={endX} y2={by + th + 14} stroke="currentColor" strokeWidth={3} />
      <path d={`M${endX - 9} ${by - 24}h18l-9 12z`} fill="currentColor" />
    </>
  );
};

const chart: Draw = (r, W, H, fill) => {
  const x0 = W * 0.1;
  const x1 = W * 0.94;
  const yb = H * 0.86;
  const yt = H * 0.12;
  const series = (growth: number) => {
    let y = yb - H * 0.06;
    let d = `M${f(x0)} ${f(y)}`;
    const steps = 14;
    for (let i = 1; i <= steps; i++) {
      const x = x0 + ((x1 - x0) * i) / steps;
      d += `H${f(x)}`;
      y = Math.max(yt, y - H * growth * (0.25 + r()) * (0.5 + i / steps));
      if (i < steps) d += `V${f(y)}`;
    }
    return { d, y };
  };
  const a = series(0.052);
  const b = series(0.026);
  const grid = Array.from({ length: 6 }, (_, i) => yb - ((yb - yt) * (i + 1)) / 6);
  return (
    <>
      {grid.map((y) => (
        <line key={y} x1={x0} y1={y} x2={x1} y2={y} stroke="currentColor" strokeWidth={0.8} strokeDasharray="2 6" opacity={0.7} />
      ))}
      <path d={`${a.d}V${yb}H${x0}Z`} fill={fill.hatch} opacity={0.55} />
      <path d={a.d} fill="none" stroke="currentColor" strokeWidth={3} />
      <path d={b.d} fill="none" stroke="currentColor" strokeWidth={2} strokeDasharray="9 6" />
      <circle cx={x1} cy={a.y} r={7} fill="currentColor" />
      <circle cx={x1} cy={b.y} r={7} fill="#fff" stroke="currentColor" strokeWidth={2} />
      <path d={`M${x0} ${yt - 10}V${yb}H${x1 + 10}`} fill="none" stroke="currentColor" strokeWidth={2} />
      {Array.from({ length: 15 }, (_, i) => (
        <line key={i} x1={x0 + ((x1 - x0) * i) / 14} y1={yb} x2={x0 + ((x1 - x0) * i) / 14} y2={yb + 8} stroke="currentColor" strokeWidth={1.5} />
      ))}
    </>
  );
};

const threads: Draw = (r, W, H, fill) => {
  const rows = 10;
  const bh = H * 0.05;
  const out: ReactNode[] = [];
  const stack: { x: number; y: number }[] = [];
  let depth = 0;
  for (let i = 0; i < rows; i++) {
    if (i > 0) depth = Math.max(0, Math.min(4, depth + (r() > 0.55 ? 1 : r() > 0.5 ? -1 : 0)));
    if (i === 1) depth = 1;
    const x = W * 0.07 + depth * W * 0.075;
    const y = H * 0.08 + i * H * 0.086;
    const w = Math.min(W * (0.22 + 0.5 * r()), W * 0.93 - x);
    stack.length = depth;
    const parent = stack[depth - 1];
    if (parent) out.push(<path key={`c${i}`} d={`M${parent.x + 12} ${parent.y + bh}V${y + bh / 2}H${x}`} fill="none" stroke="currentColor" strokeWidth={1.4} />);
    out.push(
      <rect key={`b${i}`} x={x} y={y} width={w} height={bh} rx={4} fill={depth === 0 ? 'currentColor' : depth % 2 ? fill.hatch : '#fff'} stroke="currentColor" strokeWidth={1.5} />,
    );
    out.push(<circle key={`v${i}`} cx={x + w + 16} cy={y + bh / 2} r={3 + r() * 6} fill={fill.dots} stroke="currentColor" strokeWidth={1} />);
    stack[depth] = { x, y };
  }
  return <>{out}</>;
};

const MOTIFS: Record<Motif, Draw> = { ridgeline, network, orbits, tokens, chart, threads };

interface PlateProps {
  motif: Motif;
  seed: string;
  caption?: string;
  label?: string;
  shape?: 'wide' | 'band' | 'tall';
  className?: string;
}

const SHAPES = { wide: [1000, 560], band: [1200, 380], tall: [640, 760] } as const;

export const Plate = memo(function Plate({ motif, seed, caption, label = 'Plate', shape = 'wide', className = '' }: PlateProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [W, H] = SHAPES[shape];
  const fill = { hatch: `url(#h${id})`, dots: `url(#d${id})` };
  return (
    <figure className={`plate ${className}`}>
      <div className="plate__frame">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <pattern id={`h${id}`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(42)">
              <line x1="0" y1="0" x2="0" y2="7" stroke="currentColor" strokeWidth="2.2" />
            </pattern>
            <pattern id={`d${id}`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
              <circle cx="3.5" cy="3.5" r="2.1" fill="currentColor" />
            </pattern>
            <pattern id={`s${id}`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
              <circle cx="2.5" cy="2.5" r="0.7" fill="currentColor" />
            </pattern>
          </defs>
          <rect width={W} height={H} fill={`url(#s${id})`} opacity="0.5" />
          {MOTIFS[motif](rng(`${motif}:${seed}`), W, H, fill)}
        </svg>
      </div>
      {caption && (
        <figcaption className="plate__cap">
          <b>{label}.</b> {caption}
        </figcaption>
      )}
    </figure>
  );
});
