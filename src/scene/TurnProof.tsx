import { useEffect, useRef, useState } from 'react';
import type { Issue } from '../lib/types';
import { PAGE_H, PAGE_W } from '../tokens';
import { Page } from '../paper/Page';
import { prepareRaster, rasterPage } from '../paper/raster';
import { CURL_BOX, CurlRenderer, poseAt } from './curl';

/**
 * #/proof/turn — prototype of the WebGL page turn, for review before it replaces the reader's.
 * Page 2 lies live underneath; page 1 is rasterised and bent. `window.__turn(t)` poses it and
 * `window.__strip()` renders a contact sheet of one whole turn.
 */
export function TurnProof({ issue }: { issue: Issue }) {
  const host = useRef<HTMLDivElement>(null);
  const src = useRef<HTMLDivElement>(null);
  const gl = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState('Rasterising…');
  const [scale] = useState(() => Math.min((window.innerHeight - 40) / PAGE_H, (window.innerWidth * 0.42) / PAGE_W));

  useEffect(() => {
    let alive = true;
    (async () => {
      await document.fonts.ready;
      await new Promise((r) => setTimeout(r, 400));
      const t0 = performance.now();
      await prepareRaster();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const k = scale * dpr * 1.25;
      const pages = [...src.current!.querySelectorAll<HTMLElement>('.page')];
      const front = await rasterPage(pages[0], k);
      const under = await rasterPage(pages[1], k);
      const ms = Math.round(performance.now() - t0);
      if (!alive) return;
      const r = new CurlRenderer(gl.current!);
      r.resize(scale * dpr);
      const draw = (t: number, grab = 0.62) => {
        r.clear();
        r.sheet(poseAt(t, grab), front, null);
      };
      const w = window as unknown as Record<string, unknown>;
      w.__turn = (t: number, grab?: number) => {
        draw(t, grab);
        return true;
      };
      const mean = (c: HTMLCanvasElement) => {
        const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
        let r = 0, g = 0, b = 0;
        for (let i = 0; i < d.length; i += 4 * 97) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
        const n = d.length / (4 * 97);
        return [r / n, g / n, b / n].map((x) => Math.round(x)).join(',');
      };
      w.__front = () => front.toDataURL('image/png');
      w.__mean = async () => {
        const again = await rasterPage(pages[0], k);
        return { first: mean(front), second: mean(again) };
      };
      w.__perf = () => {
        const n = 120;
        const s = performance.now();
        for (let i = 0; i < n; i++) draw(i / n);
        r.gl.finish();
        return ((performance.now() - s) / n).toFixed(2) + ' ms/frame';
      };
      w.__strip = (frames = 8) => {
        // contact sheet: desk, page below, bent sheet, for each t
        const cw = gl.current!.width;
        const ch = gl.current!.height;
        const cols = 4;
        const rows = Math.ceil(frames / cols);
        const out = document.createElement('canvas');
        const sc = 0.5;
        out.width = cols * cw * sc;
        out.height = rows * ch * sc;
        const g = out.getContext('2d')!;
        g.fillStyle = '#2a1a0e';
        g.fillRect(0, 0, out.width, out.height);
        const ppp = cw / (CURL_BOX.right - CURL_BOX.left);
        for (let f = 0; f < frames; f++) {
          const t = f / (frames - 1);
          const ox = (f % cols) * cw * sc;
          const oy = Math.floor(f / cols) * ch * sc;
          g.save();
          g.translate(ox, oy);
          g.scale(sc, sc);
          g.drawImage(under, -CURL_BOX.left * ppp, -CURL_BOX.top * ppp, PAGE_W * ppp, PAGE_H * ppp);
          draw(t);
          g.drawImage(gl.current!, 0, 0);
          g.fillStyle = '#f3ead6';
          g.font = `${28}px sans-serif`;
          g.fillText(`t = ${t.toFixed(2)}`, 24, 44);
          g.restore();
        }
        return out.toDataURL('image/png');
      };
      draw(Number(/#\/proof\/turn\/([\d.]+)/.exec(location.hash)?.[1] ?? 0.4));
      setStatus(`2 pages rasterised in ${ms} ms`);
    })().catch((e) => setStatus(`Failed: ${e instanceof Error ? e.message : e}`));
    return () => {
      alive = false;
    };
  }, [scale]);

  const box = { left: CURL_BOX.left, top: CURL_BOX.top, width: CURL_BOX.right - CURL_BOX.left, height: CURL_BOX.bottom - CURL_BOX.top };
  return (
    <div className="turnproof">
      <div className="turnproof__status">{status}</div>
      <div ref={host} className="turnproof__stage" style={{ width: PAGE_W * scale, height: PAGE_H * scale }}>
        <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0', width: PAGE_W, height: PAGE_H, position: 'relative' }}>
          <div ref={src} className="turnproof__src">
            <Page issue={issue} index={0} />
            <Page issue={issue} index={1} />
          </div>
          <canvas ref={gl} style={{ position: 'absolute', ...box, width: box.width, height: box.height }} />
        </div>
      </div>
    </div>
  );
}
