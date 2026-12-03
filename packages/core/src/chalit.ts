import {
  ALL_GRAHAS,
  type CalculationConfig,
  type CelestialBody,
  type EphemerisProvider,
  type GeoCoordinates,
} from '@jyotish/ephemeris-interface';
import { getRashiIndex, normalizeLongitude, type RashiIndex } from './zodiac.ts';

export interface ChalitHouseSpan {
  readonly house: number; // 1..12
  readonly bhavaMadhya: number; // house center (Sripati / Porphyry cusp)
  readonly sandhiStart: number; // start boundary of house
  readonly sandhiEnd: number; // end boundary of house
  readonly madhyaSign: RashiIndex;
}

export interface BhavaChalitResult {
  readonly houses: readonly ChalitHouseSpan[];
  readonly grahaChalitHouse: Record<CelestialBody, number>;
  readonly shiftedGrahas: readonly CelestialBody[];
}

function forwardArc(fromDeg: number, toDeg: number): number {
  return normalizeLongitude(toDeg - fromDeg);
}

function circularMidpoint(fromDeg: number, toDeg: number): number {
  return normalizeLongitude(fromDeg + forwardArc(fromDeg, toDeg) / 2);
}

function isInForwardArc(pointDeg: number, startDeg: number, endDeg: number): boolean {
  const span = forwardArc(startDeg, endDeg);
  const offset = forwardArc(startDeg, pointDeg);
  return offset < span;
}

/**
 * Расчёт Бхава-чалит по системе Шрипати (Porphyry Bhava Madhyas + Sandhi midpoints).
 */
export function calculateBhavaChalit(
  provider: EphemerisProvider,
  jdUt: number,
  observer: GeoCoordinates,
  config: CalculationConfig,
  grahaLongitudes: Record<CelestialBody, number>,
  wholeSignHouses: Record<CelestialBody, number>,
): BhavaChalitResult {
  const sripati = provider.calcHouses(jdUt, observer, {
    ...config,
    houseSystem: 'sripati',
  });
  const madhyas = sripati.cusps;

  const houses: ChalitHouseSpan[] = [];
  for (let i = 0; i < 12; i++) {
    const prev = madhyas[(i + 11) % 12]!;
    const curr = madhyas[i]!;
    const next = madhyas[(i + 1) % 12]!;
    houses.push({
      house: i + 1,
      bhavaMadhya: curr,
      sandhiStart: circularMidpoint(prev, curr),
      sandhiEnd: circularMidpoint(curr, next),
      madhyaSign: getRashiIndex(curr),
    });
  }

  const grahaChalitHouse = {} as Record<CelestialBody, number>;
  const shiftedGrahas: CelestialBody[] = [];

  for (const body of ALL_GRAHAS) {
    const lon = normalizeLongitude(grahaLongitudes[body]);
    let foundHouse = wholeSignHouses[body];
    for (const span of houses) {
      if (isInForwardArc(lon, span.sandhiStart, span.sandhiEnd)) {
        foundHouse = span.house;
        break;
      }
    }
    grahaChalitHouse[body] = foundHouse;
    if (foundHouse !== wholeSignHouses[body]) {
      shiftedGrahas.push(body);
    }
  }

  return {
    houses,
    grahaChalitHouse,
    shiftedGrahas,
  };
}
