import {
  ALL_GRAHAS,
  type CalculationConfig,
  type CelestialBody,
  type EphemerisProvider,
  type GeoCoordinates,
} from '@jyotish/ephemeris-interface';
import { getRashiIndex, normalizeLongitude, type RashiIndex } from './zodiac.ts';

export interface ChalitHouseSpan {
  readonly house: number;
  readonly bhavaMadhya: number;
  readonly sandhiStart: number;
  readonly sandhiEnd: number;
  readonly spanDeg: number;
  readonly madhyaSign: RashiIndex;
}

export interface BhavaChalitResult {
  readonly houses: readonly ChalitHouseSpan[];
  readonly grahaChalitHouse: Record<CelestialBody, number>;
  readonly shiftedGrahas: readonly CelestialBody[];
  /** True для высоких широт, где один из квадрантных домов Шрипати сжат < 5° */
  readonly hasDegenerateHouses: boolean;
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
  let minSpan = 360;
  for (let i = 0; i < 12; i++) {
    const prev = madhyas[(i + 11) % 12]!;
    const curr = madhyas[i]!;
    const next = madhyas[(i + 1) % 12]!;
    const sandhiStart = circularMidpoint(prev, curr);
    const sandhiEnd = circularMidpoint(curr, next);
    const spanDeg = forwardArc(sandhiStart, sandhiEnd);
    if (spanDeg < minSpan) minSpan = spanDeg;

    houses.push({
      house: i + 1,
      bhavaMadhya: curr,
      sandhiStart,
      sandhiEnd,
      spanDeg,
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
    hasDegenerateHouses: minSpan < 5,
  };
}
