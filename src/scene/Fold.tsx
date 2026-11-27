import { forwardRef, memo, useImperativeHandle, useRef } from 'react';
import type { Issue } from '../lib/types';
import { seg } from '../lib/bus';
import { Page } from '../paper/Page';

/**
 * The folded paper: the front page folded once across the middle, so the whole masthead and the
 * lead headline face up. The bottom half is hinged on the horizontal crease and tucked behind;
 * unfolding swings it down from edge-on to flat, then the desk settles the sheet to read.
 * `apply(e1, e2)`: e2 is the bottom half's eased progress (e1 is kept for the shadow maths).
 */
export interface FoldHandle {
  apply(e1: number, e2: number): void;
}

const EDGE_ON = 96; // degrees: just past perpendicular, where a panel is invisible

export const Fold = memo(
  forwardRef<FoldHandle, { issue: Issue; index: number; hidden: boolean }>(function Fold({ issue, index, hidden }, ref) {
    const bot = useRef<HTMLDivElement>(null);
    const shadeB = useRef<HTMLDivElement>(null);
    const stack = useRef<HTMLDivElement>(null);
    const rollB = useRef<HTMLDivElement>(null);

    useImperativeHandle(ref, () => ({
      apply(_e1, e2) {
        const a2 = EDGE_ON * (1 - e2);
        if (bot.current && shadeB.current) {
          bot.current.style.transform = `rotateX(${(-a2).toFixed(2)}deg)`;
          bot.current.style.visibility = a2 >= 89.5 ? 'hidden' : 'visible';
          shadeB.current.style.opacity = (0.7 * Math.sin((Math.min(a2, 90) * Math.PI) / 180)).toFixed(3);
        }
        if (stack.current) stack.current.style.opacity = (1 - seg(e2, 0, 0.22)).toFixed(3);
        if (rollB.current) rollB.current.style.opacity = (1 - seg(e2, 0, 0.5)).toFixed(3);
      },
    }));

    return (
      <div className={`fold${hidden ? ' fold--hidden' : ''}`} aria-hidden={hidden}>
        <div className="fold__stack" ref={stack}>
          <i />
          <i />
          <i />
        </div>
        <div className="fold__q fold__tl">
          <div className="fold__pg">
            <Page issue={issue} index={index} />
          </div>
        </div>
        <div className="fold__q fold__bot" ref={bot}>
          <div className="fold__pg">
            <Page issue={issue} index={index} />
          </div>
          <div className="fold__shade" ref={shadeB} />
        </div>
        <div className="fold__roll fold__roll--b" ref={rollB} />
      </div>
    );
  }),
);
