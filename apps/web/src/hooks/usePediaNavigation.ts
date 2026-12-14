import {
  buildStandalonePediaUrl,
  decodePediaHash,
  encodePediaHash,
  type PediaRoute,
} from '@jyotish/knowledge/routing';
import { useCallback, useEffect, useState } from 'react';
import type { Locale } from '../i18n/terms.ts';
import { safeCopyText } from '../services/clipboard.ts';
import type { DrawerTab } from '../utils/chartHelpers.ts';
import type { ShowToastFn } from './useToast.ts';

interface UsePediaNavigationParams {
  pediaOpen: boolean;
  setPediaOpen: (open: boolean) => void;
  pediaPresentation: 'mobile-screen' | 'workspace' | 'docked';
  setPediaDockMode: (mode: 'workspace' | 'docked') => void;
  setActiveDrawer: (tab: DrawerTab) => void;
  locale: Locale;
  clipboardErrorToast: string;
  showToast: ShowToastFn;
}

export function getInitialPediaRoute(): PediaRoute | null {
  return typeof window !== 'undefined' ? decodePediaHash(window.location.hash) : null;
}

export function usePediaNavigation({
  pediaOpen,
  setPediaOpen,
  pediaPresentation,
  setPediaDockMode,
  setActiveDrawer,
  locale,
  clipboardErrorToast,
  showToast,
}: UsePediaNavigationParams) {
  const [pediaRoute, setPediaRoute] = useState<PediaRoute>(
    () => getInitialPediaRoute() ?? { view: 'glossary' },
  );

  // React to #pedia/... hash navigation without disturbing chart hashes
  useEffect(() => {
    const onHashChange = () => {
      const parsed = decodePediaHash(window.location.hash);
      if (parsed) {
        setPediaRoute(parsed);
        setPediaOpen(true);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [setPediaOpen]);

  const openPedia = useCallback(
    (target?: string | PediaRoute) => {
      if (typeof target === 'string') {
        setPediaRoute({ view: 'glossary', termId: target });
      } else if (target) {
        setPediaRoute(target);
      }
      if (pediaPresentation === 'workspace') {
        setActiveDrawer(null);
      }
      setPediaOpen(true);
    },
    [pediaPresentation, setActiveDrawer, setPediaOpen],
  );

  const closePedia = useCallback(() => {
    setPediaOpen(false);
    if (decodePediaHash(window.location.hash)) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
  }, [setPediaOpen]);

  const togglePediaFromRail = useCallback(() => {
    if (pediaOpen) {
      closePedia();
      return;
    }
    if (pediaPresentation === 'workspace') {
      setActiveDrawer(null);
    }
    setPediaOpen(true);
  }, [pediaOpen, closePedia, pediaPresentation, setActiveDrawer, setPediaOpen]);

  const handleTogglePediaDock = useCallback(() => {
    setPediaDockMode(pediaPresentation === 'docked' ? 'workspace' : 'docked');
  }, [pediaPresentation, setPediaDockMode]);

  const handleCopyPediaLink = useCallback(
    async (target: PediaRoute) => {
      const url = `${window.location.origin}${window.location.pathname}${encodePediaHash(target)}`;
      const ok = await safeCopyText(url);
      showToast(
        ok
          ? locale === 'ru'
            ? 'Ссылка на раздел Джйотишпедии скопирована'
            : 'Jyotishpedia link copied'
          : clipboardErrorToast,
      );
    },
    [locale, showToast, clipboardErrorToast],
  );

  const handleOpenPediaPopout = useCallback(
    (target: PediaRoute) => {
      const url = buildStandalonePediaUrl(window.location.origin, window.location.pathname, target);
      const win = window.open(
        url,
        'jyotishpedia_reader',
        'width=1160,height=820,resizable=yes,scrollbars=yes',
      );
      if (win) {
        win.focus();
        closePedia();
      } else {
        showToast(
          locale === 'ru'
            ? 'Браузер заблокировал всплывающее окно — разрешите открытие окон или скопируйте ссылку'
            : 'Browser blocked the pop-out window — allow pop-ups or copy the direct link',
          { ms: 4800 },
        );
      }
    },
    [locale, showToast, closePedia],
  );

  return {
    pediaRoute,
    setPediaRoute,
    isPediaDocked: pediaOpen && pediaPresentation === 'docked',
    isPediaFullscreen: pediaOpen && pediaPresentation === 'workspace',
    isPediaMobileScreen: pediaOpen && pediaPresentation === 'mobile-screen',
    openPedia,
    closePedia,
    togglePediaFromRail,
    handleTogglePediaDock,
    handleCopyPediaLink,
    handleOpenPediaPopout,
  };
}
