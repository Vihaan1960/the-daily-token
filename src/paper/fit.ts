/**
 * Text fitting. Every text slot on a page has a fixed box; we binary-search a font scale
 * (`--fit`) so the copy fills it without overflowing. Results are cached per slot so the
 * several mounted copies of a page (fold panels, reader leaves) agree and do the work once.
 * If the copy still overflows at the minimum scale, `overflow: hidden` clamps it.
 */
const cache = new Map<string, number>();

export function fitText(el: HTMLElement, key: string, min: number, max: number, over: () => boolean): number {
  const set = (v: number) => el.style.setProperty('--fit', v.toFixed(3));
  const hit = cache.get(key);
  if (hit != null) {
    set(hit);
    return hit;
  }
  if (!el.clientWidth || el.offsetParent === null) return max; // not laid out yet: never cache a guess
  let result: number;
  set(max);
  if (!over()) result = max;
  else {
    set(min);
    if (over()) result = min;
    else {
      let lo = min;
      let hi = max;
      for (let i = 0; i < 6; i++) {
        const mid = (lo + hi) / 2;
        set(mid);
        if (over()) hi = mid;
        else lo = mid;
      }
      result = lo;
    }
  }
  set(result);
  cache.set(key, result);
  return result;
}

const flowCache = new Map<string, { keep: number; fit: number }>();

/**
 * Fits a column flow to its box. First the earlier-this-week lines are trimmed to as many as
 * fit at the normal size, then the type of the whole flow is scaled up (never down) until the
 * columns are full, so a quiet page is set larger instead of left empty. Cached like fitText.
 */
export function fitFlow(el: HTMLElement, key: string, recap: HTMLElement[], over: () => boolean, max: number) {
  const apply = (keep: number, fit: number) => {
    recap.forEach((r, i) => (r.style.display = i < keep ? '' : 'none'));
    const box = el.querySelector<HTMLElement>('[data-recap-box]');
    if (box) box.style.display = keep > 0 ? '' : 'none';
    el.style.setProperty('--fit', fit.toFixed(3));
  };
  const hit = flowCache.get(key);
  if (hit) {
    apply(hit.keep, hit.fit);
    return hit;
  }
  if (!el.clientWidth || el.offsetParent === null) return null; // not laid out yet: never cache a guess
  let keep = recap.length;
  apply(keep, 1);
  if (over()) {
    let lo = 0;
    let hi = keep - 1;
    keep = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      apply(mid, 1);
      if (over()) hi = mid - 1;
      else {
        keep = mid;
        lo = mid + 1;
      }
    }
    apply(keep, 1);
  }
  let fit = 1;
  if (!over()) {
    apply(keep, max);
    if (!over()) fit = max;
    else {
      let lo = 1;
      let hi = max;
      for (let i = 0; i < 7; i++) {
        const mid = (lo + hi) / 2;
        apply(keep, mid);
        if (over()) hi = mid;
        else lo = mid;
      }
      fit = lo;
    }
  }
  apply(keep, fit);
  const result = { keep, fit };
  flowCache.set(key, result);
  return result;
}

export const clearFitCache = () => {
  cache.clear();
  flowCache.clear();
};

/**
 * Conservative soft-hyphenation. Browsers hyphenate with `hyphens: auto` where a dictionary
 * exists; Electron ships none, so we add soft hyphens at a few safe break points
 * (doubled consonants, common prefixes and suffixes) to keep justified columns even.
 */
const SHY = '­';
const PREFIX = /^(inter|under|trans|super|multi|over|con|com|dis|mis)(?=[a-z]{4,})/;
const SUFFIX = /(?<=[a-z]{3,})(tion|sion|ment|ness|able|ible|less|ful|ing)(s?)$/;
const DOUBLE = /([aeiouy])([bcdfgklmnprstz])\2([aeiouy])/g;

function hyphenateWord(word: string): string {
  if (word.length < 8 || !/^[a-z]+$/i.test(word)) return word;
  const lower = word.toLowerCase();
  const breaks = new Set<number>();
  const pre = PREFIX.exec(lower);
  if (pre) breaks.add(pre[1].length);
  const suf = SUFFIX.exec(lower);
  if (suf) breaks.add(suf.index);
  for (const m of lower.matchAll(DOUBLE)) breaks.add(m.index! + 2);
  let out = '';
  for (let i = 0; i < word.length; i++) {
    if (breaks.has(i) && i >= 3 && word.length - i >= 3) out += SHY;
    out += word[i];
  }
  return out;
}

const memo = new Map<string, string>();
export function hyphenate(text: string): string {
  let out = memo.get(text);
  if (out == null) {
    out = text.replace(/[A-Za-z]{8,}/g, hyphenateWord);
    memo.set(text, out);
  }
  return out;
}
