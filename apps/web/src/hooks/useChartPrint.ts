import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { type Locale, UI_TEXT } from '../i18n/terms.ts';
import { channelTitle } from '../services/channel.ts';
import { getIsStandalone, getPlatform } from '../services/storageProtection.ts';
import { buildPrintDocumentTitle } from '../utils/chartHelpers.ts';
import type { useChartEditor } from './useChartEditor.ts';
import type { ShowToastFn } from './useToast.ts';

export type PrintModule = typeof import('../components/PrintSheet.tsx');

// On some iOS Home Screen builds print() returns without showing anything
// or firing print events (WebKit 327504). Listen before the synchronous call.
function watchForPrint(onSilent: () => void) {
  const media = window.matchMedia('print');
  const stop = () => {
    window.clearTimeout(timer);
    window.removeEventListener('beforeprint', stop);
    window.removeEventListener('afterprint', stop);
    media.removeEventListener('change', stop);
  };
  const timer = window.setTimeout(() => {
    stop();
    onSilent();
  }, 600);
  window.addEventListener('beforeprint', stop);
  window.addEventListener('afterprint', stop);
  media.addEventListener('change', stop);
  return stop;
}

export function useChartPrint(
  editor: Pick<
    ReturnType<typeof useChartEditor>,
    'activeId' | 'currentDraftSignature' | 'chartName' | 'birthDate'
  >,
  locale: Locale,
  anonymize: boolean,
  status: 'ready' | 'calculating' | 'blocked',
  showToast: ShowToastFn,
) {
  const [printModule, setPrintModule] = useState<PrintModule>();
  const loadPrintSheet = useCallback(async () => {
    const module = await import('../components/PrintSheet.tsx');
    // Both subsets of the same variable font are in the PWA precache.
    // Wait before measuring even when print is the first action after launch.
    await document.fonts.load('11px "Jyotish Print"', 'AaЯя');
    setPrintModule(module);
  }, []);

  const { activeId, currentDraftSignature, chartName, birthDate } = editor;
  const target = useMemo(
    () => ({
      activeId,
      currentDraftSignature,
      locale,
      anonymize,
      title: buildPrintDocumentTitle(chartName, birthDate, anonymize, locale),
    }),
    [activeId, currentDraftSignature, locale, anonymize, chartName, birthDate],
  );
  const pending = useRef<typeof target | null>(null);
  const stopWatching = useRef<(() => void) | undefined>(undefined);
  const [pdfTarget, setPdfTarget] = useState<typeof target | null>(null);
  const fail = useCallback(() => {
    showToast(
      locale === 'ru'
        ? 'Не удалось подготовить листы A4. Обновите приложение и повторите печать.'
        : 'Could not prepare the A4 sheets. Refresh the app and try again.',
      { ms: 5000 },
    );
  }, [locale, showToast]);

  const print = useCallback(() => {
    if (!document.querySelector('[data-print-ready]')) {
      fail();
      return;
    }
    stopWatching.current?.();
    if (getPlatform() === 'ios' && getIsStandalone()) {
      stopWatching.current = watchForPrint(() => setPdfTarget(target));
    }
    document.title = target.title;
    try {
      window.print();
    } catch {
      stopWatching.current?.();
      setPdfTarget(target);
    } finally {
      if (document.title === target.title)
        document.title = channelTitle(UI_TEXT[locale].pageTitle, locale);
    }
  }, [target, locale, fail]);

  // Loading ephemeris data can trigger a second calculation during a cold
  // print. Wait for that result, but never carry the job to a different
  // chart, privacy setting or draft. Cancel any scheduled frame on commit.
  const blocked = status === 'blocked';
  useLayoutEffect(() => {
    if (pending.current !== target || blocked) pending.current = null;
    setPdfTarget(null);
    return () => stopWatching.current?.();
  }, [target, blocked]);

  useLayoutEffect(() => {
    if (!printModule || pending.current !== target || status !== 'ready') return;
    const frame = window.requestAnimationFrame(() => {
      pending.current = null;
      print();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [target, status, printModule, print]);

  const handlePrint = () => {
    if (blocked || pending.current) return;
    if (printModule && status === 'ready') return print();
    pending.current = target;
    if (printModule) return;
    void loadPrintSheet().catch(() => {
      if (pending.current !== target) return;
      pending.current = null;
      fail();
    });
  };

  return {
    printModule,
    printFallback:
      pdfTarget === target && status === 'ready'
        ? { title: target.title, locale, onClose: () => setPdfTarget(null) }
        : null,
    handlePrint: blocked ? undefined : handlePrint,
    loadPrintSheet,
  };
}
