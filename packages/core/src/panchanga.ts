import type {
  CalculationConfig,
  EphemerisProvider,
  GeoCoordinates,
  GulikaRule,
  MandiRule,
} from '@jyotish/ephemeris-interface';
import {
  getDegreeInSign,
  getNakshatraPosition,
  getRashiIndex,
  normalizeLongitude,
  type NakshatraInfo,
  type RashiIndex,
  type SevenGraha,
} from './zodiac.ts';

const TITHI_NAMES_15: readonly [string, string][] = [
  ['Pratipada', 'Пратипада'],
  ['Dwitiya', 'Двития'],
  ['Tritiya', 'Трития'],
  ['Chaturthi', 'Чатуртхи'],
  ['Panchami', 'Панчами'],
  ['Shashthi', 'Шаштхи'],
  ['Saptami', 'Саптами'],
  ['Ashtami', 'Аштами'],
  ['Navami', 'Навами'],
  ['Dashami', 'Дашами'],
  ['Ekadashi', 'Экадаши'],
  ['Dwadashi', 'Двадаши'],
  ['Trayodashi', 'Трайодаши'],
  ['Chaturdashi', 'Чатурдаши'],
  ['Purnima / Amavasya', 'Пурнима / Амавасья'],
];

const YOGA_NAMES: readonly [string, string][] = [
  ['Vishkambha', 'Вишкамбха'],
  ['Priti', 'Прити'],
  ['Ayushman', 'Аюшман'],
  ['Saubhagya', 'Саубхагья'],
  ['Shobhana', 'Шобхана'],
  ['Atiganda', 'Атиганда'],
  ['Sukarma', 'Сукарма'],
  ['Dhriti', 'Дхрити'],
  ['Shula', 'Шула'],
  ['Ganda', 'Ганда'],
  ['Vriddhi', 'Вриддхи'],
  ['Dhruva', 'Дхрува'],
  ['Vyaghata', 'Вьягхата'],
  ['Harshana', 'Харшана'],
  ['Vajra', 'Ваджра'],
  ['Siddhi', 'Сиддхи'],
  ['Vyatipata', 'Вьятипата'],
  ['Variyan', 'Вариян'],
  ['Parigha', 'Паригха'],
  ['Shiva', 'Шива'],
  ['Siddha', 'Сиддха'],
  ['Sadhya', 'Садхья'],
  ['Shubha', 'Шубха'],
  ['Shukla', 'Шукла'],
  ['Brahma', 'Брахма'],
  ['Indra', 'Индра'],
  ['Vaidhriti', 'Вайдхрити'],
];

const MOVABLE_KARANAS: readonly [string, string][] = [
  ['Bava', 'Бава'],
  ['Balava', 'Балава'],
  ['Kaulava', 'Каулава'],
  ['Taitila', 'Тайтила'],
  ['Gara', 'Гара'],
  ['Vanija', 'Ваниджа'],
  ['Vishti (Bhadra)', 'Вишти (Бхадра)'],
];

const VARA_NAMES: readonly {
  en: string;
  ru: string;
  sanskrit: string;
  sanskritRu: string;
  sanskritEn: string;
  iast: string;
  devanagari: string;
  lord: SevenGraha;
}[] = [
  {
    en: 'Sunday',
    ru: 'Воскресенье',
    sanskrit: 'Равивара',
    sanskritRu: 'Равивара',
    sanskritEn: 'Ravivara',
    iast: 'Ravivāra',
    devanagari: 'रविवार',
    lord: 'Sun',
  },
  {
    en: 'Monday',
    ru: 'Понедельник',
    sanskrit: 'Сомавара',
    sanskritRu: 'Сомавара',
    sanskritEn: 'Somavara',
    iast: 'Somavāra',
    devanagari: 'सोमवार',
    lord: 'Moon',
  },
  {
    en: 'Tuesday',
    ru: 'Вторник',
    sanskrit: 'Мангалавара',
    sanskritRu: 'Мангалавара',
    sanskritEn: 'Mangalavara',
    iast: 'Maṅgalavāra',
    devanagari: 'मङ्गलवार',
    lord: 'Mars',
  },
  {
    en: 'Wednesday',
    ru: 'Среда',
    sanskrit: 'Будхавара',
    sanskritRu: 'Будхавара',
    sanskritEn: 'Budhavara',
    iast: 'Budhavāra',
    devanagari: 'बुधवार',
    lord: 'Mercury',
  },
  {
    en: 'Thursday',
    ru: 'Четверг',
    sanskrit: 'Гурувара',
    sanskritRu: 'Гурувара',
    sanskritEn: 'Guruvara',
    iast: 'Guruvāra',
    devanagari: 'गुरुवार',
    lord: 'Jupiter',
  },
  {
    en: 'Friday',
    ru: 'Пятница',
    sanskrit: 'Шукравара',
    sanskritRu: 'Шукравара',
    sanskritEn: 'Shukravara',
    iast: 'Śukravāra',
    devanagari: 'शुक्रवार',
    lord: 'Venus',
  },
  {
    en: 'Saturday',
    ru: 'Суббота',
    sanskrit: 'Шанивара',
    sanskritRu: 'Шанивара',
    sanskritEn: 'Shanivara',
    iast: 'Śanivāra',
    devanagari: 'शनिवार',
    lord: 'Saturn',
  },
];

// BPHS Ch. 3 Mandi rising ghatis (out of 30 ghatis = day/night span) by Vara (0=Sun..6=Sat)
const BPHS_MANDI_DAY_GHATIS = [26, 22, 18, 14, 10, 6, 2] as const;
const BPHS_MANDI_NIGHT_GHATIS = [10, 6, 2, 26, 22, 18, 14] as const;

export interface UpagrahaPosition {
  readonly jdUt: number;
  readonly longitude: number;
  readonly signIndex: RashiIndex;
  readonly degreeInSign: number;
}

export interface PanchangaResult {
  readonly tithi: {
    readonly number: number;
    readonly paksha: 'shukla' | 'krishna';
    readonly en: string;
    readonly ru: string;
    readonly remainingFraction: number;
  };
  readonly vara: {
    readonly weekday: number;
    readonly en: string;
    readonly ru: string;
    readonly sanskrit: string;
    readonly sanskritRu: string;
    readonly sanskritEn: string;
    readonly iast: string;
    readonly devanagari: string;
    readonly lord: SevenGraha;
    readonly isBeforeSunrise: boolean;
  };
  readonly nakshatra: {
    readonly info: NakshatraInfo;
    readonly pada: 1 | 2 | 3 | 4;
    readonly remainingFraction: number;
  };
  readonly yoga: {
    readonly number: number;
    readonly en: string;
    readonly ru: string;
    readonly remainingFraction: number;
  };
  readonly karana: {
    readonly number: number;
    readonly en: string;
    readonly ru: string;
    readonly isFixed: boolean;
  };
  readonly isDayBirth: boolean;
  readonly gulika: UpagrahaPosition | null;
  readonly mandi: UpagrahaPosition | null;
}

export interface AstrologicalSunInterval {
  readonly isDayBirth: boolean;
  readonly intervalStartJd: number | null;
  readonly intervalEndJd: number | null;
}

function getKarana(halfTithiIndex: number): { en: string; ru: string; isFixed: boolean } {
  if (halfTithiIndex === 0) return { en: 'Kimstughna', ru: 'Кимстугхна', isFixed: true };
  if (halfTithiIndex === 57) return { en: 'Shakuni', ru: 'Шакуни', isFixed: true };
  if (halfTithiIndex === 58) return { en: 'Chatushpada', ru: 'Чатушпада', isFixed: true };
  if (halfTithiIndex === 59) return { en: 'Naga', ru: 'Нага', isFixed: true };
  const [en, ru] = MOVABLE_KARANAS[(halfTithiIndex - 1) % 7]!;
  return { en, ru, isFixed: false };
}

function resolvePartFraction(
  saturnPart: number,
  rule: GulikaRule | Exclude<MandiRule, 'bphs_ghati'>,
): number {
  if (rule === 'start_of_part') return (saturnPart - 1) / 8;
  if (rule === 'middle_of_part') return (saturnPart - 0.5) / 8;
  return saturnPart / 8; // parashara_end
}

export function calculatePanchanga(
  provider: EphemerisProvider,
  sunLon: number,
  moonLon: number,
  observer: GeoCoordinates,
  config: CalculationConfig,
  sunInterval: AstrologicalSunInterval,
  varaWeekday: number,
  isBeforeSunrise: boolean,
): PanchangaResult {
  const diff = normalizeLongitude(moonLon - sunLon);
  const tithiIdx = Math.min(29, Math.floor(diff / 12));
  const paksha: 'shukla' | 'krishna' = tithiIdx < 15 ? 'shukla' : 'krishna';
  const tithiInPaksha = tithiIdx % 15;
  let tithiEn: string;
  let tithiRu: string;
  if (tithiIdx === 14) {
    tithiEn = 'Purnima';
    tithiRu = 'Пурнима';
  } else if (tithiIdx === 29) {
    tithiEn = 'Amavasya';
    tithiRu = 'Амавасья';
  } else {
    const [e, r] = TITHI_NAMES_15[tithiInPaksha]!;
    tithiEn = `${paksha === 'shukla' ? 'Shukla' : 'Krishna'} ${e}`;
    tithiRu = `${paksha === 'shukla' ? 'Шукла' : 'Кришна'} ${r}`;
  }
  const tithiRemaining = 1 - (diff - tithiIdx * 12) / 12;

  const moonNak = getNakshatraPosition(moonLon);

  const sum = normalizeLongitude(sunLon + moonLon);
  const yogaSpan = 360 / 27;
  const yogaIdx = Math.min(26, Math.floor(sum / yogaSpan));
  const [yogaEn, yogaRu] = YOGA_NAMES[yogaIdx]!;
  const yogaRemaining = 1 - (sum - yogaIdx * yogaSpan) / yogaSpan;

  const halfTithiIdx = Math.min(59, Math.floor(diff / 6));
  const karanaInfo = getKarana(halfTithiIdx);

  const varaMeta = VARA_NAMES[varaWeekday]!;
  const { isDayBirth, intervalStartJd, intervalEndJd } = sunInterval;

  let gulika: UpagrahaPosition | null = null;
  let mandi: UpagrahaPosition | null = null;

  if (intervalStartJd !== null && intervalEndJd !== null && intervalEndJd > intervalStartJd) {
    const duration = intervalEndJd - intervalStartJd;
    const saturnPart = isDayBirth ? 7 - varaWeekday : (3 - varaWeekday + 7) % 7 || 7;

    const gulikaFrac = resolvePartFraction(saturnPart, config.gulikaRule);
    const mandiFrac =
      config.mandiRule === 'bphs_ghati'
        ? (isDayBirth
            ? BPHS_MANDI_DAY_GHATIS[varaWeekday]!
            : BPHS_MANDI_NIGHT_GHATIS[varaWeekday]!) / 30
        : resolvePartFraction(saturnPart, config.mandiRule);

    const gulikaJd = intervalStartJd + duration * gulikaFrac;
    const mandiJd = intervalStartJd + duration * mandiFrac;

    const gulikaLon = provider.calcHouses(gulikaJd, observer, config).ascendant;
    const mandiLon = provider.calcHouses(mandiJd, observer, config).ascendant;

    gulika = {
      jdUt: gulikaJd,
      longitude: gulikaLon,
      signIndex: getRashiIndex(gulikaLon),
      degreeInSign: getDegreeInSign(gulikaLon),
    };
    mandi = {
      jdUt: mandiJd,
      longitude: mandiLon,
      signIndex: getRashiIndex(mandiLon),
      degreeInSign: getDegreeInSign(mandiLon),
    };
  }

  return {
    tithi: {
      number: tithiIdx + 1,
      paksha,
      en: tithiEn,
      ru: tithiRu,
      remainingFraction: tithiRemaining,
    },
    vara: {
      weekday: varaWeekday,
      en: varaMeta.en,
      ru: varaMeta.ru,
      sanskrit: varaMeta.sanskrit,
      sanskritRu: varaMeta.sanskritRu,
      sanskritEn: varaMeta.sanskritEn,
      iast: varaMeta.iast,
      devanagari: varaMeta.devanagari,
      lord: varaMeta.lord,
      isBeforeSunrise,
    },
    nakshatra: {
      info: moonNak.nakshatra,
      pada: moonNak.pada,
      remainingFraction: 1 - moonNak.progressInNakshatra,
    },
    yoga: {
      number: yogaIdx + 1,
      en: yogaEn,
      ru: yogaRu,
      remainingFraction: yogaRemaining,
    },
    karana: {
      number: halfTithiIdx + 1,
      ...karanaInfo,
    },
    isDayBirth,
    gulika,
    mandi,
  };
}
