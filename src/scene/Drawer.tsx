import { memo, useRef } from 'react';
import gsap from 'gsap';
import { PAGE_COUNT, type IndexEntry } from '../lib/types';
import type { Persist } from '../lib/store';
import { tabDate } from '../lib/time';
import { play } from '../lib/sound';
import { dur, ease, prefersReducedMotion } from '../tokens';
import { Magnetic } from './Hud';

/** The drawer front: a strip of darker walnut along the bottom edge with a brass pull. */
export const DrawerFront = memo(function DrawerFront({ open, count, unread, onToggle }: { open: boolean; count: number; unread: number; onToggle(): void }) {
  return (
    <div className="dfront">
      <button className="dfront__pull" onClick={onToggle} data-cursor="click" aria-expanded={open} aria-label={open ? 'Close the archive drawer' : `Open the archive drawer, ${count} editions filed`}>
        <span className="dfront__plate">
          <span>{open ? 'Close drawer' : 'Archive'}</span>
          {!open && count > 0 && <b>{count}</b>}
          {!open && unread > 0 && <i>{unread} unread</i>}
        </span>
        <span className="dfront__handle" aria-hidden="true" />
      </button>
    </div>
  );
});

interface InsideProps {
  open: boolean;
  entries: IndexEntry[];
  persist: Persist;
  onPick(date: string): void;
  onClose(): void;
}

/** Inside the drawer: manila folders, newest first, each tabbed with its date. */
export const DrawerInside = memo(function DrawerInside({ open, entries, persist, onPick, onClose }: InsideProps) {
  const picking = useRef(false);
  const filed = entries.filter((e) => persist.filed[e.date]);

  const pick = (date: string, el: HTMLElement) => {
    if (picking.current) return;
    picking.current = true;
    play('rustle');
    const done = () => {
      picking.current = false;
      onPick(date);
      gsap.set(el, { clearProps: 'all' });
    };
    if (prefersReducedMotion()) return done();
    gsap.to(el, { y: -46, scale: 1.07, rotation: 0, duration: dur.short, ease: ease.out, onComplete: done });
  };

  return (
    <section className="arch" aria-hidden={!open} aria-label="Archive drawer">
      <div className="arch__lip" />
      <header className="arch__head">
        <div>
          <h2>The Archive</h2>
          <p>{filed.length === 0 ? 'Nothing filed yet' : `${filed.length} edition${filed.length === 1 ? '' : 's'} on file, newest first`}</p>
        </div>
        <Magnetic>
          <button className="btn btn--ghost" onClick={onClose} data-cursor="click" tabIndex={open ? 0 : -1}>
            <span aria-hidden="true">↑</span> Back to the desk
          </button>
        </Magnetic>
      </header>
      <div className="arch__grid" data-scroll>
        {filed.length === 0 && (
          <p className="arch__empty">
            Read today’s paper to the last page, then keep scrolling. It will be folded and filed here, and every edition you miss arrives marked <em>unread</em>.
          </p>
        )}
        {filed.map((e, i) => {
          const t = tabDate(e.date);
          const read = persist.progress[e.date] ?? 0;
          const status = read === 0 ? 'Unread' : read >= PAGE_COUNT ? 'Read' : `Read to p. ${read}`;
          return (
            <button
              key={e.date}
              className={`folder folder--t${i % 3}`}
              style={{ '--tilt': `${((i * 37) % 5) - 2}deg` } as React.CSSProperties}
              onClick={(ev) => pick(e.date, ev.currentTarget)}
              data-cursor="click"
              tabIndex={open ? 0 : -1}
              aria-label={`Open the edition of ${t.weekday} ${t.day} ${t.month} ${t.year}: ${e.headline}. ${status}.`}
            >
              <span className="folder__sheet" aria-hidden="true" />
              <span className="folder__tab">
                <b>{t.day}</b>
                <span>
                  {t.month} {t.year}
                </span>
              </span>
              <span className="folder__body">
                <span className="folder__no">
                  {t.weekday} · No. {e.number}
                </span>
                <span className="folder__hl">{e.headline}</span>
                <span className={`folder__status${read === 0 ? ' folder__status--unread' : ''}`}>{status}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
});
