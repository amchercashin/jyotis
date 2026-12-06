import type { SavedChartRecord } from '@jyotish/core';
import { famousChartToSavedRecord, type FamousChartEntry } from './roddenMeta.ts';

export const STARTER_FAMOUS_CHARTS: readonly FamousChartEntry[] = [
  {
    id: 'famous-putin-1952',
    category: 'leaders',
    rodden: 'DD',
    reliability: 'rectified',
    isStarter: true,
    lagnaSignIndex: 6, // Libra
    nameRu: 'Владимир Путин (09:30)',
    nameEn: 'Vladimir Putin (09:30)',
    localDateTime: '1952-10-07T09:30:00',
    calendar: 'auto',
    locationNameRu: 'Ленинград (СПб), RU',
    locationNameEn: 'Leningrad (St. Petersburg), RU',
    countryCode: 'RU',
    regionCode: 'RU-SPE',
    coordinates: { latitude: 59.9343, longitude: 30.3351, elevationMeters: 12 },
    ianaTimezone: 'Europe/Moscow',
    utcOffsetMinutes: 180,
    isManualOffset: false,
    summaryRu: 'Малавья в 1-м, стеллиум в 12-м, Паривартана 3↔7 · D-9 на границе',
    summaryEn: 'Malavya in 1st, 12th-house stellium, 3↔7 Parivartana · D-9 on cusp',
    notesRu:
      'Источник: официально не верифицировано (Rodden DD). 09:30 MSK — самый распространённый рабочий консенсус; в сидерическом Lahiri это Весы 10°01′ (не путать с западным тропическим Скорпионом!). Малавья-йога Венеры в 1-м, стеллиум Солнце+Меркурий(Варготтама)+Сатурн в 12-м (закрытые структуры), Паривартана Марс(3)↔Юпитер(7), Луна в Тельце (Криттика п.4) в 8-м. Внимание: D-9 стоит в 0.1 мин от границы Стрелец/Козерог — часть школ ректифицирует карту иначе (вплоть до Скорпиона или Девы).',
    notesEn:
      'Source: unverified officially (Rodden DD). 09:30 MSK is the most widely circulated working consensus; in sidereal Lahiri this is Libra 10°01′ (not Western tropical Scorpio!). Malavya Yoga (Venus in 1st), Sun+Mercury(Vargottama)+Saturn stellium in 12th (covert/intelligence themes), Mars(3)↔Jupiter(7) Parivartana, Moon in Taurus (Krittika p.4) in 8th. Note: D-9 sits 0.1 min from the Sagittarius/Capricorn boundary — several schools rectify to other times (Scorpio or Virgo).',
    tagsRu: ['политика', 'DD-консенсус', 'ректификация'],
    tagsEn: ['leaders', 'DD-consensus', 'rectification'],
  },
  {
    id: 'famous-trump-1946',
    category: 'leaders',
    rodden: 'AA',
    reliability: 'verified',
    isStarter: true,
    lagnaSignIndex: 4, // Leo
    nameRu: 'Дональд Трамп',
    nameEn: 'Donald Trump',
    localDateTime: '1946-06-14T10:54:00',
    calendar: 'auto',
    locationNameRu: 'Куинс, Нью-Йорк, US',
    locationNameEn: 'Queens, New York, US',
    countryCode: 'US',
    coordinates: { latitude: 40.7033, longitude: -73.8168, elevationMeters: 15 },
    ianaTimezone: 'America/New_York',
    utcOffsetMinutes: -240,
    isManualOffset: false,
    summaryRu: 'Йогакарака Марс в 1-м, Солнце+Раху в 10-м, лунное затмение в 4-м',
    summaryEn: 'Yogakaraka Mars in 1st, Sun+Rahu in 10th, lunar eclipse in 4th',
    notesRu:
      'Источник: официальное свидетельство о рождении (Rodden AA, EDT −04:00). Лев 06°51′ с Йогакаракой Марсом в 1-м доме; Солнце+Раху в 10-м (Телец) — классический пример громкой медийности и нестандартного прихода к высшей власти. Рождение в день полного лунного затмения: Луна в падении (Скорпион, Джйештха п.4) в соединении с Кету в 4-м доме в Ганданте. Венера и Сатурн — Варготтама в 12-м.',
    notesEn:
      'Source: official birth certificate (Rodden AA, EDT −04:00). Leo 06°51′ with Yogakaraka Mars in 1st; Sun+Rahu in 10th (Taurus) — textbook signature of loud publicity and unconventional rise to power. Born during a total lunar eclipse: debilitated Moon (Scorpio, Jyeshtha p.4) conjunct Ketu in 4th in Gandanta. Both Venus and Saturn are Vargottama in 12th.',
    tagsRu: ['политика', 'AA', 'затмение'],
    tagsEn: ['leaders', 'AA', 'eclipse'],
  },
  {
    id: 'famous-musk-1971',
    category: 'business',
    rodden: 'B',
    reliability: 'consensus',
    isStarter: true,
    lagnaSignIndex: 2, // Gemini
    nameRu: 'Илон Маск',
    nameEn: 'Elon Musk',
    localDateTime: '1971-06-28T07:30:00',
    calendar: 'auto',
    locationNameRu: 'Претория, ZA',
    locationNameEn: 'Pretoria, ZA',
    countryCode: 'ZA',
    coordinates: { latitude: -25.7479, longitude: 28.2293, elevationMeters: 1339 },
    ianaTimezone: 'Africa/Johannesburg',
    utcOffsetMinutes: 120,
    isManualOffset: false,
    summaryRu: 'Бхадра-йога в 1-м, экз. Марс+Раху в 8-м (космос/риск), Гаджакесари',
    summaryEn: 'Bhadra Yoga in 1st, exalted Mars+Rahu in 8th, Gajakesari',
    notesRu:
      'Источник: авторизованная биография У. Айзексона (2023) со слов матери Мэй Маск (Rodden B, SAST +02:00). Близнецы 20°06′ с Бхадра-йогой (Меркурий в собственном знаке в 1-м + Будха-Адитья); экзальтированный Марс + Раху в 8-м (Козерог — ракетостроение, инженерия, экстремальный риск); Луна Варготтама в 3-м (Лев) и Гаджакесари с ретро-Юпитером; Венера в Тельце в 12-м.',
    notesEn:
      'Source: Walter Isaacson biography (2023) quoting mother Maye Musk (Rodden B, SAST +02:00). Gemini 20°06′ with Bhadra Yoga (own-sign Mercury in 1st + Budha-Aditya); exalted Mars + Rahu in 8th (Capricorn — engineering, rocketry, extreme risk); Vargottama Moon in 3rd (Leo) forming Gajakesari with retrograde Jupiter; own-sign Venus in 12th.',
    tagsRu: ['бизнес', 'B', 'бхадра'],
    tagsEn: ['business', 'B', 'bhadra'],
  },
];

export const STARTER_CHARTS_BY_ID: ReadonlyMap<string, FamousChartEntry> = new Map(
  STARTER_FAMOUS_CHARTS.map((entry) => [entry.id, entry]),
);

const STARTER_BASE_TIME_MS = Date.parse('2026-12-06T12:00:00Z');

/**
 * Стартовые карты для чистой личной базы (отсортированы по updatedAt DESC так,
 * чтобы первой шла карта Путина, затем Трампа, затем Маска).
 */
export function buildStarterDemoCharts(locale: 'ru' | 'en' = 'ru'): SavedChartRecord[] {
  return STARTER_FAMOUS_CHARTS.map((entry, idx) => {
    // Higher updatedAt = higher in chartRepository.list() (orderBy('updatedAt').reverse())
    const ts = new Date(
      STARTER_BASE_TIME_MS + (STARTER_FAMOUS_CHARTS.length - idx) * 1000,
    ).toISOString();
    return famousChartToSavedRecord(entry, locale, { createdAt: ts, updatedAt: ts });
  });
}
