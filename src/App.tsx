import { useEffect, useState } from 'react';
import type { Issue } from './lib/types';
import { buildTextures, loadFonts } from './lib/textures';
import { InkDefs } from './paper/InkDefs';
import { Proof } from './scene/Proof';

export function App() {
  const [issue, setIssue] = useState<Issue | null>(null);
  useEffect(() => {
    (async () => {
      await Promise.all([loadFonts(), buildTextures()]);
      const index = await (await fetch('./issues/index.json')).json();
      setIssue(await (await fetch(`./issues/${index[0].date}.json`)).json());
    })();
  }, []);
  const m = /#\/proof\/(\d)(?:\/(\d(?:\.\d+)?))?/.exec(location.hash);
  return (
    <>
      <InkDefs />
      {issue && <Proof issue={issue} index={m ? Number(m[1]) : 0} zoom={m?.[2] ? Number(m[2]) : 1} />}
    </>
  );
}
