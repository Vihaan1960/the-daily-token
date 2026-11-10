import { createContext, memo, useContext, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { PAGE_COUNT, PAGE_KEYS, PAGE_TITLES, type Brief, type Issue, type PageKey, type SourceRef, type Story as StoryT } from '../lib/types';
import { creditList } from '../lib/schema';
import { longDate } from '../lib/time';
import { fitText, hyphenate } from './fit';
import { Plate, type Motif } from './Plate';

const FitCtx = createContext('');

const CAPTIONS: Record<Motif, string> = {
  ridgeline: 'The terrain of a long prompt: peaks where a model attends, valleys where it does not.',
  network: 'Weights between layers, drawn heavier where the signal is stronger.',
  orbits: 'An embedding space, flattened for print. Distances are not to scale.',
  tokens: 'A request as the cache sees it. Hatched tokens are read from memory; dashed ones are paid for again.',
  chart: 'Spend against capability, in the engraver’s units. The solid line is the one on the invoice.',
  threads: 'The shape of a long discussion: one post, many replies, deepening indentation.',
};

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

function Sources({ sources }: { sources: SourceRef[] }) {
  if (!sources?.length) return null;
  return (
    <div className="src">
      Reported by:{' '}
      {sources.map((s, i) => (
        <span key={s.name}>
          <a href={s.url} target="_blank" rel="noopener noreferrer">
            {s.name}
          </a>
          {i < sources.length - 1 ? ', ' : ''}
        </span>
      ))}
    </div>
  );
}

interface StoryProps {
  story: StoryT | Brief;
  slot: string;
  size?: 'l' | 'm' | 's' | 'xs';
  cols?: number;
  /** fill: box height is fixed, type scales to fill it. auto: natural height, shrinks only if squeezed. */
  mode?: 'fill' | 'auto';
  dropcap?: boolean;
  italic?: boolean;
  noHead?: boolean;
  noByline?: boolean;
  min?: number;
  max?: number;
}

function Story({ story, slot, size = 'm', cols = 1, mode = 'fill', dropcap, italic, noHead, noByline, min = 0.82, max = 1.14 }: StoryProps) {
  const full = story as StoryT;
  const wrap = useRef<HTMLDivElement>(null);
  const body = useFit<HTMLDivElement>(
    slot,
    min,
    mode === 'fill' ? max : 1,
    (el) => (mode === 'fill' ? el.scrollWidth > el.clientWidth + 1 : wrap.current!.scrollHeight > wrap.current!.clientHeight + 1),
    (el, v) => {
      if (mode === 'fill' && v >= max - 0.001) el.dataset.loose = '1';
    },
  );
  const paras = story.body.split(/\n\s*\n/).filter(Boolean);
  const Head = size === 'l' ? 'h2' : 'h3';
  return (
    <section className={`story story--${mode} story--${size}`}>
      {full.kicker && <div className="kicker">{full.kicker}</div>}
      {!noHead && <Head className={`hl hl--${size}${italic ? ' hl--it' : ''}`}>{story.headline}</Head>}
      {!noHead && full.deck && <p className="deck">{full.deck}</p>}
      {!noByline && full.byline && <div className="byline">{full.byline}</div>}
      <div className="story__body" ref={wrap}>
        <div className={`body${dropcap ? ' body--dropcap' : ''}`} ref={body} style={{ '--cols': cols } as CSSProperties}>
          {paras.map((p, i) => (
            <p key={i}>{hyphenate(p)}</p>
          ))}
        </div>
      </div>
      <Sources sources={story.sources} />
    </section>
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
          <span>Today, tokens plentiful, context limited. Tonight, scattered hallucinations. Tomorrow, a new model.</span>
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
    <div className="banner">
      <h2 className="banner__hl" ref={h}>
        {story.headline}
      </h2>
      {story.deck && <p className="banner__deck">{story.deck}</p>}
    </div>
  );
}

const mainOf = (issue: Issue, key: PageKey): string => {
  const p = issue.pages;
  switch (key) {
    case 'front': return p.front.lead.headline;
    case 'labs': return p.labs.main.headline;
    case 'research': return p.research.main.headline;
    case 'howItWorks': return p.howItWorks.feature.headline;
    case 'industry': return p.industry.main.headline;
    case 'community': return p.community.main.headline;
    case 'context': return p.context.features[0]?.headline ?? '';
    case 'back': return `Token of the Day: ${p.back.token.term}`;
  }
};

function Inside({ issue }: { issue: Issue }) {
  return (
    <aside className="inside">
      <div className="inside__label">Inside</div>
      <ol>
        {PAGE_KEYS.slice(1).map((k, i) => (
          <li key={k}>
            <b>{PAGE_TITLES[k]}</b>
            <span>{mainOf(issue, k)}</span>
            <i>{i + 2}</i>
          </li>
        ))}
      </ol>
    </aside>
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

function SectionHead({ pageKey, sub }: { pageKey: PageKey; sub: string }) {
  return (
    <div className="sect">
      <h2 className="sect__title">{PAGE_TITLES[pageKey]}</h2>
      <div className="sect__sub">{sub}</div>
    </div>
  );
}

function Row3({ items, slot, label }: { items: (StoryT | Brief)[]; slot: string; label?: string }) {
  return (
    <div className={`row3wrap${label ? ' row3wrap--labelled' : ''}`}>
      {label && (
        <div className="strip">
          <span>{label}</span>
        </div>
      )}
      <div className="row3">
        {items.map((s, i) => (
          <Story key={i} story={s} slot={`${slot}${i}`} size="s" mode="fill" italic={i === 1} />
        ))}
      </div>
    </div>
  );
}

/* ───────────────────────────── templates ───────────────────────────── */

function Front({ issue }: { issue: Issue }) {
  const { lead, secondary, briefs } = issue.pages.front;
  return (
    <>
      <Masthead issue={issue} />
      <Banner story={lead} />
      <div className="front__main">
        <div className="front__lead">
          <Plate motif="ridgeline" seed={issue.date} caption={CAPTIONS.ridgeline} label="Plate I" className="plate--front" />
          <Story story={lead} slot="lead" cols={3} mode="fill" noHead dropcap max={1.1} />
          <Inside issue={issue} />
        </div>
        <div className="front__side">
          {secondary.map((s, i) => (
            <Story key={i} story={s} slot={`sec${i}`} size="s" mode="fill" italic={i === 1} noByline />
          ))}
        </div>
      </div>
      <section className="briefly">
        <div className="briefly__label">
          <span>Briefly</span>
        </div>
        <div className="briefly__grid">
          {briefs.map((b, i) => (
            <Story key={i} story={b} slot={`brief${i}`} size="xs" mode="fill" />
          ))}
        </div>
      </section>
    </>
  );
}

function Labs({ issue }: { issue: Issue }) {
  const { main, secondary } = issue.pages.labs;
  return (
    <div className="lay">
      <div className="lay__grow">
        <Story story={main} slot="main" size="l" cols={3} mode="auto" dropcap />
        <Plate motif="network" seed={issue.date} shape="band" caption={CAPTIONS.network} label="Plate II" className="plate--flex" />
      </div>
      <Row3 items={secondary} slot="sec" />
    </div>
  );
}

function Research({ issue }: { issue: Issue }) {
  const { main, notes } = issue.pages.research;
  return (
    <div className="lay">
      <div className="lay__grow">
        <Plate motif="orbits" seed={issue.date} shape="band" caption={CAPTIONS.orbits} label="Plate III" className="plate--flex" />
        <Story story={main} slot="main" size="l" cols={3} mode="auto" dropcap />
      </div>
      <Row3 items={notes} slot="note" label="Papers of Note" />
    </div>
  );
}

function HowItWorks({ issue }: { issue: Issue }) {
  const { feature, tryIt } = issue.pages.howItWorks;
  return (
    <div className="lay lay--side">
      <div className="lay__grow">
        <Story story={feature} slot="feature" size="l" cols={3} mode="auto" dropcap min={0.78} />
        <Plate motif="tokens" seed={issue.date} caption={CAPTIONS.tokens} label="Plate IV" className="plate--flex" />
      </div>
      <aside className="tryit">
        <div className="tryit__label">Try It</div>
        <h3 className="tryit__title">{tryIt.title}</h3>
        <ol>
          {tryIt.steps.map((s, i) => (
            <li key={i}>
              <span className="tryit__n">{i + 1}</span>
              <p>{hyphenate(s)}</p>
            </li>
          ))}
        </ol>
        <div className="tryit__foot">Clip and keep</div>
      </aside>
    </div>
  );
}

function Industry({ issue }: { issue: Issue }) {
  const { main, secondary } = issue.pages.industry;
  return (
    <div className="lay lay--cols">
      <div className="lay__grow">
        <Story story={main} slot="main" size="l" cols={2} mode="auto" dropcap />
        <Plate motif="chart" seed={issue.date} caption={CAPTIONS.chart} label="Plate V" className="plate--flex" />
      </div>
      <div className="lay__stack">
        {secondary.map((s, i) => (
          <Story key={i} story={s} slot={`sec${i}`} size="s" mode="fill" italic={i === 1} />
        ))}
      </div>
    </div>
  );
}

function Community({ issue }: { issue: Issue }) {
  const { main, overheard } = issue.pages.community;
  return (
    <div className="lay lay--cols lay--flip">
      <div className="lay__stack lay__stack--boxed">
        <div className="strip">
          <span>Overheard</span>
        </div>
        {overheard.map((s, i) => (
          <Story key={i} story={s} slot={`over${i}`} size="xs" mode="fill" italic />
        ))}
      </div>
      <div className="lay__grow">
        <Plate motif="threads" seed={issue.date} caption={CAPTIONS.threads} label="Plate VI" className="plate--flex" />
        <Story story={main} slot="main" size="l" cols={2} mode="auto" dropcap />
      </div>
    </div>
  );
}

function Context({ issue }: { issue: Issue }) {
  const motifs: Motif[] = ['orbits', 'chart', 'ridgeline'];
  return (
    <div className="lay lay--three">
      {issue.pages.context.features.map((s, i) => {
        const plate = <Plate key="p" motif={motifs[i % 3]} seed={`${issue.date}:ctx${i}`} shape="tall" className="plate--flex" />;
        const story = <Story key="s" story={s} slot={`feat${i}`} size="m" mode="auto" dropcap />;
        return (
          <div className="lay__grow" key={i}>
            {i === 1 ? [story, plate] : [plate, story]}
          </div>
        );
      })}
    </div>
  );
}

function Back({ issue }: { issue: Issue }) {
  const { briefs, token } = issue.pages.back;
  const credits = creditList(issue);
  const def = useFit<HTMLParagraphElement>('token', 0.7, 1.2, (el) => el.scrollHeight > el.clientHeight + 1);
  const generated = new Date(issue.meta.generatedAt);
  return (
    <div className="lay">
      <div className="back__briefs">
        {briefs.map((b, i) => (
          <Story key={i} story={b} slot={`brief${i}`} size="s" mode="fill" italic={i % 3 === 1} />
        ))}
      </div>
      <div className="back__lower">
        <section className="token">
          <div className="strip">
            <span>Token of the Day</span>
          </div>
          <div className="token__term">{token.term}</div>
          {token.pronunciation && <div className="token__pron">/ {token.pronunciation} / &nbsp;noun</div>}
          <p className="token__def" ref={def}>
            {hyphenate(token.definition)}
          </p>
        </section>
        <section className="credits">
          <div className="strip">
            <span>Sources &amp; Credits</span>
          </div>
          <p className="credits__note">
            Every item in this edition is a paraphrase, written fresh from headlines and summaries published by the outlets below. Follow the links under each story for the original reporting, which deserves your click.
          </p>
          <ul className="credits__list">
            {credits.map((c) => (
              <li key={c.name}>
                <a href={c.url} target="_blank" rel="noopener noreferrer">
                  {c.name}
                </a>
                <i>{c.count}</i>
              </li>
            ))}
          </ul>
          <p className="credits__colophon">
            Composed {Number.isNaN(+generated) ? '' : generated.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })} IST · Set by {issue.meta.model}
            {issue.meta.sourcesFailed.length > 0 && <> · Not reached today: {issue.meta.sourcesFailed.map((f) => f.name).join(', ')}</>}
            {issue.mock && <> · Specimen copy: explanatory pieces, not reports of events</>}
          </p>
        </section>
      </div>
    </div>
  );
}

const SUBS: Record<PageKey, string> = {
  front: '',
  labs: 'OpenAI · Anthropic · Google DeepMind · Meta',
  research: 'From the day’s papers on Hugging Face',
  howItWorks: 'One idea, explained properly',
  industry: 'Money, chips and contracts',
  community: 'What builders argued about',
  context: 'Import AI · The Batch · AI Explained',
  back: 'Briefs · Token of the Day · Sources & Credits',
};

const TEMPLATES: Record<PageKey, (p: { issue: Issue }) => ReactNode> = {
  front: Front,
  labs: Labs,
  research: Research,
  howItWorks: HowItWorks,
  industry: Industry,
  community: Community,
  context: Context,
  back: Back,
};

export const Page = memo(function Page({ issue, index }: { issue: Issue; index: number }) {
  const key = PAGE_KEYS[Math.max(0, Math.min(PAGE_COUNT - 1, index))];
  const Template = TEMPLATES[key];
  return (
    <article className={`page page--${key}${index % 2 ? ' page--odd' : ''}`} lang="en" data-page={index}>
      <div className="page__paper" />
      <FitCtx.Provider value={`${issue.date}#${issue.number}:${index}`}>
        <div className="page__ink">
          {key !== 'front' && (
            <>
              <Folio issue={issue} index={index} />
              <SectionHead pageKey={key} sub={SUBS[key]} />
            </>
          )}
          <Template issue={issue} />
        </div>
      </FitCtx.Provider>
      <div className="page__wear" />
    </article>
  );
});
