import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** Link previews need absolute image URLs. Uses SITE_URL (set by the Pages workflow) or config.json siteUrl. */
function absoluteShareImage(): Plugin {
  let site = process.env.SITE_URL ?? '';
  if (!site) {
    try {
      site = JSON.parse(readFileSync(new URL('./config.json', import.meta.url), 'utf8')).siteUrl ?? '';
    } catch {
      site = '';
    }
  }
  const base = site && !site.endsWith('/') ? `${site}/` : site;
  return {
    name: 'absolute-share-image',
    transformIndexHtml: (html) => (base ? html.replaceAll('content="./og.png"', `content="${base}og.png"`).replace('<meta property="og:type"', `<meta property="og:url" content="${base}" />\n    <meta property="og:type"`) : html),
  };
}

// Relative base: the same build runs on GitHub Pages (any sub-path) and from file:// inside Electron.
export default defineConfig({
  base: './',
  plugins: [react(), absoluteShareImage()],
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  server: { port: 5173, strictPort: false },
});
