import {
  ALL_GRAHAS,
  PRESET_CLASSIC_RU,
  type CalculationConfig,
  type CelestialBody,
  type EphemerisProvider,
  type EphemerisSource,
  type GeoCoordinates,
  type HousesResult,
  type SunRiseSet,
  type UtDateTime,
} from '@jyotish/ephemeris-interface';
import {
  computeFunctionalNature,
  computePanchadhaMaitri,
  detectGrahaYuddha,
  getBaseDignity,
  getDegreeInSign,
  getNakshatraPosition,
  getRashiIndex,
  isCombust,
  isGandanta,
  RASHIS,
  SEVEN_GRAHAS,
  type BaseDignity,
  type FunctionalNature,
  type GrahaYuddha,
  type NakshatraInfo,
  type PanchadhaRelation,
  type RashiIndex,
  type SevenGraha,
} from './zodiac.ts';
import { buildAllShodashavargas, calcVargaSign, type VargaChart, type VargaId } from './vargas.ts';
import {
  calculatePanchanga,
  type AstrologicalSunInterval,
  type PanchangaResult,
} from './panchanga.ts';
import { calculateBhavaChalit, type BhavaChalitResult } from './chalit.ts';
import { calculateVimshottariMahadashas, type VimshottariSummary } from './dasha.ts';
import { calculateChartSensitivity, type ChartSensitivity } from './sensitivity.ts';

import { calculateTransits, type TransitPosition } from './transits.ts';

export interface EnrichedGraha extends TransitPosition {
  readonly wholeSignHouse: number;
  readonly nakshatra: NakshatraInfo;
  readonly pada: 1 | 2 | 3 | 4;
  readonly dignity: BaseDignity;
  readonly isCombust: boolean;
  readonly isGandanta: boolean;
  readonly isVargottama: boolean;
}

export interface AstrologicalDayInfo {
  readonly calendarWeekday: number;
  readonly varaWeekday: number;
  readonly isBeforeSunrise: boolean;
  readonly varaLord: SevenGraha;
  /**
   * Sunrise that opened the astrological (sunrise-to-sunrise) day, even when the
   * birth fell before the civil day's sunrise. `null` when no real/fallback
   * sunrise exists (e.g. polar fallback 'none'). Used by Shadbala for the
   * Abda/Masa/Vara ahargana: a pre-dawn birth belongs to the previous sunrise.
   */
  readonly dayStartSunriseJd?: number | null;
}

const VARA_LORDS: readonly SevenGraha[] = [
  'Sun',
  'Moon',
  'Mars',
  'Mercury',
  'Jupiter',
  'Venus',
  'Saturn',
];

export interface BasicChartResult {
  readonly jdUt: number;
  readonly utcOffsetMinutes: number;
  readonly ephemerisSource: EphemerisSource;
  readonly config: CalculationConfig;
  readonly ayanamshaDeg: number;
  readonly lagna: {
    readonly longitude: number;
    readonly signIndex: RashiIndex;
    readonly degreeInSign: number;
    readonly nakshatra: NakshatraInfo;
    readonly pada: 1 | 2 | 3 | 4;
    readonly isGandanta: boolean;
    readonly isVargottama: boolean;
  };
  readonly houses: HousesResult;
  readonly grahas: Record<CelestialBody, EnrichedGraha>;
  readonly planetaryWars: readonly GrahaYuddha[];
  readonly panchadhaMaitri: Record<SevenGraha, Record<SevenGraha, PanchadhaRelation>>;
  readonly functionalNature: FunctionalNature;
  readonly sunRiseSet: SunRiseSet;
  readonly astrologicalDay: AstrologicalDayInfo;
  readonly sunInterval: AstrologicalSunInterval;
}

export interface FullChartResult extends BasicChartResult {
  readonly vargas: Record<VargaId, VargaChart>;
  readonly panchanga: PanchangaResult;
  readonly chalit: BhavaChalitResult;
  readonly vimshottari: VimshottariSummary;
  readonly sensitivity: ChartSensitivity;
}

/**
 * Надёжный расчёт солнечного цикла вокруг момента jdUt (независим от сдвига часового пояса,
 * декретного времени и полярных широт).
 */
function resolveAstrologicalSunCycle(
  provider: EphemerisProvider,
  jdUt: number,
  observer: GeoCoordinates,
  config: CalculationConfig,
  utcOffsetMinutes: number,
): {
  displaySunRiseSet: SunRiseSet;
  astrologicalDay: AstrologicalDayInfo;
  sunInterval: AstrologicalSunInterval;
} {
  // Civil weekday from local civil date (JD 2451545.0 = 2000-01-01 Saturday=6 -> (2451545+1)%7 = 6)
  const civilDayNumber = Math.floor(jdUt + utcOffsetMinutes / 1440 + 0.5);
  const calendarWeekday = (((civilDayNumber + 1) % 7) + 7) % 7;

  // Step 1: Find the latest sunrise <= jdUt by searching from jdUt - 1.05
  const r1 = provider.calcSunRiseSet(jdUt - 1.05, observer, config);
  let prevCycle = r1;
  if (r1.sunriseJdUt !== null) {
    const r2 = provider.calcSunRiseSet(r1.sunriseJdUt + 0.05, observer, config);
    if (r2.sunriseJdUt !== null && r2.sunriseJdUt <= jdUt) {
      prevCycle = r2;
    }
  }

  // Fallback if polarFallback === 'none' returned null sunrise
  if (prevCycle.sunriseJdUt === null || prevCycle.sunsetJdUt === null) {
    return {
      displaySunRiseSet: prevCycle,
      astrologicalDay: {
        calendarWeekday,
        varaWeekday: calendarWeekday,
        isBeforeSunrise: false,
        varaLord: VARA_LORDS[calendarWeekday]!,
        dayStartSunriseJd: prevCycle.sunriseJdUt,
      },
      sunInterval: {
        isDayBirth: prevCycle.polarCondition === 'polar_day',
        intervalStartJd: null,
        intervalEndJd: null,
      },
    };
  }

  const prevSunrise = prevCycle.sunriseJdUt;
  const sunsetAfterPrev = prevCycle.sunsetJdUt;
  // Next sunrise strictly after sunsetAfterPrev
  const nextCycle = provider.calcSunRiseSet(sunsetAfterPrev + 1e-4, observer, config);
  const nextSunrise = nextCycle.sunriseJdUt ?? prevSunrise + 1.0;

  // Vara is the civil weekday on which prevSunrise occurred (handles UTC+13/+14 International Date Line zones accurately)
  const sunriseCivilDay = Math.floor(prevSunrise + utcOffsetMinutes / 1440 + 0.5);
  const varaWeekday = (((sunriseCivilDay + 1) % 7) + 7) % 7;

  // Civil day already moved past midnight, while Sun has not yet risen on this civil day
  const isBeforeSunrise = sunriseCivilDay < civilDayNumber;

  const isDayBirth = jdUt >= prevSunrise && jdUt < sunsetAfterPrev;
  const sunInterval: AstrologicalSunInterval = isDayBirth
    ? { isDayBirth: true, intervalStartJd: prevSunrise, intervalEndJd: sunsetAfterPrev }
    : { isDayBirth: false, intervalStartJd: sunsetAfterPrev, intervalEndJd: nextSunrise };

  // Display sunrise/sunset of the birth's civil day (not yesterday's!)
  const displaySunRiseSet: SunRiseSet =
    isBeforeSunrise && nextCycle.sunriseJdUt !== null ? nextCycle : prevCycle;

  return {
    displaySunRiseSet,
    astrologicalDay: {
      calendarWeekday,
      varaWeekday,
      isBeforeSunrise,
      varaLord: VARA_LORDS[varaWeekday]!,
      dayStartSunriseJd: prevSunrise,
    },
    sunInterval,
  };
}

export function localToUtDateTime(
  localDateTime: string,
  utcOffsetMinutes: number,
  calendar: UtDateTime['calendar'] = 'auto',
): UtDateTime {
  const [datePart = '2000-01-01', timePart = '12:00:00'] = localDateTime.split('T');
  const [yStr = '2000', mStr = '1', dStr = '1'] = datePart.split('-');
  const [hStr = '12', minStr = '0', sStr = '0'] = timePart.split(':');

  const year = parseInt(yStr, 10);
  const month = parseInt(mStr, 10);
  const day = parseInt(dStr, 10);
  const localHours =
    (parseInt(hStr, 10) || 0) + (parseInt(minStr, 10) || 0) / 60 + (parseFloat(sStr) || 0) / 3600;

  return {
    year,
    month,
    day,
    hourDecimal: localHours - utcOffsetMinutes / 60,
    calendar,
  };
}

export function calculateBasicChart(
  provider: EphemerisProvider,
  utDateTime: UtDateTime,
  observer: GeoCoordinates,
  config: CalculationConfig = PRESET_CLASSIC_RU,
  utcOffsetMinutes?: number,
): BasicChartResult {
  const effectiveOffset = utcOffsetMinutes ?? Math.round(observer.longitude * 4);
  const jdUt = provider.dateToJdUt(utDateTime);
  const ayanamshaDeg = provider.calcAyanamsha(jdUt, config.ayanamsha);
  const houses = provider.calcHouses(jdUt, observer, config);

  const lagnaSign = getRashiIndex(houses.ascendant);
  const lagnaNak = getNakshatraPosition(houses.ascendant);

  const { grahas: rawPositions, ephemerisSource } = calculateTransits(provider, {
    jdUt,
    observer,
    config,
  });
  const sunLon = rawPositions.Sun.longitude;
  const grahas = {} as Record<CelestialBody, EnrichedGraha>;
  const sevenSigns = {} as Record<SevenGraha, RashiIndex>;

  for (const body of ALL_GRAHAS) {
    const pos = rawPositions[body];
    const { signIndex } = pos;
    const nak = getNakshatraPosition(pos.longitude);
    const wholeSignHouse = ((signIndex - lagnaSign + 12) % 12) + 1;

    if ((SEVEN_GRAHAS as readonly string[]).includes(body)) {
      sevenSigns[body as SevenGraha] = signIndex;
    }

    grahas[body] = {
      ...pos,
      wholeSignHouse,
      nakshatra: nak.nakshatra,
      pada: nak.pada,
      dignity: getBaseDignity(body, pos.longitude),
      isCombust: isCombust(body, pos.longitude, sunLon, pos.isRetrograde),
      isGandanta: isGandanta(pos.longitude),
      isVargottama: signIndex === calcVargaSign(pos.longitude, 'D9', config.vargaVariants),
    };
  }

  const planetaryWars = detectGrahaYuddha(Object.values(rawPositions));
  const panchadhaMaitri = computePanchadhaMaitri(sevenSigns);
  const functionalNature = computeFunctionalNature(lagnaSign);

  const { displaySunRiseSet, astrologicalDay, sunInterval } = resolveAstrologicalSunCycle(
    provider,
    jdUt,
    observer,
    config,
    effectiveOffset,
  );

  return {
    jdUt,
    utcOffsetMinutes: effectiveOffset,
    ephemerisSource,
    config,
    ayanamshaDeg,
    lagna: {
      longitude: houses.ascendant,
      signIndex: lagnaSign,
      degreeInSign: getDegreeInSign(houses.ascendant),
      nakshatra: lagnaNak.nakshatra,
      pada: lagnaNak.pada,
      isGandanta: isGandanta(houses.ascendant),
      isVargottama: lagnaSign === calcVargaSign(houses.ascendant, 'D9', config.vargaVariants),
    },
    houses,
    grahas,
    planetaryWars,
    panchadhaMaitri,
    functionalNature,
    sunRiseSet: displaySunRiseSet,
    astrologicalDay,
    sunInterval,
  };
}

export function calculateFullChart(
  provider: EphemerisProvider,
  utDateTime: UtDateTime,
  observer: GeoCoordinates,
  config: CalculationConfig = PRESET_CLASSIC_RU,
  utcOffsetMinutes?: number,
): FullChartResult {
  const basic = calculateBasicChart(provider, utDateTime, observer, config, utcOffsetMinutes);

  const grahaLongitudes = {} as Record<CelestialBody, number>;
  const grahaSpeeds = {} as Record<CelestialBody, number>;
  const wholeSignHouses = {} as Record<CelestialBody, number>;
  for (const body of ALL_GRAHAS) {
    grahaLongitudes[body] = basic.grahas[body].longitude;
    grahaSpeeds[body] = basic.grahas[body].speedLon;
    wholeSignHouses[body] = basic.grahas[body].wholeSignHouse;
  }

  const panchanga = calculatePanchanga(
    provider,
    basic.grahas.Sun.longitude,
    basic.grahas.Moon.longitude,
    observer,
    config,
    basic.sunInterval,
    basic.astrologicalDay.varaWeekday,
    basic.astrologicalDay.isBeforeSunrise,
  );

  const vargas = buildAllShodashavargas(
    basic.lagna.longitude,
    grahaLongitudes,
    config.vargaVariants,
    {
      gulikaLon: panchanga.gulika?.longitude ?? null,
      mandiLon: panchanga.mandi?.longitude ?? null,
    },
  );

  const chalit = calculateBhavaChalit(
    provider,
    basic.jdUt,
    observer,
    config,
    grahaLongitudes,
    wholeSignHouses,
  );

  const vimshottari = calculateVimshottariMahadashas(
    basic.jdUt,
    basic.grahas.Moon.longitude,
    config.dashaYearLength,
    basic.utcOffsetMinutes,
    config.dashaYearLength === 'solar_360_deg'
      ? { provider, config, birthSunLon: basic.grahas.Sun.longitude, observer }
      : undefined,
  );

  const sensitivity = calculateChartSensitivity(
    provider,
    basic.jdUt,
    observer,
    config,
    basic.lagna.longitude,
    basic.grahas.Moon.longitude,
    basic.grahas.Moon.speedLon,
    grahaLongitudes,
    grahaSpeeds,
    wholeSignHouses,
    chalit,
    basic.sunRiseSet,
    basic.sunInterval,
  );

  return {
    ...basic,
    vargas,
    panchanga,
    chalit,
    vimshottari,
    sensitivity,
  };
}

/**
 * Безопасное форматирование градусов DD°MM'SS" без переполнения 60" / 60'.
 */
export function formatDms(deg: number): string {
  const sign = deg < 0 ? '-' : '';
  const totalSec = Math.round(Math.abs(deg) * 3600);
  const d = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${sign}${String(d).padStart(2, '0')}°${String(m).padStart(2, '0')}'${String(s).padStart(2, '0')}"`;
}

export { RASHIS };
