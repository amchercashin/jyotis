import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const assetsDir = path.resolve(__dirname, '../../apps/web/dist/assets');

const MAX_ENTRY_JS_KB = 450;
const MAX_GEO_WORKER_KB = 120;
const MAX_EPHE_WORKER_KB = 110;
const MAX_CSS_KB = 100;

if (!fs.existsSync(assetsDir)) {
  console.error(`[bundle-budget] Missing build output: ${assetsDir}. Run "pnpm build:web" first.`);
  process.exit(1);
}

const files = fs.readdirSync(assetsDir);

function findSingle(pattern, label) {
  const matches = files.filter((f) => pattern.test(f));
  if (matches.length !== 1) {
    console.error(`[bundle-budget] Expected 1 ${label} asset matching ${pattern}, found:`, matches);
    process.exit(1);
  }
  const file = matches[0];
  const bytes = fs.statSync(path.join(assetsDir, file)).size;
  return { file, kb: bytes / 1024 };
}

const checks = [
  { label: 'Main entry JS', ...findSingle(/^index-.*\.js$/, 'entry JS'), limitKb: MAX_ENTRY_JS_KB },
  {
    label: 'Geo index worker JS',
    ...findSingle(/^geoIndex\.worker-.*\.js$/, 'geo worker JS'),
    limitKb: MAX_GEO_WORKER_KB,
  },
  {
    label: 'Ephemeris worker JS',
    ...findSingle(/^ephemeris\.worker-.*\.js$/, 'ephemeris worker JS'),
    limitKb: MAX_EPHE_WORKER_KB,
  },
  { label: 'Main CSS', ...findSingle(/^index-.*\.css$/, 'CSS'), limitKb: MAX_CSS_KB },
];

// Also guard against accidental Node-builtin browser externalization shim regressions
const nodeShims = files.filter((f) => f.includes('vite-browser-external'));
let failed = false;

for (const c of checks) {
  const status = c.kb <= c.limitKb ? 'OK' : 'EXCEEDED';
  console.log(
    `[bundle-budget] ${status.padEnd(8)} ${c.label.padEnd(20)} ${c.kb.toFixed(1).padStart(6)} kB / ${c.limitKb} kB (${c.file})`,
  );
  if (c.kb > c.limitKb) failed = true;
}

if (nodeShims.length > 0) {
  console.error(
    `[bundle-budget] FAILED: unexpected Node-builtin browser shim chunk(s):`,
    nodeShims,
  );
  failed = true;
}

if (failed) {
  process.exit(1);
}
console.log('[bundle-budget] All asset budgets passed.');
