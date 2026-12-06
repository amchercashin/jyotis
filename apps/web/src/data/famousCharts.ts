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

export const FAMOUS_CHARTS: readonly FamousChartEntry[] = [
  // ─── TOP STARTERS & HEADLINE LEADERS / BUSINESS ──────────────────────────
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
  {
    id: 'famous-buffett-1930',
    category: 'business',
    rodden: 'A',
    reliability: 'verified',
    lagnaSignIndex: 8, // Sagittarius
    nameRu: 'Уоррен Баффетт',
    nameEn: 'Warren Buffett',
    localDateTime: '1930-08-30T15:00:00',
    calendar: 'auto',
    locationNameRu: 'Омаха, Небраска, US',
    locationNameEn: 'Omaha, Nebraska, US',
    countryCode: 'US',
    coordinates: { latitude: 41.2565, longitude: -95.9345, elevationMeters: 332 },
    ianaTimezone: 'America/Chicago',
    utcOffsetMinutes: -360,
    isManualOffset: true,
    historicalNoteRu:
      'Омаха (Небраска) в 1930 г. не переходила на летнее время: задан реальный пояс CST −06:00 (вместо IANA Chicago CDT −05:00).',
    historicalNoteEn:
      'Omaha, NE did not observe DST in 1930: set to historical CST −06:00 (instead of IANA Chicago CDT −05:00).',
    summaryRu: 'Бхадра + Ничабханга Венеры в 10-м, Солнце Варг. в 9-м · CST −06:00',
    summaryEn: 'Bhadra + Venus Neecha Bhanga in 10th, Vargottama Sun in 9th · CST',
    notesRu:
      'Источник: со слов самого Баффетта (Rodden A). Критически важен часовой пояс: в августе 1930 г. Омаха не переводила часы, поэтому задан точный сдвиг CST −06:00 (Стрелец 02°38′; ошибочный IANA Chicago −05:00 сдвигает Лагну в Скорпион). Бхадра-йога экзальтированного Меркурия и Ничабханга Венеры (Варготтама) в 10-м доме; Солнце (мулатрикона, Варготтама) в 9-м; ретро-Сатурн в 1-м — терпение и горизонт на десятилетия.',
    notesEn:
      'Source: from Buffett himself (Rodden A). Historical TZ matters: Omaha did not observe DST in Aug 1930, so exact CST −06:00 is locked (Sagittarius 02°38′; IANA Chicago −05:00 shifts Lagna to Scorpio). Bhadra Yoga of exalted Mercury + Neecha Bhanga of Vargottama Venus in 10th; Vargottama Sun in Moolatrikona in 9th; retrograde Saturn in 1st (patience and multi-decade horizon).',
    tagsRu: ['бизнес', 'A', 'дхана'],
    tagsEn: ['business', 'A', 'dhana'],
  },
  {
    id: 'famous-modi-1950',
    category: 'leaders',
    rodden: 'DD',
    reliability: 'rectified',
    lagnaSignIndex: 7, // Scorpio
    nameRu: 'Нарендра Моди (11:00)',
    nameEn: 'Narendra Modi (11:00)',
    localDateTime: '1950-09-17T11:00:00',
    calendar: 'auto',
    locationNameRu: 'Ваднагар, Гуджарат, IN',
    locationNameEn: 'Vadnagar, Gujarat, IN',
    countryCode: 'IN',
    coordinates: { latitude: 23.7833, longitude: 72.6333, elevationMeters: 143 },
    ianaTimezone: 'Asia/Kolkata',
    utcOffsetMinutes: 330,
    isManualOffset: false,
    summaryRu: 'Ручака + Ничабханга Луны + Гаджакесари · спор Скорпион vs Весы',
    summaryEn: 'Ruchaka + Moon Neecha Bhanga + Gajakesari · Scorpio vs Libra debate',
    notesRu:
      'Источник: нет официальной бирки (Rodden DD). 11:00 IST (Скорпион 01°15′) — доминирующий консенсус школы К.Н. Рао и большинства индийских астрологов: Ручака-йога Марса в 1-м + Ничабханга Луны в 1-м (Чандра-Мангала) + Гаджакесари с Юпитером в 4-м + экз. Меркурий с Солнцем и Кету в 11-м. Лагна в 5.7 мин от границы — часть школ (напр., Г.Д. Васудев) рассматривает Весы (~10:10–10:50).',
    notesEn:
      'Source: no official birth certificate (Rodden DD). 11:00 IST (Scorpio 01°15′) is the majority consensus led by K.N. Rao’s school: Ruchaka Yoga (Mars in 1st) + Moon Neecha Bhanga (Chandra-Mangala) + Gajakesari + exalted Mercury with Sun & Ketu in 11th. Lagna is 5.7 min from the cusp — a minority school argues for Libra (~10:10–10:50).',
    tagsRu: ['политика', 'Индия', 'DD-консенсус'],
    tagsEn: ['leaders', 'India', 'DD-consensus'],
  },
  {
    id: 'famous-indira-gandhi-1917',
    category: 'leaders',
    rodden: 'A',
    reliability: 'verified',
    lagnaSignIndex: 3, // Cancer
    nameRu: 'Индира Ганди',
    nameEn: 'Indira Gandhi',
    localDateTime: '1917-11-19T23:11:00',
    calendar: 'auto',
    locationNameRu: 'Аллахабад, IN',
    locationNameEn: 'Allahabad (Prayagraj), IN',
    countryCode: 'IN',
    coordinates: { latitude: 25.4358, longitude: 81.8463, elevationMeters: 98 },
    ianaTimezone: 'Asia/Kolkata',
    utcOffsetMinutes: 330,
    isManualOffset: false,
    summaryRu: 'Учебник №1 Индии: уникальная тройная Паривартана (1↔7, 2↔5, 6↔11)',
    summaryEn: 'India’s #1 textbook chart: rare triple Parivartana (1↔7, 2↔5, 6↔11)',
    notesRu:
      'Источник: семейная запись династии Неру (Rodden A, IST +05:30). Единодушный канон всех школ джйотиш. Рак 27°22′ (Лагна в Ганданте) с редчайшей тройной Паривартаной: Луна(7)↔Сатурн(1), Солнце(5)↔Марс(2, Варготтама), Юпитер(11, Варготтама)↔Венера(6). Обязательный кейс для изучения взаимного обмена знаками и даш высшей власти.',
    notesEn:
      'Source: Nehru family record (Rodden A, IST +05:30). Unanimous canon across all Jyotish schools. Cancer 27°22′ (Gandanta Lagna) featuring a rare triple Parivartana: Moon(7)↔Saturn(1), Sun(5)↔Mars(2, Vargottama), and Jupiter(11, Vargottama)↔Venus(6). Essential study in sign exchanges and political rise.',
    tagsRu: ['политика', 'Индия', 'паривартана'],
    tagsEn: ['leaders', 'India', 'parivartana'],
  },
  {
    id: 'famous-mahatma-gandhi-1869',
    category: 'leaders',
    rodden: 'C',
    reliability: 'consensus',
    lagnaSignIndex: 6, // Libra
    nameRu: 'Махатма Ганди',
    nameEn: 'Mahatma Gandhi',
    localDateTime: '1869-10-02T07:45:00',
    calendar: 'auto',
    locationNameRu: 'Порбандар, Гуджарат, IN',
    locationNameEn: 'Porbandar, Gujarat, IN',
    countryCode: 'IN',
    coordinates: { latitude: 21.6417, longitude: 69.6293, elevationMeters: 1 },
    ianaTimezone: 'Asia/Kolkata',
    utcOffsetMinutes: 278.5172,
    isManualOffset: true,
    historicalNoteRu:
      'Индия до 1906 г.: местное солнечное время Порбандара LMT +04:38:31 (канон Б.В. Рамана «Notable Horoscopes»).',
    historicalNoteEn:
      'Pre-1906 India: Porbandar Local Mean Time LMT +04:38:31 (B.V. Raman, Notable Horoscopes).',
    summaryRu: 'Малавья + стеллиум в 1-м, Луна в Раке в 10-м, Солнце в 12-м',
    summaryEn: 'Malavya + 1st-house stellium, Moon in 10th Cancer, Sun in 12th',
    notesRu:
      'Источник: традиционная запись из «Notable Horoscopes» Б.В. Рамана, карта №41 (Rodden C; 07:45 LMT Порбандара). Консенсус по Лагне Весы (12°08′, стабильна ±53 мин): Малавья-йога Венеры в соединении с Марсом и Меркурием в 1-м доме; Луна в собственном знаке (Рак, Ашлеша п.4, Ганданта) с Раху в 10-м; Гаджакесари; Солнце в 12-м (аскеза, духовная миссия).',
    notesEn:
      'Source: traditional record from B.V. Raman’s Notable Horoscopes, Chart #41 (Rodden C; 07:45 LMT Porbandar). Broad consensus on Libra Lagna (12°08′, ±53 min margin): Malavya Yoga Venus conjunct Mars & Mercury in 1st; own-sign Moon (Cancer, Ashlesha p.4, Gandanta) with Rahu in 10th; Gajakesari; Sun in 12th (renunciation and moral authority).',
    tagsRu: ['политика', 'Индия', 'классика'],
    tagsEn: ['leaders', 'India', 'classic'],
  },
  {
    id: 'famous-steve-jobs-1955',
    category: 'business',
    rodden: 'AA',
    reliability: 'verified',
    lagnaSignIndex: 4, // Leo
    nameRu: 'Стив Джобс',
    nameEn: 'Steve Jobs',
    localDateTime: '1955-02-24T19:15:00',
    calendar: 'auto',
    locationNameRu: 'Сан-Франциско, US',
    locationNameEn: 'San Francisco, CA, US',
    countryCode: 'US',
    coordinates: { latitude: 37.7749, longitude: -122.4194, elevationMeters: 16 },
    ianaTimezone: 'America/Los_Angeles',
    utcOffsetMinutes: -480,
    isManualOffset: false,
    summaryRu: 'Пограничный Лев 29°03′ (AA), Йогакарака Марс в 9-м, экз. Сатурн в 3-м',
    summaryEn: 'Borderline Leo 29°03′ (AA), Yogakaraka Mars in 9th, exalted Saturn',
    notesRu:
      'Источник: свидетельство о рождении (Rodden AA, PST −08:00). Поучительный пример пограничной Лагны даже при бирке AA: Лев 29°03′ (всего 4.6 мин до Девы). Йогакарака Марс в мулатриконе (Овен) в 9-м; экзальтированный Сатурн в 3-м (перфекционизм, воля); Юпитер Варготтама в 11-м образует Гаджакесари с Луной в 8-м (Рыбы); Венера Варготтама с Раху в 5-м (культовый дизайн и инновации).',
    notesEn:
      'Source: birth certificate (Rodden AA, PST −08:00). Instructive borderline Lagna even with AA records: Leo 29°03′ (4.6 min before Virgo). Yogakaraka Mars in Moolatrikona (Aries) in 9th; exalted Saturn in 3rd (relentless willpower); Vargottama Jupiter in 11th forming Gajakesari with Moon in 8th (Pisces); Vargottama Venus with Rahu in 5th (iconic design and vision).',
    tagsRu: ['бизнес', 'AA', 'пограничная'],
    tagsEn: ['business', 'AA', 'borderline'],
  },
  {
    id: 'famous-einstein-1879',
    category: 'culture',
    rodden: 'AA',
    reliability: 'verified',
    lagnaSignIndex: 2, // Gemini
    nameRu: 'Альберт Эйнштейн',
    nameEn: 'Albert Einstein',
    localDateTime: '1879-03-14T11:30:00',
    calendar: 'auto',
    locationNameRu: 'Ульм, DE',
    locationNameEn: 'Ulm, DE',
    countryCode: 'DE',
    coordinates: { latitude: 48.4011, longitude: 9.9876, elevationMeters: 478 },
    ianaTimezone: 'Europe/Berlin',
    utcOffsetMinutes: 39.9504,
    isManualOffset: true,
    historicalNoteRu:
      'Германия до 1893 г.: местное солнечное время Ульма LMT +00:39:57.',
    historicalNoteEn:
      'Pre-1893 Germany: Ulm Local Mean Time LMT +00:39:57.',
    summaryRu: 'Паривартана 9↔10, Малавья + Ничабханга Меркурия, стеллиум в 10-м',
    summaryEn: '9↔10 Parivartana, Malavya + Mercury Neecha Bhanga, 10th stellium',
    notesRu:
      'Источник: официальный реестр г. Ульм (Rodden AA, LMT +00:39:57) и «Notable Horoscopes» Б.В. Рамана (карта №45). Один из лучших учебных эталонов в джйотиш: Близнецы 19°28′, Дхарма-Кармадхипати Паривартана 9↔10 (Юпитер↔Сатурн), Малавья-йога экзальтированной Венеры и полная Ничабханга управителя Лагны Меркурия в 4-планетном стеллиуме 10-го дома (Рыбы), экз. Марс в 8-м, Гаджакесари.',
    notesEn:
      'Source: Ulm civil birth registry (Rodden AA, LMT +00:39:57) and B.V. Raman’s Notable Horoscopes (#45). Arguably the single best Jyotish teaching chart: Gemini 19°28′, Dharma-Karmadhipati 9↔10 Parivartana (Jupiter↔Saturn), Malavya Yoga of exalted Venus canceling debilitation of Lagna lord Mercury in a 4-planet 10th-house stellium (Pisces), exalted Mars in 8th, Gajakesari.',
    tagsRu: ['наука', 'AA', 'паривартана'],
    tagsEn: ['science', 'AA', 'parivartana'],
  },

  // ─── MORE LEADERS ────────────────────────────────────────────────────────
  {
    id: 'famous-obama-1961',
    category: 'leaders',
    rodden: 'AA',
    reliability: 'verified',
    lagnaSignIndex: 9, // Capricorn
    nameRu: 'Барак Обама',
    nameEn: 'Barack Obama',
    localDateTime: '1961-08-04T19:24:00',
    calendar: 'auto',
    locationNameRu: 'Гонолулу, Гавайи, US',
    locationNameEn: 'Honolulu, Hawaii, US',
    countryCode: 'US',
    coordinates: { latitude: 21.3069, longitude: -157.8583, elevationMeters: 6 },
    ianaTimezone: 'Pacific/Honolulu',
    utcOffsetMinutes: -600,
    isManualOffset: false,
    summaryRu: 'Шаша-йога (Сатурн Варг.) + Ничабханга Юпитера в 1-м, Луна в Тельце',
    summaryEn: 'Shasha Yoga (Vargottama Saturn) + Jupiter Neecha Bhanga in 1st',
    notesRu:
      'Источник: длинная форма свидетельства о рождении (Rodden AA, HST −10:00). Козерог 24°44′: мощная Шаша-йога ретроградного Сатурна Варготтама в 1-м доме в соединении с Юпитером в падении (классическая Ничабханга Раджа-йога в Лагне). Луна в мулатриконе (Телец, Рохини п.1) в 5-м доме — ораторский дар и харизма.',
    notesEn:
      'Source: long-form birth certificate (Rodden AA, HST −10:00). Capricorn 24°44′: Shasha Yoga of retrograde Vargottama Saturn in 1st conjunct debilitated Jupiter (textbook Neecha Bhanga Raja Yoga right in Lagna). Moolatrikona Moon (Taurus, Rohini p.1) in 5th — eloquence and public appeal.',
    tagsRu: ['политика', 'AA', 'шаша'],
    tagsEn: ['leaders', 'AA', 'shasha'],
  },
  {
    id: 'famous-nehru-1889',
    category: 'leaders',
    rodden: 'A',
    reliability: 'verified',
    lagnaSignIndex: 3, // Cancer
    nameRu: 'Джавахарлал Неру',
    nameEn: 'Jawaharlal Nehru',
    localDateTime: '1889-11-14T23:30:00',
    calendar: 'auto',
    locationNameRu: 'Аллахабад, IN',
    locationNameEn: 'Allahabad (Prayagraj), IN',
    countryCode: 'IN',
    coordinates: { latitude: 25.4358, longitude: 81.8463, elevationMeters: 98 },
    ianaTimezone: 'Asia/Kolkata',
    utcOffsetMinutes: 330,
    isManualOffset: true,
    historicalNoteRu:
      'Традиционное учебное время Неру (23:30) приводится в пересчёте на IST +05:30 (Рак 28°17′); при MMT +05:21 Лагна переходит во Лев.',
    historicalNoteEn:
      'Standard textbook time (23:30) is already converted to IST +05:30 (Cancer 28°17′); raw MMT +05:21 shifts Lagna into Leo.',
    summaryRu: 'Луна в 1-м в Раке, Малавья в 4-м, Юпитер в Стрельце · канон Индии',
    summaryEn: 'Own-sign Moon in 1st Cancer, Malavya in 4th, own-sign Jupiter',
    notesRu:
      'Источник: семейный гороскоп, «Notable Horoscopes» Б.В. Рамана и школа К.Н. Рао (Rodden A/B; 23:30 в пересчёте на IST +05:30). Рак 28°17′ (Ганданта) с сильной Луной в собственном знаке в 1-м доме; Малавья-йога Венеры в мулатриконе (Весы) в 4-м доме; Юпитер в Стрельце в 6-м.',
    notesEn:
      'Source: family horoscope, B.V. Raman’s Notable Horoscopes & K.N. Rao (Rodden A/B; 23:30 converted to IST +05:30). Cancer 28°17′ (Gandanta) with own-sign Moon in 1st; Malavya Yoga (Moolatrikona Venus in 4th); own-sign Jupiter in 6th.',
    tagsRu: ['политика', 'Индия', 'классика'],
    tagsEn: ['leaders', 'India', 'classic'],
  },
  {
    id: 'famous-elizabeth-ii-1926',
    category: 'leaders',
    rodden: 'AA',
    reliability: 'verified',
    lagnaSignIndex: 8, // Sagittarius
    nameRu: 'Королева Елизавета II',
    nameEn: 'Queen Elizabeth II',
    localDateTime: '1926-04-21T02:40:00',
    calendar: 'auto',
    locationNameRu: 'Лондон, UK',
    locationNameEn: 'London, UK',
    countryCode: 'GB',
    coordinates: { latitude: 51.5095, longitude: -0.1476, elevationMeters: 25 },
    ianaTimezone: 'Europe/London',
    utcOffsetMinutes: 60,
    isManualOffset: false,
    summaryRu: 'Стрелец 28°34′ Варг. (в Рамане — Козерог), Паривартана 2↔12, экз. Солнце',
    summaryEn: 'Vargottama Sagittarius 28°34′ (Capricorn in Raman), 2↔12 exchange',
    notesRu:
      'Источник: официальная запись о рождении (Rodden AA, летнее время BST +01:00). Тонкий кейс сравнения аянамш: в Standard Lahiri Лагна Стрелец 28°34′ Варготтама (4.5 мин до Козерога), а в аянамше Б.В. Рамана — Козерог 00°01′! Экзальтированное Солнце в 5-м, экзальтированный Марс + падающий Юпитер (Ничабханга) во 2-м + Паривартана Марс(2)↔Сатурн(12), Гаджакесари.',
    notesEn:
      'Source: official birth record (Rodden AA, BST +01:00). Classic ayanamsha boundary case: Standard Lahiri gives Vargottama Sagittarius 28°34′ (4.5 min before Capricorn), while B.V. Raman ayanamsha yields Capricorn 00°01′. Exalted Sun in 5th, exalted Mars + debilitated Jupiter (Neecha Bhanga) in 2nd + Mars(2)↔Saturn(12) Parivartana, Gajakesari.',
    tagsRu: ['политика', 'AA', 'пограничная'],
    tagsEn: ['leaders', 'AA', 'borderline'],
  },
  {
    id: 'famous-churchill-1874',
    category: 'leaders',
    rodden: 'A',
    reliability: 'verified',
    lagnaSignIndex: 5, // Virgo
    nameRu: 'Уинстон Черчилль',
    nameEn: 'Winston Churchill',
    localDateTime: '1874-11-30T01:30:00',
    calendar: 'auto',
    locationNameRu: 'Вудсток, UK',
    locationNameEn: 'Woodstock, UK',
    countryCode: 'GB',
    coordinates: { latitude: 51.8414, longitude: -1.3614, elevationMeters: 95 },
    ianaTimezone: 'Europe/London',
    utcOffsetMinutes: 0,
    isManualOffset: false,
    summaryRu: 'Марс в 1-м, стеллиум во 2-м (ораторская речь), Сатурн в Козероге в 5-м',
    summaryEn: 'Mars in 1st, 2nd-house oratory stellium, own-sign Saturn in 5th',
    notesRu:
      'Источник: семейные записи Черчиллей (Rodden A, GMT +00:00). Дева 07°49′ (устойчива ±44 мин): Марс в 1-м доме (боевой темперамент), стеллиум Меркурий+Юпитер(Варготтама)+Кету во 2-м доме (легендарная речь и Нобелевская премия по литературе), Сатурн в собственном знаке в 5-м, Солнце Варготтама в 3-м.',
    notesEn:
      'Source: Churchill family records (Rodden A, GMT +00:00). Virgo 07°49′ (±44 min stable): Mars in 1st (combative willpower), Mercury+Jupiter(Vargottama)+Ketu stellium in 2nd (famous oratory and Nobel Prize in Literature), own-sign Saturn in 5th, Vargottama Sun in 3rd.',
    tagsRu: ['политика', 'A', 'история'],
    tagsEn: ['leaders', 'A', 'history'],
  },

  // ─── MORE BUSINESS ───────────────────────────────────────────────────────
  {
    id: 'famous-bill-gates-1955',
    category: 'business',
    rodden: 'A',
    reliability: 'verified',
    lagnaSignIndex: 3, // Cancer
    nameRu: 'Билл Гейтс (22:00)',
    nameEn: 'Bill Gates (22:00)',
    localDateTime: '1955-10-28T22:00:00',
    calendar: 'auto',
    locationNameRu: 'Сиэтл, US',
    locationNameEn: 'Seattle, WA, US',
    countryCode: 'US',
    coordinates: { latitude: 47.6062, longitude: -122.3321, elevationMeters: 56 },
    ianaTimezone: 'America/Los_Angeles',
    utcOffsetMinutes: -480,
    isManualOffset: false,
    summaryRu: 'Малавья + Шаша + Ничабханга Солнца в 4-м · есть рект. 21:15 (Близн.)',
    summaryEn: 'Malavya + Shasha + Sun Neecha Bhanga in 4th · 21:15 Gemini debate',
    notesRu:
      'Источник: семейные данные (Rodden A, PST −08:00). При 22:00 — Рак 03°43′: сразу две Панча-Махапуруша йоги в 4-м доме (Весы) — Малавья (Венера) и Шаша (экз. Сатурн) + полная Ничабханга падающего Солнца, Меркурий в Деве в 3-м. Известный спор: часть школ джйотиш ректифицирует время на 21:15 (Близнецы 24°59′ с Бхадра-йогой в 4-м и стеллиумом в 5-м).',
    notesEn:
      'Source: family report (Rodden A, PST −08:00). At 22:00 — Cancer 03°43′: twin Pancha Mahapurusha Yogas in 4th (Libra) — Malavya (Venus) & Shasha (exalted Saturn) canceling Sun’s debilitation; own-sign Mercury in 3rd. Notable debate: some Jyotish schools rectify to 21:15 (Gemini 24°59′ with Bhadra Yoga in 4th).',
    tagsRu: ['бизнес', 'A', 'ректификация'],
    tagsEn: ['business', 'A', 'rectification'],
  },
  {
    id: 'famous-oprah-1954',
    category: 'business',
    rodden: 'A',
    reliability: 'verified',
    lagnaSignIndex: 8, // Sagittarius
    nameRu: 'Опра Уинфри',
    nameEn: 'Oprah Winfrey',
    localDateTime: '1954-01-29T04:30:00',
    calendar: 'auto',
    locationNameRu: 'Косцюшко, Миссисипи, US',
    locationNameEn: 'Kosciusko, Mississippi, US',
    countryCode: 'US',
    coordinates: { latitude: 33.0576, longitude: -89.5876, elevationMeters: 146 },
    ianaTimezone: 'America/Chicago',
    utcOffsetMinutes: -360,
    isManualOffset: false,
    summaryRu: 'Эталон Дхана-йоги: Паривартана 2↔11 + стеллиум 4 грах во 2-м (речь)',
    summaryEn: 'Textbook Dhana Yoga: 2↔11 Parivartana + 4-planet 2nd-house stellium',
    notesRu:
      'Источник: со слов натива/семьи (Rodden A, CST −06:00). Одна из лучших учебных карт на тему богатства и голоса: Стрелец 06°28′, Дхана-Паривартана 2↔11 (Венера в Козероге ↔ экзальтированный Сатурн в Весах), 4-планетный стеллиум Солнце+Меркурий+Венера+Раху(Варг) во 2-м доме речи и капитала, Гаджакесари.',
    notesEn:
      'Source: from native/family (Rodden A, CST −06:00). Premier textbook chart for wealth and speech: Sagittarius 06°28′, Dhana Parivartana 2↔11 (Venus in Capricorn ↔ exalted Saturn in Libra), 4-planet stellium (Sun+Mercury+Venus+Vargottama Rahu) in 2nd house of voice and assets, Gajakesari.',
    tagsRu: ['бизнес', 'A', 'дхана'],
    tagsEn: ['business', 'A', 'dhana'],
  },
  {
    id: 'famous-disney-1901',
    category: 'business',
    rodden: 'A',
    reliability: 'verified',
    lagnaSignIndex: 5, // Virgo
    nameRu: 'Уолт Дисней',
    nameEn: 'Walt Disney',
    localDateTime: '1901-12-05T00:35:00',
    calendar: 'auto',
    locationNameRu: 'Чикаго, US',
    locationNameEn: 'Chicago, IL, US',
    countryCode: 'US',
    coordinates: { latitude: 41.8781, longitude: -87.6298, elevationMeters: 181 },
    ianaTimezone: 'America/Chicago',
    utcOffsetMinutes: -360,
    isManualOffset: false,
    summaryRu: 'Хамса-йога + Граха-юддха (Сатурн > Юпитер, 0.71°) в 4-м, Гаджакесари',
    summaryEn: 'Hamsa Yoga + Graha Yuddha (Saturn > Jupiter, 0.71°) in 4th',
    notesRu:
      'Источник: семейные/биографические данные (Rodden A, CST −06:00). Дева 03°11′ с Луной в 1-м: Хамса-йога Юпитера в Стрельце в 4-м доме + редкий хрестоматийный пример Граха-юддхи (планетная война Сатурна и Юпитера на дистанции 0.71° в стеллиуме с Марсом) и Гаджакесари.',
    notesEn:
      'Source: family/biographical data (Rodden A, CST −06:00). Virgo 03°11′ with Moon in 1st: Hamsa Yoga (own-sign Jupiter in 4th) + rare textbook Graha Yuddha (planetary war between Saturn and Jupiter within 0.71° inside a Mars-Jupiter-Saturn stellium) and Gajakesari.',
    tagsRu: ['бизнес', 'A', 'граха-юддха'],
    tagsEn: ['business', 'A', 'graha-yuddha'],
  },
  {
    id: 'famous-durov-1984',
    category: 'business',
    rodden: 'Rect',
    reliability: 'rectified',
    lagnaSignIndex: 7, // Scorpio
    nameRu: 'Павел Дуров (13:20)',
    nameEn: 'Pavel Durov (13:20)',
    localDateTime: '1984-10-10T13:20:00',
    calendar: 'auto',
    locationNameRu: 'Ленинград (СПб), RU',
    locationNameEn: 'Leningrad (St. Petersburg), RU',
    countryCode: 'RU',
    regionCode: 'RU-SPE',
    coordinates: { latitude: 59.9343, longitude: 30.3351, elevationMeters: 12 },
    ianaTimezone: 'Europe/Moscow',
    utcOffsetMinutes: 180,
    isManualOffset: false,
    summaryRu: 'Кету в 1-м, Луна Варг. в 5-м, экз. Сатурн+Венера в 12-м · ректификация',
    summaryEn: 'Ketu in 1st, Vargottama Moon in 5th, exalted Saturn+Venus in 12th · rect.',
    notesRu:
      'Источник: неофициальное/ректифицированное время рунета (официальной бирки нет). При 13:20 MSK (+03:00 — летнее время в 1984 г. закончилось 30 сентября) — Скорпион 17°45′: Кету в 1-м (закрытость, аскетизм), Луна Варготтама в Ганданте (Рыбы, Ревати п.4) в 5-м + Юпитер в Стрельце во 2-м (Гаджакесари), Солнце+Меркурий в 11-м, Венера+экз. Сатурн в 12-м (эмиграция и глобальные проекты).',
    notesEn:
      'Source: unverified/rectified working time circulated in Russian astrology (no official record). At 13:20 MSK (+03:00, after Sept 30 DST end) — Scorpio 17°45′: Ketu in 1st (reclusive minimalism), Vargottama Gandanta Moon in 5th (Revati p.4) + own-sign Jupiter in 2nd (Gajakesari), Sun+Mercury in 11th, own-sign Venus + exalted Saturn in 12th (global exile/emigration).',
    tagsRu: ['бизнес', 'ректификация', 'IT'],
    tagsEn: ['business', 'rectification', 'tech'],
  },

  // ─── INDIAN GURUS & JYOTISH MASTERS ──────────────────────────────────────
  {
    id: 'famous-yogananda-1893',
    category: 'gurus',
    rodden: 'A',
    reliability: 'verified',
    lagnaSignIndex: 4, // Leo
    nameRu: 'Парамаханса Йогананда',
    nameEn: 'Paramahansa Yogananda',
    localDateTime: '1893-01-05T20:38:00',
    calendar: 'auto',
    locationNameRu: 'Горакхпур, IN',
    locationNameEn: 'Gorakhpur, IN',
    countryCode: 'IN',
    coordinates: { latitude: 26.7606, longitude: 83.3732, elevationMeters: 84 },
    ianaTimezone: 'Asia/Kolkata',
    utcOffsetMinutes: 333.4928,
    isManualOffset: true,
    historicalNoteRu:
      'Индия до 1906 г.: местное солнечное время Горакхпура LMT +05:33:30.',
    historicalNoteEn:
      'Pre-1906 India: Gorakhpur Local Mean Time LMT +05:33:30.',
    summaryRu: 'Лев с Луной в 1-м (Ганданта), Юпитер в Рыбах + Марс в 8-м (йога)',
    summaryEn: 'Leo with Gandanta Moon in 1st, own-sign Jupiter + Mars in 8th',
    notesRu:
      'Источник: семейный гороскоп автора «Автобиографии йога» (Rodden A, 20:38 LMT Горакхпура). Лев 06°31′ (стабильна ±30 мин): Луна в 1-м в Ганданте (Магха п.1), сильный Юпитер в собственном знаке (Рыбы) вместе с Йогакаракой Марсом в 8-м доме мистической практики и Крийя-йоги; Солнце+Меркурий в 5-м (Стрелец).',
    notesEn:
      'Source: family horoscope of the author of Autobiography of a Yogi (Rodden A, 20:38 LMT Gorakhpur). Leo 06°31′ (±30 min margin): Gandanta Moon in 1st (Magha p.1), own-sign Jupiter conjunct Yogakaraka Mars in 8th house of deep yogic sadhana; Sun+Mercury in 5th (Sagittarius).',
    tagsRu: ['гуру', 'Индия', 'A'],
    tagsEn: ['gurus', 'India', 'A'],
  },
  {
    id: 'famous-vivekananda-1863',
    category: 'gurus',
    rodden: 'B',
    reliability: 'consensus',
    lagnaSignIndex: 8, // Sagittarius
    nameRu: 'Свами Вивекананда',
    nameEn: 'Swami Vivekananda',
    localDateTime: '1863-01-12T06:33:00',
    calendar: 'auto',
    locationNameRu: 'Калькутта, IN',
    locationNameEn: 'Calcutta (Kolkata), IN',
    countryCode: 'IN',
    coordinates: { latitude: 22.5726, longitude: 88.3639, elevationMeters: 9 },
    ianaTimezone: 'Asia/Kolkata',
    utcOffsetMinutes: 353.3333,
    isManualOffset: true,
    historicalNoteRu:
      'Калькутта до 1906 г.: местное время Калькутты HMT/LMT +05:53:20 (канон Б.В. Рамана).',
    historicalNoteEn:
      'Pre-1906 Calcutta: Calcutta Local Mean Time HMT/LMT +05:53:20 (B.V. Raman canon).',
    summaryRu: 'Солнце Варг. в 1-м, Марс в Овне в 5-м, Паривартана 2↔10, Луна+Сатурн',
    summaryEn: 'Vargottama Sun in 1st, Mars in 5th Aries, 2↔10 exchange, Moon+Saturn',
    notesRu:
      'Источник: классическая запись из «Notable Horoscopes» Б.В. Рамана, карта №36, и примеров JHora (Rodden B/C, 06:33 LMT). Стрелец 26°03′: Солнце Варготтама в 1-м (мощь духа), Марс в мулатриконе в 5-м, Паривартана Меркурий(2)↔Сатурн(10), соединение Луны и Сатурна в 10-м (классическая Правраджья-йога отречения и мировой миссии).',
    notesEn:
      'Source: B.V. Raman’s Notable Horoscopes (#36) and JHora classics (Rodden B/C, 06:33 LMT). Sagittarius 26°03′: Vargottama Sun in 1st, Moolatrikona Mars in 5th, Mercury(2)↔Saturn(10) Parivartana, Moon+Saturn in 10th (classic Pravrajya Yoga of renunciation and global mission).',
    tagsRu: ['гуру', 'Индия', 'классика'],
    tagsEn: ['gurus', 'India', 'classic'],
  },
  {
    id: 'famous-ramana-maharshi-1879',
    category: 'gurus',
    rodden: 'B',
    reliability: 'consensus',
    lagnaSignIndex: 6, // Libra
    nameRu: 'Шри Рамана Махарши',
    nameEn: 'Sri Ramana Maharshi',
    localDateTime: '1879-12-30T01:00:00',
    calendar: 'auto',
    locationNameRu: 'Тиручужи, Тамилнад, IN',
    locationNameEn: 'Tiruchuzhi, Tamil Nadu, IN',
    countryCode: 'IN',
    coordinates: { latitude: 9.5917, longitude: 78.2039, elevationMeters: 100 },
    ianaTimezone: 'Asia/Kolkata',
    utcOffsetMinutes: 312.8156,
    isManualOffset: true,
    historicalNoteRu:
      'Индия до 1906 г.: местное солнечное время Тиручужи LMT +05:12:49.',
    historicalNoteEn:
      'Pre-1906 India: Tiruchuzhi Local Mean Time LMT +05:12:49.',
    summaryRu: 'Тройная Варготтама Лагны (D-1/D-9/D-10 Весы), Луна Варг.+Кету в 9-м',
    summaryEn: 'Triple Vargottama Lagna (D-1/D-9/D-10 Libra), Vargottama Moon+Ketu in 9th',
    notesRu:
      'Источник: биографические хроники храмовой процессии и «Notable Horoscopes» №46 (Rodden B, ~01:00 LMT). Редчайшая тройная Варготтама Лагны (Весы 00°54′ в D-1, D-9 и D-10; пограничная 3.6 мин до Девы); Луна Варготтама в соединении с Кету в 9-м (чистая мокша и недвойственность); Ручака-йога Марса в 7-м; Паривартана Юпитер(5, Варг)↔Сатурн(6).',
    notesEn:
      'Source: temple procession biographical logs & Notable Horoscopes #46 (Rodden B, ~01:00 LMT). Rare triple Vargottama Lagna (Libra 00°54′ in D-1, D-9, D-10; 3.6 min from Virgo); Vargottama Moon conjunct Ketu in 9th (moksha and non-duality); Ruchaka Yoga Mars in 7th; Vargottama Jupiter(5)↔Saturn(6) Parivartana.',
    tagsRu: ['гуру', 'Индия', 'варготтама'],
    tagsEn: ['gurus', 'India', 'vargottama'],
  },
  {
    id: 'famous-aurobindo-1872',
    category: 'gurus',
    rodden: 'C',
    reliability: 'consensus',
    lagnaSignIndex: 3, // Cancer
    nameRu: 'Шри Ауробиндо',
    nameEn: 'Sri Aurobindo',
    localDateTime: '1872-08-15T05:17:00',
    calendar: 'auto',
    locationNameRu: 'Калькутта, IN',
    locationNameEn: 'Calcutta (Kolkata), IN',
    countryCode: 'IN',
    coordinates: { latitude: 22.5726, longitude: 88.3639, elevationMeters: 9 },
    ianaTimezone: 'Asia/Kolkata',
    utcOffsetMinutes: 353.4556,
    isManualOffset: true,
    historicalNoteRu:
      'Калькутта до 1906 г.: местное солнечное время LMT +05:53:27 (при MMT +05:21 Лагна уходит во Лев).',
    historicalNoteEn:
      'Pre-1906 Calcutta: Local Mean Time LMT +05:53:27 (MMT +05:21 shifts Lagna to Leo).',
    summaryRu: 'Хамса (экз. Юпитер) + Йогакарака Марс в 1-м, Паривартана 1↔6',
    summaryEn: 'Hamsa (exalted Jupiter) + Yogakaraka Mars in 1st, 1↔6 Parivartana',
    notesRu:
      'Источник: «Notable Horoscopes» Б.В. Рамана, карта №43 (Rodden C, 05:17 LMT Калькутты). Рак 25°07′: Хамса-йога экзальтированного Юпитера и Йогакараки Марса (Ничабханга) прямо в 1-м доме; Паривартана Юпитер(1)↔Луна(6); стеллиум Солнце(Ганданта)+Меркурий+Венера во 2-м (поэзия и философия «Савитри»).',
    notesEn:
      'Source: B.V. Raman’s Notable Horoscopes #43 (Rodden C, 05:17 Calcutta LMT). Cancer 25°07′: Hamsa Yoga of exalted Jupiter conjunct Yogakaraka Mars (Neecha Bhanga) right in 1st; Jupiter(1)↔Moon(6) Parivartana; Sun(Gandanta)+Mercury+Venus stellium in 2nd (poetry & philosophy).',
    tagsRu: ['гуру', 'Индия', 'хамса'],
    tagsEn: ['gurus', 'India', 'hamsa'],
  },
  {
    id: 'famous-osho-1931',
    category: 'gurus',
    rodden: 'C',
    reliability: 'consensus',
    lagnaSignIndex: 1, // Taurus
    nameRu: 'Ошо (Шри Раджниш)',
    nameEn: 'Osho (Bhagwan Rajneesh)',
    localDateTime: '1931-12-11T17:13:00',
    calendar: 'auto',
    locationNameRu: 'Кучвада, Мадхья-Прадеш, IN',
    locationNameEn: 'Kuchwada, Madhya Pradesh, IN',
    countryCode: 'IN',
    coordinates: { latitude: 23.0333, longitude: 78.5167, elevationMeters: 350 },
    ianaTimezone: 'Asia/Kolkata',
    utcOffsetMinutes: 330,
    isManualOffset: false,
    summaryRu: 'Знаменитый стеллиум 5 грах в 8-м доме + экз. Юпитер (Паривартана 3↔8)',
    summaryEn: 'Famous 5-planet stellium in 8th house + exalted Jupiter (3↔8 exchange)',
    notesRu:
      'Источник: индийские биографические собрания (Rodden C, IST +05:30; варианты 17:13–17:45 сохраняют Телец). Телец 22°04′ с легендарным 5-планетным стеллиумом в 8-м доме (Стрелец): Луна+Марс+Меркурий+Венера+Сатурн(Варготтама) — радикальная трансформация и мистика, усиленная Паривартаной Луны(8) с экзальтированным ретро-Юпитером(3, Ганданта). Отличный живой тест читаемости стеллиума.',
    notesEn:
      'Source: Indian biographical archives (Rodden C, IST +05:30; 17:13–17:45 variants all keep Taurus). Taurus 22°04′ featuring the legendary 5-planet 8th-house stellium (Sagittarius): Moon+Mars+Mercury+Venus+Vargottama Saturn, linked by Parivartana with exalted retrograde Jupiter in 3rd (Gandanta). Also a real-world stellium layout showcase.',
    tagsRu: ['гуру', 'Индия', 'стеллиум'],
    tagsEn: ['gurus', 'India', 'stellium'],
  },
  {
    id: 'famous-kn-rao-1931',
    category: 'gurus',
    rodden: 'A',
    reliability: 'verified',
    lagnaSignIndex: 6, // Libra
    nameRu: 'К.Н. Рао',
    nameEn: 'K.N. Rao',
    localDateTime: '1931-10-12T07:55:00',
    calendar: 'auto',
    locationNameRu: 'Мачилипатнам, IN',
    locationNameEn: 'Machilipatnam, IN',
    countryCode: 'IN',
    coordinates: { latitude: 16.1875, longitude: 81.1389, elevationMeters: 14 },
    ianaTimezone: 'Asia/Kolkata',
    utcOffsetMinutes: 330,
    isManualOffset: false,
    summaryRu: 'Мастер джйотиш: Хамса + Малавья + Гаджакесари, два стеллиума',
    summaryEn: 'Jyotish master: Hamsa + Malavya + Gajakesari, dual stelliums',
    notesRu:
      'Источник: личные данные самого К.Н. Рао (Rodden A, IST +05:30) — главы крупнейшей современной школы джйотиш (Бхаратия Видья Бхаван). Весы 21°48′: две Панча-Махапуруша йоги — Хамса (экз. Юпитер в 10-м в Раке) и Малавья (Венера в мулатриконе в 1-м); Гаджакесари; два 3-планетных стеллиума (в 1-м и 12-м домах).',
    notesEn:
      'Source: personal birth data shared by K.N. Rao (Rodden A, IST +05:30), head of Bharatiya Vidya Bhavan Jyotish school. Libra 21°48′: dual Pancha Mahapurusha Yogas — Hamsa (exalted Jupiter in 10th Cancer) and Malavya (Moolatrikona Venus in 1st); Gajakesari; two 3-planet stelliums (1st and 12th).',
    tagsRu: ['гуру', 'джйотиш', 'A'],
    tagsEn: ['gurus', 'jyotish', 'A'],
  },
  {
    id: 'famous-bv-raman-1912',
    category: 'gurus',
    rodden: 'A',
    reliability: 'verified',
    lagnaSignIndex: 10, // Aquarius
    nameRu: 'Д-р Б.В. Раман',
    nameEn: 'Dr. B.V. Raman',
    localDateTime: '1912-08-08T19:43:00',
    calendar: 'auto',
    locationNameRu: 'Бангалор, IN',
    locationNameEn: 'Bangalore, IN',
    countryCode: 'IN',
    coordinates: { latitude: 12.9716, longitude: 77.5946, elevationMeters: 920 },
    ianaTimezone: 'Asia/Kolkata',
    utcOffsetMinutes: 330,
    isManualOffset: false,
    summaryRu: 'Патриарх современного джйотиш: Водолей, Луна+Сатурн в 4-м, Гаджакесари',
    summaryEn: 'Modern Jyotish patriarch: Aquarius, Moon+Saturn in 4th, Gajakesari',
    notesRu:
      'Источник: автобиография д-ра Б.В. Рамана (Rodden A, IST +05:30). Водолей 10°35′ (и в Lahiri, и в собственной аянамше Рамана): Луна в мулатриконе (Телец) вместе с управителем Лагны Сатурном в 4-м доме; Юпитер в 10-м (Гаджакесари); 3-планетный стеллиум Марс+Меркурий(Варг)+Венера в 7-м.',
    notesEn:
      'Source: autobiography of Dr. B.V. Raman (Rodden A, IST +05:30). Aquarius 10°35′ (in both Lahiri and Raman ayanamshas): Moolatrikona Moon (Taurus) conjunct Lagna lord Saturn in 4th; Jupiter in 10th (Gajakesari); Mars+Vargottama Mercury+Venus stellium in 7th.',
    tagsRu: ['гуру', 'джйотиш', 'A'],
    tagsEn: ['gurus', 'jyotish', 'A'],
  },

  // ─── SCIENCE, CULTURE, SPORTS & RUSSIAN CLASSICS ─────────────────────────
  {
    id: 'famous-diana-1961',
    category: 'culture',
    rodden: 'AA',
    reliability: 'verified',
    lagnaSignIndex: 7, // Scorpio
    nameRu: 'Принцесса Диана',
    nameEn: 'Princess Diana',
    localDateTime: '1961-07-01T19:45:00',
    calendar: 'auto',
    locationNameRu: 'Сандрингем, UK',
    locationNameEn: 'Sandringham, UK',
    countryCode: 'GB',
    coordinates: { latitude: 52.8297, longitude: 0.5144, elevationMeters: 30 },
    ianaTimezone: 'Europe/London',
    utcOffsetMinutes: 60,
    isManualOffset: false,
    summaryRu: 'Малавья в 7-м, Марс+Раху в 10-м, Луна+Кету в 4-м · классика 7-го дома',
    summaryEn: 'Malavya in 7th, Mars+Rahu in 10th, Moon+Ketu in 4th · 7th-house classic',
    notesRu:
      'Источник: официальная запись о рождении (Rodden AA, BST +01:00). Скорпион 25°06′: одна из главных учебных карт по анализу брака (7-й дом) и мировой популярности. Малавья-йога Венеры в 7-м (Телец); Марс+Раху в 10-м (Лев — мировая слава и скандалы); Луна+Кету в 4-м (эмоциональное одиночество); Сатурн+Юпитер в 3-м (Ничабханга).',
    notesEn:
      'Source: official birth record (Rodden AA, BST +01:00). Scorpio 25°06′: cornerstone teaching chart for 7th-house marriage analysis and global fame. Malavya Yoga Venus in 7th (Taurus); Mars+Rahu in 10th (Leo — media spotlight & turbulence); Moon+Ketu in 4th (emotional alienation); Saturn+Jupiter in 3rd (Neecha Bhanga).',
    tagsRu: ['культура', 'AA', 'малавья'],
    tagsEn: ['culture', 'AA', 'malavya'],
  },
  {
    id: 'famous-monroe-1926',
    category: 'culture',
    rodden: 'AA',
    reliability: 'verified',
    lagnaSignIndex: 3, // Cancer
    nameRu: 'Мэрилин Монро',
    nameEn: 'Marilyn Monroe',
    localDateTime: '1926-06-01T09:30:00',
    calendar: 'auto',
    locationNameRu: 'Лос-Анджелес, US',
    locationNameEn: 'Los Angeles, CA, US',
    countryCode: 'US',
    coordinates: { latitude: 34.0522, longitude: -118.2437, elevationMeters: 89 },
    ianaTimezone: 'America/Los_Angeles',
    utcOffsetMinutes: -480,
    isManualOffset: false,
    summaryRu: 'Шаша-йога (экз. Сатурн в 4-м), Венера в 10-м, Луна в 7-м в Козероге',
    summaryEn: 'Shasha Yoga (exalted Saturn in 4th), Venus in 10th, Moon in 7th',
    notesRu:
      'Источник: свидетельство о рождении (Rodden AA, PST −08:00). Рак 20°15′ (стабильна ±47 мин): Шаша-йога экзальтированного ретро-Сатурна в 4-м (Весы); Венера в 10-м (Овен — яркая экранная привлекательность); Луна в 7-м в Козероге под аспектом Сатурна (сложная личная жизнь); Марс+Юпитер в 8-м.',
    notesEn:
      'Source: birth certificate (Rodden AA, PST −08:00). Cancer 20°15′ (±47 min stable): Shasha Yoga of exalted retrograde Saturn in 4th (Libra); Venus in 10th (Aries — iconic screen magnetism); Moon in 7th Capricorn aspected by Saturn; Mars+Jupiter in 8th.',
    tagsRu: ['культура', 'AA', 'шаша'],
    tagsEn: ['culture', 'AA', 'shasha'],
  },
  {
    id: 'famous-bruce-lee-1940',
    category: 'culture',
    rodden: 'AA',
    reliability: 'verified',
    lagnaSignIndex: 7, // Scorpio
    nameRu: 'Брюс Ли',
    nameEn: 'Bruce Lee',
    localDateTime: '1940-11-27T07:12:00',
    calendar: 'auto',
    locationNameRu: 'Сан-Франциско, US',
    locationNameEn: 'San Francisco, CA, US',
    countryCode: 'US',
    coordinates: { latitude: 37.7749, longitude: -122.4194, elevationMeters: 16 },
    ianaTimezone: 'America/Los_Angeles',
    utcOffsetMinutes: -480,
    isManualOffset: false,
    summaryRu: 'Солнце в 1-м в Скорпионе, 4-планетный стеллиум в 12-м (слава за рубежом)',
    summaryEn: 'Sun in 1st Scorpio, 4-planet stellium in 12th (foreign fame)',
    notesRu:
      'Источник: свидетельство о рождении (Rodden AA, PST −08:00). Скорпион 13°10′ (сверхстабильная ±65 мин): Солнце в 1-м доме (харизма бойца), 4-планетный стеллиум Луна+Марс+Меркурий+Венера(мулатрикона) в 12-м доме (мировая слава и жизнь между континентами), Гаджакесари с ретро-Юпитером в 6-м.',
    notesEn:
      'Source: birth certificate (Rodden AA, PST −08:00). Scorpio 13°10′ (±65 min ultra-stable): Sun in 1st (martial magnetism), 4-planet stellium Moon+Mars+Mercury+Moolatrikona Venus in 12th (international fame across continents), Gajakesari with retrograde Jupiter in 6th.',
    tagsRu: ['культура', 'AA', 'стеллиум'],
    tagsEn: ['culture', 'AA', 'stellium'],
  },
  {
    id: 'famous-ronaldo-1985',
    category: 'culture',
    rodden: 'AA',
    reliability: 'verified',
    lagnaSignIndex: 8, // Sagittarius
    nameRu: 'Криштиану Роналду',
    nameEn: 'Cristiano Ronaldo',
    localDateTime: '1985-02-05T05:25:00',
    calendar: 'auto',
    locationNameRu: 'Фуншал, Мадейра, PT',
    locationNameEn: 'Funchal, Madeira, PT',
    countryCode: 'PT',
    coordinates: { latitude: 32.6669, longitude: -16.9241, elevationMeters: 30 },
    ianaTimezone: 'Atlantic/Madeira',
    utcOffsetMinutes: 0,
    isManualOffset: false,
    summaryRu: 'Малавья + Граха-юддха (Венера > Марс, 0.72°) в 4-м, Гаджакесари',
    summaryEn: 'Malavya + Graha Yuddha (Venus > Mars, 0.72°) in 4th, Gajakesari',
    notesRu:
      'Источник: свидетельство о рождении (Rodden AA, WET +00:00). Стрелец 09°35′ (стабильна ±42 мин): Малавья-йога экзальтированной Венеры в 4-м (Рыбы) в точной Граха-юддхе (планетной войне) с Марсом (0.72°); Луна в собственном знаке в 8-м + Гаджакесари; стеллиум Солнце+Меркурий+Юпитер во 2-м.',
    notesEn:
      'Source: birth certificate (Rodden AA, WET +00:00). Sagittarius 09°35′ (±42 min margin): Malavya Yoga of exalted Venus in 4th (Pisces) locked in a tight Graha Yuddha (planetary war) with Mars (0.72°); own-sign Moon in 8th + Gajakesari; Sun+Mercury+Jupiter stellium in 2nd.',
    tagsRu: ['спорт', 'AA', 'граха-юддха'],
    tagsEn: ['sports', 'AA', 'graha-yuddha'],
  },
  {
    id: 'famous-messi-1987',
    category: 'culture',
    rodden: 'AA',
    reliability: 'verified',
    lagnaSignIndex: 9, // Capricorn
    nameRu: 'Лионель Месси',
    nameEn: 'Lionel Messi',
    localDateTime: '1987-06-24T20:30:00',
    calendar: 'auto',
    locationNameRu: 'Росарио, AR',
    locationNameEn: 'Rosario, AR',
    countryCode: 'AR',
    coordinates: { latitude: -32.9442, longitude: -60.6505, elevationMeters: 31 },
    ianaTimezone: 'America/Argentina/Cordoba',
    utcOffsetMinutes: -180,
    isManualOffset: false,
    summaryRu: 'Луна+Венера в 5-м (талант), стеллиум в 6-м (спорт и победы), Юпитер Варг.',
    summaryEn: 'Moon+Venus in 5th (genius), 6th-house sports stellium, Vargottama Jupiter',
    notesRu:
      'Источник: аргентинская запись о рождении (Rodden AA, ART −03:00). Козерог 11°18′ (стабильна ±54 мин): Луна в мулатриконе + Венера в собственном знаке (Телец) в 5-м доме игры и любви миллионов; стеллиум Солнце+Марс(Варг)+Меркурий в 6-м (соревновательный спорт и доминирование над соперниками); Юпитер Варготтама (Ганданта) в 4-м.',
    notesEn:
      'Source: Argentine birth record (Rodden AA, ART −03:00). Capricorn 11°18′ (±54 min margin): Moolatrikona Moon + own-sign Venus (Taurus) in 5th (playful mastery & mass adoration); Sun+Vargottama Mars+Mercury stellium in 6th (competitive victories); Vargottama Gandanta Jupiter in 4th.',
    tagsRu: ['спорт', 'AA', 'стеллиум'],
    tagsEn: ['sports', 'AA', 'stellium'],
  },
  {
    id: 'famous-vysotsky-1938',
    category: 'culture',
    rodden: 'A',
    reliability: 'verified',
    lagnaSignIndex: 10, // Aquarius
    nameRu: 'Владимир Высоцкий',
    nameEn: 'Vladimir Vysotsky',
    localDateTime: '1938-01-25T09:40:00',
    calendar: 'auto',
    locationNameRu: 'Москва, RU',
    locationNameEn: 'Moscow, RU',
    countryCode: 'RU',
    regionCode: 'RU-MOW',
    coordinates: { latitude: 55.7558, longitude: 37.6173, elevationMeters: 156 },
    ianaTimezone: 'Europe/Moscow',
    utcOffsetMinutes: 180,
    isManualOffset: false,
    summaryRu: 'Луна+Раху в 10-м в Скорпионе (надрыв и народная слава), Паривартана 12↔2',
    summaryEn: 'Moon+Rahu in 10th Scorpio (raw intensity & fame), 12↔2 Parivartana',
    notesRu:
      'Источник: семейные/биографические данные (Rodden A, СССР декретное MSK +03:00). Водолей 12°30′: Луна в падении + Раху в 10-м доме (Скорпион — предельная эмоциональная отдача, бунт и всенародная слава); Паривартана Юпитер(12)↔Сатурн(2, дом голоса); стеллиум Солнце+Юпитер+Венера в 12-м.',
    notesEn:
      'Source: family/biographical records (Rodden A, USSR Decree Time MSK +03:00). Aquarius 12°30′: debilitated Moon + Rahu in 10th (Scorpio — raw intensity, rebellion, mass devotion); Jupiter(12)↔Saturn(2, house of voice) Parivartana; Sun+Jupiter+Venus stellium in 12th.',
    tagsRu: ['культура', 'СССР', 'A'],
    tagsEn: ['culture', 'USSR', 'A'],
  },
  {
    id: 'famous-kasparov-1963',
    category: 'culture',
    rodden: 'B',
    reliability: 'consensus',
    lagnaSignIndex: 7, // Scorpio
    nameRu: 'Гарри Каспаров',
    nameEn: 'Garry Kasparov',
    localDateTime: '1963-04-13T23:45:00',
    calendar: 'auto',
    locationNameRu: 'Баку, AZ',
    locationNameEn: 'Baku, AZ',
    countryCode: 'AZ',
    coordinates: { latitude: 40.4093, longitude: 49.8671, elevationMeters: 28 },
    ianaTimezone: 'Asia/Baku',
    utcOffsetMinutes: 240,
    isManualOffset: false,
    summaryRu: 'Двойная Ничабханга-Паривартана Луна(1)↔Марс(9), Юпитер в 5-м в Рыбах',
    summaryEn: 'Double Neecha Bhanga Parivartana Moon(1)↔Mars(9), own-sign Jupiter in 5th',
    notesRu:
      'Источник: биографические данные (Rodden B, Баку +04:00). Феноменальный учебный пример двойной Ничабханги через обмен знаками: Луна в падении (1-й, Скорпион) ↔ Марс в падении (9-й, Рак) взаимно отменяют падение друг друга! Юпитер в собственном знаке (Рыбы) в 5-м доме интеллекта + Солнце Варготтама (Ганданта); Сатурн в Козероге в 3-м.',
    notesEn:
      'Source: biographical record (Rodden B, Baku +04:00). Extraordinary textbook case of mutual Neecha Bhanga Parivartana: debilitated Moon (1st, Scorpio) ↔ debilitated Mars (9th, Cancer) mutually cancel each other’s debilitation! Own-sign Jupiter (Pisces) in 5th house of intellect + Vargottama Gandanta Sun; own-sign Saturn in 3rd.',
    tagsRu: ['спорт', 'B', 'ничабханга'],
    tagsEn: ['sports', 'B', 'neecha-bhanga'],
  },
  {
    id: 'famous-bachchan-1942',
    category: 'culture',
    rodden: 'A',
    reliability: 'verified',
    lagnaSignIndex: 10, // Aquarius
    nameRu: 'Амитабх Баччан',
    nameEn: 'Amitabh Bachchan',
    localDateTime: '1942-10-11T16:00:00',
    calendar: 'auto',
    locationNameRu: 'Аллахабад, IN',
    locationNameEn: 'Allahabad (Prayagraj), IN',
    countryCode: 'IN',
    coordinates: { latitude: 25.4358, longitude: 81.8463, elevationMeters: 98 },
    ianaTimezone: 'Asia/Kolkata',
    utcOffsetMinutes: 390,
    isManualOffset: false,
    historicalNoteRu:
      'Индия 1942–1945 гг.: военное время UTC+06:30 (при стандартном +05:30 Лагна остаётся Водолеем 21°34′, но меняется D-9).',
    historicalNoteEn:
      'British India 1942–1945: War Time UTC+06:30 (using +05:30 keeps Aquarius 21°34′ but shifts D-9).',
    summaryRu: '4 грахи в 8-м + экз. Юпитер Варг. · кейс военного времени Индии +06:30',
    summaryEn: '4 planets in 8th + exalted Vargottama Jupiter · 1942 India War Time +06:30',
    notesRu:
      'Источник: семейные данные и знаменитый разбор К.Н. Рао (Rodden A/B). Уникальный кейс исторического часового пояса: 11 октября 1942 г. в Индии действовало военное время +06:30 → Водолей 01°57′ с Кету в 1-м, 4-планетным стеллиумом в 8-м (Солнце+Марс+Меркурий+Венера с Ничабхангой — травма на съёмках Coolie и триумфальное возрождение), экз. Юпитер Варготтама в 6-м (Гаджакесари).',
    notesEn:
      'Source: family record & classic K.N. Rao case study (Rodden A/B). Historic timezone showcase: British India used War Time +06:30 on Oct 11, 1942 → Aquarius 01°57′ with Ketu in 1st, 4-planet 8th-house stellium (Sun+Mars+Mercury+Neecha Bhanga Venus — near-fatal Coolie injury and comeback), exalted Vargottama Jupiter in 6th (Gajakesari).',
    tagsRu: ['культура', 'Индия', 'военное-время'],
    tagsEn: ['culture', 'India', 'war-time'],
  },
  {
    id: 'famous-prokofiev-1891',
    category: 'culture',
    rodden: 'AA',
    reliability: 'verified',
    lagnaSignIndex: 5, // Virgo
    nameRu: 'Сергей Прокофьев',
    nameEn: 'Sergei Prokofiev',
    localDateTime: '1891-04-23T17:00:00',
    calendar: 'auto',
    locationNameRu: 'Сонцовка (Рос. имп.)',
    locationNameEn: 'Sontsovka (Russian Empire)',
    countryCode: 'UA',
    coordinates: { latitude: 48.05, longitude: 37.1833, elevationMeters: 150 },
    ianaTimezone: 'Europe/Kyiv',
    utcOffsetMinutes: 148.7332,
    isManualOffset: true,
    historicalNoteRu:
      'Российская империя (1891): местное солнечное время LMT +02:28:44.',
    historicalNoteEn:
      'Russian Empire (1891): Local Mean Time LMT +02:28:44.',
    summaryRu: 'Редкий AA среди русских классиков: Малавья (экз. Венера в 7-м), экз. Солнце',
    summaryEn: 'Rare Russian AA record: Malavya (exalted Venus in 7th), exalted Sun',
    notesRu:
      'Источник: документальная запись о рождении (Rodden AA, 23 апреля н.ст. 1891, LMT +02:28:44). Дева 19°40′ (стабильна ±56 мин): Малавья-йога экзальтированной Венеры в 7-м доме (Рыбы — музыкальный гений мирового масштаба), экзальтированное Солнце в 8-м (Овен), Луна в Весах во 2-м.',
    notesEn:
      'Source: documented birth record (Rodden AA, Apr 23 N.S. 1891, LMT +02:28:44). Virgo 19°40′ (±56 min stable): Malavya Yoga of exalted Venus in 7th (Pisces — musical genius), exalted Sun in 8th (Aries), Moon in Libra in 2nd.',
    tagsRu: ['культура', 'AA', 'малавья'],
    tagsEn: ['culture', 'AA', 'malavya'],
  },
  {
    id: 'famous-tesla-1856',
    category: 'culture',
    rodden: 'B',
    reliability: 'consensus',
    lagnaSignIndex: 0, // Aries
    nameRu: 'Никола Тесла',
    nameEn: 'Nikola Tesla',
    localDateTime: '1856-07-10T00:00:00',
    calendar: 'auto',
    locationNameRu: 'Смилян, HR',
    locationNameEn: 'Smiljan, HR',
    countryCode: 'HR',
    coordinates: { latitude: 44.5667, longitude: 15.3167, elevationMeters: 560 },
    ianaTimezone: 'Europe/Zagreb',
    utcOffsetMinutes: 61.2668,
    isManualOffset: true,
    historicalNoteRu:
      'Австрийская империя (1856): местное солнечное время Смиляна LMT +01:01:16.',
    historicalNoteEn:
      'Austrian Empire (1856): Smiljan Local Mean Time LMT +01:01:16.',
    summaryRu: '4 грахи в 3-м в Близнецах (изобретения), Юпитер+Раху в 12-м, Гаджакесари',
    summaryEn: '4 planets in 3rd Gemini (inventions), Jupiter+Rahu in 12th, Gajakesari',
    notesRu:
      'Источник: классическая биография Дж. О’Нила «в полночь во время грозы» (Rodden B, LMT +01:01:16). Овен 11°00′: 4-планетный стеллиум в 3-м доме (Близнецы) — Солнце+Меркурий(свой)+Венера+Сатурн (изобретательство, передача энергии и сигналов); Юпитер(свой)+Раху(Варг, Ганданта) в 12-м; Луна+Марс(Варг)+Кету(Варг) в 6-м; Гаджакесари.',
    notesEn:
      'Source: J. O’Neill’s biography (“at the stroke of midnight during a lightning storm”, Rodden B, LMT +01:01:16). Aries 11°00′: 4-planet stellium in 3rd (Gemini) — Sun+own-sign Mercury+Venus+Saturn (inventions & signal transmission); own-sign Jupiter+Vargottama Gandanta Rahu in 12th; Moon+Vargottama Mars+Ketu in 6th; Gajakesari.',
    tagsRu: ['наука', 'B', 'стеллиум'],
    tagsEn: ['science', 'B', 'stellium'],
  },

  // ─── MUNDANE CHARTS ──────────────────────────────────────────────────────
  {
    id: 'famous-india-1947',
    category: 'mundane',
    rodden: 'AA',
    reliability: 'verified',
    lagnaSignIndex: 1, // Taurus
    nameRu: 'Независимость Индии (1947)',
    nameEn: 'India Independence (1947)',
    localDateTime: '1947-08-15T00:00:00',
    calendar: 'auto',
    locationNameRu: 'Нью-Дели, IN',
    locationNameEn: 'New Delhi, IN',
    countryCode: 'IN',
    coordinates: { latitude: 28.6139, longitude: 77.209, elevationMeters: 216 },
    ianaTimezone: 'Asia/Kolkata',
    utcOffsetMinutes: 330,
    isManualOffset: false,
    summaryRu: 'Мунданная карта №1: Телец с Раху в 1-м и 5-планетный стеллиум в Раке',
    summaryEn: '#1 mundane chart: Taurus with Rahu in 1st & 5-planet Cancer stellium',
    notesRu:
      'Источник: официальная полночь вступления в силу акта независимости (Rodden AA, IST +05:30). Главная мунданная карта в джйотиш: Телец 07°44′ с Раху в 1-м доме и знаменитым 5-планетным стеллиумом в 3-м доме (Рак) — Солнце(Ганданта)+Луна(свой, Пушья п.1)+Меркурий+Венера+Сатурн; Гаджакесари с Юпитером в 6-м.',
    notesEn:
      'Source: exact midnight of the Indian Independence Act (Rodden AA, IST +05:30). The #1 mundane chart in Jyotish: Taurus 07°44′ with Rahu in 1st and the iconic 5-planet stellium in 3rd (Cancer) — Gandanta Sun+own-sign Moon(Pushya p.1)+Mercury+Venus+Saturn; Gajakesari with Jupiter in 6th.',
    tagsRu: ['мунданная', 'Индия', 'стеллиум'],
    tagsEn: ['mundane', 'India', 'stellium'],
  },
  {
    id: 'famous-russia-1990',
    category: 'mundane',
    rodden: 'B',
    reliability: 'consensus',
    lagnaSignIndex: 5, // Virgo
    nameRu: 'Суверенитет РФ (1990)',
    nameEn: 'Russia Sovereignty (1990)',
    localDateTime: '1990-06-12T13:45:00',
    calendar: 'auto',
    locationNameRu: 'Москва, RU',
    locationNameEn: 'Moscow, RU',
    countryCode: 'RU',
    regionCode: 'RU-MOW',
    coordinates: { latitude: 55.7558, longitude: 37.6173, elevationMeters: 156 },
    ianaTimezone: 'Europe/Moscow',
    utcOffsetMinutes: 240,
    isManualOffset: false,
    summaryRu: 'Декларация РСФСР: Дева (с MSD +04:00!), Луна+Сатурн(Варг)+Раху в 5-м',
    summaryEn: 'RSFSR Declaration: Virgo (MSD +04:00), Moon+Vargottama Saturn+Rahu in 5th',
    notesRu:
      'Источник: принятие Декларации о государственном суверенитете РСФСР на I Съезде народных депутатов (~13:45, летнее время СССР MSD +04:00). В Lahiri с корректным летним сдвигом +04:00 это Дева 02°30′ (многие статьи по ошибке берут +03:00 и получают Лев). В 5-м доме (Козерог) — стеллиум Луна+Сатурн(свой, Варготтама)+Раху; Юпитер в 10-м; Солнце+Меркурий в 9-м.',
    notesEn:
      'Source: adoption of the Declaration of State Sovereignty of RSFSR (~13:45 Moscow Summer Time MSD +04:00). In Lahiri with accurate +04:00 DST this is Virgo 02°30′ (many articles mistakenly use +03:00, yielding Leo). 5th house (Capricorn) holds Moon+own-sign Vargottama Saturn+Rahu; Jupiter in 10th; Sun+Mercury in 9th.',
    tagsRu: ['мунданная', 'СССР', 'РФ'],
    tagsEn: ['mundane', 'USSR', 'Russia'],
  },
];

export const FAMOUS_CHARTS_BY_ID: ReadonlyMap<string, FamousChartEntry> = new Map(
  FAMOUS_CHARTS.map((entry) => [entry.id, entry]),
);

const STARTER_BASE_TIME_MS = Date.parse('2026-12-06T12:00:00Z');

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

/**
 * Стартовые карты для чистой личной базы (отсортированы по updatedAt DESC так,
 * чтобы первой шла карта Путина, затем Трампа, затем Маска).
 */
export function buildStarterDemoCharts(locale: 'ru' | 'en' = 'ru'): SavedChartRecord[] {
  const starters = FAMOUS_CHARTS.filter((c) => c.isStarter);
  return starters.map((entry, idx) => {
    // Higher updatedAt = higher in chartRepository.list() (orderBy('updatedAt').reverse())
    const ts = new Date(STARTER_BASE_TIME_MS + (starters.length - idx) * 1000).toISOString();
    return famousChartToSavedRecord(entry, locale, { createdAt: ts, updatedAt: ts });
  });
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
