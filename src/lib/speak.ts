import type { Issue } from './types';
import { longDate } from './time';

/**
 * The spoken briefing: the date, then "Today in 60 Seconds" line by line, read by the device's own
 * voice (speechSynthesis). Nothing is sent anywhere. Safari and Chrome both need the first call
 * to come from a tap.
 */
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

export function briefing(issue: Issue): string[] {
  const { sixty, lead } = issue.pages.front;
  const lines = [`The Daily Token. ${longDate(issue.date)}.`, `The lead story. ${lead.headline}. ${lead.deck ?? ''}`.trim(), 'Today in sixty seconds.'];
  sixty.forEach((s, i) => lines.push(`${i + 1}. ${s.text}`));
  lines.push('That is the paper. Open it to read more.');
  return lines;
}

let token = 0;

/** Starts reading `lines`; `onLine` says which one is being spoken, `onEnd` fires when done or stopped. */
export function speak(lines: string[], onLine: (i: number) => void, onEnd: () => void, from = 0) {
  stop();
  const mine = ++token;
  const voice = speechSynthesis.getVoices().find((v) => /^en/i.test(v.lang) && /natural|premium|enhanced|samantha|daniel|google uk english/i.test(v.name)) ?? speechSynthesis.getVoices().find((v) => /^en/i.test(v.lang));
  lines.slice(from).forEach((text, k) => {
    const u = new SpeechSynthesisUtterance(text);
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? 'en-GB';
    u.rate = 1.02;
    u.onstart = () => token === mine && onLine(from + k);
    if (from + k === lines.length - 1) u.onend = () => token === mine && onEnd();
    u.onerror = (e) => token === mine && e.error !== 'interrupted' && e.error !== 'canceled' && onEnd();
    speechSynthesis.speak(u);
  });
}

export function pause() {
  speechSynthesis.pause();
}
export function resume() {
  speechSynthesis.resume();
}
export function stop() {
  token++;
  if (canSpeak()) speechSynthesis.cancel();
}
