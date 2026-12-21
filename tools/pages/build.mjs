import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (file) => readFileSync(file, 'utf8');
const config = JSON.parse(read(join(root, 'tools/pages/channels.json')));
const publish = process.env.JYOTISH_PUBLISH ?? config.publish;
assert(['both', 'stable', 'newver'].includes(publish), 'publish must be both, stable or newver');
assert.match(config.stableCommit, /^[0-9a-f]{40}$/);
assert.equal(new Date(config.stableBuiltAt).toISOString(), config.stableBuiltAt);
const base = '/jyotis/';
const pages = join(root, 'dist/pages');
const staging = mkdtempSync(join(tmpdir(), 'jyotish-pages-'));
const run = (cmd, args, cwd, env = {}) =>
  execFileSync(cmd, args, { cwd, env: { ...process.env, ...env }, stdio: 'inherit' });

function replaceOnce(file, needle, change) {
  const before = read(file);
  assert.equal(before.split(needle).length, 2, `Unexpected stable source: ${file}`);
  writeFileSync(file, before.replace(needle, () => change));
}

function stableSource() {
  const pinned = join(staging, 'stable');
  mkdirSync(pinned);
  const archive = join(staging, 'stable.tar');
  run('git', ['archive', '--format=tar', '--output', archive, config.stableCommit], root);
  run('tar', ['-xf', archive, '-C', pinned], root);
  // The original SW treated every nested URL as a visit to the old app.
  // Only adapt the entry point and hosting config. Never patch built files.
  const vite = join(pinned, 'apps/web/vite.config.ts');
  replaceOnce(vite, 'const builtAt = new Date().toISOString();',
    `const builtAt = '${config.stableBuiltAt}';`);
  replaceOnce(vite, 'cleanupOutdatedCaches: true,',
    'cleanupOutdatedCaches: false, skipWaiting: true,');
  replaceOnce(vite, 'navigateFallbackDenylist: [',
    'navigateFallbackDenylist: [/^\\/jyotis\\/newver(?:\\/|$)/, ');
  if (publish === 'both') {
    const html = join(pinned, 'apps/web/index.html');
    replaceOnce(html, '<head>', '<head>' + read(join(root, 'tools/pages/alias.html')));
  }
  run('pnpm', ['install', '--frozen-lockfile', '--prefer-offline'], pinned);
  return pinned;
}

function build(cwd, basePath, target) {
  const stable = cwd !== root;
  const isSharedParent = publish === 'both' && basePath === base;
  run('pnpm', ['build:web'], cwd, {
    VITE_BASE_PATH: basePath,
    ...(isSharedParent ? { VITE_SHARED_PARENT_PWA: '1' } : {}),
    ...(stable ? { GITHUB_SHA: config.stableCommit } : {}),
  });
  run('pnpm', ['check:bundle'], cwd);
  cpSync(join(cwd, 'apps/web/dist'), target, { recursive: true });
  const webmanifest = JSON.parse(read(join(target, 'manifest.webmanifest')));
  assert.equal(webmanifest.scope, basePath);
  assert.equal(webmanifest.start_url, basePath);
  assert.equal(webmanifest.id, basePath);
  assert(read(join(target, 'index.html')).includes(`src="${basePath}assets/`));
  const sw = read(join(target, 'sw.js'));
  if (basePath === base) {
    assert(!sw.includes('newver/assets/'), 'Nested build must not enter the parent precache');
    assert(sw.includes('newver'), 'Parent worker must ignore the nested route');
    assert.equal(read(join(target, 'index.html')).includes("url.searchParams.has('newver')"), publish === 'both');
    if (publish === 'newver') {
      assert(sw.includes('cleanupOutdatedCaches'), 'Single-channel root SW must clean outdated precaches');
    }
  }
  const sha = JSON.parse(read(join(target, 'version.json'))).gitSha;
  if (stable) {
    assert.equal(sha, config.stableCommit.slice(0, 7));
    assert(!sw.includes('texts/bphs/'));
    assert(!sw.includes('texts/muhurta_chintamani/'));
  } else {
    assert(sw.includes('texts/bphs/ch-6.json'));
    const manifest = JSON.parse(read(join(target, 'texts/manifest.json')));
    assert.equal(manifest.treatises.bphs.chapters.length, 97);
    let translated = 0;
    for (const chapter of manifest.treatises.bphs.chapters) {
      const doc = JSON.parse(read(join(target, 'texts', chapter.assetPath)));
      assert.equal(doc.edition, chapter.edition, chapter.assetPath);
      assert.equal(doc.passages.length, chapter.verseCount, chapter.assetPath);
      assert(
        doc.passages.every((v) => v.workingTranslation?.ru && v.workingTranslation.en),
        chapter.assetPath,
      );
      translated += doc.passages.length;
    }
    assert.equal(translated, 3938);
    assert.equal(manifest.treatises.muhurta_chintamani.chapters.length, 14);
    for (const chapter of [1, 2, 4]) assert(sw.includes(`texts/muhurta_chintamani/ch-${chapter}.json`));
    for (const rel of [
      'LICENSE',
      'NOTICE.md',
      'LICENSES/README.md',
      'LICENSES/AGPL-3.0-only.txt',
      'LICENSES/CC-BY-SA-4.0.txt',
      'LICENSES/CC-BY-4.0.txt',
      'LICENSES/MIT.txt',
      'LICENSES/OFL-1.1-Roboto.txt',
    ]) {
      assert(existsSync(join(target, rel)), `Missing license/notice file in built pages: ${rel}`);
    }
    const rootVersion = JSON.parse(read(join(root, 'package.json'))).version;
    const builtVersion = JSON.parse(read(join(target, 'version.json'))).appVersion;
    assert.equal(builtVersion, rootVersion, 'version.json appVersion must match root package.json');
  }
  console.log(`Verified ${basePath} ${sha}`);
}

try {
  // Assemble in two stages so the parent PWA never precaches nested assets.
  const assembled = join(staging, 'deploy');
  build(publish === 'newver' ? root : stableSource(), base, assembled);
  const child = join(assembled, 'newver');
  if (publish === 'both') {
    build(root, base + 'newver/', child);
  } else {
    // No second application. Retire its offline worker and keep old bookmarks useful.
    cpSync(join(root, 'tools/pages/retired'), child, { recursive: true });
    cpSync(join(assembled, 'version.json'), join(child, 'version.json'));
  }
  rmSync(pages, { recursive: true, force: true });
  cpSync(assembled, pages, { recursive: true });
} finally {
  rmSync(staging, { recursive: true, force: true });
}
