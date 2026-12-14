import { useCallback, useEffect, useMemo, useState } from 'react';
import type { SavedChartRecord } from '@jyotish/core';
import type { Locale } from '../i18n/terms.ts';
import { isUntouchedDemoChart } from '../services/chartDb.ts';
import {
  autoRequestProtectionOnce,
  describeStorageStatus,
  getProtectionState,
  requestProtection,
  type Platform,
  type ProtectionState,
  type StorageStatus,
} from '../services/storageProtection.ts';
import {
  analyzeOwnCharts,
  getBackupBaselineAt,
  getBackupSnoozedAt,
  getLastBackupAt,
  markBackupDone,
  markBackupRestored,
  shouldRemindBackup,
  snoozeBackupReminder,
  type BackupReminderReason,
} from '../services/backupReminder.ts';

export interface StorageHealthState {
  protectionState: ProtectionState | null;
  status: StorageStatus | null;
  ownCount: number;
  unbackedCount: number;
  hasUnsavedChangesSinceBackup: boolean;
  lastBackupAt: Date | null;
  showReminder: boolean;
  reminderReason: BackupReminderReason;
  requestStorageProtection: () => Promise<ProtectionState>;
  recordBackupExport: () => void;
  recordBackupImport: (hadOwnChartsBefore: boolean) => void;
  snoozeReminder: () => void;
}

export function useStorageHealth(params: {
  savedCharts: readonly SavedChartRecord[];
  platform: Platform;
  standalone: boolean;
  storageError: string | null;
  locale: Locale;
}): StorageHealthState {
  const { savedCharts, platform, standalone, storageError, locale } = params;

  const [protectionState, setProtectionState] = useState<ProtectionState | null>(null);
  const [backupVersion, setBackupVersion] = useState(0);

  // Первичное чтение текущего статуса persist()
  useEffect(() => {
    void standalone;
    let alive = true;
    void getProtectionState().then((s) => {
      if (alive) setProtectionState(s);
    });
    return () => {
      alive = false;
    };
  }, [standalone]);

  const lastBackupAt = useMemo(() => {
    void backupVersion;
    return getLastBackupAt();
  }, [backupVersion]);

  const backupBaselineAt = useMemo(() => {
    void backupVersion;
    return getBackupBaselineAt();
  }, [backupVersion]);

  const snoozedAt = useMemo(() => {
    void backupVersion;
    return getBackupSnoozedAt();
  }, [backupVersion]);

  const ownSummary = useMemo(
    () => analyzeOwnCharts(savedCharts, isUntouchedDemoChart, backupBaselineAt),
    [savedCharts, backupBaselineAt],
  );

  // Как только у пользователя появляются свои карты (или при первом запуске в standalone),
  // автоматически просим браузер включить защиту от очистки (1 раз на режим работы).
  const hasOwnCharts = ownSummary.ownCount > 0;
  useEffect(() => {
    if (!hasOwnCharts || storageError) return;
    let alive = true;
    void autoRequestProtectionOnce(standalone).then((next) => {
      if (alive) setProtectionState(next);
    });
    return () => {
      alive = false;
    };
  }, [hasOwnCharts, standalone, storageError]);

  const reminderDecision = useMemo(
    () =>
      shouldRemindBackup({
        ownCount: ownSummary.ownCount,
        oldestOwnCreatedAt: ownSummary.oldestOwnCreatedAt,
        latestOwnUpdatedAt: ownSummary.latestOwnUpdatedAt,
        unbackedCount: ownSummary.unbackedCount,
        lastBackupAt,
        backupBaselineAt,
        snoozedAt,
        platform,
        standalone,
        now: new Date(),
      }),
    [
      ownSummary.ownCount,
      ownSummary.oldestOwnCreatedAt,
      ownSummary.latestOwnUpdatedAt,
      ownSummary.unbackedCount,
      lastBackupAt,
      backupBaselineAt,
      snoozedAt,
      platform,
      standalone,
    ],
  );

  const status = useMemo(() => {
    if (protectionState === null && !storageError) return null;
    return describeStorageStatus({
      state: protectionState ?? 'unsupported',
      platform,
      standalone,
      storageError,
      locale,
    });
  }, [protectionState, platform, standalone, storageError, locale]);

  const requestStorageProtection = useCallback(async () => {
    const next = await requestProtection();
    setProtectionState(next);
    return next;
  }, []);

  const recordBackupExport = useCallback(() => {
    markBackupDone();
    setBackupVersion((v) => v + 1);
  }, []);

  const recordBackupImport = useCallback((hadOwnChartsBefore: boolean) => {
    if (!hadOwnChartsBefore) {
      markBackupRestored();
      setBackupVersion((v) => v + 1);
    }
  }, []);

  const snoozeReminder = useCallback(() => {
    snoozeBackupReminder();
    setBackupVersion((v) => v + 1);
  }, []);

  return {
    protectionState,
    status,
    ownCount: ownSummary.ownCount,
    unbackedCount: ownSummary.unbackedCount,
    hasUnsavedChangesSinceBackup: ownSummary.hasUnsavedChangesSinceBackup,
    lastBackupAt,
    showReminder: !storageError && reminderDecision.remind,
    reminderReason: reminderDecision.reason,
    requestStorageProtection,
    recordBackupExport,
    recordBackupImport,
    snoozeReminder,
  };
}
