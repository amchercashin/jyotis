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
const WASM_SRC = path.resolve(
  __dirname,
  '../../packages/ephemeris-swisseph-wasm/wasm/swisseph.wasm',
);
const GEO_SRC = path.resolve(__dirname, '../../packages/geo/data');

/**
 * Serves /wasm/swisseph.wasm, /ephe/*, and /geo/* in dev and copies them into dist/ on build.
 */
function staticDataAssetsPlugin(): Plugin {
  return {
    name: 'jyotish-static-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const cleanUrl = (req.url ?? '').split('?')[0] ?? '';
        if (cleanUrl === '/wasm/swisseph.wasm') {
          res.setHeader('Content-Type', 'application/wasm');
          fs.createReadStream(WASM_SRC).pipe(res);
          return;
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
            // Serve raw .gz bytes without Content-Encoding so client DecompressionStream works identically offline & online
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
      const distWasm = path.join(distDir, 'wasm');
      const distGeo = path.join(distDir, 'geo');
      fs.mkdirSync(distEphe, { recursive: true });
      fs.mkdirSync(distWasm, { recursive: true });
      fs.mkdirSync(distGeo, { recursive: true });

      fs.copyFileSync(WASM_SRC, path.join(distWasm, 'swisseph.wasm'));
      for (const file of fs.readdirSync(EPHE_SRC)) {
        fs.copyFileSync(path.join(EPHE_SRC, file), path.join(distEphe, file));
      }
      for (const file of fs.readdirSync(GEO_SRC)) {
        fs.copyFileSync(path.join(GEO_SRC, file), path.join(distGeo, file));
      }
    },
  };
}

const BASE_PATH = process.env.VITE_BASE_PATH ?? '/';

export default defineConfig({
  base: BASE_PATH,
  plugins: [
    react(),
    staticDataAssetsPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Jyotish Workbench — Ведическая астрология',
        short_name: 'Jyotish',
        description:
          'Профессиональное офлайн-приложение по джйотиш с точностью Swiss Ephemeris, 16 варгами, Вимшоттари и первоисточниками.',
        start_url: BASE_PATH,
        scope: BASE_PATH,
        theme_color: '#2D4A3E',
        background_color: '#FAF8F4',
        display: 'standalone',
        icons: [
          {
            src: 'icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        globPatterns: ['**/*.{js,css,html,svg,wasm,se1,txt,gz}'],
      },
    }),
  ],
  worker: {
    format: 'es',
  },
  optimizeDeps: {
    exclude: ['@jyotish/ephemeris-swisseph-wasm'],
  },
});
