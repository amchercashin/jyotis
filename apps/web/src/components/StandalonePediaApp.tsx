import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  decodePediaHash,
  encodePediaHash,
  type PediaFontScale,
  type PediaReadingMode,
  type PediaRoute,
  type SanskritScriptMode,
} from '@jyotish/knowledge/routing';
import type { Locale } from '../i18n/terms.ts';
import { finishBootScreen } from '../services/bootProgress.ts';
import { safeCopyText } from '../services/clipboard.ts';
import { channelTitle } from '../services/channel.ts';
import { UI_PREFS_KEY, loadUiPrefs, saveUiPrefs, type Theme } from '../services/uiPrefs.ts';
import { ChunkErrorBoundary } from './ChunkErrorBoundary.tsx';

const JyotishpediaWorkspace = lazy(() =>
  import('./JyotishpediaWorkspace.tsx').then((m) => ({ default: m.JyotishpediaWorkspace })),
);

interface StandalonePediaAppProps {
  onOpenFullApp: () => void;
}

export function StandalonePediaApp({ onOpenFullApp }: StandalonePediaAppProps) {
  const [initialPrefs] = useState(loadUiPrefs);
  const [theme, setTheme] = useState<Theme>(initialPrefs.theme);
  const [locale, setLocale] = useState<Locale>(initialPrefs.locale);
  const [terminology] = useState(initialPrefs.terminology);
  const [readingMode, setReadingMode] = useState<PediaReadingMode>(initialPrefs.pediaReadingMode);
  const [sanskritScript, setSanskritScript] = useState<SanskritScriptMode>(
    initialPrefs.pediaSanskritScript,
  );
  const [fontScale, setFontScale] = useState<PediaFontScale>(initialPrefs.pediaFontScale);
  const [route, setRoute] = useState<PediaRoute>(
    () => decodePediaHash(window.location.hash) ?? { view: 'glossary' },
  );
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    setToast(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3200);
  }, []);

  // Dismiss inline boot screen immediately — standalone reader does not wait for WASM!
  useEffect(() => {
    finishBootScreen();
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Sync theme, document title, and lang
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.lang = locale;
    document.title = channelTitle(
      locale === 'ru' ? 'Джйотишпедия — Jyotish Workbench' : 'Jyotishpedia — Jyotish Workbench',
      locale,
    );
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'graphite' ? '#121417' : '#FAF8F4');
    }
  }, [theme, locale]);

  // Persist reading & display prefs safely back to shared uiPrefs
  useEffect(() => {
    const latest = loadUiPrefs();
    saveUiPrefs({
      ...latest,
      theme,
      locale,
      pediaReadingMode: readingMode,
      pediaSanskritScript: sanskritScript,
      pediaFontScale: fontScale,
    });
  }, [theme, locale, readingMode, sanskritScript, fontScale]);

  // Sync theme/locale changes made in the main calculator tab
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== UI_PREFS_KEY) return;
      const next = loadUiPrefs();
      setTheme(next.theme);
      setLocale(next.locale);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Listen to hash changes (e.g. main window re-navigating this named pop-out window)
  useEffect(() => {
    const onHashChange = () => {
      const decoded = decodePediaHash(window.location.hash);
      if (decoded) setRoute(decoded);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleNavigate = useCallback((next: PediaRoute) => {
    setRoute(next);
    const nextHash = encodePediaHash(next);
    if (window.location.hash !== nextHash) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}${nextHash}`,
      );
    }
  }, []);

  const handleCopyLink = useCallback(
    async (target: PediaRoute) => {
      const url = `${window.location.origin}${window.location.pathname}${encodePediaHash(target)}`;
      const ok = await safeCopyText(url);
      showToast(
        ok
          ? locale === 'ru'
            ? 'Ссылка на раздел Джйотишпедии скопирована'
            : 'Jyotishpedia link copied'
          : locale === 'ru'
            ? 'Буфер обмена недоступен'
            : 'Clipboard unavailable',
      );
    },
    [locale, showToast],
  );

  return (
    <div className="app-shell">
      <ChunkErrorBoundary locale={locale} onReloadApp={() => window.location.reload()}>
        <Suspense
          fallback={
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100dvh',
                color: 'var(--muted)',
              }}
            >
              {locale === 'ru' ? 'Загрузка Джйотишпедии…' : 'Loading Jyotishpedia…'}
            </div>
          }
        >
          <JyotishpediaWorkspace
            route={route}
            onNavigate={handleNavigate}
            presentation="standalone"
            locale={locale}
            terminology={terminology}
            theme={theme}
            onToggleTheme={() => setTheme((t) => (t === 'paper' ? 'graphite' : 'paper'))}
            onChangeLocale={setLocale}
            onOpenFullApp={onOpenFullApp}
            onCopyLink={(r) => void handleCopyLink(r)}
            onToast={showToast}
            readingMode={readingMode}
            onChangeReadingMode={setReadingMode}
            sanskritScript={sanskritScript}
            onChangeSanskritScript={setSanskritScript}
            fontScale={fontScale}
            onChangeFontScale={setFontScale}
          />
        </Suspense>
      </ChunkErrorBoundary>

      {toast && (
        <div className="toast no-print" role="status">
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
