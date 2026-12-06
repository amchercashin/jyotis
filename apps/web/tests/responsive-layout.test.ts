import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { resolveWorkspaceLayout } from '../src/services/layoutMode.ts';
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

  it('persists desktopLayout preference safely in uiPrefs', () => {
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
      saveUiPrefs({ ...DEFAULT_UI_PREFS, desktopLayout: 'panorama' });
      expect(loadUiPrefs().desktopLayout).toBe('panorama');
      store.set('jyotish_ui_prefs_v1', JSON.stringify({ desktopLayout: 'invalid_value' }));
      expect(loadUiPrefs().desktopLayout).toBe('studio');
    } finally {
      if (prevStorage) {
        Object.defineProperty(globalThis, 'localStorage', prevStorage);
      } else {
        delete (globalThis as Record<string, unknown>).localStorage;
      }
    }
  });

  it('defines CSS rules for all layout modes and prevents rail clipping / inspector containment traps on mobile', () => {
    for (const mode of ['studio-2col', 'studio-3col', 'panorama-3col', 'panorama-4col', 'stacked', 'mobile-landscape']) {
      expect(APP_CSS).toContain(`data-layout-mode='${mode}'`);
    }
    // Activity rail safely scrolls instead of clipping on short viewports
    expect(APP_CSS).toMatch(/\.activity-rail\s*\{[^}]*overflow-y:\s*auto;/s);
    // Inspector container-type is scoped to desktop so mobile fixed InfoPopovers are never trapped
    expect(APP_CSS).toMatch(
      /@media\s*\(min-width:\s*821px\)\s*and\s*\(min-height:\s*501px\)\s*\{[^}]*\.inspector-panel\s*\{[^}]*container-type:\s*inline-size;/s,
    );
  });
});
