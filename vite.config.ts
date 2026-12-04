import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin, type ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';

function configured(key: 'siteUrl' | 'issuesBaseUrl'): string {
  try {
    return JSON.parse(readFileSync(new URL('./config.json', import.meta.url), 'utf8'))[key] ?? '';
  } catch {
    return '';
  }
}

/**
 * `npm run dev` shows the published editions, not whatever happens to be in the local
 * public/issues (a clone falls behind every morning). DT_LOCAL_ISSUES=1 reads the local files,
 * for testing specimens.
 */
function liveIssues(): Record<string, ProxyOptions> | undefined {
  const base = configured('issuesBaseUrl');
  if (!base || process.env.DT_LOCAL_ISSUES) return undefined;
  const url = new URL(base.endsWith('/') ? base : `${base}/`);
  return { '^/issues/': { target: url.origin, changeOrigin: true, rewrite: (path) => url.pathname + path.slice(1) } };
}

/** Link previews need absolute image URLs. Uses SITE_URL (set by the Pages workflow) or config.json siteUrl. */
function absoluteShareImage(): Plugin {
  const site = process.env.SITE_URL || configured('siteUrl');
  const base = site && !site.endsWith('/') ? `${site}/` : site;
  return {
    name: 'absolute-share-image',
    transformIndexHtml: (html) => (base ? html.replaceAll('content="./og.png"', `content="${base}og.png"`).replace('<meta property="og:type"', `<meta property="og:url" content="${base}" />\n    <meta property="og:type"`) : html),
  };
}

/** Writes sw.js with the list of files the installed web app needs to open offline. */
function serviceWorker(): Plugin {
  const extra = ['./', 'manifest.webmanifest', 'favicon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
  return {
    name: 'service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      // scripts, styles, textures and the Latin type; other alphabets are cached if ever used
      const built = Object.keys(bundle).filter((f) => /\.(js|css|webp)$/.test(f) || (/-latin-/.test(f) && f.endsWith('.woff2') && !/latin-ext/.test(f)));
      const files = [...extra, ...built.sort()];
      const version = createHash('sha256').update(files.join()).digest('hex').slice(0, 10);
      const source = `const VERSION = '${version}';\nconst FILES = ${JSON.stringify(files)};\n${readFileSync(new URL('./src/sw.js', import.meta.url), 'utf8')}`;
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

// Relative base: the same build runs on GitHub Pages (any sub-path) and from file:// inside Electron.
export default defineConfig({
  base: './',
  plugins: [react(), absoluteShareImage(), serviceWorker()],
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  server: { port: 5173, strictPort: false, proxy: liveIssues() },
});
