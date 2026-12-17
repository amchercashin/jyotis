// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleTabStripKeyDown } from '../src/components/AnalyticsWorkspace.tsx';
import { ModeSwitch } from '../src/components/ModeSwitch.tsx';
import { buildSimpleTodayQuery } from '../src/utils/simpleToday.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const WEB_ROOT = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(WEB_ROOT, rel), 'utf8');

afterEach(() => {
  cleanup();
});

describe('W3: constant Simple / Astrologer switch (U1)', () => {
  it('renders a two-option group with real aria-pressed state and reports the chosen mode', () => {
    const onChange = vi.fn();
    const { rerender } = render(<ModeSwitch mode="astrologer" locale="ru" onChange={onChange} />);

    expect(screen.getByRole('group', { name: 'Режим интерфейса' })).toBeTruthy();
    const simple = screen.getByRole('button', { name: 'Простой' });
    const astrologer = screen.getByRole('button', { name: 'Астролог' });
    expect(simple.getAttribute('aria-pressed')).toBe('false');
    expect(astrologer.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(simple);
    expect(onChange).toHaveBeenCalledWith('simple');

    rerender(<ModeSwitch mode="simple" locale="ru" onChange={onChange} />);
    expect(screen.getByRole('button', { name: 'Простой' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(screen.getByRole('button', { name: 'Астролог' }).getAttribute('aria-pressed')).toBe(
      'false',
    );
  });

  it('is a permanent part of the desktop rail and the mobile topbar/menu (no demo-only path)', () => {
    const rail = read('src/components/ActivityRail.tsx');
    const topbar = read('src/components/MobileTopbar.tsx');
    const analytics = read('src/components/AnalyticsWorkspace.tsx');
    const app = read('src/App.tsx');

    expect(rail).toContain('ModeSwitch');
    expect(topbar).toContain('ModeSwitch');
    expect(topbar).toContain('mode-badge');
    expect(app).toContain('<ActivityRail');
    expect(app).toContain('onChangeExperienceMode');
    // Dead branch removed: there is no direct Simple-only button hidden behind the preset ternary.
    expect(analytics).not.toContain('onSwitchToSimpleMode');
    expect(analytics).not.toContain('Switch to Simple mode');
  });

  it('mobile Table/Dasha navigation asks before leaving Simple instead of switching silently', () => {
    const app = read('src/App.tsx');
    expect(app).toContain('handleMobileNav');
    expect(app).toContain('open in Astrologer mode');
    expect(app).toContain('открываются в режиме астролога');
    // Old silent setExperienceMode('astrologer') calls in the bottom-nav handlers are gone.
    const bottomNav = app.slice(app.indexOf('MOBILE BOTTOM NAVIGATION'));
    expect(bottomNav).not.toContain("prefs.setExperienceMode('astrologer')");
    expect(bottomNav).toContain("handleMobileNav('table', 'table')");
    expect(bottomNav).toContain("handleMobileNav('dasha', 'dasha')");
  });
});

describe('W3: Simple "today" is never the event-date sky (U3)', () => {
  it('builds the today query from nowJd and ignores any event-date value', () => {
    const observer = { latitude: 55.75, longitude: 37.62 };
    const config = { whatever: true } as never;
    const withStrayEventDate = {
      experienceMode: 'simple' as const,
      chartReady: true,
      nowJd: 2461380.5,
      observer,
      config,
      ephe: 'ready',
      // Legacy input from the previous implementation; must be ignored.
      eventJd: 2458863.5,
    };
    const query = buildSimpleTodayQuery(withStrayEventDate as never);
    expect(query).not.toBeNull();
    expect(query?.request.jdUt).toBe(2461380.5);
    expect(query?.request.jdUt).not.toBe(2458863.5);
    expect(query?.request.observer).toEqual(observer);

    expect(
      buildSimpleTodayQuery({ ...withStrayEventDate, experienceMode: 'astrologer' } as never),
    ).toBeNull();
    expect(buildSimpleTodayQuery({ ...withStrayEventDate, chartReady: false } as never)).toBeNull();
  });

  it('App wires Simple to the now-based query and passes explicit date/place labels', () => {
    const app = read('src/App.tsx');
    const transitHook = read('src/hooks/useTransitState.ts');
    expect(app).toContain('useTransitState');
    expect(app).toContain('todayDateLabel={simpleTodayDate}');
    expect(app).toContain('todayPlaceLabel={simpleTodayPlace}');
    expect(app).toContain('transitSky={simpleTodaySky}');
    expect(transitHook).toContain('buildSimpleTodayQuery');
    // The transit overlay (event-date) query no longer includes Simple mode.
    const overlayBlock = transitHook.slice(
      transitHook.indexOf('const transitOverlayQuery = useMemo'),
      transitHook.indexOf('const chartTransitSky'),
    );
    expect(overlayBlock).not.toContain("experienceMode === 'simple'");
    expect(overlayBlock).toContain('transitsLayerEnabled');
  });
});

describe('W3: print, reduced-motion, focus and contrast hardening (U7/U8/U9)', () => {
  const css = read('src/styles/app.css');
  const indexHtml = read('index.html');

  it('does not hide the workspace for native Cmd/Ctrl+P before the print sheet exists', () => {
    expect(css).toMatch(/html:has\(\.print-sheet\) \.workspace/);
    expect(css).toMatch(/html:not\(:has\(\.print-sheet\)\) \.workspace/);
    expect(css).toMatch(/html:not\(:has\(\.print-sheet\)\)[\s\S]*overflow:\s*visible;/);
    expect(css).toMatch(/@media print\s*\{/);
  });

  it('adds global focus-visible, reduced-motion and paper-theme contrast fixes', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain(
      ':where(a[href], button, input, select, textarea, summary, [tabindex]):focus-visible',
    );
    expect(css).toContain('--muted: #5f665f;');
    expect(css).toContain('--drishti-stroke: #93601a;');
    expect(css).toContain('--control-border: #8a8175;');
    expect(css).toContain('border: 1px solid var(--control-border);');
    // Old 10.1px compressed analytics tabs are gone.
    expect(css).not.toContain('font-size: 10.1px');
    expect(css).toMatch(/\.rail-btn\s*\{[^}]*font-size:\s*12px;/s);
    // Touch hit-area section exists.
    expect(css).toContain('@media (pointer: coarse)');
    // Boot reduced-motion kept; a global app-level rule now exists too.
    expect(indexHtml).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('.sr-only');
    expect(css).toContain('.skip-link');
  });

  it('adds a main landmark, one h1 and a skip link', () => {
    const app = read('src/App.tsx');
    expect(app).toContain('id="main-workspace"');
    expect(app).toContain('<main');
    expect(app).toContain('</main>');
    expect(app).toContain('className="skip-link"');
    expect(app).toContain('<h1 className="sr-only">');
  });

  it('renames the mobile Dasha tab and splits mobile input/DB into segments', () => {
    const terms = read('src/i18n/terms.ts');
    const app = read('src/App.tsx');
    const sidebar = read('src/components/AppSidebar.tsx');
    expect(terms).toMatch(/dashaTab: 'Даши'/);
    expect(terms).toMatch(/dashaTab: 'Dashas'/);
    expect(sidebar).toContain('mobile-db-tabs');
    expect(app).toContain("setMobileDbTab('data')");
    expect(app).toContain("setMobileDbTab('saved')");
    expect(sidebar).toContain('hideViewTabs={isMobileViewport}');
  });
});

describe('W3: honest task preset (U5)', () => {
  it('marks manual slot/layer/table changes as custom and clears a stale focus house', () => {
    const app = read('src/App.tsx');
    const analytics = read('src/components/AnalyticsWorkspace.tsx');
    const prefs = read('src/services/uiPrefs.ts');

    expect(app).toContain('setPresetCustom(true)');
    expect(app).toContain('setPresetCustom(false)');
    expect(app).toContain('setInspectedHouse(preset.focusHouse ?? null)');
    expect(app).toContain("leavesThroughHouse || (activePresetId === 'simple' && !presetCustom)");
    expect(app).toContain('markPresetCustom');
    expect(app).toContain('handleChangeChartSlot');
    expect(app).toContain('handleToggleLayer');
    expect(app).toContain('handleChangeTableView');
    expect(analytics).toContain('Задача: вручную');
    expect(analytics).toContain('Раскладка изменена вручную');
    expect(prefs).toContain('activePresetId');
    expect(prefs).toContain('presetCustom');
    expect(app).toContain('WORKFLOW_PRESETS');
  });
});

describe('W3: "Проверить UTC" is reachable and focuses the field (U9)', () => {
  it('hides the duplicate badge under the open overlay drawer and focuses the UTC input', () => {
    const app = read('src/App.tsx');
    const analytics = read('src/components/AnalyticsWorkspace.tsx');
    const drawer = read('src/components/BirthDataDrawer.tsx');
    expect(analytics).toContain("activeDrawer !== 'input' && sensitivityBadge");
    expect(app).toContain('focusUtcField');
    expect(app).toContain("document.querySelector<HTMLInputElement>('[data-utc-offset-input]')");
    expect(drawer).toContain('data-utc-offset-input="true"');
    expect(drawer).toContain('Часовой пояс (UTC), формат ±ЧЧ:ММ');
  });
});

describe('UX/a11y polish: unified tab order, keyboard toolbar navigation, live toast & link styling', () => {
  it('keeps unified tab order (yogas -> panchanga -> notes) and Dasha panel naming across all layouts', () => {
    const analytics = read('src/components/AnalyticsWorkspace.tsx');
    const extraPanel = analytics.slice(
      analytics.indexOf('const renderPanchangaNotesPanel = () =>'),
      analytics.indexOf('const renderDedicatedDashaPanel = () =>'),
    );
    const yogasIdx = extraPanel.indexOf("onChangeExtraTab('yogas')");
    const panchangaIdx = extraPanel.indexOf("onChangeExtraTab('panchanga')");
    const notesIdx = extraPanel.indexOf("onChangeExtraTab('notes')");
    expect(yogasIdx).toBeGreaterThan(-1);
    expect(panchangaIdx).toBeGreaterThan(yogasIdx);
    expect(notesIdx).toBeGreaterThan(panchangaIdx);

    const dashaStart = analytics.indexOf('const renderDedicatedDashaPanel = () =>');
    const dedicatedDasha = analytics.slice(dashaStart, analytics.indexOf('return (', dashaStart));
    expect(dedicatedDasha).toContain('Даши и транзиты');
    expect(dedicatedDasha).toContain('Dashas & transits');
    expect(dedicatedDasha).not.toContain('Вимшоттари и транзиты');

    // Non-split yogas tab shares the same ✦ icon prefix as split layouts, and Notes Save respects saveBlocked.
    expect(analytics).toContain('✦ {t.yogasTab}');
    expect(analytics).toContain('disabled={saveBlocked}');
    expect(analytics.match(/role="toolbar"/g)?.length ?? 0).toBeGreaterThanOrEqual(5);
  });

  it('cycles focus across toolbar buttons with ArrowRight, ArrowLeft, Home and End', () => {
    render(
      <div role="toolbar" aria-label="Tabs" onKeyDown={handleTabStripKeyDown}>
        <button type="button">One</button>
        <button type="button">Two</button>
        <button type="button" disabled>
          Disabled
        </button>
        <button type="button">Three</button>
      </div>,
    );
    const one = screen.getByRole('button', { name: 'One' });
    const two = screen.getByRole('button', { name: 'Two' });
    const three = screen.getByRole('button', { name: 'Three' });

    one.focus();
    fireEvent.keyDown(one, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(two);

    // Skips disabled button automatically
    fireEvent.keyDown(two, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(three);

    // Wraps to first
    fireEvent.keyDown(three, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(one);

    // Wraps backward to last
    fireEvent.keyDown(one, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(three);

    fireEvent.keyDown(three, { key: 'Home' });
    expect(document.activeElement).toBe(one);

    fireEvent.keyDown(one, { key: 'End' });
    expect(document.activeElement).toBe(three);
  });

  it('adds polite atomic live-region attributes to toasts and styles AppVersionCard links', () => {
    const overlays = read('src/components/AppOverlays.tsx');
    const storageCss = read('src/components/storageCard.css');
    expect(overlays).toContain(
      'className="toast no-print" role="status" aria-live="polite" aria-atomic="true"',
    );
    expect(storageCss).toContain('.app-version-links a');
    expect(storageCss).toContain('color: var(--accent);');
  });

  it('never opens the astrologer mobile GrahaInspector bottom sheet while in Simple mode', () => {
    const app = read('src/App.tsx');
    const sheetBlock = app.slice(
      app.indexOf('const mobileSheetOpen = Boolean('),
      app.indexOf('useFocusTrap(mobileSheetRef, mobileSheetOpen);'),
    );
    expect(sheetBlock).toContain("prefs.experienceMode !== 'simple'");
  });
});
