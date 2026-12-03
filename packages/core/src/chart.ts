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

export interface EnrichedGraha extends PlanetPosition {
  readonly signIndex: RashiIndex;
  readonly degreeInSign: number;
  readonly wholeSignHouse: number; // 1..12 from Lagna
  readonly nakshatra: NakshatraInfo;
  readonly pada: 1 | 2 | 3 | 4;
  readonly dignity: BaseDignity;
  readonly isCombust: boolean;
  readonly isGandanta: boolean;
}

export interface AstrologicalDayInfo {
  /** Номер календарного дня недели по григорианскому UT/локалу (0=Вс..6=Сб) */
  readonly calendarWeekday: number;
  /** Астрологический день недели (Вара) от восхода Солнца (0=Вс/Рави..6=Сб/Шани) */
  readonly varaWeekday: number;
  /** True, если рождение произошло до локального восхода Солнца (сутки ещё предыдущие!) */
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
  };
  readonly houses: HousesResult;
  readonly grahas: Record<CelestialBody, EnrichedGraha>;
  readonly planetaryWars: readonly GrahaYuddha[];
  readonly panchadhaMaitri: Record<SevenGraha, Record<SevenGraha, PanchadhaRelation>>;
  readonly functionalNature: FunctionalNature;
  readonly sunRiseSet: SunRiseSet;
  readonly astrologicalDay: AstrologicalDayInfo;
}

/**
 * Вычисляет астрологический день (Вара) с учётом правила «сутки начинаются на восходе».
 */
function computeAstrologicalDay(
  jdUt: number,
  localMidnightJdUt: number,
  sunriseJdUt: number | null,
): AstrologicalDayInfo {
  // JD 0.0 is Monday noon -> floor(JD + 1.5) % 7 gives 0=Sunday..6=Saturday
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

  // Raw positions for all 9 grahas
  const rawPositions: Record<CelestialBody, PlanetPosition> = {} as Record<
    CelestialBody,
    PlanetPosition
  >;
  for (const body of ALL_GRAHAS) {
    rawPositions[body] = provider.calcPlanet(jdUt, body, config, observer);
  }

  const sunLon = rawPositions.Sun.longitude;
  const grahas = {} as Record<CelestialBody, EnrichedGraha>;
  const sevenSigns = {} as Record<SevenGraha, RashiIndex>;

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
    };
  }

  const planetaryWars = detectGrahaYuddha(Object.values(rawPositions));
  const panchadhaMaitri = computePanchadhaMaitri(sevenSigns);
  const functionalNature = computeFunctionalNature(lagnaSign);

  // Local solar midnight JD (approximate, used as sunrise search anchor)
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
