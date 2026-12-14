import { type MutableRefObject, useEffect, useRef, useState } from 'react';
import type { FamousChartEntry } from '../data/roddenMeta.ts';
import { type Locale, UI_TEXT } from '../i18n/terms.ts';
import { type AppUpdateSnapshot, sharedAppUpdater } from '../services/appUpdater.ts';
import { channelTitle } from '../services/channel.ts';
import { buildPrintDocumentTitle, type DrawerTab } from '../utils/chartHelpers.ts';

interface UseAppWindowEffectsParams {
  locale: Locale;
  dirty: boolean;
  displayChartTitle: string;
  birthDate: string;
  anonymize: boolean;
  activeDrawer: DrawerTab;
  effectiveDrawerPinned: boolean;
  onCloseDrawer: () => void;
  mobileMenuOpen: boolean;
  onCloseMobileMenu: () => void;
  mobileSheetOpen: boolean;
  onCloseMobileSheet: () => void;
  activeIdRef: MutableRefObject<string>;
  famousById: ReadonlyMap<string, FamousChartEntry>;
  reLocalizeFamousIfUntouched: (entry: FamousChartEntry | undefined, locale: Locale) => void;
}

/**
 * Coordinates global document/window bindings for App:
 * document lang/title + print-title swap, SW updater snapshot + dirty guard,
 * and Escape / outside-pointer dismissal for transient drawers and sheets.
 */
export function useAppWindowEffects({
  locale,
  dirty,
  displayChartTitle,
  birthDate,
  anonymize,
  activeDrawer,
  effectiveDrawerPinned,
  onCloseDrawer,
  mobileMenuOpen,
  onCloseMobileMenu,
  mobileSheetOpen,
  onCloseMobileSheet,
  activeIdRef,
  famousById,
  reLocalizeFamousIfUntouched,
}: UseAppWindowEffectsParams): AppUpdateSnapshot {
  const [updateSnapshot, setUpdateSnapshot] = useState<AppUpdateSnapshot>(() =>
    sharedAppUpdater.getSnapshot(),
  );

  // Document lang/title & re-localize active untouched Famous Library chart on locale toggle
  const reLocalizeRef = useRef(reLocalizeFamousIfUntouched);
  reLocalizeRef.current = reLocalizeFamousIfUntouched;
  const famousByIdRef = useRef(famousById);
  famousByIdRef.current = famousById;
  const prevLocaleRef = useRef(locale);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = channelTitle(UI_TEXT[locale].pageTitle, locale);
    if (prevLocaleRef.current !== locale) {
      prevLocaleRef.current = locale;
      reLocalizeRef.current(famousByIdRef.current.get(activeIdRef.current), locale);
    }
  }, [locale, activeIdRef]);

  // Keep PDF filename clean and privacy-safe even when invoked directly via Cmd+P / Ctrl+P
  useEffect(() => {
    const onBeforePrint = () => {
      document.title = buildPrintDocumentTitle(displayChartTitle, birthDate, anonymize, locale);
    };
    const onAfterPrint = () => {
      document.title = channelTitle(UI_TEXT[locale].pageTitle, locale);
    };
    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', onAfterPrint);
    return () => {
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', onAfterPrint);
    };
  }, [displayChartTitle, birthDate, anonymize, locale]);

  // App updater & unsaved-edits guard
  useEffect(() => {
    sharedAppUpdater.init();
    return sharedAppUpdater.subscribe(setUpdateSnapshot);
  }, []);
  useEffect(() => {
    sharedAppUpdater.setHasUnsavedEdits(dirty);
  }, [dirty]);

  // Escape dismissal for desktop unpinned drawer
  useEffect(() => {
    if (!activeDrawer || effectiveDrawerPinned) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseDrawer();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeDrawer, effectiveDrawerPinned, onCloseDrawer]);

  // Escape & outside pointer dismissal for mobile overflow menu
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobileMenu();
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('.overflow-anchor')) {
        onCloseMobileMenu();
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, [mobileMenuOpen, onCloseMobileMenu]);

  // Escape dismissal for mobile Graha Inspector bottom sheet
  useEffect(() => {
    if (!mobileSheetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobileSheet();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileSheetOpen, onCloseMobileSheet]);

  return updateSnapshot;
}
