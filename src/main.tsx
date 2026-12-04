import { createRoot } from 'react-dom/client';
import '@fontsource/manufacturing-consent/400.css';
import '@fontsource-variable/playfair-display/index.css';
import '@fontsource-variable/playfair-display/wght-italic.css';
import '@fontsource-variable/source-serif-4/index.css';
import '@fontsource-variable/source-serif-4/wght-italic.css';
import '@fontsource-variable/oswald/index.css';
import './styles/base.css';
import './styles/paper.css';
import './styles/scene.css';
import './styles/ui.css';
import { applyTokens } from './tokens';
import { App } from './App';

applyTokens();
createRoot(document.getElementById('root')!).render(<App />);

// The web app installs on phones and opens offline. The desktop app has its own cache.
const secure = location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
if (import.meta.env.PROD && secure && !window.dailyToken && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
