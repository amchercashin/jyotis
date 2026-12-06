import {
  STORAGE_SCHEMA_VERSION,
  type CalendarSystem,
  type GeoCoordinates,
  type RashiIndex,
  type SavedChartRecord,
} from '@jyotish/core';

export type FamousChartCategory = 'leaders' | 'business' | 'gurus' | 'culture' | 'mundane';
export type RoddenRating = 'AA' | 'A' | 'B' | 'C' | 'DD' | 'Rect';
export type ReliabilityTier = 'verified' | 'consensus' | 'rectified';

/** Total number of curated charts in famousCharts.ts (verified in famousCharts.test.ts). */
export const FAMOUS_CHARTS_COUNT = 36;

export interface FamousChartEntry {
  readonly id: string;
  readonly category: FamousChartCategory;
  readonly rodden: RoddenRating;
  readonly reliability: ReliabilityTier;
  /** True for the compact starter set seeded into an empty personal DB */
  readonly isStarter?: boolean;
  /** Verified D-1 Lagna sign index (0 = Aries .. 11 = Pisces) under Standard Lahiri */
  readonly lagnaSignIndex: RashiIndex;
  readonly nameRu: string;
  readonly nameEn: string;
  readonly localDateTime: string;
  readonly calendar: CalendarSystem;
  readonly locationNameRu: string;
  readonly locationNameEn: string;
  readonly countryCode: string;
  readonly regionCode?: string;
  readonly coordinates: GeoCoordinates;
  readonly ianaTimezone: string;
  readonly utcOffsetMinutes: number;
  readonly isManualOffset: boolean;
  readonly historicalNoteRu?: string;
  readonly historicalNoteEn?: string;
  readonly summaryRu: string;
  readonly summaryEn: string;
  readonly notesRu: string;
  readonly notesEn: string;
  readonly tagsRu: readonly string[];
  readonly tagsEn: readonly string[];
}

export const FAMOUS_CHART_CATEGORIES: readonly {
  id: 'all' | FamousChartCategory;
  labelRu: string;
  labelEn: string;
}[] = [
  { id: 'all', labelRu: 'Все', labelEn: 'All' },
  { id: 'leaders', labelRu: 'Политика', labelEn: 'Leaders' },
  { id: 'business', labelRu: 'Бизнес', labelEn: 'Business' },
  { id: 'gurus', labelRu: 'Гуру', labelEn: 'Gurus' },
  { id: 'culture', labelRu: 'Культура', labelEn: 'Culture' },
  { id: 'mundane', labelRu: 'Страны', labelEn: 'Mundane' },
];

export function famousChartToSavedRecord(
  entry: FamousChartEntry,
  locale: 'ru' | 'en' = 'ru',
  timestamps?: { createdAt: string; updatedAt: string },
): SavedChartRecord {
  const nowIso = new Date().toISOString();
  const createdAt = timestamps?.createdAt ?? nowIso;
  const updatedAt = timestamps?.updatedAt ?? nowIso;
  const historicalNote = locale === 'ru' ? entry.historicalNoteRu : entry.historicalNoteEn;

  return {
    id: entry.id,
    schemaVersion: STORAGE_SCHEMA_VERSION,
    name: locale === 'ru' ? entry.nameRu : entry.nameEn,
    localDateTime: entry.localDateTime,
    calendar: entry.calendar,
    locationName: locale === 'ru' ? entry.locationNameRu : entry.locationNameEn,
    countryCode: entry.countryCode,
    ...(entry.regionCode ? { regionCode: entry.regionCode } : {}),
    coordinates: { ...entry.coordinates },
    ianaTimezone: entry.ianaTimezone,
    utcOffsetMinutes: entry.utcOffsetMinutes,
    isManualOffset: entry.isManualOffset,
    ...(historicalNote ? { historicalNote } : {}),
    tags: [...(locale === 'ru' ? entry.tagsRu : entry.tagsEn)],
    notes: locale === 'ru' ? entry.notesRu : entry.notesEn,
    presetId: 'classic_ru',
    createdAt,
    updatedAt,
  };
}

export function getRoddenKnowledgeId(rodden: RoddenRating): string {
  switch (rodden) {
    case 'AA':
      return 'rodden.aa';
    case 'A':
      return 'rodden.a';
    case 'B':
      return 'rodden.b';
    case 'C':
      return 'rodden.c';
    case 'DD':
      return 'rodden.dd';
    case 'Rect':
      return 'rodden.rect';
  }
}

export function formatRoddenLabel(rodden: RoddenRating, locale: 'ru' | 'en'): string {
  if (rodden === 'Rect') return locale === 'ru' ? 'Рект.' : 'Rect';
  return rodden;
}

export function getRoddenQuickTip(
  rodden: RoddenRating,
  locale: 'ru' | 'en',
): { readonly title: string; readonly body: string } {
  if (locale === 'ru') {
    switch (rodden) {
      case 'AA':
        return {
          title: 'AA · Свидетельство / бирка',
          body: 'Высшая точность (шкала Родден). Нажмите для всей шкалы и справки.',
        };
      case 'A':
        return {
          title: 'A · Со слов натива или семьи',
          body: 'Высокая надёжность (шкала Родден). Нажмите для всей шкалы и справки.',
        };
      case 'B':
        return {
          title: 'B · Авторитетная биография',
          body: 'Опубликовано в биографии без копии бирки. Нажмите для подробностей.',
        };
      case 'C':
        return {
          title: 'C · Традиция / приблизительно',
          body: 'Классический консенсус без документа. Нажмите для подробностей.',
        };
      case 'DD':
        return {
          title: 'DD · Без официальной бирки',
          body: 'Рабочий консенсус джйотиш, есть споры ректификации. Нажмите для шкалы.',
        };
      case 'Rect':
        return {
          title: 'Рект. · Ректификация по событиям',
          body: 'Неофициальное время, подобранное астрологами. Нажмите для шкалы.',
        };
    }
  }
  switch (rodden) {
    case 'AA':
      return {
        title: 'AA · Birth Certificate / Record',
        body: 'Highest accuracy (Rodden scale). Click to view full scale & guide.',
      };
    case 'A':
      return {
        title: 'A · From Native or Family',
        body: 'High reliability (Rodden scale). Click to view full scale & guide.',
      };
    case 'B':
      return {
        title: 'B · Authoritative Biography',
        body: 'Published in a biography without certificate copy. Click for details.',
      };
    case 'C':
      return {
        title: 'C · Traditional / Caution',
        body: 'Classic textbook consensus without primary record. Click for details.',
      };
    case 'DD':
      return {
        title: 'DD · Conflicting / No Record',
        body: 'Working Jyotish consensus; rectifications vary. Click for full scale.',
      };
    case 'Rect':
      return {
        title: 'Rect · Rectified from Events',
        body: 'Unverified working time inferred from life events. Click for scale.',
      };
  }
}

export function getRoddenTooltip(rodden: RoddenRating, locale: 'ru' | 'en'): string {
  if (locale === 'ru') {
    switch (rodden) {
      case 'AA':
        return 'Rodden AA — точная запись из свидетельства о рождении / роддома (высочайшая надёжность)';
      case 'A':
        return 'Rodden A — со слов самого человека, родителей или врача-акушера';
      case 'B':
        return 'Rodden B — из авторитетной биографии или автобиографии';
      case 'C':
        return 'Rodden C — традиционное или приближённое время (классический консенсус школ)';
      case 'DD':
        return 'Rodden DD — официальной бирки нет; используется рабочий консенсус джйотиш (возможна иная ректификация)';
      case 'Rect':
        return 'Ректификация — неофициальное время, подобранное по событиям жизни';
    }
  }
  switch (rodden) {
    case 'AA':
      return 'Rodden AA — quoted from birth certificate or official hospital record (highest reliability)';
    case 'A':
      return 'Rodden A — quoted by the native, family member, or attending physician';
    case 'B':
      return 'Rodden B — sourced from an authoritative biography or autobiography';
    case 'C':
      return 'Rodden C — traditional or approximate time (classic textbook consensus)';
    case 'DD':
      return 'Rodden DD — no official birth record; working Jyotish consensus (alternative rectifications exist)';
    case 'Rect':
      return 'Rectified — unverified time reconstructed from life events';
  }
}

const RASHI_SEARCH_TOKENS: readonly string[] = [
  'овен aries меша mesha',
  'телец taurus вришабха vrishabha',
  'близнецы gemini митхуна mithuna',
  'рак cancer карка karka',
  'лев leo симха simha',
  'дева virgo канья kanya',
  'весы libra тула tula',
  'скорпион scorpio вришчика vrishchika',
  'стрелец sagittarius дхану dhanu',
  'козерог capricorn макара makara',
  'водолей aquarius кумбха kumbha',
  'рыбы писа рыба pisces мина meena',
];

export function matchesFamousQuery(entry: FamousChartEntry, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    entry.nameRu,
    entry.nameEn,
    entry.locationNameRu,
    entry.locationNameEn,
    entry.summaryRu,
    entry.summaryEn,
    entry.notesRu,
    entry.notesEn,
    entry.rodden,
    ...entry.tagsRu,
    ...entry.tagsEn,
    RASHI_SEARCH_TOKENS[entry.lagnaSignIndex] ?? '',
  ]
    .join(' ')
    .toLowerCase();
  return haystack.includes(q);
}
