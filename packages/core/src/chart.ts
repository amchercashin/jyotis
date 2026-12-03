import {
  ALL_GRAHAS,
  PRESET_CLASSIC_RU,
  type CalculationConfig,
  type CelestialBody,
  type EphemerisProvider,
  type GeoCoordinates,
  type HousesResult,
  type PlanetPosition,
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
import {
  buildAllShodashavargas,
  type VargaChart,
  type VargaId,
} from './vargas.ts';
import { calculatePanchanga, type PanchangaResult } from './panchanga.ts';
import { calculateBhavaChalit, type BhavaChalitResult } from './chalit.ts';
import {
  calculateVimshottariMahadashas,
  type VimshottariSummary,
} from './dasha.ts';

export interface EnrichedGraha extends PlanetPosition {
  readonly signIndex: RashiIndex;
  readonly degreeInSign: number;
  readonly wholeSignHouse: number; // 1..12 from Lagna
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
}

export interface FullChartResult extends BasicChartResult {
  readonly vargas: Record<VargaId, VargaChart>;
  readonly panchanga: PanchangaResult;
  readonly chalit: BhavaChalitResult;
  readonly vimshottari: VimshottariSummary;
}

function computeAstrologicalDay(
  jdUt: number,
  localMidnightJdUt: number,
  sunriseJdUt: number | null,
): AstrologicalDayInfo {
  const calendarWeekday = ((Math.floor(localMidnightJdUt + 0.5 + 1.5) % 7) + 7) % 7;
  const isBeforeSunrise = sunriseJdUt !== null && jdUt < sunriseJdUt;
  const varaWeekday = isBeforeSunrise
    ? (calendarWeekday + 6) % 7
    : calendarWeekday;
  return {
    calendarWeekday,
    varaWeekday,
    isBeforeSunrise,
    varaLord: VARA_LORDS[varaWeekday]!,
  };
}

/**
 * Конвертирует локальную дату/время + смещение UTC (в минутах) в UtDateTime для эфемерид.
 */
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
    (parseInt(hStr, 10) || 0) +
    (parseInt(minStr, 10) || 0) / 60 +
    (parseFloat(sStr) || 0) / 3600;

  // Shift hours by -utcOffsetMinutes; swisseph swe_julday accepts out-of-range hourDecimal seamlessly!
  return {
    year,
    month,
    day,
    hourDecimal: localHours - utcOffsetMinutes / 60,
    calendar,
  };
}

/**
 * Быстрый расчёт базового ядра карты (Fast-пайплайн).
 */
export function calculateBasicChart(
  provider: EphemerisProvider,
  utDateTime: UtDateTime,
  observer: GeoCoordinates,
  config: CalculationConfig = PRESET_CLASSIC_RU,
): BasicChartResult {
  const jdUt = provider.dateToJdUt(utDateTime);
  const ayanamshaDeg = provider.calcAyanamsha(jdUt, config.ayanamsha);
  const houses = provider.calcHouses(jdUt, observer, config);

  const lagnaSign = getRashiIndex(houses.ascendant);
  const lagnaNak = getNakshatraPosition(houses.ascendant);

  const rawPositions = {} as Record<CelestialBody, PlanetPosition>;
  const rawLongitudes = {} as Record<CelestialBody, number>;
  for (const body of ALL_GRAHAS) {
    const pos = provider.calcPlanet(jdUt, body, config, observer);
    rawPositions[body] = pos;
    rawLongitudes[body] = pos.longitude;
  }

  const sunLon = rawPositions.Sun.longitude;
  const grahas = {} as Record<CelestialBody, EnrichedGraha>;
  const sevenSigns = {} as Record<SevenGraha, RashiIndex>;

  const navamshaSign = (lon: number) =>
    ((((Math.floor(lon / 30) % 12) * 9 + Math.min(8, Math.floor(((lon % 30) * 9) / 30))) % 12) + 12) % 12;

  for (const body of ALL_GRAHAS) {
    const pos = rawPositions[body];
    const signIndex = getRashiIndex(pos.longitude);
    const nak = getNakshatraPosition(pos.longitude);
    const wholeSignHouse = ((signIndex - lagnaSign + 12) % 12) + 1;

    if ((SEVEN_GRAHAS as readonly string[]).includes(body)) {
      sevenSigns[body as SevenGraha] = signIndex;
    }

    grahas[body] = {
      ...pos,
      signIndex,
      degreeInSign: getDegreeInSign(pos.longitude),
      wholeSignHouse,
      nakshatra: nak.nakshatra,
      pada: nak.pada,
      dignity: getBaseDignity(body, pos.longitude),
      isCombust: isCombust(body, pos.longitude, sunLon, pos.isRetrograde),
      isGandanta: isGandanta(pos.longitude),
      isVargottama: signIndex === navamshaSign(pos.longitude),
    };
  }

  const planetaryWars = detectGrahaYuddha(Object.values(rawPositions));
  const panchadhaMaitri = computePanchadhaMaitri(sevenSigns);
  const functionalNature = computeFunctionalNature(lagnaSign);

  const localSolarMidnightJd =
    Math.floor(jdUt + observer.longitude / 360 + 0.5) -
    0.5 -
    observer.longitude / 360;
  const sunRiseSet = provider.calcSunRiseSet(
    localSolarMidnightJd,
    observer,
    config,
  );
  const astrologicalDay = computeAstrologicalDay(
    jdUt,
    localSolarMidnightJd,
    sunRiseSet.sunriseJdUt,
  );

  return {
    jdUt,
    config,
    ayanamshaDeg,
    lagna: {
      longitude: houses.ascendant,
      signIndex: lagnaSign,
      degreeInSign: getDegreeInSign(houses.ascendant),
      nakshatra: lagnaNak.nakshatra,
      pada: lagnaNak.pada,
      isGandanta: isGandanta(houses.ascendant),
      isVargottama: lagnaSign === navamshaSign(houses.ascendant),
    },
    houses,
    grahas,
    planetaryWars,
    panchadhaMaitri,
    functionalNature,
    sunRiseSet,
    astrologicalDay,
  };
}

/**
 * Полный расчёт карты v0.1: Натал + 16 Шодашаварг + Панчанга (с Гуликой/Манди) + Бхава-чалит + Вимшоттари.
 */
export function calculateFullChart(
  provider: EphemerisProvider,
  utDateTime: UtDateTime,
  observer: GeoCoordinates,
  config: CalculationConfig = PRESET_CLASSIC_RU,
): FullChartResult {
  const basic = calculateBasicChart(provider, utDateTime, observer, config);

  const grahaLongitudes = {} as Record<CelestialBody, number>;
  const wholeSignHouses = {} as Record<CelestialBody, number>;
  for (const body of ALL_GRAHAS) {
    grahaLongitudes[body] = basic.grahas[body].longitude;
    wholeSignHouses[body] = basic.grahas[body].wholeSignHouse;
  }

  const panchanga = calculatePanchanga(
    provider,
    basic.jdUt,
    basic.grahas.Sun.longitude,
    basic.grahas.Moon.longitude,
    observer,
    config,
    basic.sunRiseSet,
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
  );

  return {
    ...basic,
    vargas,
    panchanga,
    chalit,
    vimshottari,
  };
}

export function formatDms(deg: number): string {
  const d = Math.floor(deg);
  const mFloat = (deg - d) * 60;
  const m = Math.floor(mFloat);
  const s = Math.round((mFloat - m) * 60);
  if (s === 60) {
    return `${String(d).padStart(2, '0')}°${String(m + 1).padStart(2, '0')}'00"`;
  }
  return `${String(d).padStart(2, '0')}°${String(m).padStart(2, '0')}'${String(s).padStart(2, '0')}"`;
}

export { RASHIS };
