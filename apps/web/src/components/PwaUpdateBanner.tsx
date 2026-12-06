import { useEffect, useRef, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import type { Locale } from '../i18n/terms.ts';

interface PwaUpdateBannerProps {
  locale: Locale;
}

/**
 * Аккуратный запрос обновления PWA при появлении нового Service Worker.
 * Работает напрямую со стандартным navigator.serviceWorker API и Workbox SKIP_WAITING,
 * не перезагружая вкладку с несохранёнными правками карты без согласия пользователя.
 */
export function PwaUpdateBanner({ locale }: PwaUpdateBannerProps) {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const reloadingRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    let alive = true;
    let currentReg: ServiceWorkerRegistration | null = null;

    const attachInstalling = (worker: ServiceWorker | null) => {
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        if (!alive) return;
        if (worker.state === 'installed' && navigator.serviceWorker.controller) {
          setWaitingWorker(worker);
          setDismissed(false);
        }
      });
    };

    const onUpdateFound = () => {
      attachInstalling(currentReg?.installing ?? null);
    };

    const inspectRegistration = (reg: ServiceWorkerRegistration | undefined) => {
      if (!alive || !reg) return;
      currentReg = reg;
      if (reg.waiting && navigator.serviceWorker.controller) {
        setWaitingWorker(reg.waiting);
      }
      if (reg.installing) {
        attachInstalling(reg.installing);
      }
      reg.addEventListener('updatefound', onUpdateFound);
    };

    let lastUpdateCheck = Date.now();
    const UPDATE_CHECK_INTERVAL_MS = 15 * 60 * 1000;

    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible' || !currentReg) return;
      const now = Date.now();
      if (now - lastUpdateCheck < UPDATE_CHECK_INTERVAL_MS) return;
      lastUpdateCheck = now;
      void currentReg.update().catch(() => {});
    };

    document.addEventListener('visibilitychange', onVisibilityChange);

    void navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL).then((reg) => {
      if (reg) {
        inspectRegistration(reg);
      } else {
        void navigator.serviceWorker.ready.then(inspectRegistration);
      }
    });

    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      currentReg?.removeEventListener('updatefound', onUpdateFound);
    };
  }, []);

  if (!waitingWorker || dismissed) return null;

  const ru = locale === 'ru';

  const handleUpdate = () => {
    if (!('serviceWorker' in navigator)) return;
    const onControllerChange = () => {
      if (reloadingRef.current) return;
      reloadingRef.current = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange, {
      once: true,
    });
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  };

  return (
    <div className="pwa-update-banner no-print" role="status">
      <RefreshCw size={14} className="pwa-update-icon" />
      <span className="pwa-update-text">
        {ru ? 'Доступна новая версия Jyotish' : 'A new version of Jyotish is available'}
      </span>
      <button
        type="button"
        className="btn btn-primary"
        style={{ padding: '3px 9px', fontSize: 11.8 }}
        onClick={handleUpdate}
      >
        {ru ? 'Обновить' : 'Update'}
      </button>
      <button
        type="button"
        className="btn btn-icon"
        style={{ padding: 4, border: 'none', background: 'transparent' }}
        onClick={() => setDismissed(true)}
        aria-label={ru ? 'Позже' : 'Later'}
        title={ru ? 'Позже' : 'Later'}
      >
        <X size={14} />
      </button>
    </div>
  );
}
