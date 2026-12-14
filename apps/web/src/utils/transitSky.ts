import type {
  CalculationConfig,
  GeoCoordinates,
  TransitRequest,
  TransitResult,
} from '@jyotish/core';

export interface TransitQuerySnapshot {
  readonly request: TransitRequest;
  readonly ephe: string;
}

export interface TransitSkyState<Q extends TransitQuerySnapshot> {
  readonly query: Q;
  readonly sky: TransitResult | null;
}

function sameObserver(a: GeoCoordinates, b: GeoCoordinates): boolean {
  return (
    a.latitude === b.latitude &&
    a.longitude === b.longitude &&
    a.elevationMeters === b.elevationMeters
  );
}

function sameTransitConfig(a: CalculationConfig, b: CalculationConfig): boolean {
  if (a === b) return true;
  return (
    a.ayanamsha === b.ayanamsha &&
    a.nodeType === b.nodeType &&
    a.coordinateFrame === b.coordinateFrame
  );
}

/**
 * Resolves the transit sky to render for `query`.
 *
 * Keeps the previous non-null result on screen while a compatible recalculation
 * (live minute clock tick, date step, or Moshier -> DE441 ephemeris upgrade) is
 * in flight in the Web Worker so the UI does not flicker or jump between frames.
 *
 * Never bridges across:
 * - disabled/invalid queries (`query === null`),
 * - exact-query failures (`state.query === query && state.sky === null`),
 * - retries after a failure (`state.sky === null`),
 * - changed transit settings (ayanamsha, node type, coordinate frame) or observer,
 * - pre-birth results when `minJdUt` is supplied.
 */
export function resolveTransitSky<Q extends TransitQuerySnapshot>(
  query: Q | null,
  state: TransitSkyState<Q> | null,
  minJdUt?: number,
): TransitResult | null | undefined {
  if (!query) return null;
  if (!state) return undefined;
  if (state.query === query) return state.sky;
  if (
    state.sky !== null &&
    (minJdUt === undefined || state.sky.jdUt >= minJdUt) &&
    sameTransitConfig(state.query.request.config, query.request.config) &&
    sameObserver(state.query.request.observer, query.request.observer)
  ) {
    return state.sky;
  }
  return undefined;
}
