import type {
  AyanamshaId,
  BaseDignity,
  CelestialBody,
  PanchadhaRelation,
  PanchangaResult,
  RashiIndex,
} from '@jyotish/core';
import { RASHIS } from '@jyotish/core';

export type Locale = 'ru' | 'en';
export type TerminologyStyle = 'localized' | 'sanskrit';
export type RetrogradeStyle = 'parentheses' | 'index_r' | 'rx';

export function formatRetroTableBadge(style: RetrogradeStyle): string {
  if (style === 'rx') return '℞';
  if (style === 'index_r') return 'R';
  return '(R)';
}

export function formatRetroInspectorBadge(
  locale: Locale,
  style: RetrogradeStyle,
): string {
  const base = locale === 'ru' ? 'Ретро' : 'Retro';
  if (style === 'rx') return `${base} ℞`;
  return `${base} (R)`;
}

export interface GrahaTerms {
  /** Universal 2-letter Latin chart code (Vedic-Horo / JHora / international standard) */
  readonly code: string;
  readonly ru: string;
  readonly en: string;
  readonly sanskritRu: string;
  readonly sanskritEn: string;
  readonly iast: string;
  readonly devanagari: string;
}

export const GRAHA_TERMS: Record<CelestialBody, GrahaTerms> = {
  Sun: { code: 'Su', ru: 'Солнце', en: 'Sun', sanskritRu: 'Сурья', sanskritEn: 'Surya', iast: 'Sūrya', devanagari: 'सूर्य' },
  Moon: { code: 'Mo', ru: 'Луна', en: 'Moon', sanskritRu: 'Чандра', sanskritEn: 'Chandra', iast: 'Candra', devanagari: 'चन्द्र' },
  Mars: { code: 'Ma', ru: 'Марс', en: 'Mars', sanskritRu: 'Мангала', sanskritEn: 'Mangala', iast: 'Maṅgala', devanagari: 'मङ्गल' },
  Mercury: { code: 'Me', ru: 'Меркурий', en: 'Mercury', sanskritRu: 'Будха', sanskritEn: 'Budha', iast: 'Budha', devanagari: 'बुध' },
  Jupiter: { code: 'Ju', ru: 'Юпитер', en: 'Jupiter', sanskritRu: 'Гуру', sanskritEn: 'Guru', iast: 'Guru', devanagari: 'गुरु' },
  Venus: { code: 'Ve', ru: 'Венера', en: 'Venus', sanskritRu: 'Шукра', sanskritEn: 'Shukra', iast: 'Śukra', devanagari: 'शुक्र' },
  Saturn: { code: 'Sa', ru: 'Сатурн', en: 'Saturn', sanskritRu: 'Шани', sanskritEn: 'Shani', iast: 'Śani', devanagari: 'शनि' },
  Rahu: { code: 'Ra', ru: 'Раху', en: 'Rahu', sanskritRu: 'Раху', sanskritEn: 'Rahu', iast: 'Rāhu', devanagari: 'राहु' },
  Ketu: { code: 'Ke', ru: 'Кету', en: 'Ketu', sanskritRu: 'Кету', sanskritEn: 'Ketu', iast: 'Ketu', devanagari: 'केतु' },
};

export function formatGrahaName(
  body: CelestialBody,
  locale: Locale,
  style: TerminologyStyle,
): string {
  const t = GRAHA_TERMS[body];
  if (style === 'sanskrit') {
    return locale === 'ru' ? t.sanskritRu : t.sanskritEn;
  }
  return locale === 'ru' ? t.ru : t.en;
}

/**
 * Always returns the universal 2-letter Latin abbreviation (Su, Mo, Ma, Me, Ju, Ve, Sa, Ra, Ke)
 * used across JHora, Vedic-Horo.ru, Astro.Expert, and international Jyotish practice.
 */
export function formatGrahaShort(body: CelestialBody): string {
  return GRAHA_TERMS[body].code;
}

/**
 * Deduplicated scholarly reference subtitle for the Graha Inspector header:
 * e.g. RU localized Saturn -> "Шани · Śani · शनि", EN localized Saturn -> "Śani · शनि".
 */
export function formatGrahaReferenceSubtitle(
  body: CelestialBody,
  locale: Locale,
  style: TerminologyStyle,
): string {
  const t = GRAHA_TERMS[body];
  const parts: string[] = [];

  if (locale === 'ru') {
    const counterpart = style === 'localized' ? t.sanskritRu : t.ru;
    const primary = style === 'localized' ? t.ru : t.sanskritRu;
    if (counterpart !== primary) {
      parts.push(counterpart);
    }
    parts.push(t.iast, t.devanagari);
  } else {
    if (style === 'sanskrit') {
      if (t.en !== t.sanskritEn) {
        parts.push(t.en);
      }
      if (t.iast !== t.sanskritEn) {
        parts.push(t.iast);
      }
      parts.push(t.devanagari);
    } else {
      if (t.iast !== t.en) {
        parts.push(t.iast);
      }
      parts.push(t.devanagari);
    }
  }

  return parts.join(' · ');
}

export function formatRashiName(
  signIndex: RashiIndex,
  locale: Locale,
  style: TerminologyStyle,
): string {
  const r = RASHIS[signIndex]!;
  if (style === 'sanskrit') {
    return locale === 'ru' ? r.sanskritRu : r.sanskritEn;
  }
  return locale === 'ru' ? r.ru : r.en;
}

/**
 * Compact companion line for the Inspector sign row (counterpart + Devanagari):
 * e.g. RU localized Libra -> "Тула · तुला", EN localized Libra -> "Tulā · तुला".
 */
export function formatRashiReferenceSub(
  signIndex: RashiIndex,
  locale: Locale,
  style: TerminologyStyle,
): string {
  const r = RASHIS[signIndex]!;
  if (locale === 'ru') {
    const counterpart = style === 'localized' ? r.sanskritRu : r.ru;
    return `${counterpart} · ${r.devanagari}`;
  }
  const counterpart = style === 'localized' ? r.iast : r.en;
  return `${counterpart} · ${r.devanagari}`;
}

interface TermEntry {
  readonly ru: string;
  readonly en: string;
  readonly sanskritRu: string;
  readonly sanskritEn: string;
  readonly devanagari: string;
}

const DIGNITY_TERMS: Record<BaseDignity, TermEntry & { readonly arrow: string }> = {
  exalted: { ru: 'Экзальтация', en: 'Exalted', sanskritRu: 'Учча', sanskritEn: 'Uccha', devanagari: 'उच्च', arrow: ' ↑' },
  moolatrikona: { ru: 'Мулатрикона', en: 'Moolatrikona', sanskritRu: 'Мулатрикона', sanskritEn: 'Moolatrikona', devanagari: 'मूलत्रिकोण', arrow: '' },
  own: { ru: 'Свой знак', en: 'Own Sign', sanskritRu: 'Свакшетра', sanskritEn: 'Svakshetra', devanagari: 'स्वक्षेत्र', arrow: '' },
  debilitated: { ru: 'Падение', en: 'Debilitated', sanskritRu: 'Нича', sanskritEn: 'Neecha', devanagari: 'नीच', arrow: ' ↓' },
  neutral: { ru: 'Обычное', en: 'Neutral', sanskritRu: 'Сама', sanskritEn: 'Sama', devanagari: 'सम', arrow: '' },
};

export function formatDignity(
  dignity: BaseDignity,
  locale: Locale,
  style: TerminologyStyle = 'localized',
): string {
  const d = DIGNITY_TERMS[dignity];
  const base =
    style === 'sanskrit'
      ? locale === 'ru'
        ? d.sanskritRu
        : d.sanskritEn
      : locale === 'ru'
        ? d.ru
        : d.en;
  return `${base}${d.arrow}`;
}

export function formatDignityReferenceSub(
  dignity: BaseDignity,
  locale: Locale,
  style: TerminologyStyle,
): string {
  const d = DIGNITY_TERMS[dignity];
  const primary =
    style === 'sanskrit'
      ? locale === 'ru'
        ? d.sanskritRu
        : d.sanskritEn
      : locale === 'ru'
        ? d.ru
        : d.en;
  const counterpart =
    style === 'sanskrit'
      ? locale === 'ru'
        ? d.ru
        : d.en
      : locale === 'ru'
        ? d.sanskritRu
        : d.sanskritEn;
  return counterpart !== primary ? `${counterpart} · ${d.devanagari}` : d.devanagari;
}

export function formatDignityShortTag(
  dignity: BaseDignity,
  locale: Locale,
  style: TerminologyStyle,
): { text: string; tone: string } | null {
  if (dignity === 'exalted') {
    const text =
      style === 'sanskrit'
        ? locale === 'ru'
          ? 'учча ↑'
          : 'uccha ↑'
        : locale === 'ru'
          ? 'экз. ↑'
          : 'exalt ↑';
    return { text, tone: 'benefic' };
  }
  if (dignity === 'moolatrikona') {
    return { text: locale === 'ru' ? 'мулатр.' : 'moola', tone: 'benefic' };
  }
  if (dignity === 'own') {
    const text =
      style === 'sanskrit'
        ? locale === 'ru'
          ? 'свакш.'
          : 'svaksh.'
        : locale === 'ru'
          ? 'свой'
          : 'own';
    return { text, tone: 'benefic' };
  }
  if (dignity === 'debilitated') {
    const text =
      style === 'sanskrit'
        ? locale === 'ru'
          ? 'нича ↓'
          : 'neecha ↓'
        : locale === 'ru'
          ? 'пад. ↓'
          : 'debil ↓';
    return { text, tone: 'malefic' };
  }
  return null;
}

const PANCHADHA_TERMS: Record<PanchadhaRelation, TermEntry> = {
  great_friend: { ru: 'Большой друг', en: 'Great Friend', sanskritRu: 'Адхимитра', sanskritEn: 'Adhimitra', devanagari: 'अधिमित्र' },
  friend: { ru: 'Друг', en: 'Friend', sanskritRu: 'Митра', sanskritEn: 'Mitra', devanagari: 'मित्र' },
  neutral: { ru: 'Нейтрал', en: 'Neutral', sanskritRu: 'Сама', sanskritEn: 'Sama', devanagari: 'सम' },
  enemy: { ru: 'Враг', en: 'Enemy', sanskritRu: 'Шатру', sanskritEn: 'Shatru', devanagari: 'शत्रु' },
  great_enemy: { ru: 'Большой враг', en: 'Great Enemy', sanskritRu: 'Адхишатру', sanskritEn: 'Adhishatru', devanagari: 'अधिशत्रु' },
};

export function formatPanchadha(
  rel: PanchadhaRelation,
  locale: Locale,
  style: TerminologyStyle = 'localized',
): string {
  const p = PANCHADHA_TERMS[rel];
  if (style === 'sanskrit') {
    return locale === 'ru' ? p.sanskritRu : p.sanskritEn;
  }
  return locale === 'ru' ? p.ru : p.en;
}

export function formatPanchadhaReferenceSub(
  rel: PanchadhaRelation,
  locale: Locale,
  style: TerminologyStyle,
): string {
  const p = PANCHADHA_TERMS[rel];
  const counterpart =
    style === 'sanskrit'
      ? locale === 'ru'
        ? p.ru
        : p.en
      : locale === 'ru'
        ? p.sanskritRu
        : p.sanskritEn;
  return `${counterpart} · ${p.devanagari}`;
}

export function formatVaraName(
  vara: PanchangaResult['vara'],
  locale: Locale,
  style: TerminologyStyle,
): string {
  const sk = locale === 'ru' ? vara.sanskritRu : vara.sanskritEn;
  const loc = locale === 'ru' ? vara.ru : vara.en;
  return style === 'sanskrit' ? sk : loc;
}

export function formatVaraCounterpart(
  vara: PanchangaResult['vara'],
  locale: Locale,
  style: TerminologyStyle,
): string {
  const sk = locale === 'ru' ? vara.sanskritRu : vara.sanskritEn;
  const loc = locale === 'ru' ? vara.ru : vara.en;
  return style === 'sanskrit' ? loc : sk;
}

const AYANAMSHA_NAMES: Record<AyanamshaId, string> = {
  lahiri_standard: 'Standard Lahiri',
  lahiri_true_chitrapaksha: 'True Chitrapaksha',
  raman: 'B.V. Raman',
  krishnamurti: 'Krishnamurti (KP)',
  pushya_paksha: 'Pushya Paksha',
  fagan_bradley: 'Fagan / Bradley',
};

export function formatAyanamshaName(id: AyanamshaId): string {
  return AYANAMSHA_NAMES[id];
}

export const UI_TEXT = {
  ru: {
    appTitle: 'Jyotish Workbench',
    pageTitle: 'Jyotish Workbench — Ведическая астрология',
    subtitle: 'Ведическая астрология · Offline PWA',
    newChart: 'Новая карта',
    chartsDb: 'База карт',
    inputAndDb: 'Ввод / База',
    chartsTab: 'Карты',
    tableTab: 'Грахи',
    yogasTab: 'Йоги',
    dashaTab: 'Вимшоттари',
    panchangaTab: 'Панчанга',
    notesTab: 'Заметки',
    dashaLevels: '(5 ур.)',
    settingsTab: 'Настройки',
    railInput: 'Ввод',
    railDb: 'База',
    railNew: 'Новая',
    railAi: 'ИИ',
    railAnon: 'Анон.',
    railShare: 'Ссылка',
    railPrint: 'Печать',
    railPedia: 'Словарь',
    pediaTitle: 'Джйотишпедия',
    railSettings: 'Настр.',
    railLayout2x2: '2×2',
    railLayout1x4: '1×4',
    desktopLayoutLabel: 'Сетка карт',
    layoutStudioLabel: '2×2 Кокпит',
    layoutPanoramaLabel: '1×4 Панорама',
    switchToPanoramaHint: 'Переключить на панораму 1×4 (4 карты в ряд сверху + аналитика снизу)',
    switchToStudioHint: 'Переключить на 3-колоночный кокпит 2×2 (карты слева + колонки справа)',
    pinPanel: 'Закрепить панель рядом с картами',
    unpinPanel: 'Открепить панель (режим шторки)',
    layersBtn: 'Слои',
    northStyle: 'Северный',
    southStyle: 'Южный',
    termsLocalized: 'Привычные',
    termsSanskrit: 'Санскрит',
    termsLocalizedHint: 'Сатурн, Весы',
    termsSanskritHint: 'Шани, Тула',
    layersLabel: 'Слои:',
    layerDegrees: 'Градусы',
    layerStatuses: 'Статусы',
    layerUpagrahas: 'Gk/Md',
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
    lagnaShort: 'As',
    ayanamsha: 'Аянамша',
    nodesTrue: 'Истинные узлы',
    nodesMean: 'Средние узлы',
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
    inspectorEmpty: 'Нажмите на любую граху на карте или в таблице — откроется досье (достоинства, Панчадха-майтри, роль для Лагны, санскрит и классические пояснения).',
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
    myChartsTab: 'Мои карты',
    libraryTab: 'Библиотека',
    librarySearchPlaceholder: 'Имя, йога, Лагна, город...',
    onlyVerifiedFilter: 'Только AA/A',
    onlyVerifiedTooltip: 'Показать только карты с официальной биркой (AA) или прямыми данными натива/семьи (A)',
    addToMyCharts: 'Сохранить копию в «Мои карты»',
    inMyCharts: 'Уже в «Моих картах»',
    addedToMyChartsToast: 'Добавлено в «Мои карты»',
    libraryEmpty: 'По фильтру ничего не найдено',
    libraryFooterHint: 'Клик по карте открывает разбор без добавления в вашу базу. Нажмите на метку AA/DD для расшифровки шкалы.',
  },
  en: {
    appTitle: 'Jyotish Workbench',
    pageTitle: 'Jyotish Workbench — Vedic Astrology',
    subtitle: 'Vedic Astrology · Offline PWA',
    newChart: 'New Chart',
    chartsDb: 'Saved Charts',
    inputAndDb: 'Input / DB',
    chartsTab: 'Charts',
    tableTab: 'Grahas',
    yogasTab: 'Yogas',
    dashaTab: 'Vimshottari',
    panchangaTab: 'Panchanga',
    notesTab: 'Notes',
    dashaLevels: '(5 lvl)',
    settingsTab: 'Settings',
    railInput: 'Input',
    railDb: 'Charts',
    railNew: 'New',
    railAi: 'AI',
    railAnon: 'Anon',
    railShare: 'Link',
    railPrint: 'Print',
    railPedia: 'Glossary',
    pediaTitle: 'Jyotishpedia',
    railSettings: 'Prefs',
    railLayout2x2: '2×2',
    railLayout1x4: '1×4',
    desktopLayoutLabel: 'Chart Grid',
    layoutStudioLabel: '2×2 Cockpit',
    layoutPanoramaLabel: '1×4 Panorama',
    switchToPanoramaHint: 'Switch to 1×4 Panorama (4 charts across top + analytics dock below)',
    switchToStudioHint: 'Switch to 2×2 Studio Cockpit (charts on left + analytics columns on right)',
    pinPanel: 'Pin panel beside charts',
    unpinPanel: 'Unpin panel (overlay drawer)',
    layersBtn: 'Layers',
    northStyle: 'North',
    southStyle: 'South',
    termsLocalized: 'Common',
    termsSanskrit: 'Sanskrit',
    termsLocalizedHint: 'Saturn, Libra',
    termsSanskritHint: 'Shani, Tula',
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
    nodesTrue: 'True Nodes',
    nodesMean: 'Mean Nodes',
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
    inspectorEmpty: 'Click any graha on the chart or in the table to inspect dignity, Panchadha Maitri, functional role for this Lagna, Sanskrit originals, and classical explanations.',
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
    myChartsTab: 'My Charts',
    libraryTab: 'Library',
    librarySearchPlaceholder: 'Name, yoga, Lagna, city...',
    onlyVerifiedFilter: 'AA/A only',
    onlyVerifiedTooltip: 'Show only charts sourced from birth certificates (AA) or direct native/family records (A)',
    addToMyCharts: 'Save a copy to My Charts',
    inMyCharts: 'Already in My Charts',
    addedToMyChartsToast: 'Added to My Charts',
    libraryEmpty: 'No matching charts found',
    libraryFooterHint: 'Click any chart to inspect without cluttering your saved list. Tap any AA/DD badge for the full reliability scale.',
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
