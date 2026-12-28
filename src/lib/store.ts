import { useSyncExternalStore } from 'react';

/** Everything personal lives here, in this browser only. No account, no server. */
export interface Persist {
  /** date -> when it went into the drawer. `auto` means it was never opened (shown as "unread"). */
  filed: Record<string, { at: number; auto?: boolean }>;
  /** date -> furthest page reached, 1-based (0 or missing = never opened). */
  progress: Record<string, number>;
  sound: boolean;
  hints: Record<string, boolean>;
  /** `<date>|<address>` -> when it was saved for later (see lib/stories.ts). */
  saved: Record<string, number>;
  /** Tell me when a new edition is out (needs the browser's permission). */
  alerts: boolean;
}

const KEY = 'dt:state:v1';
const blank = (): Persist => ({ filed: {}, progress: {}, sound: false, hints: {}, saved: {}, alerts: false });

function read(): Persist {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...blank(), ...JSON.parse(raw) };
  } catch {
    /* private mode or corrupt state: start clean */
  }
  return blank();
}

let state = read();
const listeners = new Set<() => void>();

export const store = {
  get: () => state,
  update(fn: (draft: Persist) => void) {
    const next: Persist = { ...state, filed: { ...state.filed }, progress: { ...state.progress }, hints: { ...state.hints }, saved: { ...state.saved } };
    fn(next);
    state = next;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* storage full or blocked: keep working in memory */
    }
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export const useStore = () => useSyncExternalStore(store.subscribe, store.get);

export const fileIssue = (date: string, auto = false) =>
  store.update((s) => {
    if (!s.filed[date]) s.filed[date] = auto ? { at: Date.now(), auto: true } : { at: Date.now() };
    else if (!auto) s.filed[date] = { at: s.filed[date].at };
  });

export const markProgress = (date: string, pagesRead: number) => {
  if ((state.progress[date] ?? 0) >= pagesRead) return;
  store.update((s) => {
    s.progress[date] = pagesRead;
    if (s.filed[date]?.auto) s.filed[date] = { at: s.filed[date].at };
  });
};

export const seeHint = (name: string) => {
  if (!state.hints[name]) store.update((s) => void (s.hints[name] = true));
};

export const isSaved = (id: string) => id in state.saved;
export const toggleSaved = (id: string) =>
  store.update((s) => {
    if (id in s.saved) delete s.saved[id];
    else s.saved[id] = Date.now();
  });
export const setAlerts = (on: boolean) => store.update((s) => void (s.alerts = on));
