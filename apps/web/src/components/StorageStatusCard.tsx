import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Download,
  HardDrive,
  Lock,
  ShieldCheck,
  Smartphone,
  Upload,
} from 'lucide-react';
import type { Locale } from '../i18n/terms.ts';
import type { StorageStatus } from '../services/storageProtection.ts';
import { formatBackupAge } from '../services/backupReminder.ts';

interface StorageStatusCardProps {
  variant: 'compact' | 'full';
  status: StorageStatus;
  standalone: boolean;
  canNativeInstall: boolean;
  canShowInstallGuide: boolean;
  totalChartsCount: number;
  ownChartsCount: number;
  unbackedCount: number;
  lastBackupAt: Date | null;
  locale: Locale;
  onRequestProtection: () => void;
  onOpenInstall: () => void;
  onExportBackup: () => void;
  onImportBackup: () => void;
}

export function StorageStatusCard({
  variant,
  status,
  standalone,
  canNativeInstall,
  canShowInstallGuide,
  totalChartsCount,
  ownChartsCount,
  unbackedCount,
  lastBackupAt,
  locale,
  onRequestProtection,
  onOpenInstall,
  onExportBackup,
  onImportBackup,
}: StorageStatusCardProps) {
  const [expanded, setExpanded] = useState(variant === 'full' || status.tone === 'danger');
  const ru = locale === 'ru';

  useEffect(() => {
    if (status.tone === 'danger') setExpanded(true);
  }, [status.tone]);

  const Icon =
    status.tone === 'ok'
      ? ShieldCheck
      : status.tone === 'danger'
        ? AlertTriangle
        : HardDrive;

  const backupAge = formatBackupAge(lastBackupAt, locale);
  const backupLine =
    ownChartsCount === 0
      ? ru
        ? 'Пока только демо-карты'
        : 'Demo charts only so far'
      : lastBackupAt
        ? unbackedCount > 0
          ? ru
            ? `Бэкап: ${backupAge} · есть изменения (${unbackedCount})`
            : `Backup: ${backupAge} · ${unbackedCount} updated`
          : ru
            ? `Бэкап актуален · ${backupAge}`
            : `Backup up to date · ${backupAge}`
        : unbackedCount === 0
          ? ru
            ? 'Восстановлено из бэкапа'
            : 'Restored from backup'
          : ru
            ? `Бэкап: ${backupAge}`
            : `Backup: ${backupAge}`;

  const installBtnLabel = canNativeInstall
    ? ru
      ? 'Установить PWA'
      : 'Install App'
    : ru
      ? 'На экран «Домой»'
      : 'Add to Home Screen';

  if (variant === 'compact') {
    return (
      <div className={`storage-card compact tone-${status.tone}`}>
        <div className="storage-card-head">
          <button
            type="button"
            className="storage-card-toggle"
            aria-expanded={expanded}
            onClick={() => setExpanded((v) => !v)}
          >
            <span className={`storage-icon tone-${status.tone}`}>
              <Icon size={14} />
            </span>
            <span className="storage-card-titles">
              <span className="storage-card-title-row">
                <strong>{status.badgeLabel}</strong>
                {standalone && (
                  <span className="storage-mode-pill">PWA</span>
                )}
              </span>
              <span className="storage-card-sub">{backupLine}</span>
            </span>
            <span className="storage-chevron" aria-hidden="true">
              {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </span>
          </button>
        </div>

        {expanded && (
          <div className="storage-card-body">
            <p className="storage-card-lead">{status.title}</p>
            <p className="storage-card-detail">{status.detail}</p>
            {status.iosSplitHint && ownChartsCount > 0 && (
              <p className="storage-card-ios-note">{status.iosSplitHint}</p>
            )}
            <div className="storage-card-actions">
              {status.recommendPwaInstall && canShowInstallGuide && (
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ padding: '4px 8px', fontSize: 11.4 }}
                  onClick={onOpenInstall}
                >
                  <Smartphone size={12} />
                  <span>{installBtnLabel}</span>
                </button>
              )}
              {status.canRequest && (
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '4px 8px', fontSize: 11.4 }}
                  onClick={onRequestProtection}
                >
                  <ShieldCheck size={12} />
                  <span>{ru ? 'Включить защиту' : 'Enable protection'}</span>
                </button>
              )}
              <button
                type="button"
                className="btn"
                style={{ padding: '4px 8px', fontSize: 11.4 }}
                onClick={onExportBackup}
              >
                <Download size={12} />
                <span>{ru ? 'Скачать бэкап' : 'Download backup'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Full variant for CalcSettingsModal
  return (
    <div className={`storage-card full tone-${status.tone}`}>
      <div className="storage-full-top">
        <span className={`storage-icon tone-${status.tone}`}>
          <Icon size={16} />
        </span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="storage-card-title-row">
            <strong>{status.title}</strong>
            <span className={`storage-status-badge tone-${status.tone}`}>
              {status.badgeLabel}
            </span>
            {standalone && <span className="storage-mode-pill">PWA</span>}
          </div>
          <p className="storage-card-detail" style={{ marginTop: 4 }}>
            {status.detail}
          </p>
          {status.iosSplitHint && (
            <p className="storage-card-ios-note" style={{ marginTop: 6 }}>
              {status.iosSplitHint}
            </p>
          )}
        </div>
      </div>

      <div className="storage-full-meta tabular">
        <span>
          {ru
            ? `Карт в базе: ${totalChartsCount} (своих: ${ownChartsCount})`
            : `Saved charts: ${totalChartsCount} (yours: ${ownChartsCount})`}
        </span>
        <span>{backupLine}</span>
      </div>

      <div className="storage-card-actions">
        <button type="button" className="btn btn-primary" onClick={onExportBackup}>
          <Download size={13} />
          <span>{ru ? 'Скачать JSON-бэкап' : 'Download JSON Backup'}</span>
        </button>
        <button type="button" className="btn" onClick={onImportBackup}>
          <Upload size={13} />
          <span>{ru ? 'Импорт JSON (слияние)' : 'Import JSON (merge)'}</span>
        </button>
        {status.canRequest && (
          <button type="button" className="btn" onClick={onRequestProtection}>
            <ShieldCheck size={13} />
            <span>{ru ? 'Запросить защиту' : 'Request protection'}</span>
          </button>
        )}
        {canShowInstallGuide && (
          <button type="button" className="btn" onClick={onOpenInstall}>
            <Smartphone size={13} />
            <span>{installBtnLabel}</span>
          </button>
        )}
      </div>

      <div className="storage-privacy-note">
        <Lock size={12.5} style={{ flexShrink: 0, marginTop: 1 }} />
        <span>
          {ru
            ? 'У Jyotish Workbench нет сервера и аккаунтов. Карты, заметки и расчёты Swiss Ephemeris работают локально на устройстве. В сеть уходит только ручной поиск редкого города в OpenStreetMap (если вы сами нажмёте его).'
            : 'Jyotish Workbench has no backend or accounts. Charts, notes, and Swiss Ephemeris calculations stay on your device. The only optional network request is manual city lookup via OpenStreetMap.'}
        </span>
      </div>
    </div>
  );
}
