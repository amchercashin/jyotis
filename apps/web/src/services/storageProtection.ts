import { channelKey } from './channel.ts';
import type { Locale } from '../i18n/terms.ts';

/**
 * Защита локального хранилища браузера (IndexedDB) от автоматической очистки.
 *
 * По умолчанию IndexedDB работает в режиме «best effort»: браузер может очистить данные
 * при нехватке места на диске, а Safari на iOS/iPadOS (в обычной вкладке браузера)
 * может удалить данные сайта после ~7 дней использования Safari без заходов на сайт.
 *
 * - Установка как PWA («На экран „Домой“» на iOS, «Установить» в Chrome/Edge) выводит
 *   приложение из-под 7-дневного таймера Safari и помогает Chromium одобрить persist().
 * - `navigator.storage.persist()` просит браузер не удалять базу автоматически:
 *   Chrome/Safari решают тихо по эвристикам, Firefox может показать пользователю запрос.
 */

export type Platform = 'ios' | 'android' | 'desktop';
export type ProtectionState = 'protected' | 'not-protected' | 'unsupported';
export type StorageStatusTone = 'ok' | 'warn' | 'danger';

const ASKED_BROWSER_KEY = channelKey('jyotish_persist_asked_browser');
const ASKED_PWA_KEY = channelKey('jyotish_persist_asked_pwa');

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function getSafeLocalStorage(): StorageLike | null {
  try {
    if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) return null;
    const ls = globalThis.localStorage;
    if (!ls || typeof ls.getItem !== 'function' || typeof ls.setItem !== 'function') return null;
    return ls;
  } catch {
    return null;
  }
}

function storageManager(): StorageManager | null {
  if (typeof navigator === 'undefined') return null;
  const s = navigator.storage;
  return s && typeof s.persisted === 'function' && typeof s.persist === 'function' ? s : null;
}

export function getPlatform(): Platform {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent ?? '';
  if (/iPhone|iPad|iPod/.test(ua)) return 'ios';
  if (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'desktop';
}

export function isMacSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  if (getPlatform() !== 'desktop') return false;
  const ua = navigator.userAgent ?? '';
  return (
    /Macintosh/.test(ua) &&
    /Safari/.test(ua) &&
    !/Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS/.test(ua)
  );
}

export function getIsStandalone(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  if ((navigator as { standalone?: boolean }).standalone === true) return true;
  if (typeof window.matchMedia === 'function') {
    if (window.matchMedia('(display-mode: standalone)').matches) return true;
    if (window.matchMedia('(display-mode: window-controls-overlay)').matches) return true;
  }
  return false;
}

export async function getProtectionState(): Promise<ProtectionState> {
  const s = storageManager();
  if (!s) return 'unsupported';
  try {
    return (await s.persisted()) ? 'protected' : 'not-protected';
  } catch {
    return 'unsupported';
  }
}

export async function requestProtection(): Promise<ProtectionState> {
  const s = storageManager();
  if (!s) return 'unsupported';
  try {
    if (await s.persisted()) return 'protected';
    return (await s.persist()) ? 'protected' : 'not-protected';
  } catch {
    return 'unsupported';
  }
}

/**
 * Автоматически просит защиту один раз на режим работы (отдельно для браузера и для
 * установленного PWA): если в обычной вкладке Chrome отказал, после установки PWA
 * эвристика обычно сразу выдаёт `true` — поэтому в standalone пробуем ещё раз.
 * В Firefox диалог разрешения покажется не более одного раза автоматически.
 */
export async function autoRequestProtectionOnce(
  standalone = getIsStandalone(),
): Promise<ProtectionState> {
  const s = storageManager();
  if (!s) return 'unsupported';
  try {
    if (await s.persisted()) return 'protected';
    const key = standalone ? ASKED_PWA_KEY : ASKED_BROWSER_KEY;
    const ls = getSafeLocalStorage();
    if (ls) {
      if (ls.getItem(key)) return 'not-protected';
      ls.setItem(key, new Date().toISOString());
    }
  } catch {
    // localStorage недоступен (приватный режим) — пробуем без кеширования флага
  }
  return requestProtection();
}

export interface StorageStatusInput {
  state: ProtectionState;
  platform: Platform;
  /** Приложение запущено с экрана «Домой» / как установленное PWA. */
  standalone: boolean;
  /** Ошибка доступа к IndexedDB (например, приватный режим или переполненная квота). */
  storageError?: string | null;
  locale?: Locale;
}

export interface StorageStatus {
  tone: StorageStatusTone;
  badgeLabel: string;
  title: string;
  detail: string;
  /** Важная подсказка для iOS о раздельном хранилище Safari и ярлыка на экране «Домой». */
  iosSplitHint?: string;
  /** Показать кнопку ручного запроса `navigator.storage.persist()`. */
  canRequest: boolean;
  /** Полезно предложить установку PWA (для надёжности хранения и офлайн-работы). */
  recommendPwaInstall: boolean;
}

/**
 * Человекопонятное описание состояния локального хранилища карт.
 * Чистая функция — полностью покрывается unit-тестами без браузера.
 */
export function describeStorageStatus({
  state,
  platform,
  standalone,
  storageError,
  locale = 'ru',
}: StorageStatusInput): StorageStatus {
  const ru = locale === 'ru';

  if (storageError) {
    return {
      tone: 'danger',
      badgeLabel: ru ? 'Ошибка хранилища' : 'Storage error',
      title: ru ? 'Локальная база недоступна' : 'Local database unavailable',
      detail: ru
        ? 'Браузер ограничил доступ к IndexedDB (например, режим инкогнито или нехватка места). Сохранённые карты могут исчезнуть после закрытия вкладки — скачайте JSON-бэкап.'
        : 'The browser restricted IndexedDB access (e.g., private browsing or low disk space). Saved charts may not survive closing this tab — download a JSON backup.',
      canRequest: false,
      recommendPwaInstall: false,
    };
  }

  const baseTitle = standalone
    ? ru
      ? 'Хранятся в приложении на этом устройстве'
      : 'Stored in the app on this device'
    : ru
      ? 'Хранятся в этом браузере на этом устройстве'
      : 'Stored in this browser on this device';

  if (platform === 'ios' && !standalone) {
    return {
      tone: 'warn',
      badgeLabel: ru ? 'Риск очистки (~7 дн.)' : '7-day cleanup risk',
      title: ru ? 'Хранятся в Safari на этом устройстве' : 'Stored in Safari on this device',
      detail: ru
        ? 'Safari может стереть сохранённые карты, если не открывать сайт около недели. Добавьте Jyotish на экран «Домой» — в режиме приложения 7-дневная очистка Safari не действует — и держите свежий JSON-бэкап.'
        : 'Safari may erase site data after about a week without visits. Add Jyotish to your Home Screen — installed web apps are exempt from Safari’s 7-day purge — and keep a fresh JSON backup.',
      iosSplitHint: ru
        ? 'На iPhone и iPad вкладка Safari и ярлык на экране «Домой» хранят карты раздельно. Если у вас уже есть карты, сначала скачайте JSON-бэкап, а затем импортируйте его в установленном приложении.'
        : 'On iPhone and iPad, Safari tabs and Home Screen apps keep separate storage. Download a JSON backup first, then import it after opening from the Home Screen.',
      canRequest: state === 'not-protected',
      recommendPwaInstall: true,
    };
  }

  if (state === 'protected') {
    return {
      tone: 'ok',
      badgeLabel: ru ? 'Защита включена' : 'Protected',
      title: baseTitle,
      detail: ru
        ? 'Защита от автоочистки включена: браузер не будет удалять карты сам, чтобы освободить место. От потери устройства или переустановки спасает только JSON-бэкап.'
        : 'Persistent storage is enabled: the browser will not evict your charts automatically to free space. Only a JSON backup protects against device loss.',
      canRequest: false,
      recommendPwaInstall: false,
    };
  }

  if (state === 'not-protected') {
    return {
      tone: 'warn',
      badgeLabel: ru ? 'Без защиты' : 'Not protected',
      title: baseTitle,
      detail: standalone
        ? ru
          ? 'Защита от очистки не подтверждена: система может удалить данные при критической нехватке места. Попробуйте включить защиту и держите свежий JSON-бэкап.'
          : 'Persistent storage is not confirmed: the OS may clear data under severe storage pressure. Try enabling protection and keep a fresh JSON backup.'
        : ru
          ? 'Защита от очистки не включена: браузер может удалить карты при нехватке места на диске. Установите приложение (PWA) или запросите защиту, и держите свежий JSON-бэкап.'
          : 'Persistent storage is off: the browser may clear charts when disk space runs low. Installing as an app (PWA) or requesting protection helps; keep a fresh JSON backup.',
      canRequest: true,
      recommendPwaInstall: !standalone,
    };
  }

  return {
    tone: 'warn',
    badgeLabel: ru ? 'Только локально' : 'Local only',
    title: baseTitle,
    detail: ru
      ? 'Браузер не сообщает, защищены ли карты от автоочистки. Надёжнее всего — периодически скачивать JSON-бэкап.'
      : 'This browser does not report whether storage is protected from eviction. Keeping a periodic JSON backup is the safest option.',
    canRequest: false,
    recommendPwaInstall: !standalone,
  };
}
