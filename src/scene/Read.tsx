import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { loadIssue } from '../lib/issues';
import { alertsAvailable, disableAlerts, enableAlerts } from '../lib/alerts';
import { bySection, itemsOf, search, week, type Item } from '../lib/stories';
import { briefing, canSpeak, pause, resume, speak, stop } from '../lib/speak';
import { sendCard } from '../lib/shareCard';
import { toggleSaved, useStore } from '../lib/store';
import { longDate, shortDate } from '../lib/time';
import type { IndexEntry, Issue } from '../lib/types';

/**
 * The paper without the paper: every printed item of an edition set in one column at a size a
 * phone can read, plus what a folded sheet cannot do: listen to the briefing, search every
 * edition, read the week, and keep stories for later. Nothing here is written anew: each item
 * is the printed text, taken from the same edition files the pages are set from.
 */
type Tab = 'today' | 'week' | 'search' | 'saved';
const TABS: { id: Tab; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'Week' },
  { id: 'search', label: 'Search' },
  { id: 'saved', label: 'Saved' },
];

interface ReadProps {
  issue: Issue;
  entries: IndexEntry[];
  onClose(): void;
  /** Go to this edition (and, if given, nothing more: the paper opens at its front page). */
  onOpen(date: string): void;
  /** Turn the paper to this 1-based page. */
  onPage(page: number): void;
}

export function Read({ issue, entries, onClose, onOpen, onPage }: ReadProps) {
  const persist = useStore();
  const [tab, setTab] = useState<Tab>('today');
  const [all, setAll] = useState<Issue[]>([issue]);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState('');
  const [note, setNote] = useState('');
  const body = useRef<HTMLDivElement>(null);

  // every edition we can reach, once, the first time a tab needs more than today's
  const loaded = useRef(false);
  const loadAll = useCallback(() => {
    if (loaded.current) return;
    loaded.current = true;
    setLoading(true);
    void Promise.allSettled(entries.slice(0, 30).map((e) => (e.date === issue.date ? Promise.resolve(issue) : loadIssue(e.date)))).then((rs) => {
      setAll(rs.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : [])).sort((a, b) => (a.date < b.date ? 1 : -1)));
      setLoading(false);
    });
  }, [entries, issue]);
  useEffect(() => {
    if (tab !== 'today') loadAll();
  }, [tab, loadAll]);
  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
  }, [tab, issue.date]);

  const today = useMemo(() => itemsOf(issue), [issue]);
  const everything = useMemo(() => all.flatMap(itemsOf), [all]);
  const hits = useMemo(() => (q.trim().length > 1 ? search(everything, q).slice(0, 60) : []), [everything, q]);
  const saved = useMemo(() => {
    const ids = new Set(Object.keys(persist.saved));
    return everything.filter((i) => ids.has(i.id)).sort((a, b) => (persist.saved[b.id] ?? 0) - (persist.saved[a.id] ?? 0));
  }, [everything, persist.saved]);
  const weekly = useMemo(() => week(all), [all]);

  /* the spoken briefing */
  const lines = useMemo(() => briefing(issue), [issue]);
  const [talking, setTalking] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [line, setLine] = useState(0);
  useEffect(() => () => stop(), []);
  const listen = () => {
    if (talking === 'playing') {
      pause();
      return setTalking('paused');
    }
    if (talking === 'paused') {
      resume();
      return setTalking('playing');
    }
    setTalking('playing');
    speak(lines, setLine, () => setTalking('idle'));
  };
  const hush = () => {
    stop();
    setTalking('idle');
  };

  const flash = (m: string) => {
    setNote(m);
    window.setTimeout(() => setNote(''), 2400);
  };
  const alerts = async () => {
    if (persist.alerts) {
      await disableAlerts();
      return flash('Alerts off');
    }
    if (!(await alertsAvailable())) return flash('This browser cannot alert in the background. Install the app on Android or desktop Chrome, or just open it each morning.');
    const r = await enableAlerts();
    flash(r === 'on' ? 'You will be told when a new edition is out' : r === 'denied' ? 'Notifications are blocked for this site' : 'Alerts are not available here yet. Add the app to your home screen first.');
  };

  const card = (it: Item) =>
    void sendCard(it)
      .then((r) => r === 'saved' && flash('Picture saved'))
      .catch(() => flash('Could not make the picture'));

  const Entry = ({ it, dated }: { it: Item; dated?: boolean }) => {
    const on = it.id in persist.saved;
    const paras = it.body.split(/\n\s*\n/).filter(Boolean);
    return (
      <article className={`read__item${it.story ? '' : ' read__item--line'}`}>
        <div className="read__kick">
          {dated && <b>{shortDate(it.date)} · </b>}
          {it.kicker ?? it.section}
        </div>
        {it.headline && <h3>{it.headline}</h3>}
        {it.deck && <p className="read__deck">{it.deck}</p>}
        {paras.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
        <div className="read__src">
          {it.sources.map((s, i) => (
            <span key={s.name}>
              <a href={s.url} target="_blank" rel="noopener noreferrer">
                {s.name}
              </a>
              {i < it.sources.length - 1 ? ', ' : ''}
            </span>
          ))}
        </div>
        <div className="read__acts">
          <button aria-pressed={on} onClick={() => toggleSaved(it.id)}>
            {on ? 'Saved ✓' : 'Save'}
          </button>
          <button onClick={() => card(it)}>Share card</button>
          {dated && it.date !== issue.date && <button onClick={() => onOpen(it.date)}>Open edition</button>}
        </div>
      </article>
    );
  };

  return (
    <div className="read" role="dialog" aria-modal="true" aria-label="Read">
      <header className="read__top">
        <div className="read__tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
              {t.label}
              {t.id === 'saved' && Object.keys(persist.saved).length > 0 ? ` ${Object.keys(persist.saved).length}` : ''}
            </button>
          ))}
        </div>
        <button className="btn" onClick={onClose}>
          Paper
        </button>
      </header>

      <div className="read__body" ref={body}>
        {tab === 'today' && (
          <>
            <h2 className="read__title">{longDate(issue.date)}</h2>
            <section className="read__brief">
              {canSpeak() && (
                <div className="read__listen">
                  <button className="btn btn--accent" onClick={listen}>
                    {talking === 'playing' ? 'Pause' : talking === 'paused' ? 'Resume' : 'Listen to the briefing'}
                  </button>
                  {talking !== 'idle' && (
                    <button className="btn" onClick={hush}>
                      Stop
                    </button>
                  )}
                </div>
              )}
              <h3>Today in 60 Seconds</h3>
              <ol>
                {issue.pages.front.sixty.map((s, i) => (
                  <li key={i} className={talking !== 'idle' && line === i + 3 ? 'is-speaking' : undefined}>
                    <button
                      onClick={() => {
                        hush();
                        onPage(s.page);
                      }}
                    >
                      {s.text} <i>p. {s.page}</i>
                    </button>
                  </li>
                ))}
              </ol>
            </section>
            {bySection(today).map((g) => (
              <section key={g.section}>
                <h2 className="read__sec">{g.section}</h2>
                {g.items.map((it) => (
                  <Entry key={it.id} it={it} />
                ))}
              </section>
            ))}
          </>
        )}

        {tab === 'week' && (
          <>
            <h2 className="read__title">This week</h2>
            <p className="read__lede">The lead and the next two front-page stories from each of the last seven editions.</p>
            {loading && <p className="read__note">Gathering the week…</p>}
            {weekly.map((d) => (
              <section key={d.date}>
                <h2 className="read__sec">{longDate(d.date)}</h2>
                {d.items.map((it) => (
                  <Entry key={it.id} it={it} dated />
                ))}
              </section>
            ))}
          </>
        )}

        {tab === 'search' && (
          <>
            <h2 className="read__title">Search every edition</h2>
            <input className="read__q" type="search" inputMode="search" enterKeyHint="search" placeholder="Opus, chips, Nvidia, lawsuit…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
            {loading && <p className="read__note">Opening the archive…</p>}
            {q.trim().length > 1 && !loading && <p className="read__note">{hits.length ? `${hits.length}${hits.length === 60 ? '+' : ''} found across ${all.length} editions` : 'Nothing found. Try one word.'}</p>}
            {hits.map((it) => (
              <Entry key={it.id} it={it} dated />
            ))}
          </>
        )}

        {tab === 'saved' && (
          <>
            <h2 className="read__title">Saved</h2>
            {loading && <p className="read__note">Opening the archive…</p>}
            {!loading && !saved.length && <p className="read__note">Nothing saved yet. Tap Save on any story, here or in the paper.</p>}
            {saved.map((it) => (
              <Entry key={it.id} it={it} dated />
            ))}
          </>
        )}

        <footer className="read__foot">
          <button className="btn" onClick={() => void alerts()}>
            {persist.alerts ? 'Edition alerts: on' : 'Alert me to new editions'}
          </button>
        </footer>
      </div>
      {note && <div className="read__toast">{note}</div>}
    </div>
  );
}
