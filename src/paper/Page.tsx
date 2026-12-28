import { createContext, memo, useContext, useLayoutEffect, useRef, type ReactNode } from 'react';
import { PAGE_COUNT, PAGE_KEYS, PAGE_SCOPE, PAGE_TITLES, SECTION_KEYS, type Issue, type PageKey, type Recap, type SectionKey, type SourceRef, type Story as StoryT, type Update } from '../lib/types';
import { creditList } from '../lib/schema';
import { longDate, shortDate } from '../lib/time';
import { fitFlow, fitText, hyphenate } from './fit';
import { GraphicSlot } from './Graphics';

/**
 * The printed page, 1100 × 1700. Eight templates over one data shape: a front page, six
 * section pages (short stories, then one-line updates) and Quick Hits. Every text block has a
 * fixed box; its type scale is fitted so the copy fills the box without overflowing, and a
 * quiet day simply leaves the columns shorter.
 */

const FitCtx = createContext('');

function useFit<T extends HTMLElement>(slot: string, min: number, max: number, over: (el: T) => boolean, onDone?: (el: T, v: number) => void) {
  const ctx = useContext(FitCtx);
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const v = fitText(el, `${ctx}:${slot}`, min, max, () => over(el));
    onDone?.(el, v);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx, slot]);
  return ref;
}

const overflows = (el: HTMLElement) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;

function Sources({ sources, inline }: { sources: SourceRef[]; inline?: boolean }) {
  if (!sources?.length) return null;
  const links = sources.map((s, i) => (
    <span key={s.name + i}>
      <span className="srcname">{s.name}</span>
      {i < sources.length - 1 ? ', ' : ''}
    </span>
  ));
  return inline ? <span className="src src--inline">{links}</span> : <div className="src">Reported by: {links}</div>;
}

function Paras({ text, dropcap }: { text: string; dropcap?: boolean }) {
  const paras = text.split(/\n\s*\n/).filter(Boolean);
  return (
    <div className={`body${dropcap ? ' body--dropcap' : ''}`}>
      {paras.map((p, i) => (
        <p key={i}>{hyphenate(p)}</p>
      ))}
    </div>
  );
}

function NewsStory({ story, size = 's', id }: { story: StoryT; size?: 'm' | 's'; id: string }) {
  return (
    <section className={`news news--${size}`} data-story={id}>
      {story.kicker && <div className="kicker">{story.kicker}</div>}
      <h3 className="news__hl">{story.headline}</h3>
      <Paras text={story.body} />
      <Sources sources={story.sources} />
    </section>
  );
}

function UpdateLine({ update, id }: { update: Update; id: string }) {
  return (
    <li className="upd" data-story={id}>
      <span className="upd__text">{hyphenate(update.text)}</span> <Sources sources={update.sources} inline />
    </li>
  );
}

function Masthead({ issue }: { issue: Issue }) {
  const name = useFit<HTMLHeadingElement>('mast', 0.6, 1.25, (el) => el.scrollWidth > el.clientWidth + 1);
  return (
    <header className="mast">
      <div className="mast__row">
        <div className="ear">
          <em>“All the Tokens Fit to Print”</em>
        </div>
        <h1 className="mast__name" ref={name}>
          The Daily Token
        </h1>
        <div className="ear ear--r">
          <b>Late Edition</b>
          <span>Everything that moved in AI since yesterday's paper.</span>
        </div>
      </div>
      <div className="dateline">
        <span>Vol. 1, No. {issue.number}</span>
        <span>{longDate(issue.date)}</span>
        <span>{issue.mock ? 'Specimen Edition' : 'Printed 5:00 a.m. IST'}</span>
        <span>Free</span>
      </div>
    </header>
  );
}

function Banner({ story }: { story: StoryT }) {
  const h = useFit<HTMLHeadingElement>('banner', 0.5, 1.5, (el) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1);
  return (
    <div className="banner" data-story="front:lead">
      <h2 className="banner__hl" ref={h}>
        {story.headline}
      </h2>
      {story.deck && <p className="banner__deck">{story.deck}</p>}
    </div>
  );
}

function Folio({ issue, index }: { issue: Issue; index: number }) {
  return (
    <div className="folio">
      <span>Page {index + 1}</span>
      <span className="folio__name">The Daily Token</span>
      <span>{longDate(issue.date)}</span>
    </div>
  );
}

function SectionHead({ pageKey }: { pageKey: PageKey }) {
  return (
    <div className="sect">
      <h2 className={`sect__title${PAGE_TITLES[pageKey].length > 18 ? ' sect__title--long' : ''}`}>{PAGE_TITLES[pageKey]}</h2>
      <div className="sect__sub">{PAGE_SCOPE[pageKey]}</div>
    </div>
  );
}

/**
 * A flow sets its type to the box: any "Earlier this week" lines are cut back to what fits at the
 * normal size, then the whole flow is scaled up (to `grow` times) until the columns are full.
 */
function Flow({ slot, cols = 3, grow = 1.5, className = '', children }: { slot: string; cols?: number; grow?: number; className?: string; children: ReactNode }) {
  const ctx = useContext(FitCtx);
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    fitFlow(el, `${ctx}:${slot}`, [...el.querySelectorAll<HTMLElement>('[data-recap]')], () => overflows(el), grow);
    if (overflows(el)) {
      el.dataset.overflow = '1';
      console.warn(`[page] ${ctx}:${slot} does not fit; move items to one-line updates`);
    } else delete el.dataset.overflow;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx, slot]);
  return (
    <div className={`flow flow--${cols} ${className}`} ref={ref}>
      {children}
    </div>
  );
}

/** Items from the last few editions that fill a quiet page; each links to its own sources. */
function EarlierThisWeek({ recap, page }: { recap?: Recap[]; page: string }) {
  if (!recap?.length) return null;
  return (
    <section className="also also--recap" data-recap-box>
      <div className="also__label">Earlier this week</div>
      <ul>
        {recap.map((r, i) => (
          <li className="upd upd--recap" key={i} data-recap data-story={`${page}:r:${i}`}>
            {r.headline && <b className="upd__hl">{hyphenate(r.headline)}{/[.?!”"]$/.test(r.headline) ? '' : '.'} </b>}
            <span className="upd__text">{hyphenate(r.text)}</span> <span className="upd__when">{shortDate(r.date)}</span> <Sources sources={r.sources} inline />
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ───────────────────────────── templates ───────────────────────────── */

function Front({ issue }: { issue: Issue }) {
  const { lead, stories, sixty } = issue.pages.front;
  const lower = useFit<HTMLDivElement>('lower', 1, 1.35, overflows, (el) => (overflows(el) ? (el.dataset.overflow = '1') : delete el.dataset.overflow)); // quiet days set the row larger
  const list = useFit<HTMLOListElement>('sixty', 0.7, 1, overflows); // a long list sets a size smaller
  return (
    <>
      <Masthead issue={issue} />
      <Banner story={lead} />
      <div className="front__main">
        <div className="front__lead" data-story="front:lead">
          {lead.kicker && <div className="kicker">{lead.kicker}</div>}
          <GraphicSlot issue={issue} page="front" />
          <Flow slot="lead" cols={2} className="flow--lead">
            <Paras text={lead.body} dropcap />
            <Sources sources={lead.sources} />
          </Flow>
        </div>
        <aside className="sixty">
          <div className="sixty__label">Today in 60 Seconds</div>
          <ol ref={list}>
            {sixty.map((l, i) => (
              <li key={i} data-story={`jump:${l.page}`}>
                <span>{l.text}</span>
                <i>{l.page === 1 ? 'p. 1' : `p. ${l.page}`}</i>
              </li>
            ))}
          </ol>
        </aside>
      </div>
      {stories.length > 0 && (
        <div className={`front__lower front__lower--${stories.length}`} ref={lower}>
          {stories.map((s, i) => (
            <NewsStory key={i} story={s} id={`front:s:${i}`} />
          ))}
        </div>
      )}
    </>
  );
}

function SectionPage({ issue, pageKey }: { issue: Issue; pageKey: SectionKey }) {
  const { stories, updates, recap } = issue.pages[pageKey];
  if (!stories.length && !updates.length && !recap?.length) {
    return (
      <div className="quiet">
        <p>A quiet day for {PAGE_TITLES[pageKey].toLowerCase()}: nothing new was reported in the window.</p>
      </div>
    );
  }
  return (
    <>
      <GraphicSlot issue={issue} page={pageKey} />
      <Flow slot="flow">
        {stories.map((s, i) => (
          <NewsStory key={i} story={s} size={i === 0 ? 'm' : 's'} id={`${pageKey}:s:${i}`} />
        ))}
        {updates.length > 0 && (
          <section className="also">
            <div className="also__label">Also Today</div>
            <ul>
              {updates.map((u, i) => (
                <UpdateLine key={i} update={u} id={`${pageKey}:u:${i}`} />
              ))}
            </ul>
          </section>
        )}
        <EarlierThisWeek recap={recap} page={pageKey} />
      </Flow>
    </>
  );
}

function Quick({ issue }: { issue: Issue }) {
  const { updates, number, recap } = issue.pages.quick;
  const credits = creditList(issue);
  const generated = new Date(issue.meta.generatedAt);
  const cov = issue.meta.coverage;
  const groups = new Map<string, Update[]>();
  for (const u of updates) {
    const label = u.section ? PAGE_TITLES[u.section] : 'Elsewhere';
    groups.set(label, [...(groups.get(label) ?? []), u]);
  }
  return (
    <>
      <GraphicSlot issue={issue} page="quick" />
      <Flow slot="quick">
        {updates.length === 0 && !recap?.length && <p className="quiet__inline">Every update of the day made it onto its section page.</p>}
        {[...groups].map(([label, list]) => (
          <section className="also also--group" key={label}>
            <div className="also__label">{label}</div>
            <ul>
              {list.map((u) => (
                <UpdateLine key={updates.indexOf(u)} update={u} id={`quick:u:${updates.indexOf(u)}`} />
              ))}
            </ul>
          </section>
        ))}
        <EarlierThisWeek recap={recap} page="quick" />
      </Flow>
      <div className="quick__lower">
        {number && (
          <section className="nod" data-story="quick:number">
            <div className="strip">
              <span>Number of the Day</span>
            </div>
            <div className="nod__figure">{number.figure}</div>
            <div className="nod__label">{number.label}</div>
            <p className="nod__ctx">{number.context}</p>
            <Sources sources={number.sources} />
          </section>
        )}
        <section className="credits" data-story="quick:credits">
          <div className="strip">
            <span>Sources &amp; Credits</span>
          </div>
          <p className="credits__note">Every item is a paraphrase written from the headlines and summaries these outlets published. Follow the links for the original reporting.</p>
          <ul className="credits__list">
            {credits.map((c) => (
              <li key={c.name}>
                <span className="srcname">{c.name}</span>
                <i>{c.count}</i>
              </li>
            ))}
          </ul>
          <p className="credits__colophon">
            Composed {Number.isNaN(+generated) ? '' : generated.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })} IST
            {cov && <> · {cov.printed} of {cov.candidates} stories printed{cov.omitted.length ? `, ${cov.omitted.length} left out (logged)` : ''}</>}
            {issue.meta.sourcesFailed.length > 0 && <> · Not reached: {issue.meta.sourcesFailed.map((f) => f.name).join(', ')}</>}
            {issue.mock && <> · Specimen copy, not reports of real events</>}
          </p>
        </section>
      </div>
    </>
  );
}

export const Page = memo(function Page({ issue, index }: { issue: Issue; index: number }) {
  const key = PAGE_KEYS[Math.max(0, Math.min(PAGE_COUNT - 1, index))];
  return (
    <article className={`page page--${key}${index % 2 ? ' page--odd' : ''}`} lang="en" data-page={index}>
      <div className="page__paper" />
      <FitCtx.Provider value={`${issue.date}#${issue.number}:${index}`}>
        <div className="page__ink">
          {key !== 'front' && (
            <>
              <Folio issue={issue} index={index} />
              <SectionHead pageKey={key} />
            </>
          )}
          {key === 'front' ? <Front issue={issue} /> : key === 'quick' ? <Quick issue={issue} /> : <SectionPage issue={issue} pageKey={key} />}
        </div>
      </FitCtx.Provider>
      <div className="page__wear" />
    </article>
  );
});

export { SECTION_KEYS };
