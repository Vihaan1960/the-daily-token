import type { IndexEntry, Issue } from './types';

/**
 * Issue loading.
 *  - Browser: fetched relative to the page (./issues/...), so it works on any Pages sub-path.
 *  - Desktop: asked from the Electron main process, which fetches the deployed site and keeps
 *    its own 30-issue disk cache.
 * Either way the last 30 issues are also mirrored in localStorage so the app opens offline.
 */
interface Bridge {
  desktop: true;
  siteUrl: string;
  getJSON(name: string): Promise<{ data: unknown; offline: boolean }>;
}
declare global {
  interface Window {
    dailyToken?: Bridge;
  }
}

const CACHE = 'dt:cache:';
const KEEP = 30;
const TIMEOUT = 10_000;

export const isDesktop = () => !!window.dailyToken?.desktop;

function remember(name: string, data: unknown) {
  try {
    localStorage.setItem(CACHE + name, JSON.stringify(data));
    const issues = Object.keys(localStorage)
      .filter((k) => k.startsWith(CACHE) && /\d{4}-\d{2}-\d{2}\.json$/.test(k))
      .sort()
      .reverse();
    issues.slice(KEEP).forEach((k) => localStorage.removeItem(k));
  } catch {
    /* cache is best-effort */
  }
}

function recall<T>(name: string): T | null {
  try {
    const raw = localStorage.getItem(CACHE + name);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

async function getJSON<T>(name: string): Promise<{ data: T; offline: boolean }> {
  try {
    let data: T;
    let offline = false;
    if (window.dailyToken) {
      const res = await window.dailyToken.getJSON(name);
      data = res.data as T;
      offline = res.offline;
    } else {
      const res = await fetch(new URL(`issues/${name}`, document.baseURI), { cache: 'no-cache', signal: AbortSignal.timeout(TIMEOUT) });
      if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
      data = (await res.json()) as T;
    }
    remember(name, data);
    return { data, offline };
  } catch (err) {
    const cached = recall<T>(name);
    if (cached) return { data: cached, offline: true };
    throw err;
  }
}

/** Published issues only (publishedAt <= now), newest first. */
export async function loadIndex(now = Date.now()): Promise<{ entries: IndexEntry[]; offline: boolean }> {
  const { data, offline } = await getJSON<IndexEntry[]>('index.json');
  const entries = (Array.isArray(data) ? data : [])
    .filter((e) => e && typeof e.date === 'string' && Date.parse(e.publishedAt) <= now)
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  return { entries, offline };
}

const memory = new Map<string, Issue>();
export async function loadIssue(date: string): Promise<Issue> {
  const hit = memory.get(date);
  if (hit) return hit;
  const { data } = await getJSON<Issue>(`${date}.json`);
  if (!data?.pages?.front?.lead) throw new Error(`Issue ${date} is malformed`);
  memory.set(date, data);
  return data;
}

/** Public link to an issue. On desktop this points at the deployed site, not file://. */
export function shareUrl(date: string): string {
  const site = window.dailyToken?.siteUrl;
  const base = site ? site.replace(/\/?$/, '/') : `${location.origin}${location.pathname}`;
  return `${base}#/issue/${date}`;
}

export const deepLinkDate = (): string | null => /#\/issue\/(\d{4}-\d{2}-\d{2})/.exec(location.hash)?.[1] ?? null;
