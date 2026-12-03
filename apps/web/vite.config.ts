import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EPHE_SRC = path.resolve(
  __dirname,
  '../../packages/ephemeris-swisseph-wasm/ephe',
);
const WASM_SRC = path.resolve(
  __dirname,
  '../../packages/ephemeris-swisseph-wasm/wasm/swisseph.wasm',
);

/**
 * Serves /ephe/* and /wasm/swisseph.wasm in dev and copies them to dist/ on build
 * without duplicating binary files in the repository.
 */
function swissephAssetsPlugin(): Plugin {
  return {
    name: 'swisseph-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url === '/wasm/swisseph.wasm') {
          res.setHeader('Content-Type', 'application/wasm');
          fs.createReadStream(WASM_SRC).pipe(res);
          return;
        }
        if (req.url?.startsWith('/ephe/')) {
          const filename = path.basename(req.url);
          const full = path.join(EPHE_SRC, filename);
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
      const distWasm = path.join(distDir, 'wasm');
      fs.mkdirSync(distEphe, { recursive: true });
      fs.mkdirSync(distWasm, { recursive: true });
      fs.copyFileSync(WASM_SRC, path.join(distWasm, 'swisseph.wasm'));
      for (const file of fs.readdirSync(EPHE_SRC)) {
        fs.copyFileSync(path.join(EPHE_SRC, file), path.join(distEphe, file));
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), swissephAssetsPlugin()],
  worker: {
    format: 'es',
  },
  optimizeDeps: {
    exclude: ['@jyotish/ephemeris-swisseph-wasm'],
  },
});
