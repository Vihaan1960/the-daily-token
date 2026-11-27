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
    <figure className={`gfx gfx--${g.kind} gfx--on-${page}`}>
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
                <a href={s.url} target="_blank" rel="noopener noreferrer">
                  {s.name}
                </a>
                {i < g.sources.length - 1 ? ', ' : ''}
              </span>
            ))}
          </>
        )}
      </figcaption>
    </figure>
  );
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
      const t = g.points.map((p) => Date.parse(p.at));
      const lo = Math.min(...t);
      const span = Math.max(Math.max(...t) - lo, 1);
      return (
        <div className="tl">
          <div className="tl__axis" />
          {g.points.map((p, i) => (
            <div className={`tl__pt ${i % 2 ? 'tl__pt--below' : ''}`} key={i} style={{ left: `${4 + ((t[i] - lo) / span) * 92}%` }}>
              <b>{ist(p.at)}</b>
              <span>{p.label}</span>
            </div>
          ))}
        </div>
      );
    }
  }
}
