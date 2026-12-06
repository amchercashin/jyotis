import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getIsStandalone,
  getPlatform,
  isMacSafari,
  type Platform,
} from '../services/storageProtection.ts';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

declare global {
  interface WindowEventMap {
    beforeinstallprompt: BeforeInstallPromptEvent;
  }
}

export interface PwaInstallState {
  platform: Platform;
  standalone: boolean;
  macSafari: boolean;
  /** Браузер готов показать нативный системный диалог установки PWA. */
  canNativeInstall: boolean;
  /** Есть смысл предложить установку (либо нативно, либо через инструкцию для Safari). */
  canShowInstallGuide: boolean;
  /** Вызвать системный диалог установки. Возвращает outcome или null, если недоступно. */
  promptNativeInstall: () => Promise<'accepted' | 'dismissed' | null>;
}

export function usePwaInstall(onInstalled?: () => void): PwaInstallState {
  const [platform] = useState<Platform>(getPlatform);
  const [macSafari] = useState<boolean>(isMacSafari);
  const [standalone, setStandalone] = useState<boolean>(getIsStandalone);
  const [canNativeInstall, setCanNativeInstall] = useState(false);
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const onInstalledRef = useRef(onInstalled);
  onInstalledRef.current = onInstalled;

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleBeforeInstall = (e: BeforeInstallPromptEvent) => {
      e.preventDefault();
      deferredPromptRef.current = e;
      setCanNativeInstall(true);
    };

    const handleAppInstalled = () => {
      deferredPromptRef.current = null;
      setCanNativeInstall(false);
      setStandalone(true);
      onInstalledRef.current?.();
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    let mq: MediaQueryList | null = null;
    const handleDisplayMode = () => {
      setStandalone(getIsStandalone());
    };
    if (typeof window.matchMedia === 'function') {
      mq = window.matchMedia('(display-mode: standalone)');
      mq.addEventListener?.('change', handleDisplayMode);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
      mq?.removeEventListener?.('change', handleDisplayMode);
    };
  }, []);

  const promptNativeInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | null> => {
    const evt = deferredPromptRef.current;
    if (!evt) return null;
    deferredPromptRef.current = null;
    setCanNativeInstall(false);
    try {
      await evt.prompt();
      const choice = await evt.userChoice;
      return choice.outcome;
    } catch {
      return null;
    }
  }, []);

  const canShowInstallGuide =
    !standalone && (canNativeInstall || platform === 'ios' || macSafari);

  return {
    platform,
    standalone,
    macSafari,
    canNativeInstall,
    canShowInstallGuide,
    promptNativeInstall,
  };
}
