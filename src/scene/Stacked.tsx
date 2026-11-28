import { useEffect, useState } from 'react';
import { PAGE_COUNT, type IndexEntry, type Issue } from '../lib/types';
import { loadIssue } from '../lib/issues';
import { longDate } from '../lib/time';
import { PAGE_H, PAGE_W } from '../tokens';
import { Page } from '../paper/Page';
import { ReadingCard } from './ReadingCard';

/**
 * Narrow screens: no desk choreography, just the paper. Pages are stacked and scaled to the
 * width of the screen; a select switches editions.
 */
export function Stacked({ entries, initialDate, error }: { entries: IndexEntry[]; initialDate: string | null; error: string | null }) {
  const [date, setDate] = useState(() => (initialDate && entries.some((e) => e.date === initialDate) ? initialDate : (entries[0]?.date ?? '')));
  const [issue, setIssue] = useState<Issue | null>(null);
  const [failed, setFailed] = useState(false);
  const [width, setWidth] = useState(() => Math.min(window.innerWidth - 20, 760));
  const [shown, setShown] = useState(1);
  const [card, setCard] = useState<string | null>(null);

  useEffect(() => {
    if (!date && entries[0]) setDate(entries[0].date);
  }, [entries, date]);

  useEffect(() => {
    if (!date) return;
    let alive = true;
    setIssue(null);
    setFailed(false);
    setShown(1);
    loadIssue(date).then((i) => alive && setIssue(i), () => alive && setFailed(true));
    return () => void (alive = false);
  }, [date]);

  useEffect(() => {
    const fit = () => setWidth(Math.min(window.innerWidth - 20, 760));
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  useEffect(() => {
    if (!issue || shown >= PAGE_COUNT) return;
    const id = window.setTimeout(() => setShown((n) => n + 1), 180);
    return () => clearTimeout(id);
  }, [issue, shown]);

  const scale = width / PAGE_W;
  return (
    <main
      className="stacked"
      onClick={(e) => {
        const story = (e.target as Element).closest<HTMLElement>('.stacked__sheet [data-story]')?.dataset.story;
        if (story) setCard(story);
      }}
      onKeyDown={(e) => e.key === 'Escape' && setCard(null)}
    >
      {card && issue && <ReadingCard issue={issue} path={card} onClose={() => setCard(null)} />}
      <header className="stacked__head">
        <div className="stacked__name">The Daily Token</div>
        {entries.length > 0 && (
          <label className="stacked__pick">
            <span className="sr-only">Edition</span>
            <select value={date} onChange={(e) => setDate(e.target.value)}>
              {entries.map((e) => (
                <option key={e.date} value={e.date}>
                  {longDate(e.date)} · No. {e.number}
                </option>
              ))}
            </select>
          </label>
        )}
      </header>
      {(error && entries.length === 0) || failed ? (
        <p className="stacked__note">This edition could not be loaded. Check your connection and reload.</p>
      ) : !issue ? (
        <p className="stacked__note">Setting type…</p>
      ) : (
        Array.from({ length: shown }, (_, i) => (
          <div className="stacked__sheet" key={`${issue.date}:${i}`} style={{ width, height: PAGE_H * scale }}>
            <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0', width: PAGE_W, height: PAGE_H }}>
              <Page issue={issue} index={i} />
            </div>
          </div>
        ))
      )}
      <p className="stacked__foot">Open on a wider screen for the full desk: unfold the paper, turn the pages, finish the coffee.</p>
    </main>
  );
}
