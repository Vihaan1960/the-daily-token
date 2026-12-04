import { useCallback, useEffect, useRef, useState } from 'react';
import type { IndexEntry, Issue } from './lib/types';
import { deepLinkDate, loadIndex, loadIssue } from './lib/issues';
import { fileIssue, store } from './lib/store';
import { buildTextures, loadFonts } from './lib/textures';
import { InkDefs } from './paper/InkDefs';
import { Cursor } from './scene/Cursor';
import { Desk } from './scene/Desk';
import { Intro } from './scene/Intro';
import { Proof } from './scene/Proof';
import { Phone } from './scene/Phone';
import { TurnProof } from './scene/TurnProof';

interface Boot {
  status: 'loading' | 'ready' | 'error';
  entries: IndexEntry[];
  offline: boolean;
  error: string | null;
}

/** Phones, upright or on their side, and narrow windows: the paper without the desk. */
const NARROW = '(max-width: 899px), (max-height: 520px) and (pointer: coarse)';
const proofMatch = () => /#\/proof\/(\d|turn)(?:\/(\d(?:\.\d+)?))?/.exec(location.hash);

/** Older editions that were never filed go straight to the drawer, marked unread. */
function autoArchive(entries: IndexEntry[]) {
  const { filed } = store.get();
  entries.slice(1).forEach((e) => {
    if (!filed[e.date]) fileIssue(e.date, true);
  });
}

export function App() {
  const [boot, setBoot] = useState<Boot>({ status: 'loading', entries: [], offline: false, error: null });
  const [assets, setAssets] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [curtain, setCurtain] = useState(false); // the intro is holding still
  const [staged, setStaged] = useState(false); // the desk is set behind it
  const [narrow, setNarrow] = useState(() => window.matchMedia(NARROW).matches);
  const [proofIssue, setProofIssue] = useState<Issue | null>(null);
  const initialDate = useRef(deepLinkDate()).current;
  const proof = useRef(proofMatch()).current;

  const refresh = useCallback(async () => {
    try {
      const { entries, offline } = await loadIndex();
      autoArchive(entries);
      setBoot((prev) => {
        const same = prev.status === 'ready' && prev.offline === offline && prev.entries.map((e) => e.date).join() === entries.map((e) => e.date).join();
        return same ? prev : { status: 'ready', entries, offline, error: null };
      });
      return entries;
    } catch (err) {
      setBoot((prev) => (prev.status === 'ready' ? (prev.offline ? prev : { ...prev, offline: true }) : { status: 'error', entries: [], offline: !navigator.onLine, error: err instanceof Error ? err.message : 'Could not load the editions.' }));
      return [];
    }
  }, []);

  useEffect(() => {
    void Promise.all([loadFonts(), buildTextures()]).then(() => setAssets(true));
    void refresh().then((entries) => {
      if (proof && entries[0]) void loadIssue(entries[0].date).then(setProofIssue);
    });
    const mq = window.matchMedia(NARROW);
    const onMq = () => setNarrow(mq.matches);
    mq.addEventListener('change', onMq);
    return () => mq.removeEventListener('change', onMq);
  }, [refresh, proof]);

  const ready = assets && boot.status !== 'loading' && staged;
  const onIntroDone = useCallback(() => setIntroDone(true), []);
  const onHold = useCallback(() => setCurtain(true), []);
  const onStaged = useCallback(() => setStaged(true), []);
  // never keep the curtain down for a slow edition: it can arrive on the open desk
  useEffect(() => {
    if (!curtain) return;
    const id = window.setTimeout(onStaged, 6000);
    return () => clearTimeout(id);
  }, [curtain, onStaged]);

  if (proof) {
    return (
      <>
        <InkDefs />
        {assets && proofIssue && (proof[1] === 'turn' ? <TurnProof issue={proofIssue} /> : <Proof issue={proofIssue} index={Number(proof[1])} zoom={proof[2] ? Number(proof[2]) : 1} />)}
      </>
    );
  }

  return (
    <>
      <InkDefs />
      {assets && narrow && curtain && boot.status !== 'loading' && <Phone entries={boot.entries} offline={boot.offline} initialDate={initialDate} error={boot.error} onRefresh={refresh} onStaged={onStaged} />}
      {assets && !narrow && curtain && <Desk entries={boot.entries} offline={boot.offline} initialDate={initialDate} staging={curtain && boot.status !== 'loading'} onStaged={onStaged} revealed={introDone && boot.status !== 'loading'} bootError={boot.error} onRefresh={refresh} />}
      {!introDone && <Intro ready={ready} onHold={onHold} onDone={onIntroDone} />}
      {!narrow && <Cursor />}
    </>
  );
}
