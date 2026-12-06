import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GEO_SRC = path.resolve(__dirname, '../../packages/geo/data');

const BASE_PATH = process.env.VITE_BASE_PATH ?? '/';

/**
 * Serves /geo/* under BASE_PATH in dev and copies them to dist/ on build.
 * swisseph.wasm and DE441 .se1 ephemeris files are imported directly via Vite ?url assets
 * (immutable content hashes, zero duplication, zero Workbox ?__WB_REVISION__ double downloads!).
 */
function staticDataAssetsPlugin(): Plugin {
  const basePrefix = BASE_PATH.replace(/\/$/, '');
  return {
    name: 'jyotish-static-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        let cleanUrl = (req.url ?? '').split('?')[0] ?? '';
        if (basePrefix && cleanUrl.startsWith(basePrefix)) {
          cleanUrl = cleanUrl.slice(basePrefix.length);
        }
        if (cleanUrl.startsWith('/geo/')) {
          const filename = path.basename(cleanUrl);
          const full = path.join(GEO_SRC, filename);
          if (fs.existsSync(full)) {
            res.setHeader('Content-Type', 'application/octet-stream');
            fs.createReadStream(full).pipe(res);
            return;
          }
        }
        next();
      });
    },
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      const distGeo = path.join(distDir, 'geo');
      fs.mkdirSync(distGeo, { recursive: true });

      for (const file of fs.readdirSync(GEO_SRC)) {
        fs.copyFileSync(path.join(GEO_SRC, file), path.join(distGeo, file));
      }
    },
  };
}

export default defineConfig({
  base: BASE_PATH,
  plugins: [
    react(),
    staticDataAssetsPlugin(),
    VitePWA({
      registerType: 'prompt',
      // Registered manually right after first chart paints so SW install never competes with cold boot!
      injectRegister: false,
      manifest: {
        id: BASE_PATH,
        name: 'Jyotish Workbench — Ведическая астрология',
        short_name: 'Jyotish',
        lang: 'ru',
        description:
          'Профессиональное офлайн-приложение по джйотиш с точностью Swiss Ephemeris, 16 варгами, Вимшоттари и первоисточниками.',
        start_url: BASE_PATH,
        scope: BASE_PATH,
        theme_color: '#2D4A3E',
        background_color: '#FAF8F4',
        display: 'standalone',
        icons: [
          {
            src: 'icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        // Keep SW precache lean: core app shell, wasm, and tiny 41KB tzdb.
        // Heavy DE441 .se1 (2.03 MB) and cities.json.gz (1.1 MB) use CacheFirst runtime caches
        // populated by workers after first paint — zero duplicate downloads & instant offline reuse!
        globPatterns: ['**/*.{js,css,html,wasm}', 'apple-touch-icon.png', 'geo/tz-transitions.json.gz'],
        runtimeCaching: [
          {
            urlPattern: /\/assets\/.*\.se1$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'jyotish-ephe-dataset',
              expiration: { maxEntries: 6, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            urlPattern: /\/geo\/cities\.json\.gz$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'jyotish-cities-dataset',
              expiration: { maxEntries: 2, maxAgeSeconds: 60 * 60 * 24 * 90 },
            },
          },
        ],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes('/node_modules/react/') ||
            id.includes('/node_modules/react-dom/') ||
            id.includes('/node_modules/scheduler/')
          ) {
            return 'react';
          }
          if (id.includes('/node_modules/dexie/')) {
            return 'dexie';
          }
          return undefined;
        },
      },
    },
  },
  worker: {
    format: 'es',
  },
  optimizeDeps: {
    exclude: ['@jyotish/ephemeris-swisseph-wasm'],
  },
});
