import type { Issue, PageKey, PrintedGraphic } from '../lib/types';

/**
 * Data graphics, drawn like the rest of the page: ink rules, hatched fills, one oxblood accent.
 * Every figure here was either counted by the pipeline or found in the cited sources' text;
 * the caption says which, and names the sources.
 */
export function GraphicSlot({ issue, page }: { issue: Issue; page: PageKey }) {
  const g = issue.graphics?.[page];
  if (!g) return null;
  return (
    <figure className={`gfx gfx--${g.kind} gfx--on-${page}`} data-story={`gfx:${page}`}>
      <div className="gfx__title">{g.title}</div>
      <div className="gfx__body">
        <Body g={g} />
      </div>
      <figcaption className="gfx__cap">
        {g.caption}{' '}
        {g.computed ? (
          <b>Counted from today’s feeds.</b>
        ) : (
          <>
            <b>Source:</b>{' '}
            {g.sources.map((s, i) => (
              <span key={s.name}>
                <span className="srcname">{s.name}</span>
                {i < g.sources.length - 1 ? ', ' : ''}
              </span>
            ))}
          </>
        )}
      </figcaption>
    </figure>
  );
}

/** Width of one timeline label, in % of the axis; neighbours on the same side keep LABEL_GAP apart. */
const LABEL_W = 20;
const LABEL_GAP = 1.5;

/**
 * Where each timeline point's dot and label go (in % of the axis). Dots sit at their true time.
 * Labels alternate above and below; each starts over its own dot, is kept inside the axis, and is
 * pushed sideways only as far as needed to clear its neighbour, so labels never overlap and never
 * run past the margins, however closely the stories broke. A moved label gets a leader line.
 */
export function timelineLayout(times: number[]) {
  const lo = Math.min(...times);
  const span = Math.max(Math.max(...times) - lo, 1);
  const half = LABEL_W / 2;
  const pts = times.map((t, i) => ({ dot: 2 + ((t - lo) / span) * 96, label: 0, below: i % 2 === 1 }));
  for (const below of [false, true]) {
    const side = pts.filter((p) => p.below === below).sort((a, b) => a.dot - b.dot);
    side.forEach((p, i) => {
      p.label = Math.min(100 - half, Math.max(half, p.dot));
      if (i > 0) p.label = Math.max(p.label, side[i - 1].label + LABEL_W + LABEL_GAP);
    });
    for (let i = side.length - 1; i >= 0; i--) {
      const limit = i === side.length - 1 ? 100 - half : side[i + 1].label - LABEL_W - LABEL_GAP;
      side[i].label = Math.min(side[i].label, limit);
    }
  }
  return pts;
}

const ist = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false });

function Body({ g }: { g: PrintedGraphic }) {
  switch (g.kind) {
    case 'callout':
      return (
        <div className="co" style={{ gridTemplateColumns: `repeat(${g.figures.length}, minmax(0, 1fr))` }}>
          {g.figures.map((f, i) => (
            <div className="co__cell" key={i}>
              <div className="co__fig">{f.figure}</div>
              <div className="co__label">{f.label}</div>
            </div>
          ))}
        </div>
      );
    case 'bars': {
      const max = Math.max(...g.bars.map((b) => b.value), 1);
      const top = g.bars.reduce((a, b) => (b.value > a.value ? b : a), g.bars[0]);
      return (
        <div className="bars">
          {g.bars.map((b, i) => (
            <div className="bars__row" key={i}>
              <span className="bars__label">{b.label}</span>
              <span className="bars__track">
                <i className={b === top ? 'is-top' : ''} style={{ width: `${Math.max(2, (b.value / max) * 100)}%` }} />
              </span>
              <span className="bars__val">{b.display}</span>
            </div>
          ))}
        </div>
      );
    }
    case 'grid':
      return (
        <div className="grid" style={{ gridTemplateColumns: g.rows.length > 4 ? '1fr 1fr' : '1fr' }}>
          {g.rows.map((r, i) => (
            <div className="grid__row" key={i}>
              <b>{r.who}</b>
              <span>{r.what}</span>
            </div>
          ))}
        </div>
      );
    case 'flow':
      return (
        <div className="flowd">
          {g.links.map((l, i) => (
            <div className="flowd__row" key={i}>
              <span className="flowd__node">{l.from}</span>
              <span className="flowd__edge">
                <em>{l.relation}</em>
                <svg viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true">
                  <line x1="0" y1="6" x2="94" y2="6" />
                  <polyline points="88,1 99,6 88,11" />
                </svg>
              </span>
              <span className="flowd__node">{l.to}</span>
            </div>
          ))}
        </div>
      );
    case 'meter': {
      const most = Math.max(...g.rows.map((r) => r.outlets.length), 1);
      return (
        <div className="meter">
          {g.rows.map((r, i) => (
            <div className="meter__row" key={i}>
              <span className="meter__label">{r.label}</span>
              <span className="meter__dots" aria-label={`${r.outlets.length} outlets`}>
                {Array.from({ length: Math.max(most, 3) }, (_, k) => (
                  <i key={k} className={k < r.outlets.length ? (r.outlets.length === most ? 'on top' : 'on') : ''} />
                ))}
              </span>
              <span className="meter__names">{r.outlets.join(' · ')}</span>
            </div>
          ))}
        </div>
      );
    }
    case 'timeline': {
      const pts = timelineLayout(g.points.map((p) => Date.parse(p.at)));
      return (
        <div className="tl">
          <div className="tl__axis" />
          <svg className="tl__leaders" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {pts.map((p, i) =>
              Math.abs(p.label - p.dot) > 0.5 ? <line key={i} x1={p.dot} y1={50} x2={p.label} y2={p.below ? 61 : 39} vectorEffect="non-scaling-stroke" /> : null,
            )}
          </svg>
          {pts.map((p, i) => (
            <i className="tl__dot" key={`d${i}`} style={{ left: `${p.dot}%` }} />
          ))}
          {g.points.map((p, i) => (
            <div className={`tl__pt ${pts[i].below ? 'tl__pt--below' : ''}`} key={i} style={{ left: `${pts[i].label}%`, width: `${LABEL_W}%` }}>
              <b>{ist(p.at)}</b>
              <span>{p.label}</span>
            </div>
          ))}
        </div>
      );
    }
  }
}
