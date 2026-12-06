import { useEffect, useState } from 'react';
import { RefreshCw, Save, X } from 'lucide-react';
import type { Locale } from '../i18n/terms.ts';
import type { AppUpdateSnapshot } from '../services/appUpdater.ts';

interface PwaUpdateBannerProps {
  locale: Locale;
  snapshot: AppUpdateSnapshot;
  hasUnsavedEdits: boolean;
  onApplyUpdate: () => void;
  onSaveAndUpdate: () => Promise<void>;
}

/**
 * Аккуратный запрос обновления PWA при появлении новой версии (через Service Worker
 * или version.json). Защищает несохранённые правки открытой карты и синхронизирует вкладки.
 */
export function PwaUpdateBanner({
  locale,
  snapshot,
  hasUnsavedEdits,
  onApplyUpdate,
  onSaveAndUpdate,
}: PwaUpdateBannerProps) {
  const [dismissedForKey, setDismissedForKey] = useState<string | null>(null);
  const [savingBeforeUpdate, setSavingBeforeUpdate] = useState(false);

  const visible = snapshot.updateAvailable || snapshot.updatedInOtherTab;
  const updateKey = snapshot.remoteVersion?.buildId ?? (snapshot.updatedInOtherTab ? 'other-tab' : 'sw-waiting');

  // If a newer build arrives after user dismissed an earlier prompt, show again
  useEffect(() => {
    if (!visible) {
      setDismissedForKey(null);
    }
  }, [visible]);

  if (!visible || dismissedForKey === updateKey) return null;

  const ru = locale === 'ru';
  const busy = snapshot.status === 'applying' || savingBeforeUpdate;

  const headline = busy
    ? ru
      ? 'Обновление Jyotish…'
      : 'Updating Jyotish…'
    : snapshot.updatedInOtherTab
      ? ru
        ? 'Jyotish обновился в другой вкладке'
        : 'Jyotish updated in another tab'
      : ru
        ? 'Доступна новая версия Jyotish'
        : 'A new version of Jyotish is available';

  const subtext =
    !busy && hasUnsavedEdits
      ? ru
        ? 'В открытой карте есть несохранённые правки'
        : 'The active chart has unsaved edits'
      : null;

  const handleSaveAndUpdate = async () => {
    if (busy) return;
    setSavingBeforeUpdate(true);
    try {
      await onSaveAndUpdate();
    } finally {
      setSavingBeforeUpdate(false);
    }
  };

  return (
    <div className="pwa-update-banner no-print" role="status" aria-live="polite">
      <RefreshCw
        size={14}
        className={`pwa-update-icon ${busy ? 'is-spinning' : ''}`}
      />
      <div className="pwa-update-copy">
        <span className="pwa-update-text">{headline}</span>
        {subtext && <span className="pwa-update-sub">{subtext}</span>}
      </div>
      <div className="pwa-update-actions">
        {hasUnsavedEdits ? (
          <>
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: '3px 9px', fontSize: 11.6 }}
              disabled={busy}
              onClick={() => void handleSaveAndUpdate()}
            >
              <Save size={12} />
              <span>{ru ? 'Сохранить и обновить' : 'Save & Update'}</span>
            </button>
            <button
              type="button"
              className="btn"
              style={{ padding: '3px 8px', fontSize: 11.4 }}
              disabled={busy}
              onClick={onApplyUpdate}
            >
              {ru ? 'Без сохр.' : 'Skip save'}
            </button>
          </>
        ) : (
          <button
            type="button"
            className="btn btn-primary"
            style={{ padding: '3px 9px', fontSize: 11.8 }}
            disabled={busy}
            onClick={onApplyUpdate}
          >
            {ru ? 'Обновить' : 'Update'}
          </button>
        )}
        <button
          type="button"
          className="btn btn-icon"
          style={{ padding: 4, border: 'none', background: 'transparent' }}
          disabled={busy}
          onClick={() => setDismissedForKey(updateKey)}
          aria-label={ru ? 'Позже' : 'Later'}
          title={ru ? 'Позже' : 'Later'}
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
