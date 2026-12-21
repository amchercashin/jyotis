import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { type Locale, UI_TEXT } from '../i18n/terms.ts';
import { channelTitle } from '../services/channel.ts';
import { buildPrintDocumentTitle } from '../utils/chartHelpers.ts';
import type { useChartEditor } from './useChartEditor.ts';
import type { ShowToastFn } from './useToast.ts';

export type PrintModule = typeof import('../components/PrintSheet.tsx');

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
    document.title = target.title;
    try {
      window.print();
    } finally {
      if (document.title === target.title)
        document.title = channelTitle(UI_TEXT[locale].pageTitle, locale);
    }
  }, [target, locale, fail]);

  // Loading ephemeris data can trigger a second calculation during a cold
  // print. Wait for that result, but never carry the job to a different
  // chart, privacy setting or draft. Cancel any scheduled frame on commit.
  useLayoutEffect(() => {
    if (pending.current !== target || status === 'blocked') pending.current = null;
    if (!printModule || !pending.current || status !== 'ready') return;
    const frame = window.requestAnimationFrame(() => {
      pending.current = null;
      print();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [target, status, printModule, print]);

  const handlePrint = () => {
    if (status === 'blocked' || pending.current) return;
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
    handlePrint: status === 'blocked' ? undefined : handlePrint,
    loadPrintSheet,
  };
}
