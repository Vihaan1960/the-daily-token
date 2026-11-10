import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base: the same build runs on GitHub Pages (any sub-path) and from file:// inside Electron.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  server: { port: 5173, strictPort: false },
});
