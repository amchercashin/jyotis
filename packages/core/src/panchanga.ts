import type {
  CalculationConfig,
  EphemerisProvider,
  GeoCoordinates,
  SunRiseSet,
} from '@jyotish/ephemeris-interface';
import {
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

const VARA_NAMES: readonly { en: string; ru: string; sanskrit: string; lord: SevenGraha }[] = [
  { en: 'Sunday', ru: 'Воскресенье', sanskrit: 'Равивара', lord: 'Sun' },
  { en: 'Monday', ru: 'Понедельник', sanskrit: 'Сомавара', lord: 'Moon' },
  { en: 'Tuesday', ru: 'Вторник', sanskrit: 'Мангалавара', lord: 'Mars' },
  { en: 'Wednesday', ru: 'Среда', sanskrit: 'Будхавара', lord: 'Mercury' },
  { en: 'Thursday', ru: 'Четверг', sanskrit: 'Гурувара', lord: 'Jupiter' },
  { en: 'Friday', ru: 'Пятница', sanskrit: 'Шукравара', lord: 'Venus' },
  { en: 'Saturday', ru: 'Суббота', sanskrit: 'Шанивара', lord: 'Saturn' },
];

export interface PanchangaResult {
  readonly tithi: {
    readonly number: number; // 1..30
    readonly paksha: 'shukla' | 'krishna';
    readonly en: string;
    readonly ru: string;
    readonly remainingFraction: number;
  };
  readonly vara: {
    readonly weekday: number; // 0..6 (from sunrise)
    readonly en: string;
    readonly ru: string;
    readonly sanskrit: string;
    readonly lord: SevenGraha;
    readonly isBeforeSunrise: boolean;
  };
  readonly nakshatra: {
    readonly info: NakshatraInfo;
    readonly pada: 1 | 2 | 3 | 4;
    readonly remainingFraction: number;
  };
  readonly yoga: {
    readonly number: number; // 1..27
    readonly en: string;
    readonly ru: string;
    readonly remainingFraction: number;
  };
  readonly karana: {
    readonly number: number; // 1..60 half-tithi index
    readonly en: string;
    readonly ru: string;
    readonly isFixed: boolean;
  };
  readonly isDayBirth: boolean;
  readonly gulika: {
    readonly jdUt: number;
    readonly longitude: number;
    readonly signIndex: RashiIndex;
  } | null;
  readonly mandi: {
    readonly jdUt: number;
    readonly longitude: number;
    readonly signIndex: RashiIndex;
  } | null;
}

function getKarana(halfTithiIndex: number): { en: string; ru: string; isFixed: boolean } {
  if (halfTithiIndex === 0) return { en: 'Kimstughna', ru: 'Кимстугхна', isFixed: true };
  if (halfTithiIndex === 57) return { en: 'Shakuni', ru: 'Шакуни', isFixed: true };
  if (halfTithiIndex === 58) return { en: 'Chatushpada', ru: 'Чатушпада', isFixed: true };
  if (halfTithiIndex === 59) return { en: 'Naga', ru: 'Нага', isFixed: true };
  const [en, ru] = MOVABLE_KARANAS[(halfTithiIndex - 1) % 7]!;
  return { en, ru, isFixed: false };
}

export function calculatePanchanga(
  provider: EphemerisProvider,
  jdUt: number,
  sunLon: number,
  moonLon: number,
  observer: GeoCoordinates,
  config: CalculationConfig,
  sunRiseSet: SunRiseSet,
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

  // Determine day/night interval for Gulika & Mandi (BPHS Ch. 3)
  let isDayBirth = true;
  let intervalStart: number | null = null;
  let intervalEnd: number | null = null;

  if (sunRiseSet.sunriseJdUt !== null && sunRiseSet.sunsetJdUt !== null) {
    if (jdUt >= sunRiseSet.sunriseJdUt && jdUt < sunRiseSet.sunsetJdUt) {
      isDayBirth = true;
      intervalStart = sunRiseSet.sunriseJdUt;
      intervalEnd = sunRiseSet.sunsetJdUt;
    } else if (jdUt >= sunRiseSet.sunsetJdUt) {
      isDayBirth = false;
      intervalStart = sunRiseSet.sunsetJdUt;
      const nextDayRise = provider.calcSunRiseSet(
        sunRiseSet.sunsetJdUt,
        observer,
        config,
      ).sunriseJdUt;
      intervalEnd = nextDayRise ?? sunRiseSet.sunriseJdUt + 1.0;
    } else {
      // Pre-sunrise birth: belongs to previous astrological night (prevSunset -> todaySunrise)
      isDayBirth = false;
      const prevDay = provider.calcSunRiseSet(
        sunRiseSet.sunriseJdUt - 1.25,
        observer,
        config,
      );
      intervalStart = prevDay.sunsetJdUt ?? sunRiseSet.sunsetJdUt - 1.0;
      intervalEnd = sunRiseSet.sunriseJdUt;
    }
  }

  let gulika: PanchangaResult['gulika'] = null;
  let mandi: PanchangaResult['mandi'] = null;

  if (intervalStart !== null && intervalEnd !== null && intervalEnd > intervalStart) {
    // 1-based Saturn part (1..7 out of 8 equal parts)
    const saturnPart = isDayBirth
      ? 7 - varaWeekday
      : ((3 - varaWeekday + 7) % 7) || 7;
    const duration = intervalEnd - intervalStart;

    const gulikaFrac =
      config.gulikaMandiRule === 'start_of_part'
        ? (saturnPart - 1) / 8
        : config.gulikaMandiRule === 'middle_of_part'
          ? (saturnPart - 0.5) / 8
          : saturnPart / 8;

    // Mandi starts at the beginning of Saturn's segment (classical JHora/BPHS distinction)
    const mandiFrac = (saturnPart - 1) / 8;

    const gulikaJd = intervalStart + duration * gulikaFrac;
    const mandiJd = intervalStart + duration * mandiFrac;

    const gulikaLon = provider.calcHouses(gulikaJd, observer, config).ascendant;
    const mandiLon = provider.calcHouses(mandiJd, observer, config).ascendant;

    gulika = {
      jdUt: gulikaJd,
      longitude: gulikaLon,
      signIndex: getRashiIndex(gulikaLon),
    };
    mandi = {
      jdUt: mandiJd,
      longitude: mandiLon,
      signIndex: getRashiIndex(mandiLon),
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
