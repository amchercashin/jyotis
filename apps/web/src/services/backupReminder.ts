import { channelKey } from './channel.ts';
import type { SavedChartRecord } from '@jyotish/core';
import type { Locale } from '../i18n/terms.ts';
import type { Platform } from './storageProtection.ts';

/**
 * Умная логика напоминаний о резервном копировании сохранённых карт.
 *
 * Ключевой принцип для Jyotis:
 * - Демо-карты, которые пользователь не менял, не вызывают ложных напоминаний.
 * - Если все свои карты уже вошли в последний бэкап (нет изменений после него),
 *   напоминание НЕ беспокоит пользователя.
 * - На iOS в обычной вкладке Safari (вне PWA) риск потери данных через ~7 дней
 *   действует сразу после сохранения первой своей карты — предупреждаем без задержки.
 * - В остальных средах: напоминаем при накоплении ≥ 3 своих карт без бэкапа,
 *   через 3 дня после первой карты или спустя 30 дней / 5+ изменённых карт после прошлого бэкапа.
 */

const LAST_BACKUP_KEY = channelKey('jyotish_last_backup_at');
const BACKUP_BASELINE_KEY = channelKey('jyotish_backup_baseline_at');
const SNOOZE_KEY = channelKey('jyotish_backup_snoozed_at');

const DAY_MS = 24 * 60 * 60 * 1000;
const TIMESTAMP_EPSILON_MS = 1000;

/** Без единого бэкапа ждём столько дней после первой своей карты (вне риска iOS Safari). */
export const FIRST_REMINDER_DAYS = 3;
/** Или напоминаем сразу, если пользователь уже сохранил столько своих карт без бэкапа. */
export const FIRST_REMINDER_CHARTS = 3;
/** После предыдущего бэкапа напоминаем снова, если были правки и прошло столько дней. */
export const REPEAT_REMINDER_DAYS = 30;
/** Или если после прошлого бэкапа добавлено/изменено столько своих карт. */
export const UNBACKED_CHARTS_THRESHOLD = 5;
/** На сколько дней кнопка «Позже» скрывает напоминание. */
export const SNOOZE_DAYS = 14;
/** На iOS в Safari (не PWA) snooze короче из-за ~7-дневной очистки. */
export const IOS_SAFARI_SNOOZE_DAYS = 5;

export type BackupReminderReason = 'ios_safari_risk' | 'first_backup' | 'stale_backup' | null;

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

function readDate(key: string): Date | null {
  try {
    const ls = getSafeLocalStorage();
    if (!ls) return null;
    const raw = ls.getItem(key);
    if (!raw) return null;
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

function writeDate(key: string, date: Date): void {
  try {
    const ls = getSafeLocalStorage();
    if (!ls) return;
    ls.setItem(key, date.toISOString());
  } catch {
    // storage недоступен — напоминание просто будет опираться на состояние в памяти
  }
}

function parseIsoDate(raw: string | undefined): Date | null {
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function daysBetween(from: Date, to: Date): number {
  return Math.floor((to.getTime() - from.getTime()) / DAY_MS);
}

export function getLastBackupAt(): Date | null {
  return readDate(LAST_BACKUP_KEY);
}

export function getBackupBaselineAt(): Date | null {
  const exported = readDate(LAST_BACKUP_KEY);
  const baseline = readDate(BACKUP_BASELINE_KEY);
  if (exported && baseline) {
    return exported.getTime() >= baseline.getTime() ? exported : baseline;
  }
  return exported ?? baseline;
}

export function getBackupSnoozedAt(): Date | null {
  return readDate(SNOOZE_KEY);
}

export function markBackupDone(now = new Date()): void {
  writeDate(LAST_BACKUP_KEY, now);
  writeDate(BACKUP_BASELINE_KEY, now);
}

/**
 * Вызывается при восстановлении из JSON-бэкапа в базу без собственных карт:
 * не подменяет дату последнего скачивания бэкапа, но фиксирует, что текущие
 * импортированные карты уже существуют во внешнем файле пользователя.
 */
export function markBackupRestored(now = new Date()): void {
  const prev = readDate(BACKUP_BASELINE_KEY);
  if (!prev || now.getTime() > prev.getTime()) {
    writeDate(BACKUP_BASELINE_KEY, now);
  }
}

export function snoozeBackupReminder(now = new Date()): void {
  writeDate(SNOOZE_KEY, now);
}

export interface OwnChartsSummary {
  ownCharts: SavedChartRecord[];
  ownCount: number;
  oldestOwnCreatedAt: Date | null;
  latestOwnUpdatedAt: Date | null;
  /** Сколько своих карт были созданы или изменены позже effectiveBaseline. */
  unbackedCount: number;
  hasUnsavedChangesSinceBackup: boolean;
}

export function analyzeOwnCharts(
  charts: readonly SavedChartRecord[],
  isUntouchedDemo: (record: SavedChartRecord) => boolean,
  effectiveBaseline: Date | null,
): OwnChartsSummary {
  const ownCharts = charts.filter((c) => !c.deletedAt && !isUntouchedDemo(c));
  let oldestOwnCreatedAt: Date | null = null;
  let latestOwnUpdatedAt: Date | null = null;
  let unbackedCount = 0;

  const baselineMs = effectiveBaseline ? effectiveBaseline.getTime() + TIMESTAMP_EPSILON_MS : null;

  for (const c of ownCharts) {
    const created = parseIsoDate(c.createdAt) ?? parseIsoDate(c.updatedAt);
    const updated = parseIsoDate(c.updatedAt) ?? created;

    if (created && (!oldestOwnCreatedAt || created.getTime() < oldestOwnCreatedAt.getTime())) {
      oldestOwnCreatedAt = created;
    }
    if (updated && (!latestOwnUpdatedAt || updated.getTime() > latestOwnUpdatedAt.getTime())) {
      latestOwnUpdatedAt = updated;
    }
    if (baselineMs === null || (updated && updated.getTime() > baselineMs)) {
      unbackedCount += 1;
    }
  }

  const hasUnsavedChangesSinceBackup =
    ownCharts.length > 0 &&
    (baselineMs === null ||
      (latestOwnUpdatedAt !== null && latestOwnUpdatedAt.getTime() > baselineMs));

  return {
    ownCharts,
    ownCount: ownCharts.length,
    oldestOwnCreatedAt,
    latestOwnUpdatedAt,
    unbackedCount,
    hasUnsavedChangesSinceBackup,
  };
}

export interface BackupReminderInput {
  ownCount: number;
  oldestOwnCreatedAt: Date | null;
  latestOwnUpdatedAt: Date | null;
  unbackedCount: number;
  lastBackupAt: Date | null;
  backupBaselineAt?: Date | null;
  snoozedAt: Date | null;
  platform: Platform;
  standalone: boolean;
  now: Date;
}

export interface BackupReminderDecision {
  remind: boolean;
  reason: BackupReminderReason;
}

/** Чистая функция принятия решения о показе баннера напоминания. */
export function shouldRemindBackup({
  ownCount,
  oldestOwnCreatedAt,
  latestOwnUpdatedAt,
  unbackedCount,
  lastBackupAt,
  backupBaselineAt = null,
  snoozedAt,
  platform,
  standalone,
  now,
}: BackupReminderInput): BackupReminderDecision {
  if (ownCount <= 0) {
    return { remind: false, reason: null };
  }

  const isIosBrowser = platform === 'ios' && !standalone;
  const snoozeLimit = isIosBrowser ? IOS_SAFARI_SNOOZE_DAYS : SNOOZE_DAYS;
  if (snoozedAt && daysBetween(snoozedAt, now) < snoozeLimit) {
    return { remind: false, reason: null };
  }

  const effectiveBaseline =
    lastBackupAt && backupBaselineAt
      ? lastBackupAt.getTime() >= backupBaselineAt.getTime()
        ? lastBackupAt
        : backupBaselineAt
      : (lastBackupAt ?? backupBaselineAt);

  const hasChangesAfterBackup =
    !effectiveBaseline ||
    (latestOwnUpdatedAt !== null &&
      latestOwnUpdatedAt.getTime() > effectiveBaseline.getTime() + TIMESTAMP_EPSILON_MS);

  if (!hasChangesAfterBackup) {
    return { remind: false, reason: null };
  }

  // На iPhone/iPad в Safari без ярлыка на экране «Домой» данные под угрозой 7-дневной очистки сразу.
  if (isIosBrowser) {
    return { remind: true, reason: 'ios_safari_risk' };
  }

  if (effectiveBaseline) {
    if (
      daysBetween(effectiveBaseline, now) >= REPEAT_REMINDER_DAYS ||
      unbackedCount >= UNBACKED_CHARTS_THRESHOLD
    ) {
      return { remind: true, reason: 'stale_backup' };
    }
    return { remind: false, reason: null };
  }

  if (
    ownCount >= FIRST_REMINDER_CHARTS ||
    (oldestOwnCreatedAt !== null && daysBetween(oldestOwnCreatedAt, now) >= FIRST_REMINDER_DAYS)
  ) {
    return { remind: true, reason: 'first_backup' };
  }

  return { remind: false, reason: null };
}

function pluralRu(n: number, forms: readonly [string, string, string]): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return forms[2];
  if (last > 1 && last < 5) return forms[1];
  if (last === 1) return forms[0];
  return forms[2];
}

/** «ещё ни разу», «сегодня», «вчера», «5 дней назад» (и EN-аналоги). */
export function formatBackupAge(
  lastBackupAt: Date | null,
  locale: Locale = 'ru',
  now = new Date(),
): string {
  const ru = locale === 'ru';
  if (!lastBackupAt) return ru ? 'ещё ни разу' : 'never';
  const days = daysBetween(lastBackupAt, now);
  if (days <= 0) return ru ? 'сегодня' : 'today';
  if (days === 1) return ru ? 'вчера' : 'yesterday';
  if (ru) {
    return `${days} ${pluralRu(days, ['день', 'дня', 'дней'])} назад`;
  }
  return `${days} days ago`;
}
