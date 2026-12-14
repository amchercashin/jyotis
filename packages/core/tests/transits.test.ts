import { afterAll, beforeAll, expect, it } from 'vitest';
import { SwissEphemerisWasmProvider } from '@jyotish/ephemeris-swisseph-wasm';
import {
  ALL_GRAHAS,
  PRESET_CLASSIC_RU,
  calculateTransits,
  periodLocalTimeToJd,
} from '../src/index.ts';

const provider = new SwissEphemerisWasmProvider();
beforeAll(() => provider.init());
afterAll(() => provider.dispose());
const observer = { latitude: 40.71, longitude: -74 };
const config = PRESET_CLASSIC_RU;

it('matches native Swiss Ephemeris across a sign ingress inside a repeated New York hour', () => {
  // tools/verify/swe_ref, 2027-11-07 05:29 and 06:29 UT, sid_mode=1, true node.
  const at = (offset: number) =>
    calculateTransits(provider, {
      jdUt: periodLocalTimeToJd('2027-11-07T01:29', offset)!,
      observer,
      config,
    });
  const first = at(-240);
  expect(first.ephemerisSource).toBe('swieph');
  const native = [
    200.325772206294, 299.99201432302, 231.892893647252, 182.055312739213, 147.104518321069,
    223.092271144051, 358.612217872083, 281.992756930041, 101.992756930041,
  ];
  for (const [i, g] of ALL_GRAHAS.entries()) {
    expect(first.grahas[g].longitude).toBeCloseTo(native[i]!, 7);
  }
  expect(first.grahas.Saturn.isRetrograde).toBe(true);
  expect(first.grahas.Moon.signIndex).toBe(9);
  const second = at(-300);
  expect(second.grahas.Moon.signIndex).toBe(10);
  expect(second.grahas.Moon.degreeInSign).toBeCloseTo(0.484731672928, 7);
  expect(second.grahas.Saturn.speedLon).toBeCloseTo(-0.070777493269, 6);
});

it('uses the event observer for topocentric positions and preserves node settings', () => {
  const jdUt = 2451545;
  const local = { ...config, coordinateFrame: 'topocentric' as const, nodeType: 'mean' as const };
  const a = calculateTransits(provider, { jdUt, observer, config: local });
  const b = calculateTransits(provider, {
    jdUt,
    observer: { latitude: 55.75, longitude: 37.61, elevationMeters: 140 },
    config: local,
  });
  const c = calculateTransits(provider, { jdUt, observer, config });
  expect(Math.abs(a.grahas.Moon.longitude - b.grahas.Moon.longitude)).toBeGreaterThan(0.01);
  expect(a.grahas.Rahu.longitude).not.toBeCloseTo(c.grahas.Rahu.longitude, 2);
  expect(Math.abs(b.grahas.Rahu.longitude - b.grahas.Ketu.longitude)).toBeCloseTo(180, 8);
  expect(() => calculateTransits(provider, { jdUt: NaN, observer, config })).toThrow(RangeError);
});
