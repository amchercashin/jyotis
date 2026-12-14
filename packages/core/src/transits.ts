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

/** A real sign boundary crossing of transiting Saturn (direct or retrograde). */
export interface SaturnSignTransition {
  readonly jdUt: number;
  /** Sign Saturn leaves (the sign occupied immediately before `jdUt`). */
  readonly fromSign: RashiIndex;
  /** Sign Saturn enters at `jdUt`. */
  readonly toSign: RashiIndex;
}

export interface TransitResult {
  readonly jdUt: number;
  readonly ephemerisSource: EphemerisSource;
  readonly grahas: Readonly<Record<CelestialBody, TransitPosition>>;
  /**
   * Present when the caller asked for it (`includeSaturnSignTransitions`).
   * Covers `[jdUt - 16y, jdUt + 34y]` so the nearest Sade Sati cycle and its
   * retrograde returns are fully resolved from the ephemeris.
   */
  readonly saturnSignTransitions?: readonly SaturnSignTransition[];
}

export interface TransitCalculationOptions {
  /** Also compute Saturn sign-ingress transitions for ephemeris-based Sade Sati windows. */
  readonly includeSaturnSignTransitions?: boolean;
}

/** How far around the target instant the Saturn ingress scan runs (days). */
export const SATURN_TRANSITION_LOOKBACK_DAYS = 16 * 365.25;
export const SATURN_TRANSITION_LOOKAHEAD_DAYS = 34 * 365.25;
/** Coarse scan step; Saturn moves ~0.033°/day, so 5 days cannot skip a sign. */
const SATURN_TRANSITION_SCAN_STEP_DAYS = 5;

/**
 * Real Saturn sign-ingress times around `targetJd`, found from the ephemeris
 * (no mean-motion extrapolation). A coarse 5-day scan spots every change of
 * sign, then bisection resolves the exact crossing to ~0.1 s. Retrograde
 * returns and re-entries are separate transitions.
 */
export function calculateSaturnSignTransitions(
  provider: EphemerisProvider,
  targetJd: number,
  observer: GeoCoordinates,
  config: CalculationConfig,
  options: { lookbackDays?: number; lookaheadDays?: number } = {},
): readonly SaturnSignTransition[] {
  if (!Number.isFinite(targetJd)) throw new RangeError('Invalid event instant');
  const startJd = targetJd - (options.lookbackDays ?? SATURN_TRANSITION_LOOKBACK_DAYS);
  const endJd = targetJd + (options.lookaheadDays ?? SATURN_TRANSITION_LOOKAHEAD_DAYS);
  const signAt = (jd: number): RashiIndex =>
    getRashiIndex(provider.calcPlanet(jd, 'Saturn', config, observer).longitude);

  const transitions: SaturnSignTransition[] = [];
  let prevJd = startJd;
  let prevSign = signAt(startJd);
  while (prevJd < endJd) {
    const probeJd = Math.min(prevJd + SATURN_TRANSITION_SCAN_STEP_DAYS, endJd);
    const probeSign = signAt(probeJd);
    if (probeSign !== prevSign) {
      let lo = prevJd;
      let hi = probeJd;
      let hiSign = probeSign;
      // Resolve the first instant of the new sign to well below a second.
      while (hi - lo > 1e-6) {
        const mid = (lo + hi) / 2;
        const midSign = signAt(mid);
        if (midSign === prevSign) {
          lo = mid;
        } else {
          hi = mid;
          hiSign = midSign;
        }
      }
      transitions.push({ jdUt: hi, fromSign: prevSign, toSign: hiSign });
    }
    prevJd = probeJd;
    prevSign = probeSign;
  }
  return transitions;
}

/** Same sky calculation for a birth and an event. No houses, rise/set or
 * natal periods are needed to check the moving planets at another instant. */
export function calculateTransits(
  provider: EphemerisProvider,
  { jdUt, observer, config }: TransitRequest,
  options: TransitCalculationOptions = {},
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
  return {
    jdUt,
    ephemerisSource,
    grahas,
    ...(options.includeSaturnSignTransitions
      ? { saturnSignTransitions: calculateSaturnSignTransitions(provider, jdUt, observer, config) }
      : {}),
  };
}
