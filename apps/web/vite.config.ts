import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EPHE_SRC = path.resolve(
  __dirname,
  '../../packages/ephemeris-swisseph-wasm/ephe',
);
const GEO_SRC = path.resolve(__dirname, '../../packages/geo/data');

const BASE_PATH = process.env.VITE_BASE_PATH ?? '/';

/**
 * Serves /ephe/* and /geo/* under BASE_PATH in dev and copies them to dist/ on build.
 * swisseph.wasm is imported directly via Vite ?url asset (no duplicate 403 KB copy!).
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
        if (cleanUrl.startsWith('/ephe/')) {
          const filename = path.basename(cleanUrl);
          const full = path.join(EPHE_SRC, filename);
          if (fs.existsSync(full)) {
            res.setHeader('Content-Type', 'application/octet-stream');
            fs.createReadStream(full).pipe(res);
            return;
          }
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
      const distEphe = path.join(distDir, 'ephe');
      const distGeo = path.join(distDir, 'geo');
      fs.mkdirSync(distEphe, { recursive: true });
      fs.mkdirSync(distGeo, { recursive: true });

      for (const file of fs.readdirSync(EPHE_SRC)) {
        fs.copyFileSync(path.join(EPHE_SRC, file), path.join(distEphe, file));
      }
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
      registerType: 'autoUpdate',
      manifest: {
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
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        // Keep core app shell, wasm, ephe, and tiny 36KB tzdb in precache;
        // cities.json.gz (930KB) is served via CacheFirst runtime cache and stored in IndexedDB!
        globPatterns: ['**/*.{js,css,html,svg,png,wasm,se1,txt}', 'geo/tz-transitions.json.gz'],
        runtimeCaching: [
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
        manualChunks: {
          react: ['react', 'react-dom'],
          storage: ['dexie', 'tz-lookup'],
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
