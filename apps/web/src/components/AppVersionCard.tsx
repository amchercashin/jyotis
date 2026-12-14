import { useState } from 'react';
import './storageCard.css';
import {
  Bug,
  CheckCircle2,
  CloudOff,
  Download,
  FileText,
  RefreshCw,
  RotateCcw,
  Save,
  Scale,
} from 'lucide-react';
import type { Locale } from '../i18n/terms.ts';
import { APP_BUILD_INFO } from '../services/buildInfo.ts';
import type { AppUpdateSnapshot } from '../services/appUpdater.ts';

const APP_VERSION = typeof __JYOTISH_APP_VERSION__ === 'string' ? __JYOTISH_APP_VERSION__ : 'dev';
const ISSUE_BASE = 'https://github.com/amchercashin/jyotis/issues/new';

interface AppVersionCardProps {
  locale: Locale;
  snapshot: AppUpdateSnapshot;
  hasUnsavedEdits: boolean;
  knowledgeTermsCount: number;
  treatisesCount: number;
  famousChartsCount: number;
  onCheckUpdates: () => Promise<void>;
  onApplyUpdate: () => void;
  onSaveAndUpdate: () => Promise<void>;
  onForceRefreshCache: () => Promise<boolean | void>;
}

function formatBuildDate(iso: string, locale: Locale): string {
  if (!iso) return locale === 'ru' ? 'локальная сборка' : 'local build';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  try {
    return new Intl.DateTimeFormat(locale === 'ru' ? 'ru-RU' : 'en-US', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return iso.slice(0, 16).replace('T', ' ');
  }
}

export function AppVersionCard({
  locale,
  snapshot,
  hasUnsavedEdits,
  knowledgeTermsCount,
  treatisesCount,
  famousChartsCount,
  onCheckUpdates,
  onApplyUpdate,
  onSaveAndUpdate,
  onForceRefreshCache,
}: AppVersionCardProps) {
  const ru = locale === 'ru';
  const [confirmCacheReset, setConfirmCacheReset] = useState(false);
  const [savingBeforeUpdate, setSavingBeforeUpdate] = useState(false);

  const checking = snapshot.status === 'checking' || snapshot.status === 'downloading';
  const applying = snapshot.status === 'applying';
  const busy = checking || applying || savingBeforeUpdate;
  const isOffline =
    snapshot.status === 'offline' ||
    (typeof navigator !== 'undefined' && navigator.onLine === false);
  const hasUpdate = snapshot.updateAvailable || snapshot.updatedInOtherTab;

  const handleSaveAndUpdate = async () => {
    if (busy) return;
    setSavingBeforeUpdate(true);
    try {
      await onSaveAndUpdate();
    } finally {
      setSavingBeforeUpdate(false);
    }
  };

  const tone = hasUpdate ? 'warn' : snapshot.status === 'error' ? 'danger' : 'ok';

  const statusLine = (() => {
    if (applying) {
      return ru ? 'Применение обновления…' : 'Applying update…';
    }
    if (snapshot.status === 'checking') {
      return ru ? 'Проверка наличия обновлений…' : 'Checking for updates…';
    }
    if (snapshot.status === 'downloading') {
      const remoteSha = snapshot.remoteVersion?.gitSha;
      return ru
        ? `Загрузка новой версии${remoteSha ? ` (${remoteSha})` : ''} в фоне…`
        : `Downloading new version${remoteSha ? ` (${remoteSha})` : ''} in background…`;
    }
    if (hasUpdate) {
      const remoteSha = snapshot.remoteVersion?.gitSha;
      return ru
        ? `Доступна новая версия${remoteSha ? ` (${remoteSha})` : ''} — код, Джйотишпедия и библиотека карт обновятся вместе`
        : `New version available${remoteSha ? ` (${remoteSha})` : ''} — code, Jyotishpedia & chart library update together`;
    }
    if (snapshot.status === 'up_to_date') {
      return ru ? 'Установлена последняя версия' : 'You are on the latest version';
    }
    if (snapshot.status === 'offline') {
      return ru
        ? 'Нет подключения к сети — приложение работает офлайн'
        : 'Offline — working from local cache';
    }
    if (snapshot.status === 'error') {
      return ru
        ? 'Не удалось проверить обновления. Попробуйте позже.'
        : 'Could not check for updates. Please try again later.';
    }
    return ru
      ? 'Обновления кода, Джйотишпедии и библиотеки проверяются автоматически; ваши сохранённые карты и заметки не затрагиваются.'
      : 'Code, Jyotishpedia & library updates are checked automatically; your saved charts and notes remain untouched.';
  })();

  const StatusIcon =
    snapshot.status === 'offline'
      ? CloudOff
      : hasUpdate
        ? Download
        : checking || applying
          ? RefreshCw
          : CheckCircle2;

  return (
    <div className={`storage-card full app-version-card tone-${tone}`}>
      <div className="storage-full-top">
        <span className={`storage-icon tone-${tone}`}>
          <StatusIcon size={16} className={checking || applying ? 'is-spinning' : ''} />
        </span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="storage-card-title-row">
            <strong>{ru ? 'Версия приложения' : 'App Version'}</strong>
            <span className="storage-mode-pill tabular">v{APP_VERSION}</span>
            <span className="storage-mode-pill tabular">{APP_BUILD_INFO.gitSha}</span>
            <span className="app-version-date tabular">
              {formatBuildDate(APP_BUILD_INFO.builtAt, locale)}
            </span>
          </div>
          <p className="storage-card-detail" style={{ marginTop: 4 }}>
            {statusLine}
          </p>
        </div>
      </div>

      <div className="storage-full-meta tabular">
        <span>
          {ru
            ? `Джйотишпедия: ${knowledgeTermsCount} терм. / ${treatisesCount} тракт.`
            : `Jyotishpedia: ${knowledgeTermsCount} terms / ${treatisesCount} treatises`}
        </span>
        <span>
          {ru ? `Библиотека: ${famousChartsCount} карт` : `Library: ${famousChartsCount} charts`}
        </span>
      </div>

      <div className="storage-card-actions">
        {hasUpdate &&
          (hasUnsavedEdits ? (
            <>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={() => void handleSaveAndUpdate()}
              >
                <Save size={13} />
                <span>{ru ? 'Сохранить карту и обновить' : 'Save chart & Update'}</span>
              </button>
              <button type="button" className="btn" disabled={busy} onClick={onApplyUpdate}>
                <RefreshCw size={13} />
                <span>{ru ? 'Обновить без сохранения' : 'Update without saving'}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={onApplyUpdate}
            >
              <RefreshCw size={13} />
              <span>{ru ? 'Обновить сейчас' : 'Update now'}</span>
            </button>
          ))}

        <button
          type="button"
          className={hasUpdate ? 'btn' : 'btn btn-primary'}
          disabled={busy}
          onClick={() => void onCheckUpdates()}
        >
          <RefreshCw size={13} className={checking ? 'is-spinning' : ''} />
          <span>{ru ? 'Проверить обновления' : 'Check for updates'}</span>
        </button>

        {!confirmCacheReset ? (
          <button
            type="button"
            className="btn"
            disabled={busy || isOffline}
            onClick={() => setConfirmCacheReset(true)}
            title={
              isOffline
                ? ru
                  ? 'Сброс кэша оболочки недоступен без интернета, чтобы не потерять офлайн-доступ.'
                  : 'Refreshing app-shell cache requires an internet connection to preserve offline access.'
                : ru
                  ? 'Сбросить только кэш интерфейса и Service Worker, если браузер застрял на старой версии. Ваши карты и настройки сохранятся.'
                  : 'Clear only the app-shell cache & Service Worker if the browser is stuck on an old build. Your saved charts and preferences stay safe.'
            }
          >
            <RotateCcw size={13} />
            <span>{ru ? 'Сбросить кэш оболочки' : 'Refresh app cache'}</span>
          </button>
        ) : (
          <div className="app-cache-confirm">
            <span>
              {isOffline
                ? ru
                  ? 'Нет подключения к сети — сброс кэша оболочки сейчас недоступен (офлайн-режим защищён).'
                  : 'Offline — refreshing shell cache is disabled to protect offline access.'
                : hasUnsavedEdits
                  ? ru
                    ? 'Есть несохранённые правки в открытой карте — сначала сохраните карту или подтвердите перезагрузку:'
                    : 'Active chart has unsaved edits — save first or confirm reload:'
                  : ru
                    ? 'Очистит только кэш оболочки; ваши карты и настройки останутся на месте.'
                    : 'Clears only the app-shell cache; your charts and preferences remain untouched.'}
            </span>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                style={{ padding: '3px 9px', fontSize: 11.6 }}
                disabled={busy || isOffline}
                onClick={() => void onForceRefreshCache()}
              >
                {ru ? 'Перезагрузить кэш' : 'Reload shell cache'}
              </button>
              <button
                type="button"
                className="btn"
                style={{ padding: '3px 8px', fontSize: 11.6 }}
                disabled={busy}
                onClick={() => setConfirmCacheReset(false)}
              >
                {ru ? 'Отмена' : 'Cancel'}
              </button>
            </div>
          </div>
        )}
      </div>

      <div
        className="storage-card-detail app-version-links"
        style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px', marginTop: 8, fontSize: 11.5 }}
      >
        <a
          href={`${ISSUE_BASE}?template=bug_report.yml`}
          target="_blank"
          rel="noopener noreferrer"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
        >
          <Bug size={11} aria-hidden="true" />
          {ru ? 'Сообщить об ошибке' : 'Report a bug'}
        </a>
        <a
          href={`${ISSUE_BASE}?template=errata.yml`}
          target="_blank"
          rel="noopener noreferrer"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
        >
          <FileText size={11} aria-hidden="true" />
          {ru ? 'Errata в текстах' : 'Text errata'}
        </a>
        <a
          href={`${import.meta.env.BASE_URL}LICENSE`}
          target="_blank"
          rel="noopener noreferrer"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
        >
          <Scale size={11} aria-hidden="true" />
          {ru ? 'Лицензии' : 'Licenses'}
        </a>
        <a
          href={`${import.meta.env.BASE_URL}NOTICE.md`}
          target="_blank"
          rel="noopener noreferrer"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
        >
          <Scale size={11} aria-hidden="true" />
          {ru ? 'Атрибуция (NOTICE)' : 'Attribution (NOTICE)'}
        </a>
      </div>
    </div>
  );
}
