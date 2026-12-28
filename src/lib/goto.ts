/**
 * Walks the paper to a page by turning it, one sheet at a time (each turn waits for the last).
 * Returns a function that stops the walk. `index` reads the page the reader is on now.
 */
const STEP_MS = 1750;

export function goTo(turn: (dir: 1 | -1) => void, index: () => number, target: number): () => void {
  let alive = true;
  let timer = 0;
  const step = () => {
    if (!alive) return;
    const at = index();
    if (at === target) return;
    turn(target > at ? 1 : -1);
    timer = window.setTimeout(step, STEP_MS);
  };
  step();
  return () => {
    alive = false;
    clearTimeout(timer);
  };
}
