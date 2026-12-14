import { describe, expect, it } from 'vitest';
import type { SavedChartRecord } from '@jyotish/core';
import { DEMO_CHARTS, isUntouchedDemoChart } from '../src/services/chartDb.ts';
import {
  FIRST_REMINDER_CHARTS,
  FIRST_REMINDER_DAYS,
  IOS_SAFARI_SNOOZE_DAYS,
  REPEAT_REMINDER_DAYS,
  SNOOZE_DAYS,
  UNBACKED_CHARTS_THRESHOLD,
  analyzeOwnCharts,
  formatBackupAge,
  shouldRemindBackup,
} from '../src/services/backupReminder.ts';

const now = new Date('2026-12-06T12:00:00Z');
const daysAgo = (n: number) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000);

function makeChart(id: string, createdAt: Date, updatedAt = createdAt): SavedChartRecord {
  return {
    id,
    schemaVersion: 1,
    name: `Chart ${id}`,
    localDateTime: '1990-05-10T10:15:00',
    calendar: 'auto',
    locationName: 'Москва, RU',
    coordinates: { latitude: 55.7522, longitude: 37.6156 },
    ianaTimezone: 'Europe/Moscow',
    utcOffsetMinutes: 240,
    isManualOffset: false,
    tags: [],
    notes: '',
    presetId: 'classic_ru',
    createdAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
  };
}

describe('analyzeOwnCharts', () => {
  it('treats untouched demo charts as zero own charts', () => {
    const summary = analyzeOwnCharts(DEMO_CHARTS, isUntouchedDemoChart, null);
    expect(summary.ownCount).toBe(0);
    expect(summary.hasUnsavedChangesSinceBackup).toBe(false);
  });

  it('treats an edited demo chart as own data', () => {
    const editedDemo: SavedChartRecord = {
      ...DEMO_CHARTS[0]!,
      name: 'Моя карта',
      updatedAt: now.toISOString(),
    };
    const summary = analyzeOwnCharts([editedDemo, DEMO_CHARTS[1]!], isUntouchedDemoChart, null);
    expect(summary.ownCount).toBe(1);
    expect(summary.unbackedCount).toBe(1);
    expect(summary.hasUnsavedChangesSinceBackup).toBe(true);
  });

  it('detects when all own charts are already covered by the latest backup', () => {
    const c1 = makeChart('c1', daysAgo(10), daysAgo(5));
    const c2 = makeChart('c2', daysAgo(4), daysAgo(2));
    const summary = analyzeOwnCharts([c1, c2], isUntouchedDemoChart, daysAgo(1));
    expect(summary.ownCount).toBe(2);
    expect(summary.unbackedCount).toBe(0);
    expect(summary.hasUnsavedChangesSinceBackup).toBe(false);
  });
});

describe('shouldRemindBackup', () => {
  it('stays quiet when there are no own charts', () => {
    expect(
      shouldRemindBackup({
        ownCount: 0,
        oldestOwnCreatedAt: null,
        latestOwnUpdatedAt: null,
        unbackedCount: 0,
        lastBackupAt: null,
        snoozedAt: null,
        platform: 'ios',
        standalone: false,
        now,
      }),
    ).toEqual({ remind: false, reason: null });
  });

  it('reminds immediately on iOS Safari (non-standalone) once own data exists without backup', () => {
    expect(
      shouldRemindBackup({
        ownCount: 1,
        oldestOwnCreatedAt: now,
        latestOwnUpdatedAt: now,
        unbackedCount: 1,
        lastBackupAt: null,
        snoozedAt: null,
        platform: 'ios',
        standalone: false,
        now,
      }),
    ).toEqual({ remind: true, reason: 'ios_safari_risk' });
  });

  it('stays quiet even on iOS Safari when backup already covers the latest changes', () => {
    expect(
      shouldRemindBackup({
        ownCount: 2,
        oldestOwnCreatedAt: daysAgo(10),
        latestOwnUpdatedAt: daysAgo(2),
        unbackedCount: 0,
        lastBackupAt: daysAgo(1),
        snoozedAt: null,
        platform: 'ios',
        standalone: false,
        now,
      }),
    ).toEqual({ remind: false, reason: null });
  });

  it('waits FIRST_REMINDER_DAYS or FIRST_REMINDER_CHARTS on desktop/PWA before first nudge', () => {
    const base = {
      lastBackupAt: null,
      snoozedAt: null,
      platform: 'desktop' as const,
      standalone: false,
      now,
    };

    expect(
      shouldRemindBackup({
        ...base,
        ownCount: FIRST_REMINDER_CHARTS - 1,
        oldestOwnCreatedAt: daysAgo(FIRST_REMINDER_DAYS - 1),
        latestOwnUpdatedAt: now,
        unbackedCount: FIRST_REMINDER_CHARTS - 1,
      }),
    ).toEqual({ remind: false, reason: null });

    // Triggered by age
    expect(
      shouldRemindBackup({
        ...base,
        ownCount: 1,
        oldestOwnCreatedAt: daysAgo(FIRST_REMINDER_DAYS),
        latestOwnUpdatedAt: daysAgo(FIRST_REMINDER_DAYS),
        unbackedCount: 1,
      }),
    ).toEqual({ remind: true, reason: 'first_backup' });

    // Triggered by chart count in one session
    expect(
      shouldRemindBackup({
        ...base,
        ownCount: FIRST_REMINDER_CHARTS,
        oldestOwnCreatedAt: now,
        latestOwnUpdatedAt: now,
        unbackedCount: FIRST_REMINDER_CHARTS,
      }),
    ).toEqual({ remind: true, reason: 'first_backup' });
  });

  it('after backup, nudges again only when charts changed AND either time or count threshold is met', () => {
    const base = {
      ownCount: 10,
      oldestOwnCreatedAt: daysAgo(100),
      snoozedAt: null,
      platform: 'android' as const,
      standalone: true,
      now,
    };

    // Old backup, NO changes since backup -> quiet
    expect(
      shouldRemindBackup({
        ...base,
        latestOwnUpdatedAt: daysAgo(45),
        unbackedCount: 0,
        lastBackupAt: daysAgo(40),
      }),
    ).toEqual({ remind: false, reason: null });

    // Recent backup with 1 change -> quiet
    expect(
      shouldRemindBackup({
        ...base,
        latestOwnUpdatedAt: now,
        unbackedCount: 1,
        lastBackupAt: daysAgo(REPEAT_REMINDER_DAYS - 1),
      }),
    ).toEqual({ remind: false, reason: null });

    // Old backup with changes -> remind
    expect(
      shouldRemindBackup({
        ...base,
        latestOwnUpdatedAt: daysAgo(2),
        unbackedCount: 1,
        lastBackupAt: daysAgo(REPEAT_REMINDER_DAYS),
      }),
    ).toEqual({ remind: true, reason: 'stale_backup' });

    // Many new/edited charts since recent backup -> remind
    expect(
      shouldRemindBackup({
        ...base,
        latestOwnUpdatedAt: now,
        unbackedCount: UNBACKED_CHARTS_THRESHOLD,
        lastBackupAt: daysAgo(2),
      }),
    ).toEqual({ remind: true, reason: 'stale_backup' });
  });

  it('respects restored backup baseline so freshly imported charts do not immediately trigger a nudge', () => {
    expect(
      shouldRemindBackup({
        ownCount: 8,
        oldestOwnCreatedAt: daysAgo(50),
        latestOwnUpdatedAt: daysAgo(3),
        unbackedCount: 0,
        lastBackupAt: null,
        backupBaselineAt: now,
        snoozedAt: null,
        platform: 'ios',
        standalone: true,
        now,
      }),
    ).toEqual({ remind: false, reason: null });
  });

  it('respects snooze periods (14d standard, 5d iOS Safari)', () => {
    const desktopBase = {
      ownCount: 5,
      oldestOwnCreatedAt: daysAgo(20),
      latestOwnUpdatedAt: now,
      unbackedCount: 5,
      lastBackupAt: null,
      platform: 'desktop' as const,
      standalone: false,
      now,
    };
    expect(shouldRemindBackup({ ...desktopBase, snoozedAt: daysAgo(SNOOZE_DAYS - 1) }).remind).toBe(
      false,
    );
    expect(shouldRemindBackup({ ...desktopBase, snoozedAt: daysAgo(SNOOZE_DAYS) }).remind).toBe(
      true,
    );

    const iosBase = {
      ...desktopBase,
      platform: 'ios' as const,
      standalone: false,
    };
    expect(
      shouldRemindBackup({ ...iosBase, snoozedAt: daysAgo(IOS_SAFARI_SNOOZE_DAYS - 1) }).remind,
    ).toBe(false);
    expect(
      shouldRemindBackup({ ...iosBase, snoozedAt: daysAgo(IOS_SAFARI_SNOOZE_DAYS) }).remind,
    ).toBe(true);
  });
});

describe('formatBackupAge', () => {
  it('formats naturally in Russian', () => {
    expect(formatBackupAge(null, 'ru', now)).toBe('ещё ни разу');
    expect(formatBackupAge(now, 'ru', now)).toBe('сегодня');
    expect(formatBackupAge(daysAgo(1), 'ru', now)).toBe('вчера');
    expect(formatBackupAge(daysAgo(2), 'ru', now)).toBe('2 дня назад');
    expect(formatBackupAge(daysAgo(5), 'ru', now)).toBe('5 дней назад');
    expect(formatBackupAge(daysAgo(21), 'ru', now)).toBe('21 день назад');
  });

  it('formats naturally in English', () => {
    expect(formatBackupAge(null, 'en', now)).toBe('never');
    expect(formatBackupAge(now, 'en', now)).toBe('today');
    expect(formatBackupAge(daysAgo(1), 'en', now)).toBe('yesterday');
    expect(formatBackupAge(daysAgo(5), 'en', now)).toBe('5 days ago');
  });
});
