import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SwissEphemerisWasmProvider } from '@jyotish/ephemeris-swisseph-wasm';
import {
  ALL_GRAHAS,
  PRESET_CLASSIC_RU,
  PRESET_JHORA_SJC,
  RASHIS,
  calculateBasicChart,
  computeFunctionalNature,
  computePanchadhaMaitri,
  detectGrahaYuddha,
  formatDms,
  isCombust,
  isGandanta,
} from '../src/index.ts';

describe('@jyotish/core + SwissEphemerisWasmProvider', () => {
  const provider = new SwissEphemerisWasmProvider();

  beforeAll(async () => {
    await provider.init();
  });

  afterAll(() => {
    provider.dispose();
  });

  it('initializes Swiss Ephemeris WASM and reports version', () => {
    expect(provider.version).toMatch(/^2\./);
  });

  it('computes a complete Moscow chart with Classic RU and JHora SJC presets', () => {
    // 1986-07-14 14:25 Moscow Summer Time (UTC+4) -> 10:25 UT
    const ut = { year: 1986, month: 7, day: 14, hourDecimal: 10 + 25 / 60 };
    const moscow = { latitude: 55.7558, longitude: 37.6173 };

    const classic = calculateBasicChart(provider, ut, moscow, PRESET_CLASSIC_RU);
    const jhora = calculateBasicChart(provider, ut, moscow, PRESET_JHORA_SJC);

    expect(classic.ayanamshaDeg).toBeGreaterThan(23.6);
    expect(classic.ayanamshaDeg).toBeLessThan(23.8);

    // True Chitrapaksha differs from Standard Lahiri by a small known offset (~0.5'–2')
    const ayanDiffArcmin = Math.abs(classic.ayanamshaDeg - jhora.ayanamshaDeg) * 60;
    expect(ayanDiffArcmin).toBeGreaterThan(0.1);
    expect(ayanDiffArcmin).toBeLessThan(5);

    for (const body of ALL_GRAHAS) {
      const g = classic.grahas[body];
      expect(g.longitude).toBeGreaterThanOrEqual(0);
      expect(g.longitude).toBeLessThan(360);
      expect(g.wholeSignHouse).toBeGreaterThanOrEqual(1);
      expect(g.wholeSignHouse).toBeLessThanOrEqual(12);
      expect(g.pada).toBeGreaterThanOrEqual(1);
      expect(g.pada).toBeLessThanOrEqual(4);
    }

    // Ketu is always exactly 180° opposite Rahu
    const rahuKetuDiff = Math.abs(
      ((classic.grahas.Ketu.longitude - classic.grahas.Rahu.longitude + 360) % 360) - 180,
    );
    expect(rahuKetuDiff).toBeLessThan(1e-9);

    expect(classic.sunRiseSet.polarCondition).toBe('normal');
    expect(classic.sunRiseSet.usedFallback).toBe(false);
    expect(classic.astrologicalDay.isBeforeSunrise).toBe(false);
    // 1986-07-14 was a Monday (1)
    expect(classic.astrologicalDay.varaWeekday).toBe(1);
    expect(classic.astrologicalDay.varaLord).toBe('Moon');
  });

  it('handles pre-sunrise birth as previous astrological day (Vara)', () => {
    // 2024-05-14 was Tuesday (2); 02:00 Moscow (UTC+3) = 2024-05-13 23:00 UT (before Moscow sunrise ~01:15 UT)
    const ut = { year: 2024, month: 5, day: 13, hourDecimal: 23.0 };
    const moscow = { latitude: 55.7558, longitude: 37.6173 };
    const chart = calculateBasicChart(provider, ut, moscow, PRESET_CLASSIC_RU, 180);

    expect(chart.sunRiseSet.polarCondition).toBe('normal');
    expect(chart.astrologicalDay.isBeforeSunrise).toBe(true);
    // Astronomical local day is Tuesday (2), but Vara before sunrise is still Monday (1 = Moon)
    expect(chart.astrologicalDay.calendarWeekday).toBe(2);
    expect(chart.astrologicalDay.varaWeekday).toBe(1);
    expect(chart.astrologicalDay.varaLord).toBe('Moon');
  });

  it('handles Murmansk polar day and polar night without NaN', () => {
    const murmansk = { latitude: 68.9585, longitude: 33.0827 };

    const summer = calculateBasicChart(
      provider,
      { year: 2024, month: 6, day: 21, hourDecimal: 12.0 },
      murmansk,
      PRESET_CLASSIC_RU,
    );
    expect(summer.sunRiseSet.polarCondition).toBe('polar_day');
    expect(summer.sunRiseSet.usedFallback).toBe(true);
    expect(Number.isFinite(summer.sunRiseSet.sunriseJdUt)).toBe(true);
    expect(Number.isFinite(summer.lagna.longitude)).toBe(true);

    const winter = calculateBasicChart(
      provider,
      { year: 2024, month: 12, day: 21, hourDecimal: 12.0 },
      murmansk,
      PRESET_CLASSIC_RU,
    );
    expect(winter.sunRiseSet.polarCondition).toBe('polar_night');
    expect(winter.sunRiseSet.usedFallback).toBe(true);
    expect(Number.isFinite(winter.sunRiseSet.sunriseJdUt)).toBe(true);
  });

  it('computes Yogakarakas, Badhakesha, and Marakas accurately per BPHS', () => {
    // Taurus (1): Saturn rules 9th & 10th -> Yogakaraka; Fixed sign -> Badhaka is 9th (Saturn)
    const taurus = computeFunctionalNature(1);
    expect(taurus.yogakarakas).toEqual(['Saturn']);
    expect(taurus.badhakaHouse).toBe(9);
    expect(taurus.badhakesha).toBe('Saturn');

    // Cancer (3): Mars rules 5th & 10th -> Yogakaraka; Movable -> Badhaka is 11th (Venus)
    const cancer = computeFunctionalNature(3);
    expect(cancer.yogakarakas).toEqual(['Mars']);
    expect(cancer.badhakaHouse).toBe(11);
    expect(cancer.badhakesha).toBe('Venus');

    // Virgo (5): Dual -> Badhaka is 7th (Jupiter), no single Yogakaraka
    const virgo = computeFunctionalNature(5);
    expect(virgo.yogakarakas).toEqual([]);
    expect(virgo.badhakaHouse).toBe(7);
    expect(virgo.badhakesha).toBe('Jupiter');
  });

  it('computes Panchadha Maitri, Gandanta, Combustion, and Graha Yuddha', () => {
    const maitri = computePanchadhaMaitri({
      Sun: 0, // Aries
      Moon: 1, // Taurus (2nd from Sun -> temp friend; natural friend -> great_friend)
      Mars: 0, // Aries (1st from Sun -> temp enemy; natural friend -> neutral)
      Mercury: 0,
      Jupiter: 4,
      Venus: 6, // Libra (7th from Sun -> temp enemy; natural enemy -> great_enemy)
      Saturn: 9,
    });
    expect(maitri.Sun.Moon).toBe('great_friend');
    expect(maitri.Sun.Mars).toBe('neutral');
    expect(maitri.Sun.Venus).toBe('great_enemy');

    expect(isGandanta(358.5)).toBe(true); // Pisces 28°30'
    expect(isGandanta(1.5)).toBe(true); // Aries 1°30'
    expect(isGandanta(119.0)).toBe(true); // Cancer 29°
    expect(isGandanta(15.0)).toBe(false);

    expect(isCombust('Jupiter', 105, 100, false)).toBe(true);
    expect(isCombust('Jupiter', 112, 100, false)).toBe(false);
    expect(isCombust('Venus', 109, 100, false)).toBe(true);
    expect(isCombust('Venus', 109, 100, true)).toBe(false); // retro orb is 8°

    const wars = detectGrahaYuddha([
      { body: 'Mars', longitude: 120.4, latitude: 1.2 },
      { body: 'Jupiter', longitude: 120.8, latitude: 0.3 },
      { body: 'Sun', longitude: 120.5, latitude: 0 }, // Sun does not enter planetary war
    ]);
    expect(wars).toHaveLength(1);
    expect(wars[0]?.winner).toBe('Mars');
    expect(wars[0]?.loser).toBe('Jupiter');
  });

  it('runs 100 full chart calculations well within Fast-pipeline latency budget', () => {
    const moscow = { latitude: 55.7558, longitude: 37.6173 };
    const start = performance.now();
    for (let i = 0; i < 100; i++) {
      calculateBasicChart(
        provider,
        { year: 1990, month: 1, day: 1, hourDecimal: i * 0.24 },
        moscow,
        PRESET_CLASSIC_RU,
      );
    }
    const elapsedMs = performance.now() - start;
    const perChartMs = elapsedMs / 100;
    // Budget for 60 fps scrubbing is < 16ms/chart; WASM typically achieves ~0.3–2ms
    expect(perChartMs).toBeLessThan(10);
    // Log diagnostic summary for developer visibility
    console.info(
      `[Perf] 100 full charts in ${elapsedMs.toFixed(1)} ms (${perChartMs.toFixed(2)} ms/chart) | Sample Rashi: ${RASHIS[0]?.ru} ${formatDms(14.375)}`,
    );
  });
});
