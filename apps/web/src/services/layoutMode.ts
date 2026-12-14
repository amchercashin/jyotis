import type { PediaDockMode } from '@jyotish/knowledge/routing';

export type DesktopLayoutPreference = 'studio' | 'panorama';

export type WorkspaceLayoutMode =
  | 'mobile-portrait'
  | 'mobile-landscape'
  | 'stacked'
  | 'studio-2col'
  | 'studio-3col'
  | 'panorama-3col'
  | 'panorama-4col';

export type PediaPresentationMode = 'mobile-screen' | 'workspace' | 'docked';

export interface WorkspaceLayoutInfo {
  mode: WorkspaceLayoutMode;
  isMobileViewport: boolean;
  isMobileLandscape: boolean;
  isNarrowScreen: boolean;
  canToggleDesktopLayout: boolean;
  effectivePanorama: boolean;
  canPinDrawer: boolean;
  /** Dedicated Vimshottari Dasha panel visible simultaneously beside table & inspector */
  splitAnalytics: boolean;
  /** Separate Panchanga / Notes panel (below table in studio-3col/stacked, 4th col in panorama-4col) */
  separatePanchangaPanel: boolean;
  /** Viewport is wide enough to dock Jyotishpedia side-by-side next to charts & analytics */
  canDockPedia: boolean;
  /** Ultrawide / QHD viewports default to docked side-by-side Jyotishpedia */
  defaultPediaDocked: boolean;
  /** Pixel width reserved for docked Jyotishpedia when docked side-by-side */
  pediaDockWidth: number;
  /** True when Jyotishpedia is currently docked beside the charts workspace */
  effectivePediaDocked: boolean;
}

const PINNED_DRAWER_WIDTH = 286;

export function computePediaDockCapabilities(
  width: number,
  height: number,
): {
  canDockPedia: boolean;
  defaultPediaDocked: boolean;
  pediaDockWidth: number;
} {
  const safeW = Math.max(1, Number.isFinite(width) ? width : 1440);
  const safeH = Math.max(1, Number.isFinite(height) ? height : 900);
  const aspect = safeW / safeH;

  const isMobileLandscape = safeW <= 960 && safeH <= 500 && aspect >= 1.2;
  const isMobilePortrait = !isMobileLandscape && safeW <= 820;
  const isMobileViewport = isMobilePortrait || isMobileLandscape;

  const canDockPedia = !isMobileViewport && safeW >= 1800 && safeH >= 560 && aspect >= 1.3;
  const defaultPediaDocked = canDockPedia && safeW >= 2160;

  let pediaDockWidth = 0;
  if (canDockPedia) {
    if (safeW >= 3000) {
      pediaDockWidth = 760;
    } else if (safeW >= 2400) {
      pediaDockWidth = 640;
    } else if (safeW >= 2160) {
      pediaDockWidth = 580;
    } else {
      pediaDockWidth = 520;
    }
  }

  return { canDockPedia, defaultPediaDocked, pediaDockWidth };
}

export function resolvePediaPresentation(
  width: number,
  height: number,
  dockPref: PediaDockMode = 'auto',
): PediaPresentationMode {
  const safeW = Math.max(1, Number.isFinite(width) ? width : 1440);
  const safeH = Math.max(1, Number.isFinite(height) ? height : 900);
  const aspect = safeW / safeH;
  const isMobileLandscape = safeW <= 960 && safeH <= 500 && aspect >= 1.2;
  const isMobilePortrait = !isMobileLandscape && safeW <= 820;
  if (isMobilePortrait || isMobileLandscape) {
    return 'mobile-screen';
  }
  const caps = computePediaDockCapabilities(safeW, safeH);
  if (!caps.canDockPedia) return 'workspace';
  if (dockPref === 'docked') return 'docked';
  if (dockPref === 'workspace') return 'workspace';
  return caps.defaultPediaDocked ? 'docked' : 'workspace';
}

/**
 * Pure, deterministic viewport -> layout classifier shared across React UI and unit tests.
 * Handles all popular screen sizes & aspect ratios:
 * - Phones portrait (360..430px) & iPad portrait (768..820px)
 * - Phones landscape (e.g. 844x390, 932x430, 667x375)
 * - Tablets landscape (1024x768, 1180x820) & Portrait monitors (1080x1840, 1440x2460)
 * - Compact & standard laptops (1280x720, 1366x690, 1440x820, 1512x900, 1728x1040, 1920x980)
 * - QHD 16:9 (2560x1340), Ultrawide 21:9 (2560x980, 3440x1320), Super-Ultrawide 32:9 (3840x1020)
 */
export function resolveWorkspaceLayout(
  width: number,
  height: number,
  desktopLayout: DesktopLayoutPreference = 'studio',
  hasPinnedDrawerOpen = false,
  hasDockedPediaOpen = false,
): WorkspaceLayoutInfo {
  const safeW = Math.max(1, Number.isFinite(width) ? width : 1440);
  const safeH = Math.max(1, Number.isFinite(height) ? height : 900);
  const aspect = safeW / safeH;

  // Short landscape phone viewports (e.g. iPhone 844x390, 932x430, 667x375)
  const isMobileLandscape = safeW <= 960 && safeH <= 500 && aspect >= 1.2;
  const isMobilePortrait = !isMobileLandscape && safeW <= 820;
  const isMobileViewport = isMobilePortrait || isMobileLandscape;
  const isNarrowScreen = safeW < 430;

  const { canDockPedia, defaultPediaDocked, pediaDockWidth } = computePediaDockCapabilities(
    safeW,
    safeH,
  );
  const effectivePediaDocked = hasDockedPediaOpen && canDockPedia;
  const widthAfterPedia = effectivePediaDocked ? safeW - pediaDockWidth : safeW;

  // Side-by-side desktop cockpit requires sufficient width, landscape aspect ratio, and height
  const isDesktopLandscape =
    !isMobileViewport && widthAfterPedia >= 1240 && safeH >= 520 && aspect >= 1.1;

  // Pinned drawer only pushes layout aside when enough room remains so charts are never crushed
  const canPinDrawer =
    !isMobileViewport && widthAfterPedia >= 1520 && safeH >= 520 && aspect >= 1.1;

  // Effective horizontal width available to the chart + analytics canvas
  const effectiveW =
    hasPinnedDrawerOpen && canPinDrawer ? widthAfterPedia - PINNED_DRAWER_WIDTH : widthAfterPedia;

  // 1x4 Panorama toggle is offered on wide landscape viewports with enough vertical room for bottom dock
  const canToggleDesktopLayout =
    !isMobileViewport && widthAfterPedia >= 1560 && safeH >= 660 && aspect >= 1.35;
  const effectivePanorama =
    desktopLayout === 'panorama' && canToggleDesktopLayout && effectiveW >= 1520;

  let mode: WorkspaceLayoutMode;
  if (isMobileLandscape) {
    mode = 'mobile-landscape';
  } else if (isMobilePortrait) {
    mode = 'mobile-portrait';
  } else if (effectivePanorama) {
    // Choose 4-col vs 3-col bottom dock so bottom dock aligns flush with the 4 panoramic charts above
    const canvasCap = Math.min(effectiveW, 2740);
    const estChartSq = Math.min((canvasCap - 130) / 4, safeH - 503, 640);
    const estChartRowW = estChartSq * 4 + 74;
    mode = effectiveW >= 2480 && estChartRowW >= 2100 ? 'panorama-4col' : 'panorama-3col';
  } else if (!isDesktopLandscape) {
    // Stacked layout: tablets landscape (1024x768, 1180x820), portrait monitors (1080x1840, 1440x2460), tall split windows
    mode = 'stacked';
  } else if (effectiveW >= 2160) {
    // Wide QHD / Ultrawide 21:9 / Super-Ultrawide 32:9: 2x2 full-height charts + 2 balanced analytics columns
    mode = 'studio-3col';
  } else {
    // Standard landscape desktop / laptop: 2x2 charts + 1 balanced right analytics column
    mode = 'studio-2col';
  }

  const splitAnalytics =
    mode === 'studio-3col' ||
    mode === 'panorama-3col' ||
    mode === 'panorama-4col' ||
    (mode === 'stacked' && effectiveW >= 1240);

  const separatePanchangaPanel =
    mode === 'studio-3col' ||
    mode === 'panorama-4col' ||
    (mode === 'stacked' && effectiveW >= 1240);

  return {
    mode,
    isMobileViewport,
    isMobileLandscape,
    isNarrowScreen,
    canToggleDesktopLayout,
    effectivePanorama,
    canPinDrawer,
    splitAnalytics,
    separatePanchangaPanel,
    canDockPedia,
    defaultPediaDocked,
    pediaDockWidth,
    effectivePediaDocked,
  };
}
