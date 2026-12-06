import { Download, ShieldCheck, Smartphone, X } from 'lucide-react';
import type { Locale } from '../i18n/terms.ts';
import type { BackupReminderReason } from '../services/backupReminder.ts';

interface StorageBackupBannerProps {
  reason: BackupReminderReason;
  ownCount: number;
  unbackedCount: number;
  canShowInstallGuide: boolean;
  locale: Locale;
  onDownloadBackup: () => void;
  onOpenInstall: () => void;
  onSnooze: () => void;
}

export function StorageBackupBanner({
  reason,
  ownCount,
  unbackedCount,
  canShowInstallGuide,
  locale,
  onDownloadBackup,
  onOpenInstall,
  onSnooze,
}: StorageBackupBannerProps) {
  if (!reason) return null;
  const ru = locale === 'ru';
  const isIosRisk = reason === 'ios_safari_risk';

  const title = isIosRisk
    ? ru
      ? 'Защитите сохранённые карты в Safari'
      : 'Protect your saved charts in Safari'
    : reason === 'stale_backup'
      ? ru
        ? 'Пора обновить бэкап карт'
        : 'Time to refresh your chart backup'
      : ru
        ? 'Сохраните резервную копию карт'
        : 'Save a backup of your charts';

  const body = isIosRisk
    ? ru
      ? 'Safari на iPhone может очистить данные сайта после ~7 дней без заходов. Скачайте JSON-бэкап и добавьте Jyotish на экран «Домой».'
      : 'Safari on iPhone/iPad can clear site data after ~7 days without visits. Download a JSON backup and add Jyotish to your Home Screen.'
    : reason === 'stale_backup'
      ? ru
        ? `После прошлого бэкапа изменилось карт: ${unbackedCount}. Карты хранятся только в этом браузере — свежий JSON защитит от очистки или смены устройства.`
        : `${unbackedCount} chart(s) changed since your last backup. Charts live only in this browser — a fresh JSON protects against cleanup or device loss.`
      : ru
        ? `У вас уже сохранено карт: ${ownCount}. Они хранятся только на этом устройстве — файл JSON вернёт всю базу, если браузер очистит данные или сменится устройство.`
        : `You have ${ownCount} saved chart(s) stored only on this device. A JSON backup restores everything if the browser clears data or you switch devices.`;

  return (
    <div className="backup-banner" role="note">
      <div className="backup-banner-row">
        <span className="backup-banner-icon" aria-hidden="true">
          <ShieldCheck size={16} />
        </span>
        <div className="backup-banner-content">
          <div className="backup-banner-head">
            <strong>{title}</strong>
            <button
              type="button"
              className="backup-banner-close"
              onClick={onSnooze}
              aria-label={ru ? 'Напомнить позже' : 'Remind later'}
              title={ru ? 'Напомнить позже' : 'Remind later'}
            >
              <X size={13.5} />
            </button>
          </div>
          <p>{body}</p>
          <div className="backup-banner-actions">
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: '4px 9px', fontSize: 11.8 }}
              onClick={onDownloadBackup}
            >
              <Download size={12.5} />
              <span>{ru ? 'Скачать бэкап' : 'Download backup'}</span>
            </button>
            {isIosRisk && canShowInstallGuide && (
              <button
                type="button"
                className="btn"
                style={{ padding: '4px 9px', fontSize: 11.8 }}
                onClick={onOpenInstall}
              >
                <Smartphone size={12.5} />
                <span>{ru ? 'На экран «Домой»' : 'Home Screen'}</span>
              </button>
            )}
            <button
              type="button"
              className="btn"
              style={{ padding: '4px 8px', fontSize: 11.8 }}
              onClick={onSnooze}
            >
              {ru ? 'Позже' : 'Later'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
