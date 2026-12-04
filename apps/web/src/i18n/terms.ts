import type { BaseDignity, CelestialBody, PanchadhaRelation, RashiIndex } from '@jyotish/core';
import { RASHIS } from '@jyotish/core';

export type Locale = 'ru' | 'en';
export type TerminologyStyle = 'localized' | 'sanskrit' | 'dual';

interface GrahaTerms {
  ru: string;
  en: string;
  sanskritRu: string;
  sanskritEn: string;
  shortEn: string;
  shortRu: string;
  shortSanskrit: string;
}

export const GRAHA_TERMS: Record<CelestialBody, GrahaTerms> = {
  Sun: { ru: 'Солнце', en: 'Sun', sanskritRu: 'Сурья', sanskritEn: 'Surya', shortEn: 'Su', shortRu: 'Сл', shortSanskrit: 'Sy' },
  Moon: { ru: 'Луна', en: 'Moon', sanskritRu: 'Чандра', sanskritEn: 'Chandra', shortEn: 'Mo', shortRu: 'Лн', shortSanskrit: 'Ch' },
  Mars: { ru: 'Марс', en: 'Mars', sanskritRu: 'Мангала', sanskritEn: 'Mangala', shortEn: 'Ma', shortRu: 'Мр', shortSanskrit: 'Mg' },
  Mercury: { ru: 'Меркурий', en: 'Mercury', sanskritRu: 'Будха', sanskritEn: 'Budha', shortEn: 'Me', shortRu: 'Ме', shortSanskrit: 'Bu' },
  Jupiter: { ru: 'Юпитер', en: 'Jupiter', sanskritRu: 'Гуру', sanskritEn: 'Guru', shortEn: 'Ju', shortRu: 'Юп', shortSanskrit: 'Gu' },
  Venus: { ru: 'Венера', en: 'Venus', sanskritRu: 'Шукра', sanskritEn: 'Shukra', shortEn: 'Ve', shortRu: 'Ве', shortSanskrit: 'Sk' },
  Saturn: { ru: 'Сатурн', en: 'Saturn', sanskritRu: 'Шани', sanskritEn: 'Shani', shortEn: 'Sa', shortRu: 'Ст', shortSanskrit: 'Sn' },
  Rahu: { ru: 'Раху', en: 'Rahu', sanskritRu: 'Раху', sanskritEn: 'Rahu', shortEn: 'Ra', shortRu: 'Ра', shortSanskrit: 'Ra' },
  Ketu: { ru: 'Кету', en: 'Ketu', sanskritRu: 'Кету', sanskritEn: 'Ketu', shortEn: 'Ke', shortRu: 'Ке', shortSanskrit: 'Ke' },
};

export function formatGrahaName(
  body: CelestialBody,
  locale: Locale,
  style: TerminologyStyle,
): string {
  const t = GRAHA_TERMS[body];
  const loc = locale === 'ru' ? t.ru : t.en;
  const sk = locale === 'ru' ? t.sanskritRu : t.sanskritEn;
  if (style === 'localized' || loc === sk) return loc;
  if (style === 'sanskrit') return sk;
  return `${loc} (${sk})`;
}

export function formatGrahaShort(
  body: CelestialBody,
  locale: Locale,
  style: TerminologyStyle,
): string {
  const t = GRAHA_TERMS[body];
  if (style === 'sanskrit') return t.shortSanskrit;
  return locale === 'ru' ? t.shortRu : t.shortEn;
}

export function formatRashiName(
  signIndex: RashiIndex,
  locale: Locale,
  style: TerminologyStyle,
): string {
  const r = RASHIS[signIndex]!;
  const loc = locale === 'ru' ? r.ru : r.en;
  const sk = r.sanskrit;
  if (style === 'localized') return loc;
  if (style === 'sanskrit') return sk;
  return `${loc} (${sk})`;
}

export function formatDignity(dignity: BaseDignity, locale: Locale): string {
  const map: Record<BaseDignity, [string, string]> = {
    exalted: ['Экзальтация ↑', 'Exalted ↑'],
    moolatrikona: ['Мулатрикона', 'Moolatrikona'],
    own: ['Свой знак', 'Own Sign'],
    debilitated: ['Падение ↓', 'Debilitated ↓'],
    neutral: ['Обычное', 'Neutral'],
  };
  return map[dignity][locale === 'ru' ? 0 : 1];
}

export function formatPanchadha(rel: PanchadhaRelation, locale: Locale): string {
  const map: Record<PanchadhaRelation, [string, string]> = {
    great_friend: ['Большой друг (Адхимитра)', 'Great Friend (Adhimitra)'],
    friend: ['Друг (Митра)', 'Friend (Mitra)'],
    neutral: ['Нейтрал (Сама)', 'Neutral (Sama)'],
    enemy: ['Враг (Шатру)', 'Enemy (Shatru)'],
    great_enemy: ['Большой враг (Адхишатру)', 'Great Enemy (Adhishatru)'],
  };
  return map[rel][locale === 'ru' ? 0 : 1];
}

export const UI_TEXT = {
  ru: {
    appTitle: 'Jyotish Workbench',
    subtitle: 'Ведическая астрология · Offline PWA',
    newChart: 'Новая карта',
    chartsDb: 'База карт',
    inputAndDb: 'Ввод / База',
    chartsTab: 'Карты',
    tableTab: 'Грахи',
    dashaTab: 'Вимшоттари',
    panchangaTab: 'Панчанга',
    notesTab: 'Заметки',
    dashaLevels: '(5 ур.)',
    settingsTab: 'Настройки',
    railInput: 'Ввод',
    railDb: 'База',
    railNew: 'Новая',
    railSettings: 'Настр.',
    pinPanel: 'Закрепить панель рядом с картами',
    unpinPanel: 'Открепить панель (режим шторки)',
    layersBtn: 'Слои',
    northStyle: 'Северный',
    southStyle: 'Южный',
    layersLabel: 'Слои:',
    layerDegrees: 'Градусы',
    layerStatuses: 'Статусы',
    layerUpagrahas: 'Гк/Мд',
    layerChalit: 'Чалит*',
    layerMoonHouses: 'От Луны ☾',
    compactLabel: 'Компактно',
    collapseSidebar: 'Свернуть ввод',
    expandSidebar: 'Данные карты',
    layout2: '2',
    layout2x2: '2×2',
    coreChartsGroup: 'Основные опоры (Ядро)',
    vargaChartsGroup: 'Уточняющие варги (Шодашаварги)',
    chandraChartLabel: 'Луна · Чандра-лагна',
    chandraDomain: 'Дома от знака Луны (ум, психика, транзиты)',
    suryaChartLabel: 'Солнце · Сурья-лагна',
    suryaDomain: 'Дома от знака Солнца (воля, статус)',
    chandraRef: 'Чандра',
    suryaRef: 'Сурья',
    anonymize: 'Анонимно',
    askAi: 'Задай вопрос ИИ',
    shareLink: 'Ссылка',
    printA4: 'Печать / PDF',
    importJhd: 'Импорт .jhd',
    exportJhd: 'Экспорт .jhd',
    exportJson: 'Экспорт JSON',
    importJson: 'Импорт JSON',
    saveChart: 'Сохранить карту',
    buildChart: 'Построить',
    searchCityPlaceholder: 'Город (Москва, Ленинград, Mumbai)...',
    searchOsm: 'Искать в OpenStreetMap',
    indexingCities: 'Индексация 42k городов…',
    presetClassic: 'Классика (Astro.Expert / Vedic-Horo)',
    presetJhora: 'JHora / SJC (True Chitrapaksha)',
    presetCustom: 'Пользовательские настройки',
    calcSettingsTitle: 'Параметры расчёта',
    lagna: 'Лагна',
    lagnaShort: 'Лг',
    ayanamsha: 'Аянамша',
    panchanga: 'Панчанга рождения',
    tithi: 'Титхи',
    vara: 'Вара',
    nakshatra: 'Накшатра',
    yoga: 'Йога',
    karana: 'Карана',
    sunrise: 'Восход / Закат',
    chalitChartLabel: 'Чалит · Бхава-чалит',
    chalitDomain: 'Дома по куспидам Шрипати',
    polarWarning: 'Полярные сутки: применён резервный расчёт восхода/заката',
    preSunriseNote: 'Рождение до восхода: астрологический день (Вара) относится к предыдущим суткам.',
    moshierWarning: 'Эфемериды Moshier (даты вне 1800–2100 гг., точность ~1″; вне ядра Swiss Ephemeris).',
    degenerateChalitWarning: 'Высокая широта: дома Шрипати вырождены (< 5°). Для анализа используйте знаковую карту Раши (D-1).',
    stelliumCompressedHint: 'В переполненных домах градусы скрыты ради читаемости — нажмите на дом или граху для деталей.',
    inspectorEmpty: 'Нажмите на любую граху на карте или в таблице — откроется досье (достоинства, Панчадха-майтри, роль для Лагны и классические пояснения).',
    copiedAiToast: 'Паспорт карты скопирован — вставьте (Cmd+V / Ctrl+V) в чат ИИ.',
    copiedLinkToast: 'Ссылка на карту скопирована в буфер обмена.',
    clipboardErrorToast: 'Буфер обмена недоступен — скопируйте текст вручную.',
    native: 'Натив',
    nativeAnon: 'Натив (обезличено)',
    unnamed: 'Без имени',
    autoBtn: 'Авто',
    lmtBtn: 'LMT',
    summerTime: 'Летнее',
    winterTime: 'Зимнее',
    beats: 'побеждает',
    padaShort: 'п.',
    degPerDay: '°/д',
    badgeYogakaraka: 'Йогакарака',
    badgeBadhakesha: 'Бадхакеша',
    badgeMaraka: 'Марака',
    badgeVargottama: 'Варготтама ▫',
    badgeRetro: 'Ретро R',
    badgeStationary: 'Стац. S',
    badgeCombust: 'Сожжена ^',
    badgeGandanta: 'Ганданта',
    badgeGandantaShort: 'Ганд.',
    undo: 'Отменить',
    deletedToast: 'Карта удалена',
    restoredToast: 'Карта восстановлена',
    close: 'Закрыть',
    more: 'Меню',
    tagsLabel: 'Теги (через запятую)',
    tagsPlaceholder: 'клиент, ректификация, семья...',
    calendarLabel: 'Календарь даты',
    calendarAuto: 'Авто (до 1582 юлианский)',
    calendarGregorian: 'Григорианский (новый стиль)',
    calendarJulian: 'Юлианский (старый стиль)',
    printDashaHeading: 'Вимшоттари-даша (Махадаши)',
    printCuspsHeading: 'Куспиды Бхава-чалит (Шрипати)',
  },
  en: {
    appTitle: 'Jyotish Workbench',
    subtitle: 'Vedic Astrology · Offline PWA',
    newChart: 'New Chart',
    chartsDb: 'Saved Charts',
    inputAndDb: 'Input / DB',
    chartsTab: 'Charts',
    tableTab: 'Grahas',
    dashaTab: 'Vimshottari',
    panchangaTab: 'Panchanga',
    notesTab: 'Notes',
    dashaLevels: '(5 lvl)',
    settingsTab: 'Settings',
    railInput: 'Input',
    railDb: 'Charts',
    railNew: 'New',
    railSettings: 'Prefs',
    pinPanel: 'Pin panel beside charts',
    unpinPanel: 'Unpin panel (overlay drawer)',
    layersBtn: 'Layers',
    northStyle: 'North',
    southStyle: 'South',
    layersLabel: 'Layers:',
    layerDegrees: 'Degrees',
    layerStatuses: 'Statuses',
    layerUpagrahas: 'Gk/Md',
    layerChalit: 'Chalit*',
    layerMoonHouses: 'From Moon ☾',
    compactLabel: 'Compact',
    collapseSidebar: 'Hide input',
    expandSidebar: 'Chart input',
    layout2: '2',
    layout2x2: '2×2',
    coreChartsGroup: 'Core Pillars',
    vargaChartsGroup: 'Divisional Charts (Shodashavargas)',
    chandraChartLabel: 'Moon · Chandra Lagna',
    chandraDomain: 'Houses from Moon sign (mind, transits)',
    suryaChartLabel: 'Sun · Surya Lagna',
    suryaDomain: 'Houses from Sun sign (vitality, status)',
    chandraRef: 'Chandra',
    suryaRef: 'Surya',
    anonymize: 'Anonymize',
    askAi: 'Ask AI',
    shareLink: 'Share Link',
    printA4: 'Print / PDF',
    importJhd: 'Import .jhd',
    exportJhd: 'Export .jhd',
    exportJson: 'Export JSON',
    importJson: 'Import JSON',
    saveChart: 'Save Chart',
    buildChart: 'Calculate',
    searchCityPlaceholder: 'City (Moscow, Leningrad, Mumbai)...',
    searchOsm: 'Search OpenStreetMap',
    indexingCities: 'Indexing 42k cities…',
    presetClassic: 'Classic (Astro.Expert / Vedic-Horo)',
    presetJhora: 'JHora / SJC (True Chitrapaksha)',
    presetCustom: 'Custom Configuration',
    calcSettingsTitle: 'Calculation Settings',
    lagna: 'Lagna',
    lagnaShort: 'As',
    ayanamsha: 'Ayanamsha',
    panchanga: 'Birth Panchanga',
    tithi: 'Tithi',
    vara: 'Vara',
    nakshatra: 'Nakshatra',
    yoga: 'Yoga',
    karana: 'Karana',
    sunrise: 'Sunrise / Sunset',
    chalitChartLabel: 'Chalit · Bhava Chalit',
    chalitDomain: 'Sripati house cusps',
    polarWarning: 'Polar day/night: sunrise/sunset fallback applied',
    preSunriseNote: 'Pre-sunrise birth: astrological day (Vara) belongs to the previous weekday.',
    moshierWarning: 'Moshier ephemeris fallback (dates outside 1800–2100, ~1″ precision).',
    degenerateChalitWarning: 'High latitude: degenerate Sripati houses (< 5°). Prefer Whole Sign Rashi (D-1).',
    stelliumCompressedHint: 'Degrees are hidden in crowded houses for clarity — click a house or graha to inspect.',
    inspectorEmpty: 'Click any graha on the chart or in the table to inspect dignity, Panchadha Maitri, functional role for this Lagna, and classical explanations.',
    copiedAiToast: 'Chart passport copied — paste (Cmd+V / Ctrl+V) into your AI chat.',
    copiedLinkToast: 'Shareable chart link copied to clipboard.',
    clipboardErrorToast: 'Clipboard unavailable — copy the text manually.',
    native: 'Native',
    nativeAnon: 'Native (Anonymized)',
    unnamed: 'Untitled',
    autoBtn: 'Auto',
    lmtBtn: 'LMT',
    summerTime: 'DST',
    winterTime: 'Std',
    beats: 'defeats',
    padaShort: 'p.',
    degPerDay: '°/d',
    badgeYogakaraka: 'Yogakaraka',
    badgeBadhakesha: 'Badhakesha',
    badgeMaraka: 'Maraka',
    badgeVargottama: 'Vargottama ▫',
    badgeRetro: 'Retro R',
    badgeStationary: 'Stat. S',
    badgeCombust: 'Combust ^',
    badgeGandanta: 'Gandanta',
    badgeGandantaShort: 'Gand.',
    undo: 'Undo',
    deletedToast: 'Chart deleted',
    restoredToast: 'Chart restored',
    close: 'Close',
    more: 'Menu',
    tagsLabel: 'Tags (comma-separated)',
    tagsPlaceholder: 'client, rectification, family...',
    calendarLabel: 'Calendar system',
    calendarAuto: 'Auto (Julian before 1582)',
    calendarGregorian: 'Gregorian (New Style)',
    calendarJulian: 'Julian (Old Style)',
    printDashaHeading: 'Vimshottari Dasha (Mahadashas)',
    printCuspsHeading: 'Bhava Chalit Cusps (Sripati)',
  },
} as const;

export const TERM_EXPLANATIONS = {
  ru: {
    vargottama: 'Варготтама (▫): планета занимает один и тот же знак в D-1 (Раши) и D-9 (Навамше). Классика (БПХШ, Пхаладипика) рассматривает это как значительное усиление устойчивости и чистоты плодов грахи.',
    combust: 'Сожжение / Аста (^): близость к Солнцу в пределах орбиса Сурья-Сиддханты. Внешние проявления грахи могут подавляться или требовать большей осознанности, но внутренняя сила (особенно в D-9 и при экзальтации) сохраняется.',
    gandanta: 'Ганданта: пограничные 3°20\' на стыке водного и огненного знака/накшатры (Рак–Лев, Скорпион–Стрелец, Рыбы–Овен). Узел повышенной кармической чувствительности, требующий внимания при анализе дома и даш.',
    stationary: 'Стационарность (S): планета замедлилась в точке разворота (ретро ↔ директ). В практике джйотиш считается фактором высокой концентрации и акцентированности её энергий.',
    chalitShift: 'Сдвиг в Бхава-чалит (*): по системе Шрипати планета попадает в соседний дом относительно знаковой карты (Раши). В классике йоги смотрят по Раши (D-1), а бытовое распределение дел дома уточняют по Бхава-чалит.',
    moonOverlay: 'Слой «От Луны ☾» поверх D-1: в углу каждого дома показан его номер от знака Луны (Чандра-лагны), а сам знак Луны мягко подсвечен. Позволяет считывать Лунную карту и транзиты прямо поверх D-1.',
    presetClassic: 'Золотой дефолт: Standard Lahiri + True Nodes + видимый восход Солнца + 365.2425 дней в году Вимшоттари + 7 Чара-карак. Совпадает 1-в-1 с Astro.Expert и Vedic-Horo.ru.',
    presetJhora: 'Пресет JHora / SJC: True Chitrapaksha (ровно 180° от звезды Спика/Читра) + Mean Nodes + геометрический восход без рефракции + 360° солнечный год + 8 Чара-карак.',
    presetCustom: 'Индивидуальная комбинация параметров аянамши, узлов, восхода, даш и упаграх. Открывается через кнопку «Параметры расчёта».',
  },
  en: {
    vargottama: 'Vargottama (▫): planet occupies the same sign in D-1 (Rashi) and D-9 (Navamsha). Classically (BPHS, Phaladeepika) confers strong stability and purity of results.',
    combust: 'Combust / Asta (^): close proximity to the Sun within Surya Siddhanta orbs. External significations may be subdued, though inner dignity (D-9, exaltation) remains intact.',
    gandanta: 'Gandanta: junction 3°20\' between Water and Fire signs/nakshatras (Cancer–Leo, Scorpio–Sagittarius, Pisces–Aries). A sensitive karmic knot warranting careful house/dasha review.',
    stationary: 'Stationary (S): planet nearly halted at its retrograde/direct station. Practiced as a marker of intense focus and prominence.',
    chalitShift: 'Bhava Chalit Shift (*): under Sripati cusps the planet shifts into an adjacent house relative to Whole Sign Rashi. Yogas are judged in Rashi (D-1), while mundane house affairs are cross-checked in Bhava Chalit.',
    moonOverlay: 'From Moon (☾) overlay on D-1: displays each house number counted from the Moon sign (Chandra Lagna) in the corner of every house, subtly highlighting the Moon sign itself.',
    presetClassic: 'Classic Default: Standard Lahiri + True Nodes + apparent sunrise + 365.2425-day Vimshottari year + 7 Chara Karakas. Matches Astro.Expert & Vedic-Horo.ru.',
    presetJhora: 'JHora / SJC Preset: True Chitrapaksha (exact 180° from Spica/Chitra) + Mean Nodes + geometric Hindu sunrise without refraction + 360° solar year + 8 Chara Karakas.',
    presetCustom: 'Custom combination of ayanamsha, lunar nodes, sunrise, dasha year length, and upagraha rules.',
  },
} as const;
