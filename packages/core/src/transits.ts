import {
  ALL_GRAHAS,
  type CalculationConfig,
  type CelestialBody,
  type EphemerisProvider,
  type EphemerisSource,
  type GeoCoordinates,
  type PlanetPosition,
} from '@jyotish/ephemeris-interface';
import { getDegreeInSign, getRashiIndex, type RashiIndex } from './zodiac.ts';

export interface TransitRequest {
  readonly jdUt: number;
  readonly observer: GeoCoordinates;
  readonly config: CalculationConfig;
}

export interface TransitPosition extends PlanetPosition {
  readonly signIndex: RashiIndex;
  readonly degreeInSign: number;
}

export interface TransitResult {
  readonly jdUt: number;
  readonly ephemerisSource: EphemerisSource;
  readonly grahas: Readonly<Record<CelestialBody, TransitPosition>>;
}

/** Same sky calculation for a birth and an event. No houses, rise/set or
 * natal periods are needed to check the moving planets at another instant. */
export function calculateTransits(
  provider: EphemerisProvider,
  { jdUt, observer, config }: TransitRequest,
): TransitResult {
  if (!Number.isFinite(jdUt)) throw new RangeError('Invalid event instant');
  let ephemerisSource: EphemerisSource = 'swieph';
  const grahas = {} as Record<CelestialBody, TransitPosition>;
  for (const body of ALL_GRAHAS) {
    const pos = provider.calcPlanet(jdUt, body, config, observer);
    if (pos.ephemerisSource === 'moshier') ephemerisSource = 'moshier';
    grahas[body] = {
      ...pos,
      signIndex: getRashiIndex(pos.longitude),
      degreeInSign: getDegreeInSign(pos.longitude),
    };
  }
  return { jdUt, ephemerisSource, grahas };
}
