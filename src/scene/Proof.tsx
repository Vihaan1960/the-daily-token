import { useEffect, useState } from 'react';
import type { Issue } from '../lib/types';
import { PAGE_H, PAGE_W } from '../tokens';
import { Page } from '../paper/Page';

/** #/proof/N: one page, flat, scaled to the window. A printer's proof for checking layout. */
export function Proof({ issue, index, zoom = 1 }: { issue: Issue; index: number; zoom?: number }) {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const fit = () => setScale(Math.min((window.innerHeight - 24) / PAGE_H, (window.innerWidth - 24) / PAGE_W) * zoom);
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [zoom]);
  return (
    <div className="proof">
      <div style={{ width: PAGE_W * scale, height: PAGE_H * scale }}>
        <div className="proof__sheet" style={{ transform: `scale(${scale})`, width: PAGE_W, height: PAGE_H }}>
          <Page issue={issue} index={index} />
        </div>
      </div>
    </div>
  );
}
