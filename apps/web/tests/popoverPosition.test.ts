import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { computePopoverLayout } from '../src/utils/popoverPosition.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const WEB_ROOT = join(__dirname, '..');

describe('computePopoverLayout (viewport collision & anti-clipping)', () => {
  it('clamps left-aligned "Combust ^" badge with align="right" inside viewport without left clipping', () => {
    // Reproduces the exact bug reported by users: "Сожжена ^" badge on the left edge of right-pane
    // (or narrow viewport) with align="right" and width=280 previously overflowed left past container.
    const layout = computePopoverLayout({
      anchor: { top: 140, left: 20, right: 112, bottom: 164, width: 92, height: 24 },
      preferredWidth: 280,
      measuredHeight: 160,
      viewportWidth: 1280,
      viewportHeight: 800,
      preferredAlign: 'right',
      preferredSide: 'bottom',
    });

    expect(layout.left).toBeGreaterThanOrEqual(12);
    expect(layout.left + layout.width).toBeLessThanOrEqual(1280 - 12);
    expect(layout.placement).toBe('bottom');
    expect(layout.top).toBe(170);
    expect(layout.isAnchorOffscreen).toBe(false);
  });

  it('clamps right-aligned timezone info button inside narrow drawer without right clipping', () => {
    // Reproduces timezone ⓘ near right edge of viewport/drawer with align="left"
    const layout = computePopoverLayout({
      anchor: { top: 420, left: 1160, right: 1180, bottom: 440, width: 20, height: 20 },
      preferredWidth: 310,
      measuredHeight: 180,
      viewportWidth: 1200,
      viewportHeight: 800,
      preferredAlign: 'left',
      preferredSide: 'bottom',
    });

    expect(layout.left + layout.width).toBeLessThanOrEqual(1200 - 12);
    expect(layout.left).toBeGreaterThanOrEqual(12);
  });

  it('flips upward when anchor is near the bottom edge of the viewport', () => {
    const layout = computePopoverLayout({
      anchor: { top: 730, left: 900, right: 980, bottom: 754, width: 80, height: 24 },
      preferredWidth: 300,
      measuredHeight: 200,
      viewportWidth: 1280,
      viewportHeight: 800,
      preferredAlign: 'right',
      preferredSide: 'bottom',
    });

    expect(layout.placement).toBe('top');
    expect(layout.top).toBeGreaterThanOrEqual(12);
    expect(layout.top + 200).toBeLessThanOrEqual(730);
  });

  it('constrains width and height safely on a 360px narrow screen', () => {
    const layout = computePopoverLayout({
      anchor: { top: 200, left: 260, right: 340, bottom: 224, width: 80, height: 24 },
      preferredWidth: 376,
      measuredHeight: 420,
      viewportWidth: 360,
      viewportHeight: 640,
      preferredAlign: 'right',
    });

    expect(layout.width).toBeLessThanOrEqual(360 - 24);
    expect(layout.left).toBe(12);
    expect(layout.left + layout.width).toBeLessThanOrEqual(360 - 12);
    expect(layout.maxHeight).toBeLessThanOrEqual(640 - 24);
  });

  it('detects when anchor has scrolled completely offscreen', () => {
    const layout = computePopoverLayout({
      anchor: { top: -40, left: 200, right: 260, bottom: -16, width: 60, height: 24 },
      preferredWidth: 300,
      measuredHeight: 160,
      viewportWidth: 1280,
      viewportHeight: 800,
    });

    expect(layout.isAnchorOffscreen).toBe(true);
  });

  it('InfoPopover and HoverTooltip render via React createPortal into document.body', () => {
    const infoSrc = readFileSync(join(WEB_ROOT, 'src/components/InfoPopover.tsx'), 'utf8');
    const hoverSrc = readFileSync(join(WEB_ROOT, 'src/components/HoverTooltip.tsx'), 'utf8');
    expect(infoSrc).toContain('createPortal(');
    expect(infoSrc).toContain('document.body');
    expect(hoverSrc).toContain('createPortal(');
    expect(hoverSrc).toContain('document.body');
  });
});
