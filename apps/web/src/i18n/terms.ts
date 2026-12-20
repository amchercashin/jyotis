import type {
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

export function formatOrdinalEn(n: number): string {
  const mod100 = Math.abs(n) % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (Math.abs(n) % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

export function formatRetroTableBadge(style: RetrogradeStyle): string {
  if (style === 'rx') return '℞';
  if (style === 'index_r') return 'R';
  return '(R)';
}

export function formatRetroInspectorBadge(locale: Locale, style: RetrogradeStyle): string {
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

const GRAHA_TERMS: Record<CelestialBody, GrahaTerms> = {
  Sun: {
    code: 'Su',
    ru: 'Солнце',
    en: 'Sun',
    sanskritRu: 'Сурья',
    sanskritEn: 'Surya',
    iast: 'Sūrya',
    devanagari: 'सूर्य',
  },
  Moon: {
    code: 'Mo',
    ru: 'Луна',
    en: 'Moon',
    sanskritRu: 'Чандра',
    sanskritEn: 'Chandra',
    iast: 'Candra',
    devanagari: 'चन्द्र',
  },
  Mars: {
    code: 'Ma',
    ru: 'Марс',
    en: 'Mars',
    sanskritRu: 'Мангала',
    sanskritEn: 'Mangala',
    iast: 'Maṅgala',
    devanagari: 'मङ्गल',
  },
  Mercury: {
    code: 'Me',
    ru: 'Меркурий',
    en: 'Mercury',
    sanskritRu: 'Будха',
    sanskritEn: 'Budha',
    iast: 'Budha',
    devanagari: 'बुध',
  },
  Jupiter: {
    code: 'Ju',
    ru: 'Юпитер',
    en: 'Jupiter',
    sanskritRu: 'Гуру',
    sanskritEn: 'Guru',
    iast: 'Guru',
    devanagari: 'गुरु',
  },
  Venus: {
    code: 'Ve',
    ru: 'Венера',
    en: 'Venus',
    sanskritRu: 'Шукра',
    sanskritEn: 'Shukra',
    iast: 'Śukra',
    devanagari: 'शुक्र',
  },
  Saturn: {
    code: 'Sa',
    ru: 'Сатурн',
    en: 'Saturn',
    sanskritRu: 'Шани',
    sanskritEn: 'Shani',
    iast: 'Śani',
    devanagari: 'शनि',
  },
  Rahu: {
    code: 'Ra',
    ru: 'Раху',
    en: 'Rahu',
    sanskritRu: 'Раху',
    sanskritEn: 'Rahu',
    iast: 'Rāhu',
    devanagari: 'राहु',
  },
  Ketu: {
    code: 'Ke',
    ru: 'Кету',
    en: 'Ketu',
    sanskritRu: 'Кету',
    sanskritEn: 'Ketu',
    iast: 'Ketu',
    devanagari: 'केतु',
  },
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
  exalted: {
    ru: 'Экзальтация',
    en: 'Exalted',
    sanskritRu: 'Учча',
    sanskritEn: 'Uccha',
    devanagari: 'उच्च',
    arrow: ' ↑',
  },
  moolatrikona: {
    ru: 'Мулатрикона',
    en: 'Moolatrikona',
    sanskritRu: 'Мулатрикона',
    sanskritEn: 'Moolatrikona',
    devanagari: 'मूलत्रिकोण',
    arrow: '',
  },
  own: {
    ru: 'Свой знак',
    en: 'Own Sign',
    sanskritRu: 'Свакшетра',
    sanskritEn: 'Svakshetra',
    devanagari: 'स्वक्षेत्र',
    arrow: '',
  },
  debilitated: {
    ru: 'Падение',
    en: 'Debilitated',
    sanskritRu: 'Нича',
    sanskritEn: 'Neecha',
    devanagari: 'नीच',
    arrow: ' ↓',
  },
  neutral: {
    ru: 'Обычное',
    en: 'Neutral',
    sanskritRu: 'Сама',
    sanskritEn: 'Sama',
    devanagari: 'सम',
    arrow: '',
  },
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
  great_friend: {
    ru: 'Большой друг',
    en: 'Great Friend',
    sanskritRu: 'Адхимитра',
    sanskritEn: 'Adhimitra',
    devanagari: 'अधिमित्र',
  },
  friend: {
    ru: 'Друг',
    en: 'Friend',
    sanskritRu: 'Митра',
    sanskritEn: 'Mitra',
    devanagari: 'मित्र',
  },
  neutral: {
    ru: 'Нейтрал',
    en: 'Neutral',
    sanskritRu: 'Сама',
    sanskritEn: 'Sama',
    devanagari: 'सम',
  },
  enemy: { ru: 'Враг', en: 'Enemy', sanskritRu: 'Шатру', sanskritEn: 'Shatru', devanagari: 'शत्रु' },
  great_enemy: {
    ru: 'Большой враг',
    en: 'Great Enemy',
    sanskritRu: 'Адхишатру',
    sanskritEn: 'Adhishatru',
    devanagari: 'अधिशत्रु',
  },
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

export { formatAyanamshaName } from '@jyotish/core';

export const UI_TEXT = {
  ru: {
    appTitle: 'Jyotish Workbench',
    pageTitle: 'Jyotish Workbench — Ведическая астрология',
    subtitle: 'Ведическая астрология · Offline PWA',
    newChart: 'Новая карта',
    chartsDb: 'База карт',
    inputAndDb: 'Ввод / База',
    chartsTab: 'Карты',
    tableTab: 'Таблицы',
    yogasTab: 'Йоги',
    dashaTab: 'Даши',
    panchangaTab: 'Панчанга',
    notesTab: 'Заметки',
    railInput: 'Ввод',
    railDb: 'База',
    railAi: 'ИИ',
    railAnon: 'Скрыть',
    railShare: 'Ссылка',
    railPrint: 'Печать',
    railPedia: 'Знания',
    pediaTitle: 'Джйотишпедия — словарь и трактаты',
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
    northStyle: 'Северный',
    southStyle: 'Южный',
    termsLocalized: 'Привычные',
    termsSanskrit: 'Санскрит',
    termsLocalizedHint: 'Сатурн, Весы',
    termsSanskritHint: 'Шани, Тула',
    layerDegrees: 'Градусы',
    layerStatuses: 'Статусы',
    layerMoonHouses: 'От Луны ☾',
    coreChartsGroup: 'Основные опоры (Ядро)',
    vargaChartsGroup: 'Уточняющие варги (Шодашаварги)',
    chandraChartLabel: 'Луна · Чандра-лагна',
    chandraDomain: 'Дома от знака Луны (ум, психика, транзиты)',
    suryaChartLabel: 'Солнце · Сурья-лагна',
    suryaDomain: 'Дома от знака Солнца (воля, статус)',
    chandraRef: 'Чандра',
    suryaRef: 'Сурья',
    anonymize: 'Скрыть имя и место',
    showIdentity: 'Показать имя и место',
    privacyTip:
      'Имя, место и заметки скрыты. Дата и время видны. В ссылке и .jhd координаты округлены до 0,1°, поэтому пограничные положения могут измениться.',
    askAi: 'Подготовить вопрос для ИИ',
    shareLink: 'Ссылка',
    printA4: 'Печать / PDF',
    importJhd: 'Импорт .jhd',
    exportJhd: 'Экспорт .jhd',
    exportJson: 'Экспорт JSON',
    importJson: 'Импорт JSON',
    saveChart: 'Сохранить карту',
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
    preSunriseNote:
      'Рождение до восхода: астрологический день (Вара) относится к предыдущим суткам.',
    moshierWarning:
      'Эфемериды Moshier (даты вне 1800–2100 гг., точность ~1″; вне ядра Swiss Ephemeris).',
    degenerateChalitWarning:
      'Высокая широта: дома Шрипати вырождены (< 5°). Для анализа используйте знаковую карту Раши (D-1).',
    inspectorEmpty:
      'Нажмите на любую граху на карте или в таблице — подсветится её дом и аспекты (дришти), а здесь откроется досье.',
    copiedAiToast: 'Паспорт карты скопирован — вставьте (Cmd+V / Ctrl+V) в чат ИИ.',
    copiedLinkToast: 'Ссылка на карту скопирована в буфер обмена.',
    clipboardErrorToast: 'Буфер обмена недоступен — скопируйте текст вручную.',
    native: 'Натив',
    nativeAnon: 'Натив (обезличено)',
    unnamed: 'Без имени',
    autoBtn: 'Авто',
    lmtBtn: 'LMT',
    beats: 'побеждает',
    padaShort: 'п.',
    degPerDay: '°/д',
    badgeYogakaraka: 'Йогакарака',
    badgeBadhakesha: 'Бадхакеша',
    badgeMaraka: 'Марака',
    badgeVargottama: 'Варготтама ▫',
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
    myChartsTab: 'Мои карты',
    libraryTab: 'Известные карты',
    librarySearchPlaceholder: 'Имя, йога, Лагна, город...',
    onlyVerifiedFilter: 'Только AA/A',
    onlyVerifiedTooltip:
      'Показать только карты с официальной биркой (AA) или прямыми данными натива/семьи (A)',
    addToMyCharts: 'Сохранить копию в «Мои карты»',
    inMyCharts: 'Уже в «Моих картах»',
    addedToMyChartsToast: 'Добавлено в «Мои карты»',
    libraryEmpty: 'По фильтру ничего не найдено',
    libraryFooterHint:
      'Клик по карте открывает разбор без добавления в вашу базу. Нажмите на метку AA/DD для расшифровки шкалы.',
  },
  en: {
    appTitle: 'Jyotish Workbench',
    pageTitle: 'Jyotish Workbench — Vedic Astrology',
    subtitle: 'Vedic Astrology · Offline PWA',
    newChart: 'New Chart',
    chartsDb: 'Saved Charts',
    inputAndDb: 'Input / DB',
    chartsTab: 'Charts',
    tableTab: 'Tables',
    yogasTab: 'Yogas',
    dashaTab: 'Dashas',
    panchangaTab: 'Panchanga',
    notesTab: 'Notes',
    railInput: 'Input',
    railDb: 'Database',
    railAi: 'AI',
    railAnon: 'Hide',
    railShare: 'Link',
    railPrint: 'Print',
    railPedia: 'Library',
    pediaTitle: 'Jyotishpedia — glossary and treatises',
    railSettings: 'Prefs',
    railLayout2x2: '2×2',
    railLayout1x4: '1×4',
    desktopLayoutLabel: 'Chart Grid',
    layoutStudioLabel: '2×2 Cockpit',
    layoutPanoramaLabel: '1×4 Panorama',
    switchToPanoramaHint: 'Switch to 1×4 Panorama (4 charts across top + analytics dock below)',
    switchToStudioHint:
      'Switch to 2×2 Studio Cockpit (charts on left + analytics columns on right)',
    pinPanel: 'Pin panel beside charts',
    unpinPanel: 'Unpin panel (overlay drawer)',
    northStyle: 'North',
    southStyle: 'South',
    termsLocalized: 'Common',
    termsSanskrit: 'Sanskrit',
    termsLocalizedHint: 'Saturn, Libra',
    termsSanskritHint: 'Shani, Tula',
    layerDegrees: 'Degrees',
    layerStatuses: 'Statuses',
    layerMoonHouses: 'From Moon ☾',
    coreChartsGroup: 'Core Pillars',
    vargaChartsGroup: 'Divisional Charts (Shodashavargas)',
    chandraChartLabel: 'Moon · Chandra Lagna',
    chandraDomain: 'Houses from Moon sign (mind, transits)',
    suryaChartLabel: 'Sun · Surya Lagna',
    suryaDomain: 'Houses from Sun sign (vitality, status)',
    chandraRef: 'Chandra',
    suryaRef: 'Surya',
    anonymize: 'Hide name and place',
    showIdentity: 'Show name and place',
    privacyTip:
      'Name, place and notes are hidden. Date and time stay visible. Links and .jhd files round coordinates to 0.1°, which can change borderline positions.',
    askAi: 'Prepare a question for AI',
    shareLink: 'Share Link',
    printA4: 'Print / PDF',
    importJhd: 'Import .jhd',
    exportJhd: 'Export .jhd',
    exportJson: 'Export JSON',
    importJson: 'Import JSON',
    saveChart: 'Save Chart',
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
    degenerateChalitWarning:
      'High latitude: degenerate Sripati houses (< 5°). Prefer Whole Sign Rashi (D-1).',
    inspectorEmpty:
      'Click any graha on the chart or in the table to highlight its house and aspects (drishti) and open its dossier here.',
    copiedAiToast: 'Chart passport copied — paste (Cmd+V / Ctrl+V) into your AI chat.',
    copiedLinkToast: 'Shareable chart link copied to clipboard.',
    clipboardErrorToast: 'Clipboard unavailable — copy the text manually.',
    native: 'Native',
    nativeAnon: 'Native (Anonymized)',
    unnamed: 'Untitled',
    autoBtn: 'Auto',
    lmtBtn: 'LMT',
    beats: 'defeats',
    padaShort: 'p.',
    degPerDay: '°/d',
    badgeYogakaraka: 'Yogakaraka',
    badgeBadhakesha: 'Badhakesha',
    badgeMaraka: 'Maraka',
    badgeVargottama: 'Vargottama ▫',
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
    myChartsTab: 'My Charts',
    libraryTab: 'Famous Charts',
    librarySearchPlaceholder: 'Name, yoga, Lagna, city...',
    onlyVerifiedFilter: 'AA/A only',
    onlyVerifiedTooltip:
      'Show only charts sourced from birth certificates (AA) or direct native/family records (A)',
    addToMyCharts: 'Save a copy to My Charts',
    inMyCharts: 'Already in My Charts',
    addedToMyChartsToast: 'Added to My Charts',
    libraryEmpty: 'No matching charts found',
    libraryFooterHint:
      'Click any chart to inspect without cluttering your saved list. Tap any AA/DD badge for the full reliability scale.',
  },
} as const;

export const TERM_EXPLANATIONS = {
  ru: {
    moonOverlay:
      'Слой «От Луны ☾» поверх D-1: в углу каждого дома показан его номер от знака Луны (Чандра-лагны), а сам знак Луны мягко подсвечен. Позволяет считывать Лунную карту и транзиты прямо поверх D-1.',
  },
  en: {
    moonOverlay:
      'From Moon (☾) overlay on D-1: displays each house number counted from the Moon sign (Chandra Lagna) in the corner of every house, subtly highlighting the Moon sign itself.',
  },
} as const;
