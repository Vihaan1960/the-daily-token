import type { Item } from './stories';
import { longDate } from './time';

/**
 * A story as a picture to send: cream paper, the masthead, the headline and the first few
 * lines, its sources and the date. Drawn on a canvas in the page's own fonts; nothing leaves the
 * device until the person picks where to send it.
 */
const W = 1080;
const H = 1350;
const M = 84;

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const out: string[] = [];
  for (const para of text.split(/\n+/)) {
    let line = '';
    for (const word of para.split(/\s+/)) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > width && line) {
        out.push(line);
        line = word;
      } else line = test;
    }
    if (line) out.push(line);
  }
  return out;
}

export async function shareCard(it: Item): Promise<Blob> {
  await Promise.all(['800 64px "Playfair Display Variable"', '400 38px "Source Serif 4 Variable"', '600 24px "Oswald Variable"', '400 72px "Manufacturing Consent"'].map((f) => document.fonts.load(f).catch(() => [])));
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f0e8d6';
  ctx.fillRect(0, 0, W, H);
  // a faint edge, like newsprint that has been handled
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.8);
  g.addColorStop(0, 'rgba(120,90,40,0)');
  g.addColorStop(1, 'rgba(120,90,40,0.16)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#1c1814';
  ctx.textBaseline = 'alphabetic';

  ctx.textAlign = 'center';
  ctx.font = '400 84px "Manufacturing Consent", "Old English Text MT", serif';
  ctx.fillText('The Daily Token', W / 2, M + 70);
  ctx.fillRect(M, M + 100, W - M * 2, 3);
  ctx.fillRect(M, M + 108, W - M * 2, 1);
  ctx.font = '500 22px "Oswald Variable", sans-serif';
  ctx.letterSpacing = '4px';
  ctx.fillText(longDate(it.date).toUpperCase(), W / 2, M + 148);
  ctx.textAlign = 'left';

  let y = M + 230;
  ctx.fillStyle = '#8a1c1c';
  ctx.font = '600 24px "Oswald Variable", sans-serif';
  ctx.fillText((it.kicker ?? it.section).toUpperCase(), M, y);
  ctx.letterSpacing = '0px';
  y += 26;

  ctx.fillStyle = '#1c1814';
  const head = it.headline ?? it.body;
  ctx.font = '800 64px "Playfair Display Variable", Georgia, serif';
  const hl = wrap(ctx, head, W - M * 2).slice(0, 5);
  for (const l of hl) {
    y += 76;
    ctx.fillText(l, M, y);
  }
  y += 34;

  if (it.headline) {
    ctx.font = '400 37px "Source Serif 4 Variable", Georgia, serif';
    const max = Math.floor((H - M - 130 - 34 - y) / 54);
    let lines = wrap(ctx, `${it.deck ? `${it.deck}\n` : ''}${it.body}`, W - M * 2);
    if (lines.length > max) {
      lines = lines.slice(0, max);
      lines[max - 1] = `${lines[max - 1].replace(/[\s,;:.]+\S*$/, '')}…`;
    }
    for (const l of lines) {
      y += 54;
      ctx.fillText(l, M, y);
    }
  }

  ctx.fillRect(M, H - M - 130, W - M * 2, 2);
  ctx.font = '500 24px "Oswald Variable", sans-serif';
  ctx.letterSpacing = '3px';
  ctx.fillText(`REPORTED BY ${it.sources.map((s) => s.name).join(', ').toUpperCase()}`.slice(0, 64), M, H - M - 80);
  ctx.fillStyle = '#8a1c1c';
  ctx.fillText('VIHAAN1960.GITHUB.IO/THE-DAILY-TOKEN', M, H - M - 36);

  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('no image'))), 'image/png'));
}

/** Opens the share sheet with the picture where the device allows it; otherwise saves it. */
export async function sendCard(it: Item): Promise<'shared' | 'saved' | 'cancelled'> {
  const blob = await shareCard(it);
  const file = new File([blob], `daily-token-${it.date}.png`, { type: 'image/png' });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: it.headline ?? 'The Daily Token' });
      return 'shared';
    }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
  }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'saved';
}
