import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';
import {defineConfig, loadEnv} from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [react(), tailwindcss()],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
    },
    resolve: {
      alias: [
        { find: '@', replacement: path.resolve(__dirname, '.') },
        { find: /^node-fetch/, replacement: path.resolve(__dirname, 'src/empty-module.js') },
        { find: /^isomorphic-fetch/, replacement: path.resolve(__dirname, 'src/empty-module.js') },
        { find: /^cross-fetch/, replacement: path.resolve(__dirname, 'src/empty-module.js') },
        { find: /^whatwg-fetch/, replacement: path.resolve(__dirname, 'src/empty-module.js') },
        { find: /^googleapis/, replacement: path.resolve(__dirname, 'src/empty-module.js') },
        { find: /^google-auth-library/, replacement: path.resolve(__dirname, 'src/empty-module.js') },
        { find: /^gaxios/, replacement: path.resolve(__dirname, 'src/empty-module.js') },
        { find: /^better-sqlite3/, replacement: path.resolve(__dirname, 'src/empty-module.js') },
      ],
    },
    optimizeDeps: {
      exclude: [
        'googleapis', 
        'googleapis-common', 
        'google-auth-library', 
        'gaxios', 
        'node-fetch', 
        'whatwg-fetch', 
        'isomorphic-fetch', 
        'cross-fetch',
        'better-sqlite3'
      ],
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
