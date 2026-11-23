import { forwardRef, memo, useImperativeHandle, useRef } from 'react';
import type { Issue } from '../lib/types';
import { seg } from '../lib/bus';
import { Page } from '../paper/Page';

/**
 * The folded paper. The front page is cut into three hinged panels:
 *   top-left quarter (fixed) · top-right quarter (hinged on the vertical crease) · bottom half
 *   (hinged on the horizontal crease).
 * Folded, the right quarter and the bottom half are tucked behind; unfolding swings each out
 * from edge-on to flat. `apply(e1, e2)` takes the eased progress of the two stages.
 */
export interface FoldHandle {
  apply(e1: number, e2: number): void;
}

const EDGE_ON = 96; // degrees: just past perpendicular, where a panel is invisible

export const Fold = memo(
  forwardRef<FoldHandle, { issue: Issue; index: number; hidden: boolean }>(function Fold({ issue, index, hidden }, ref) {
    const tr = useRef<HTMLDivElement>(null);
    const bot = useRef<HTMLDivElement>(null);
    const shadeR = useRef<HTMLDivElement>(null);
    const shadeB = useRef<HTMLDivElement>(null);
    const stack = useRef<HTMLDivElement>(null);
    const rollR = useRef<HTMLDivElement>(null);
    const rollB = useRef<HTMLDivElement>(null);

    useImperativeHandle(ref, () => ({
      apply(e1, e2) {
        const a1 = EDGE_ON * (1 - e1);
        const a2 = EDGE_ON * (1 - e2);
        if (tr.current && shadeR.current) {
          tr.current.style.transform = `rotateY(${a1.toFixed(2)}deg)`;
          tr.current.style.visibility = a1 >= 89.5 ? 'hidden' : 'visible';
          shadeR.current.style.opacity = (0.7 * Math.sin((Math.min(a1, 90) * Math.PI) / 180)).toFixed(3);
        }
        if (bot.current && shadeB.current) {
          bot.current.style.transform = `rotateX(${(-a2).toFixed(2)}deg)`;
          bot.current.style.visibility = e1 < 1 || a2 >= 89.5 ? 'hidden' : 'visible';
          shadeB.current.style.opacity = (0.7 * Math.sin((Math.min(a2, 90) * Math.PI) / 180)).toFixed(3);
        }
        if (stack.current) stack.current.style.opacity = (1 - seg(e1, 0, 0.22)).toFixed(3);
        if (rollR.current) rollR.current.style.opacity = (1 - seg(e1, 0, 0.5)).toFixed(3);
        if (rollB.current) {
          rollB.current.style.opacity = (1 - seg(e2, 0, 0.5)).toFixed(3);
          rollB.current.style.transform = `scaleX(${(1 + e1).toFixed(4)})`;
        }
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
        <div className="fold__q fold__tr" ref={tr}>
          <div className="fold__pg">
            <Page issue={issue} index={index} />
          </div>
          <div className="fold__shade" ref={shadeR} />
        </div>
        <div className="fold__q fold__bot" ref={bot}>
          <div className="fold__pg">
            <Page issue={issue} index={index} />
          </div>
          <div className="fold__shade" ref={shadeB} />
        </div>
        <div className="fold__roll fold__roll--r" ref={rollR} />
        <div className="fold__roll fold__roll--b" ref={rollB} />
      </div>
    );
  }),
);
