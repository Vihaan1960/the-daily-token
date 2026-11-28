import { useEffect, useRef, useState } from 'react';
import type { Issue } from '../lib/types';
import { PAGE_H, PAGE_W } from '../tokens';
import { Page } from '../paper/Page';
import { prepareRaster, rasterPage } from '../paper/raster';
import { CURL_BOX, CurlRenderer, turnPose } from './curl';
import { EdgeStack } from './EdgeStack';

/**
 * #/proof/turn — prototype of the newspaper turn and the two resting options, for review before
 * it replaces the reader's turn. Page 2 lies live underneath; page 1 is rasterised and bent.
 *   window.__turn2(t, rest, turned, grab) poses it: rest 'A' (stays lying flat on the left) or
 *   'B' (rolls into a narrow bundle on the stack); `turned` = pages already turned (stack size).
 */
export function TurnProof({ issue }: { issue: Issue }) {
  const src = useRef<HTMLDivElement>(null);
  const gl = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState('Rasterising…');
  const [view, setView] = useState<{ rest: 'A' | 'B'; turned: number }>({ rest: 'A', turned: 0 });
  const [scale] = useState(() => Math.min((window.innerHeight - 40) / PAGE_H, (window.innerWidth * 0.4) / PAGE_W));

  useEffect(() => {
    let alive = true;
    (async () => {
      await document.fonts.ready;
      await new Promise((r) => setTimeout(r, 400));
      const t0 = performance.now();
      await prepareRaster();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const k = scale * dpr;
      const pages = [...src.current!.querySelectorAll<HTMLElement>('.page')];
      const front = await rasterPage(pages[0], k);
      const ms = Math.round(performance.now() - t0);
      if (!alive) return;
      const r = new CurlRenderer(gl.current!);
      r.resize(scale * dpr);
      const w = window as unknown as Record<string, unknown>;
      w.__turn2 = (t: number, rest: 'A' | 'B' = 'A', turned = 0, grab = 0.72) => {
        setView({ rest, turned });
        r.clear();
        // A: the pages already turned lie flat on the left, under the one now turning
        if (rest === 'A' && turned > 0) r.sheet(turnPose(1, grab, 'A'), front, null, { shadow: 0 });
        r.sheet(turnPose(t, grab, rest), front, null, { lift: 0.6 });
        return true;
      };
      w.__perf2 = (rest: 'A' | 'B' = 'A') => {
        const n = 120;
        const s = performance.now();
        for (let i = 0; i <= n; i++) {
          r.clear();
          r.sheet(turnPose(i / n, 0.72, rest), front, null);
        }
        r.gl.finish();
        return ((performance.now() - s) / n).toFixed(2) + ' ms/frame';
      };
      (w.__turn2 as (t: number) => void)(0.35);
      setStatus(`rasterised in ${ms} ms`);
    })().catch((e) => setStatus(`Failed: ${e instanceof Error ? e.message : e}`));
    return () => {
      alive = false;
    };
  }, [scale]);

  const box = { left: CURL_BOX.left, top: CURL_BOX.top, width: CURL_BOX.right - CURL_BOX.left, height: CURL_BOX.bottom - CURL_BOX.top };
  return (
    <div className="turnproof">
      <div className="turnproof__status">
        {status} · rest {view.rest} · {view.turned} turned
      </div>
      <div className="turnproof__stage" style={{ width: PAGE_W * scale, height: PAGE_H * scale }}>
        <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0', width: PAGE_W, height: PAGE_H, position: 'relative' }}>
          {/* the stack: at the spine for B; for A, peeking out beyond the flat turned pages */}
          {view.rest === 'B' ? <EdgeStack count={view.turned} style={{ right: 'calc(100% - 2px)' }} /> : <EdgeStack count={view.turned} style={{ right: `calc(100% + ${PAGE_W - 2}px)` }} />}
          <div ref={src} className="turnproof__src">
            <Page issue={issue} index={0} />
            <Page issue={issue} index={1} />
          </div>
          <canvas ref={gl} style={{ position: 'absolute', ...box, width: box.width, height: box.height, zIndex: 5 }} />
        </div>
      </div>
    </div>
  );
}
