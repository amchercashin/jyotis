import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { resolvePediaPresentation, resolveWorkspaceLayout } from '../src/services/layoutMode.ts';
import { DEFAULT_UI_PREFS, loadUiPrefs, saveUiPrefs } from '../src/services/uiPrefs.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const APP_CSS = readFileSync(join(__dirname, '../src/styles/app.css'), 'utf8');

describe('Responsive multi-screen layout classifier (all popular screens & aspect ratios)', () => {
  it('routes ultrawide 21:9, super-ultrawide 32:9, and QHD 16:9 to 3-column studio by default', () => {
    for (const [w, h] of [
      [3440, 1320], // 21:9 UWQHD browser
      [2560, 980], // 21:9 UWFHD browser
      [3840, 1020], // 32:9 Super-Ultrawide
      [2560, 1340], // 16:9 QHD 1440p
    ] as const) {
      const res = resolveWorkspaceLayout(w, h, 'studio', false);
      expect(res.mode).toBe('studio-3col');
      expect(res.splitAnalytics).toBe(true);
      expect(res.separatePanchangaPanel).toBe(true);
      expect(res.canToggleDesktopLayout).toBe(true);
      expect(res.canPinDrawer).toBe(true);
      expect(res.isMobileViewport).toBe(false);
    }
  });

  it('switches to 1x4 panorama with aligned 3-col or 4-col dock when user selects panorama', () => {
    // 21:9 UWQHD, 32:9 SUW, and QHD 1440p have wide enough 4-chart rows for 4 aligned bottom cols
    expect(resolveWorkspaceLayout(3440, 1320, 'panorama').mode).toBe('panorama-4col');
    expect(resolveWorkspaceLayout(3840, 1020, 'panorama').mode).toBe('panorama-4col');
    expect(resolveWorkspaceLayout(2560, 1340, 'panorama').mode).toBe('panorama-4col');

    // 21:9 UWFHD (height-limited 495px charts -> 2066px row) and FHD 1920x980 align cleanly with 3 bottom cols
    expect(resolveWorkspaceLayout(2560, 980, 'panorama').mode).toBe('panorama-3col');
    expect(resolveWorkspaceLayout(1920, 980, 'panorama').mode).toBe('panorama-3col');

    // Compact laptops gracefully fall back to studio-2col even if panorama preference is saved
    const mbAir = resolveWorkspaceLayout(1440, 820, 'panorama');
    expect(mbAir.mode).toBe('studio-2col');
    expect(mbAir.effectivePanorama).toBe(false);
  });

  it('routes FHD 16:9 and standard/compact laptops to balanced 2-column studio cockpit', () => {
    for (const [w, h, expectPin] of [
      [1920, 980, true], // 16:9 FHD
      [1728, 1040, true], // MacBook Pro 16"
      [1520, 900, true], // MacBook Pro 14"
      [1440, 820, false], // MacBook Air 13/14" (drawer stays overlay so charts aren't crushed)
      [1366, 690, false], // Compact 1366x768 laptop
      [1280, 720, false], // Compact HD desktop
    ] as const) {
      const res = resolveWorkspaceLayout(w, h, 'studio', false);
      expect(res.mode).toBe('studio-2col');
      expect(res.splitAnalytics).toBe(false);
      expect(res.canPinDrawer).toBe(expectPin);
      expect(res.isMobileViewport).toBe(false);
    }
  });

  it('routes portrait monitors (9:16), tall split windows, and landscape tablets to stacked layout', () => {
    // Portrait QHD monitor (1440x2460) must NOT enter cramped horizontal side-by-side mode
    const portraitQhd = resolveWorkspaceLayout(1440, 2460, 'studio');
    expect(portraitQhd.mode).toBe('stacked');
    expect(portraitQhd.splitAnalytics).toBe(true);
    expect(portraitQhd.canPinDrawer).toBe(false);

    // Portrait FHD monitor (1080x1840) & iPad landscape (1180x820, 1024x768)
    for (const [w, h] of [
      [1080, 1840],
      [1280, 1340], // Half of QHD 2560x1440
      [1180, 820], // iPad Air landscape
      [1024, 768], // iPad 4:3 landscape
    ] as const) {
      const res = resolveWorkspaceLayout(w, h, 'studio');
      expect(res.mode).toBe('stacked');
      expect(res.isMobileViewport).toBe(false);
      expect(res.canPinDrawer).toBe(false);
    }
  });

  it('routes phone portrait, iPad portrait, and phone landscape cleanly to mobile modes', () => {
    for (const [w, h, narrow] of [
      [360, 800, true],
      [375, 667, true],
      [390, 844, true],
      [430, 932, false],
      [820, 1180, false], // iPad Air portrait
    ] as const) {
      const res = resolveWorkspaceLayout(w, h, 'studio');
      expect(res.mode).toBe('mobile-portrait');
      expect(res.isMobileViewport).toBe(true);
      expect(res.isMobileLandscape).toBe(false);
      expect(res.isNarrowScreen).toBe(narrow);
    }

    // Phone landscape (e.g. iPhone 14/15 844x390, Pro Max 932x430, SE 667x375)
    for (const [w, h] of [
      [844, 390],
      [932, 430],
      [667, 375],
    ] as const) {
      const res = resolveWorkspaceLayout(w, h, 'studio');
      expect(res.mode).toBe('mobile-landscape');
      expect(res.isMobileViewport).toBe(true);
      expect(res.isMobileLandscape).toBe(true);
    }
  });

  it('gracefully adapts when pinned drawer reduces available width near 3-column boundary', () => {
    // At 2240px without pinned drawer -> studio-3col; with 286px pinned drawer -> 1954px -> studio-2col
    expect(resolveWorkspaceLayout(2240, 1100, 'studio', false).mode).toBe('studio-3col');
    expect(resolveWorkspaceLayout(2240, 1100, 'studio', true).mode).toBe('studio-2col');
    // At 3440px even with pinned drawer -> stays studio-3col with plenty of room
    expect(resolveWorkspaceLayout(3440, 1320, 'studio', true).mode).toBe('studio-3col');
  });

  it('classifies Jyotishpedia presentation cleanly from phone (360px) to super-ultrawide (3840px)', () => {
    // Phones & iPad portrait -> dedicated full mobile screen
    expect(resolvePediaPresentation(390, 844, 'auto')).toBe('mobile-screen');
    expect(resolvePediaPresentation(820, 1180, 'auto')).toBe('mobile-screen');
    expect(resolvePediaPresentation(844, 390, 'auto')).toBe('mobile-screen');

    // Compact/standard laptops & tablets -> full workspace view (cannot dock without crushing charts)
    for (const [w, h] of [
      [1024, 768],
      [1280, 720],
      [1440, 820],
      [1728, 1040],
      [1440, 2460], // portrait monitor
    ] as const) {
      const lay = resolveWorkspaceLayout(w, h, 'studio', false, false);
      expect(lay.canDockPedia).toBe(false);
      expect(resolvePediaPresentation(w, h, 'auto')).toBe('workspace');
      expect(resolvePediaPresentation(w, h, 'docked')).toBe('workspace');
    }

    // FHD 1920x1080 -> full workspace by default, optional 520px dock when user toggles Dock
    const fhd = resolveWorkspaceLayout(1920, 1080, 'studio', false, false);
    expect(fhd.canDockPedia).toBe(true);
    expect(fhd.defaultPediaDocked).toBe(false);
    expect(fhd.pediaDockWidth).toBe(520);
    expect(resolvePediaPresentation(1920, 1080, 'auto')).toBe('workspace');
    expect(resolvePediaPresentation(1920, 1080, 'docked')).toBe('docked');
    const fhdDocked = resolveWorkspaceLayout(1920, 1080, 'studio', false, true);
    expect(fhdDocked.mode).toBe('studio-2col');
    expect(fhdDocked.canPinDrawer).toBe(false); // overlay drawer preserves charts + table fit

    // QHD 2560x1340 -> auto-docked 640px beside charts + analytics
    const qhd = resolveWorkspaceLayout(2560, 1340, 'studio', false, true);
    expect(qhd.canDockPedia).toBe(true);
    expect(qhd.defaultPediaDocked).toBe(true);
    expect(qhd.pediaDockWidth).toBe(640);
    expect(qhd.mode).toBe('studio-2col');
    expect(resolvePediaPresentation(2560, 1340, 'auto')).toBe('docked');
    expect(resolvePediaPresentation(2560, 1340, 'workspace')).toBe('workspace');

    // Ultrawide 3440x1320 & Super-Ultrawide 3840x1020 -> 760px docked WHILE keeping full 3-col studio!
    for (const [w, h] of [
      [3440, 1320],
      [3840, 1020],
    ] as const) {
      const uw = resolveWorkspaceLayout(w, h, 'studio', false, true);
      expect(uw.pediaDockWidth).toBe(760);
      expect(uw.mode).toBe('studio-3col');
      expect(uw.splitAnalytics).toBe(true);
      expect(uw.separatePanchangaPanel).toBe(true);
    }
  });

  it('persists desktopLayout and Jyotishpedia reader preferences safely in uiPrefs', () => {
    const store = new Map<string, string>();
    const prevStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
      },
    });
    try {
      expect(loadUiPrefs().desktopLayout).toBe('studio');
      expect(loadUiPrefs().pediaDockMode).toBe('auto');
      expect(loadUiPrefs().pediaReadingMode).toBe('parallel');
      saveUiPrefs({
        ...DEFAULT_UI_PREFS,
        desktopLayout: 'panorama',
        pediaDockMode: 'docked',
        pediaReadingMode: 'sanskrit',
        pediaSanskritScript: 'devanagari',
        pediaFontScale: 'lg',
      });
      const loaded = loadUiPrefs();
      expect(loaded.desktopLayout).toBe('panorama');
      expect(loaded.pediaDockMode).toBe('docked');
      expect(loaded.pediaReadingMode).toBe('sanskrit');
      expect(loaded.pediaSanskritScript).toBe('devanagari');
      expect(loaded.pediaFontScale).toBe('lg');
      store.set(
        'jyotish_ui_prefs_v1',
        JSON.stringify({
          desktopLayout: 'invalid_value',
          pediaDockMode: 'bogus',
          pediaFontScale: 'xl',
        }),
      );
      const fallback = loadUiPrefs();
      expect(fallback.desktopLayout).toBe('studio');
      expect(fallback.pediaDockMode).toBe('auto');
      expect(fallback.pediaFontScale).toBe('md');
    } finally {
      if (prevStorage) {
        Object.defineProperty(globalThis, 'localStorage', prevStorage);
      } else {
        delete (globalThis as Record<string, unknown>).localStorage;
      }
    }
  });

  it('defines CSS rules for all layout modes and prevents rail clipping / inspector containment traps on mobile', () => {
    for (const mode of [
      'studio-2col',
      'studio-3col',
      'panorama-3col',
      'panorama-4col',
      'stacked',
      'mobile-landscape',
    ]) {
      expect(APP_CSS).toMatch(new RegExp(`data-layout-mode=['"]${mode}['"]`));
    }
    // Activity rail safely scrolls instead of clipping on short viewports
    expect(APP_CSS).toMatch(/\.activity-rail\s*\{[^}]*overflow-y:\s*auto;/s);
    // Inspector container-type is scoped to desktop so mobile fixed InfoPopovers are never trapped
    expect(APP_CSS).toMatch(
      /@media\s*\(min-width:\s*821px\)\s*and\s*\(min-height:\s*501px\)\s*\{[^}]*\.inspector-panel\s*\{[^}]*container-type:\s*inline-size;/s,
    );
    // Fullscreen Jyotishpedia override MUST appear after all [data-layout-mode=...] rules so display:grid cannot beat display:none
    const lastModeMatch = [
      ...APP_CSS.matchAll(/\.workspace\[data-layout-mode=['"]stacked['"]\]/g),
    ].at(-1);
    const lastModeIdx = lastModeMatch?.index ?? -1;
    const pediaFullscreenIdx = APP_CSS.indexOf(
      '.workspace.pedia-fullscreen[data-layout-mode] > .workspace-canvas',
    );
    expect(pediaFullscreenIdx).toBeGreaterThan(lastModeIdx);
  });
});
