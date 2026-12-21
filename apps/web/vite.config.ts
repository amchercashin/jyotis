import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '../..');
const GEO_SRC = path.resolve(__dirname, '../../packages/geo/data');
const TEXTS_SRC = path.resolve(__dirname, '../../packages/knowledge/texts');
const LICENSES_SRC = path.join(ROOT_DIR, 'LICENSES');

const APP_VERSION = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8')).version as string;
  } catch {
    return '0.0.0';
  }
})();

const BASE_PATH = process.env.VITE_BASE_PATH ?? '/';
const preview = BASE_PATH.endsWith('/newver/');
const channel = preview ? 'newver-' : '';
const sharedParentPwa = !preview && process.env.VITE_SHARED_PARENT_PWA === '1';

function hashFileShort(filePath: string): string {
  try {
    const buf = fs.readFileSync(filePath);
    return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 10);
  } catch {
    return 'unknown';
  }
}

function resolveGitSha(): string {
  const fromEnv = process.env.GITHUB_SHA?.trim();
  if (fromEnv && fromEnv.length >= 7) return fromEnv.slice(0, 7);
  try {
    return execSync('git rev-parse --short HEAD', {
      cwd: __dirname,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString()
      .trim();
  } catch {
    return 'local';
  }
}

interface BuildMetaPayload {
  buildId: string;
  gitSha: string;
  builtAt: string;
  citiesHash: string;
  tzHash: string;
  appVersion: string;
}

/**
 * License/attribution files are part of the distributed static app, not build
 * leftovers. Copy them into dist/ (and serve them in dev) so the links in the
 * app's "App version" card work offline and GitHub Pages ships them too.
 */
function copyLicenseFiles(distDir: string): void {
  for (const name of ['LICENSE', 'NOTICE.md']) {
    const src = path.join(ROOT_DIR, name);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(distDir, name));
  }
  if (fs.existsSync(LICENSES_SRC)) {
    fs.cpSync(LICENSES_SRC, path.join(distDir, 'LICENSES'), { recursive: true });
  }
}

/**
 * Serves /geo/* and /version.json under BASE_PATH in dev and emits them to dist/ on build.
 * swisseph.wasm and DE441 .se1 ephemeris files are imported directly via Vite ?url assets
 * (immutable content hashes, zero duplication, zero Workbox ?__WB_REVISION__ double downloads!).
 */
function staticDataAssetsPlugin(meta: BuildMetaPayload): Plugin {
  const basePrefix = BASE_PATH.replace(/\/$/, '');
  const versionJson = `${JSON.stringify(meta, null, 2)}\n`;
  return {
    name: 'jyotish-static-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        let cleanUrl = (req.url ?? '').split('?')[0] ?? '';
        if (basePrefix && cleanUrl.startsWith(basePrefix)) {
          cleanUrl = cleanUrl.slice(basePrefix.length);
        }
        if (cleanUrl === '/version.json') {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(versionJson);
          return;
        }
        if (cleanUrl === '/LICENSE' || cleanUrl === '/NOTICE.md') {
          const full = path.join(ROOT_DIR, cleanUrl.slice(1));
          if (fs.existsSync(full)) {
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            fs.createReadStream(full).pipe(res);
            return;
          }
        }
        if (cleanUrl.startsWith('/LICENSES/')) {
          const rel = cleanUrl.slice('/LICENSES/'.length).replace(/^\/+/, '');
          const full = path.resolve(LICENSES_SRC, rel);
          if (
            full.startsWith(`${LICENSES_SRC}${path.sep}`) &&
            fs.existsSync(full) &&
            fs.statSync(full).isFile()
          ) {
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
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
        if (cleanUrl.startsWith('/texts/')) {
          const rel = cleanUrl.slice('/texts/'.length).replace(/^\/+/, '');
          const full = path.resolve(TEXTS_SRC, rel);
          if (
            full.startsWith(`${TEXTS_SRC}${path.sep}`) &&
            fs.existsSync(full) &&
            fs.statSync(full).isFile()
          ) {
            res.setHeader(
              'Content-Type',
              full.endsWith('.json') ? 'application/json; charset=utf-8' : 'application/octet-stream',
            );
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

      if (fs.existsSync(TEXTS_SRC)) {
        const distTexts = path.join(distDir, 'texts');
        fs.cpSync(TEXTS_SRC, distTexts, { recursive: true });
        // Keep the readable source JSON in git and compact only the distributed corpus.
        for (const entry of fs.readdirSync(distTexts, { recursive: true, withFileTypes: true })) {
          if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
          const file = path.join(entry.parentPath, entry.name);
          fs.writeFileSync(file, JSON.stringify(JSON.parse(fs.readFileSync(file, 'utf8'))));
        }
      }

      fs.writeFileSync(path.join(distDir, 'version.json'), versionJson, 'utf-8');
      copyLicenseFiles(distDir);
    },
  };
}

export default defineConfig(({ command }) => {
  const citiesHash = hashFileShort(path.join(GEO_SRC, 'cities.json.gz'));
  const tzHash = hashFileShort(path.join(GEO_SRC, 'tz-transitions.json.gz'));
  const gitSha = command === 'build' ? resolveGitSha() : 'dev';
  const builtAt = new Date().toISOString();
  const buildId =
    command === 'build'
      ? `${gitSha}-${builtAt.replace(/[-:TZ.]/g, '').slice(0, 14)}`
      : 'dev';

  const buildMeta: BuildMetaPayload = {
    buildId,
    gitSha,
    builtAt,
    citiesHash,
    tzHash,
    appVersion: APP_VERSION,
  };

  return {
    base: BASE_PATH,
    define: {
      __JYOTISH_BUILD_ID__: JSON.stringify(buildMeta.buildId),
      __JYOTISH_GIT_SHA__: JSON.stringify(buildMeta.gitSha),
      __JYOTISH_BUILT_AT__: JSON.stringify(buildMeta.builtAt),
      __JYOTISH_CITIES_HASH__: JSON.stringify(buildMeta.citiesHash),
      __JYOTISH_TZ_HASH__: JSON.stringify(buildMeta.tzHash),
      __JYOTISH_APP_VERSION__: JSON.stringify(buildMeta.appVersion),
    },
    plugins: [
      react(),
      staticDataAssetsPlugin(buildMeta),
      VitePWA({
        registerType: 'prompt',
        // Registered via appUpdater: immediate update check if already registered,
        // deferred registration on cold first visit so SW install never competes with cold boot.
        injectRegister: false,
        manifest: {
          id: BASE_PATH,
          name: preview ? 'Jyotish Workbench · New' : 'Jyotish Workbench — Ведическая астрология',
          short_name: preview ? 'Jyotish New' : 'Jyotish',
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
          // Workbox 7 matches scopes by substring, so only disable outdated cache cleanup on a
          // root PWA while a nested /newver/ PWA coexists on the same origin (publish === 'both').
          cleanupOutdatedCaches: !sharedParentPwa,
          // Activate explicitly via SKIP_WAITING (prompt / reload auto-activate),
          // then claim all open clients cleanly so controllerchange fires reliably across tabs.
          clientsClaim: true,
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          // Keep SW precache lean: core app shell, wasm, and tiny 41KB tzdb.
          // Heavy DE441 .se1 (2.03 MB) is owned exclusively by ephemeris.worker.ts in Cache Storage
          // ('jyotish-ephe-dataset') with streaming progress & pruning (no Workbox race!),
          // and version-hashed cities.json.gz (1.1 MB) uses CacheFirst runtime caching.
          // Keep the index and chapters directly referenced by the workbench available offline.
          globPatterns: [
            '**/*.{js,css,html,wasm,woff2}', 'apple-touch-icon.png', 'geo/tz-transitions.json.gz',
            'texts/manifest.json', 'texts/muhurta_chintamani/ch-{1,2,4}.json',
            'texts/bphs/ch-{3,6,7,8,11,26,32,34,36,37,46,51,66,72,74,75}.json',
            'LICENSE', 'NOTICE.md', 'LICENSES/**/*.txt', 'LICENSES/**/*.md',
          ],
          globIgnores: ['**/version.json'],
          navigateFallbackDenylist: [...(preview ? [] : [/^\/jyotis\/newver(?:\/|$)/]), /\/version\.json$/],
          runtimeCaching: [
            {
              urlPattern: /\/version\.json(\?.*)?$/,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /\/geo\/cities\.json\.gz(\?.*)?$/,
              handler: 'CacheFirst',
              options: {
                cacheName: channel + 'jyotish-cities-dataset',
                expiration: { maxEntries: 2, maxAgeSeconds: 60 * 60 * 24 * 90 },
              },
            },
            {
              urlPattern: /\/texts\/.*\.json(\?.*)?$/,
              handler: 'StaleWhileRevalidate',
              options: {
                // Do not serve pre-restoration chapters against the new manifest.
                cacheName: channel + 'jyotish-texts-v3',
                expiration: { maxEntries: 250, maxAgeSeconds: 60 * 60 * 24 * 90 },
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
  };
});
