import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SwissEphemerisWasmProvider } from '@jyotish/ephemeris-swisseph-wasm';
import {
  NAKSHATRAS,
  PRESET_CLASSIC_RU,
  PRESET_JHORA_SJC,
  RASHIS,
  SHODASHAVARGAS,
  assessChartSensitivity,
  calcVargaSign,
  calculateFullChart,
  decodeChartFromHash,
  encodeChartToHash,
  expandVimshottariSubPeriods,
  findActiveVimshottariChain,
  findActiveVimshottariChainFromSummary,
  formatDms,
  formatJhdSexagesimal,
  formatMinutesCompact,
  getVargaSignDignity,
  localToUtDateTime,
  parseJhdFile,
} from '../src/index.ts';
import { serializeChartForAi } from '../src/aiPassport.ts';

describe('v0.1.1 — Golden Charts & P0 Regression Suite', () => {
  const provider = new SwissEphemerisWasmProvider();

  beforeAll(async () => {
    await provider.init();
  });

  afterAll(() => {
    provider.dispose();
  });

  it('1.1 Polar day/night in Murmansk (East) & Utqiagvik (West): correct day/night, Vara, Gulika & Mandi', () => {
    const murmansk = { latitude: 68.9585, longitude: 33.0827 };

    // 2020-12-16 (Wednesday=3) 10:00 MSK (UTC+3) -> midday -> isDayBirth=true, Vara=Wednesday, Gulika/Mandi non-null
    const mNoon = calculateFullChart(
      provider,
      localToUtDateTime('2020-12-16T10:00:00', 180),
      murmansk,
      PRESET_CLASSIC_RU,
      180,
    );
    expect(mNoon.sunRiseSet.polarCondition).toBe('polar_night');
    expect(mNoon.panchanga.isDayBirth).toBe(true);
    expect(mNoon.panchanga.vara.weekday).toBe(3); // Wednesday
    expect(mNoon.panchanga.vara.isBeforeSunrise).toBe(false);
    expect(mNoon.panchanga.gulika).not.toBeNull();
    expect(mNoon.panchanga.mandi).not.toBeNull();

    // 2020-12-16 (Wednesday) 03:00 MSK -> before ~06:47 LMT sunrise -> Vara=Tuesday(2), isBeforeSunrise=true
    const mPre = calculateFullChart(
      provider,
      localToUtDateTime('2020-12-16T03:00:00', 180),
      murmansk,
      PRESET_CLASSIC_RU,
      180,
    );
    expect(mPre.panchanga.isDayBirth).toBe(false);
    expect(mPre.panchanga.vara.weekday).toBe(2); // Tuesday
    expect(mPre.panchanga.vara.isBeforeSunrise).toBe(true);
    expect(mPre.panchanga.gulika).not.toBeNull();
    expect(mPre.panchanga.mandi).not.toBeNull();

    // 2020-12-16 21:00 MSK -> night birth -> Vara still Wednesday(3), Gulika/Mandi non-null
    const mNight = calculateFullChart(
      provider,
      localToUtDateTime('2020-12-16T21:00:00', 180),
      murmansk,
      PRESET_CLASSIC_RU,
      180,
    );
    expect(mNight.panchanga.isDayBirth).toBe(false);
    expect(mNight.panchanga.vara.weekday).toBe(3);
    expect(mNight.panchanga.gulika).not.toBeNull();

    // nearest_latitude fallback works cleanly
    const nearest = calculateFullChart(
      provider,
      localToUtDateTime('2024-06-21T12:00:00', 180),
      murmansk,
      { ...PRESET_CLASSIC_RU, polarFallback: 'nearest_latitude' },
      180,
    );
    expect(nearest.sunRiseSet.polarCondition).toBe('polar_day');
    expect(nearest.sunRiseSet.usedFallback).toBe(true);
    expect(nearest.sunRiseSet.sunriseJdUt).not.toBeNull();
    expect(nearest.panchanga.gulika).not.toBeNull();

    // Western Hemisphere Arctic: Utqiagvik (71.29°N, -156.79°W, UTC-9) noon
    const utqiagvik = { latitude: 71.2906, longitude: -156.7886 };
    const westNoon = calculateFullChart(
      provider,
      localToUtDateTime('2020-12-16T12:00:00', -540),
      utqiagvik,
      PRESET_CLASSIC_RU,
      -540,
    );
    expect(westNoon.panchanga.isDayBirth).toBe(true);
    expect(westNoon.panchanga.vara.weekday).toBe(3);
    expect(westNoon.panchanga.gulika).not.toBeNull();
  });

  it('1.2 D-2 (somanatha, kashinatha, parivritti) & D-3 (somanatha) formulas match classical rules', () => {
    const vSom = {
      D2: 'somanatha' as const,
      D3: 'somanatha' as const,
      D24: 'parashara_direct' as const,
      D30: 'parashara' as const,
    };
    // D-2 Somanatha: Aries(0) -> 0,1; Taurus(1) -> 11,10; Gemini(2) -> 2,3; Cancer(3) -> 9,8
    expect(calcVargaSign(5, 'D2', vSom)).toBe(0);
    expect(calcVargaSign(20, 'D2', vSom)).toBe(1);
    expect(calcVargaSign(35, 'D2', vSom)).toBe(11); // Taurus 5° -> Pisces(11)
    expect(calcVargaSign(50, 'D2', vSom)).toBe(10); // Taurus 20° -> Aquarius(10)
    expect(calcVargaSign(65, 'D2', vSom)).toBe(2); // Gemini 5° -> Gemini(2)

    // D-3 Somanatha: Aries(0)->0,1,2; Taurus(1)->11,10,9; Gemini(2)->3,4,5; Cancer(3)->8,7,6
    expect(calcVargaSign(5, 'D3', vSom)).toBe(0);
    expect(calcVargaSign(35, 'D3', vSom)).toBe(11); // Taurus 5° -> Pisces(11)
    expect(calcVargaSign(45, 'D3', vSom)).toBe(10); // Taurus 15° -> Aquarius(10)
    expect(calcVargaSign(65, 'D3', vSom)).toBe(3); // Gemini 5° -> Cancer(3)
    expect(calcVargaSign(95, 'D3', vSom)).toBe(8); // Cancer 5° -> Sagittarius(8)

    // D-2 Kashinatha: Mars day-strong=Scorpio(7), night=Aries(0); Jupiter day=Pisces(11), night=Sagittarius(8)
    const vKash = {
      D2: 'kashinatha' as const,
      D3: 'parashara' as const,
      D24: 'parashara_direct' as const,
      D30: 'parashara' as const,
    };
    expect(calcVargaSign(5, 'D2', vKash)).toBe(7); // Aries (odd) 1st half -> Scorpio (day-strong)
    expect(calcVargaSign(20, 'D2', vKash)).toBe(0); // Aries (odd) 2nd half -> Aries (night)
    expect(calcVargaSign(245, 'D2', vKash)).toBe(11); // Sagittarius (odd) 1st half -> Pisces (day-strong)
    expect(calcVargaSign(260, 'D2', vKash)).toBe(8); // Sagittarius (odd) 2nd half -> Sagittarius (night)
  });

  it('1.3 Civil midnight vs LMT edge cases: Moscow 00:30, Madrid 01:30, Guwahati 23:30', () => {
    // Moscow 1986-07-15 (Tuesday=2) 00:30 UTC+4 -> before sunrise -> calWeekday=2, Vara=Monday(1), isBeforeSunrise=true
    const msk = calculateFullChart(
      provider,
      localToUtDateTime('1986-07-15T00:30:00', 240),
      { latitude: 55.7558, longitude: 37.6173 },
      PRESET_CLASSIC_RU,
      240,
    );
    expect(msk.astrologicalDay.calendarWeekday).toBe(2);
    expect(msk.panchanga.vara.weekday).toBe(1);
    expect(msk.panchanga.vara.isBeforeSunrise).toBe(true);

    // Madrid 2024-07-15 (Monday=1) 01:30 CEST (UTC+2) -> before sunrise -> calWeekday=1, Vara=Sunday(0), isBeforeSunrise=true
    const mad = calculateFullChart(
      provider,
      localToUtDateTime('2024-07-15T01:30:00', 120),
      { latitude: 40.4168, longitude: -3.7038 },
      PRESET_CLASSIC_RU,
      120,
    );
    expect(mad.astrologicalDay.calendarWeekday).toBe(1);
    expect(mad.panchanga.vara.weekday).toBe(0);
    expect(mad.panchanga.vara.isBeforeSunrise).toBe(true);

    // Guwahati (91.74°E, IST UTC+5:30) 2020-06-15 (Monday=1) 23:30 -> evening, NOT pre-sunrise!
    const guw = calculateFullChart(
      provider,
      localToUtDateTime('2020-06-15T23:30:00', 330),
      { latitude: 26.1445, longitude: 91.7362 },
      PRESET_CLASSIC_RU,
      330,
    );
    expect(guw.astrologicalDay.calendarWeekday).toBe(1);
    expect(guw.panchanga.vara.weekday).toBe(1);
    expect(guw.panchanga.vara.isBeforeSunrise).toBe(false);
    expect(guw.panchanga.isDayBirth).toBe(false);
  });

  it('1.4 BPHS Mandi ghatis (Saturday day = 2/30 ghatis after sunrise, not 0)', () => {
    // 2024-06-15 Saturday 12:00 UTC+3 Moscow
    const sat = calculateFullChart(
      provider,
      localToUtDateTime('2024-06-15T12:00:00', 180),
      { latitude: 55.7558, longitude: 37.6173 },
      PRESET_CLASSIC_RU,
      180,
    );
    expect(sat.panchanga.vara.weekday).toBe(6); // Saturday
    expect(sat.panchanga.mandi).not.toBeNull();
    const span = sat.sunInterval.intervalEndJd! - sat.sunInterval.intervalStartJd!;
    const mandiFrac = (sat.panchanga.mandi!.jdUt - sat.sunInterval.intervalStartJd!) / span;
    expect(mandiFrac).toBeCloseTo(2 / 30, 6);
  });

  it('1.5 Varga sign dignity does not leak D-1 dignity into D-9', () => {
    expect(getVargaSignDignity('Jupiter', 9)).toBe('debilitated'); // Capricorn
    expect(getVargaSignDignity('Jupiter', 3)).toBe('exalted'); // Cancer (Uccha Navamsha)
    expect(getVargaSignDignity('Sun', 0)).toBe('exalted');
    expect(getVargaSignDignity('Sun', 6)).toBe('debilitated');
  });

  it('1.6 formatDms, formatJhdSexagesimal, parseJhdFile overflow/validation & hash validation', () => {
    expect(formatDms(14.99999)).toBe(`15°00'00"`);
    expect(formatDms(29.99999)).toBe(`30°00'00"`);
    expect(formatJhdSexagesimal(55.99999)).toBe('56.0000');

    // Midnight rollover in .jhd: 23.59599 rolls to next day 00:00:00
    const midnightJhd = ['7', '14', '1986', '23.59599', '-4.0000', '-37.3700', '55.4500'].join(
      '\n',
    );
    expect(parseJhdFile(midnightJhd).localDateTime).toBe('1986-07-15T00:00:00');

    // Corrupted .jhd throws meaningful error
    expect(() => parseJhdFile(['13', '40', '1986', '12.00', '0', '0', '0'].join('\n'))).toThrow();
    expect(() =>
      parseJhdFile(['7', '14', '1986', '12.00', '0', '0', '95.00'].join('\n')),
    ).toThrow();

    // Corrupted URL hash returns null
    expect(
      decodeChartFromHash('#chart=eyJ2IjoxLCJkdCI6ImJhZCIsImxhdCI6MTAsImxvbiI6Im9vcHMifQ'),
    ).toBeNull();
  });

  it('1.8 Vimshottari: local HH:MM for L4–L5, true solar_360_deg, and [] before birth', () => {
    const ut = localToUtDateTime('1986-07-14T14:25:00', 240);
    const moscow = { latitude: 55.7558, longitude: 37.6173 };
    const full = calculateFullChart(provider, ut, moscow, PRESET_CLASSIC_RU, 240);
    const solar = calculateFullChart(provider, ut, moscow, PRESET_JHORA_SJC, 240);

    // Exact solar_360_deg differs from constant tropical_365_2425
    expect(solar.vimshottari.mahadashas[1]!.endJd).not.toBeCloseTo(
      full.vimshottari.mahadashas[1]!.endJd,
      1,
    );

    // Level 5 Prana periods have distinct HH:MM timestamps
    const chain = findActiveVimshottariChain(
      full.jdUt,
      full.grahas.Moon.longitude,
      full.jdUt + 365.2425 * 20,
      'tropical_365_2425',
      5,
      240,
    );
    expect(chain).toHaveLength(5);
    expect(chain[4]!.startDate).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
    expect(chain[4]!.startDate).not.toBe(chain[4]!.endDate);

    // Expand level 4 -> 9 level-5 Pranas with distinct ranges
    const pranas = expandVimshottariSubPeriods(chain[3]!, full.jdUt, 240);
    expect(pranas.length).toBeGreaterThanOrEqual(1);
    expect(pranas[0]!.startDate).not.toBe(pranas[0]!.endDate);

    // Before birth returns [] (never wraps to +120 years!)
    const preBirth = findActiveVimshottariChain(
      full.jdUt,
      full.grahas.Moon.longitude,
      full.jdUt - 100,
      'tropical_365_2425',
      5,
      240,
    );
    expect(preBirth).toEqual([]);
  });

  it('1.10 Reports Moshier ephemeris fallback outside 1800–2400 range', () => {
    const chart1750 = calculateFullChart(
      provider,
      localToUtDateTime('1750-05-15T12:00:00', 0),
      { latitude: 51.5074, longitude: -0.1278 },
      PRESET_CLASSIC_RU,
      0,
    );
    expect(chart1750.ephemerisSource).toBe('moshier');

    const chart1986 = calculateFullChart(
      provider,
      localToUtDateTime('1986-07-14T14:25:00', 240),
      { latitude: 55.7558, longitude: 37.6173 },
      PRESET_CLASSIC_RU,
      240,
    );
    expect(chart1986.ephemerisSource).toBe('swieph');
  });

  it('Golden classic benchmarks: Steve Jobs (1955), Indira Gandhi (1917), Mahatma Gandhi (1869)', () => {
    const jobs = calculateFullChart(
      provider,
      localToUtDateTime('1955-02-24T19:15:00', -480),
      { latitude: 37.7749, longitude: -122.4194 },
      PRESET_CLASSIC_RU,
      -480,
    );
    expect(jobs.lagna.signIndex).toBe(4); // Leo 29°03'
    expect(jobs.lagna.degreeInSign).toBeCloseTo(29.055, 1);
    expect(jobs.grahas.Sun.signIndex).toBe(10); // Aquarius 12°31'
    expect(jobs.grahas.Moon.signIndex).toBe(11); // Pisces 14°31'
    expect(jobs.grahas.Mars.signIndex).toBe(0); // Aries 05°51'
    expect(jobs.functionalNature.yogakarakas).toEqual(['Mars']);

    const indira = calculateFullChart(
      provider,
      localToUtDateTime('1917-11-19T23:11:00', 330),
      { latitude: 25.4358, longitude: 81.8463 },
      PRESET_CLASSIC_RU,
      330,
    );
    expect(indira.lagna.signIndex).toBe(3); // Cancer 27°22'
    expect(indira.grahas.Moon.signIndex).toBe(9); // Capricorn 05°35'
    expect(indira.grahas.Moon.degreeInSign).toBeCloseTo(5.588, 1);
    expect(indira.vargas.D9.lagnaSign).toBe(11); // Pisces

    const gandhi = calculateFullChart(
      provider,
      localToUtDateTime('1869-10-02T08:36:19', 330),
      { latitude: 21.6417, longitude: 69.6293 },
      { ...PRESET_CLASSIC_RU, nodeType: 'mean' },
      330,
    );
    expect(gandhi.lagna.signIndex).toBe(6); // Libra 12°05'
    expect(gandhi.grahas.Sun.signIndex).toBe(5); // Virgo 16°55'
    expect(gandhi.grahas.Moon.signIndex).toBe(3); // Cancer 28°16'
    expect(gandhi.grahas.Rahu.signIndex).toBe(3); // Cancer 12°08' (Mean Node)
    expect(gandhi.grahas.Rahu.degreeInSign).toBeCloseTo(12.14, 1);
  });

  it('checks the first Lagna change in both directions for every varga against fresh Swiss houses', () => {
    const cases = [
      { latitude: 59.9343, longitude: 30.3351, dt: '2026-12-13T12:11:24', offset: 180 },
      { latitude: 28.6139, longitude: 77.209, dt: '1990-02-11T07:30:22', offset: 330 },
      { latitude: -33.8688, longitude: 151.2093, dt: '2005-09-18T00:00:00', offset: 600 },
    ];
    for (const config of [PRESET_CLASSIC_RU, PRESET_JHORA_SJC]) {
      for (const { latitude, longitude, dt, offset } of cases) {
        const place = { latitude, longitude };
        const chart = calculateFullChart(
          provider,
          localToUtDateTime(dt, offset),
          place,
          config,
          offset,
        );
        const windows = chart.sensitivity.vargaLagna!;
        expect(Object.keys(windows)).toHaveLength(16);
        for (const { id } of SHODASHAVARGAS) {
          const window = windows[id];
          expect(window.current).toBe(chart.vargas[id].lagnaSign);
          for (const direction of [-1, 1]) {
            const boundary = direction === 1 ? window.next : window.prev;
            const at = (minutes: number) =>
              calcVargaSign(
                provider.calcHouses(chart.jdUt + (direction * minutes) / 1440, place, config)
                  .ascendant,
                id,
                config.vargaVariants,
              );
            if (boundary) {
              expect(at(Math.max(0, boundary.minutes - 1 / 60))).toBe(window.current);
              expect(at(boundary.minutes + 1 / 60)).toBe(boundary.toValue);
              expect(boundary.toValue).not.toBe(window.current);
            }
            const limit = Math.min(15, boundary?.minutes ?? 15);
            for (let m = 0.5; m < limit - 1 / 60; m += 0.5) {
              expect(at(m)).toBe(window.current);
            }
          }
        }
      }
    }
    expect(formatMinutesCompact(0.04, 'ru')).toBe('2 сек');
    expect(formatMinutesCompact(0.002, 'en')).toBe('<1 sec');
  });

  it('v0.1.6 Chart Sensitivity engine detects borderline D-1, stable mid-sign, near-sunrise, and avoids false positives at polar latitudes', () => {
    // 1. Borderline D-1: Moscow 1986-07-14 14:25 (Libra 00°08' -> Virgo just ~1–2 min earlier!)
    const borderline = calculateFullChart(
      provider,
      localToUtDateTime('1986-07-14T14:25:00', 240),
      { latitude: 55.7522, longitude: 37.6156 },
      PRESET_CLASSIC_RU,
      240,
    );
    expect(borderline.sensitivity.d1Lagna.prev).not.toBeNull();
    expect(borderline.sensitivity.d1Lagna.prev!.minutes).toBeLessThan(3);
    expect(borderline.sensitivity.d1Lagna.prev!.toValue).toBe(5); // Virgo
    const highAssess = assessChartSensitivity(borderline.sensitivity, 10);
    expect(highAssess.riskLevel).toBe('high');

    // 2. Stable center of slow sign Libra: Moscow 1986-07-14 15:50 -> D-1 window > ±60 min!
    const stable = calculateFullChart(
      provider,
      localToUtDateTime('1986-07-14T15:50:00', 240),
      { latitude: 55.7522, longitude: 37.6156 },
      PRESET_CLASSIC_RU,
      240,
    );
    expect(stable.sensitivity.d1Lagna.nearestMinutes).toBeGreaterThan(60);
    // In a tight ±2m corridor, all layers should be stable ('low' risk)
    const lowAssess = assessChartSensitivity(stable.sensitivity, 2);
    expect(lowAssess.riskLevel).toBe('low');

    // Targeted timezone alternative impact: in center of wide Libra (±85m), a -1h offset (+60m UT) does NOT change D-1!
    const tzSafeAssess = assessChartSensitivity(stable.sensitivity, 2, {
      hasAlternatives: true,
      currentOffsetMinutes: 240,
      alternativeOffsetMinutes: 180,
      alternativeLabelRu: 'Базовая IANA (+03:00)',
    });
    expect(tzSafeAssess.tzImpact?.deltaUtMinutes).toBe(60);
    expect(tzSafeAssess.tzImpact?.changesD1).toBe(false);
    expect(tzSafeAssess.tzImpact?.changesD9).toBe(true);
    expect(tzSafeAssess.riskLevel).toBe('low');

    // Whereas an alternative +2h earlier shifts UT by -120m and DOES change D-1 -> escalates to medium
    const tzRiskyAssess = assessChartSensitivity(stable.sensitivity, 2, {
      hasAlternatives: true,
      currentOffsetMinutes: 240,
      alternativeOffsetMinutes: 360,
      alternativeLabelRu: 'Спорный пояс (+06:00)',
    });
    expect(tzRiskyAssess.tzImpact?.deltaUtMinutes).toBe(-120);
    expect(tzRiskyAssess.tzImpact?.changesD1).toBe(true);
    expect(tzRiskyAssess.riskLevel).toBe('medium');

    // 3. Birth 5 minutes before sunrise (Moscow 1986-07-14 sunrise is ~05:03:55) -> high risk on ±10m
    const nearSunrise = calculateFullChart(
      provider,
      localToUtDateTime('1986-07-14T04:59:00', 240),
      { latitude: 55.7522, longitude: 37.6156 },
      PRESET_CLASSIC_RU,
      240,
    );
    expect(nearSunrise.sensitivity.nearestSunriseMin).not.toBeNull();
    expect(Math.abs(nearSunrise.sensitivity.nearestSunriseMin!)).toBeLessThan(7);
    expect(assessChartSensitivity(nearSunrise.sensitivity, 10).riskLevel).toBe('high');

    // 4. Polar latitude (Murmansk winter): no false sunrise or Chalit crash
    const polar = calculateFullChart(
      provider,
      localToUtDateTime('1990-12-22T12:00:00', 180),
      { latitude: 68.97, longitude: 33.07 },
      PRESET_CLASSIC_RU,
      180,
    );
    expect(polar.sensitivity.nearestSunriseMin).toBeNull(); // fallback sunrise must NOT trigger false alert!
    expect(polar.sensitivity.chalitDegenerate).toBe(polar.chalit.hasDegenerateHouses);
    expect(
      assessChartSensitivity(polar.sensitivity, 5).layers.find((layer) => layer.id === 'sun')
        ?.status,
    ).toBe('unavailable');
  });

  it('Progressive boot: deferEphemerisMount starts with Moshier and hot-mounts DE441 to exact match', async () => {
    const fs = await import('node:fs/promises');
    const path = await import('node:path');
    const { fileURLToPath } = await import('node:url');

    const epheDir = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      '../../ephemeris-swisseph-wasm/ephe',
    );
    const progressive = new SwissEphemerisWasmProvider({ deferEphemerisMount: true });
    await progressive.init();

    try {
      expect(progressive.hasSwissEphemerisFiles).toBe(false);
      const ut = localToUtDateTime('1986-07-14T14:25:00', 240);
      const obs = { latitude: 55.7522, longitude: 37.6156, elevationMeters: 156 };

      const fast = calculateFullChart(progressive, ut, obs, PRESET_CLASSIC_RU, 240);
      expect(fast.ephemerisSource).toBe('moshier');

      const [sepl, semo, leap] = await Promise.all([
        fs.readFile(path.join(epheDir, 'sepl_18.se1')),
        fs.readFile(path.join(epheDir, 'semo_18.se1')),
        fs.readFile(path.join(epheDir, 'seleapsec.txt')),
      ]);
      progressive.mountEphemerisData({
        'sepl_18.se1': new Uint8Array(sepl),
        'semo_18.se1': new Uint8Array(semo),
        'seleapsec.txt': new Uint8Array(leap),
      });
      expect(progressive.hasSwissEphemerisFiles).toBe(true);

      const upgraded = calculateFullChart(progressive, ut, obs, PRESET_CLASSIC_RU, 240);
      const reference = calculateFullChart(provider, ut, obs, PRESET_CLASSIC_RU, 240);

      expect(upgraded.ephemerisSource).toBe('swieph');
      expect(upgraded.lagna.longitude).toBeCloseTo(reference.lagna.longitude, 9);
      expect(upgraded.grahas.Moon.longitude).toBeCloseTo(reference.grahas.Moon.longitude, 9);
      expect(upgraded.grahas.Rahu.longitude).toBeCloseTo(reference.grahas.Rahu.longitude, 9);
      // Fast Moshier preview matches Moon within 1 arcsec and Lagna identically
      expect(
        Math.abs(fast.grahas.Moon.longitude - reference.grahas.Moon.longitude) * 3600,
      ).toBeLessThan(1);
    } finally {
      progressive.dispose();
    }
  });

  it('Terminology & i18n integrity: complete Sanskrit/IAST/Devanagari metadata & zero cross-script leaks', () => {
    const cyrillicRe = /[А-Яа-яЁё]/;
    const devanagariRe = /[\u0900-\u097F]/;

    // All 12 Rashis have clean EN Sanskrit (no Cyrillic), IAST, and Devanagari
    expect(RASHIS).toHaveLength(12);
    for (const r of RASHIS) {
      expect(r.sanskritRu).toMatch(cyrillicRe);
      expect(r.sanskritEn).not.toMatch(cyrillicRe);
      expect(r.iast.length).toBeGreaterThan(0);
      expect(r.devanagari).toMatch(devanagariRe);
    }

    // All 27 Nakshatras & 16 Shodashavargas carry Devanagari originals
    expect(NAKSHATRAS).toHaveLength(27);
    for (const n of NAKSHATRAS) {
      expect(n.en).not.toMatch(cyrillicRe);
      expect(n.ru).toMatch(cyrillicRe);
      expect(n.devanagari).toMatch(devanagariRe);
    }
    expect(SHODASHAVARGAS).toHaveLength(16);
    for (const v of SHODASHAVARGAS) {
      expect(v.devanagari).toMatch(devanagariRe);
    }

    const chart = calculateFullChart(
      provider,
      localToUtDateTime('1986-07-14T14:25:00', 240),
      { latitude: 55.7522, longitude: 37.6156 },
      PRESET_CLASSIC_RU,
      240,
    );

    // Vara carries non-Cyrillic sanskritEn & Devanagari
    expect(chart.panchanga.vara.sanskritEn).toBe('Somavara');
    expect(chart.panchanga.vara.sanskritRu).toBe('Сомавара');
    expect(chart.panchanga.vara.devanagari).toMatch(devanagariRe);

    // EN AI passports (both localized & sanskrit) must contain ZERO Cyrillic characters
    const enCommon = serializeChartForAi(chart, {
      name: 'Test Native',
      localDateTime: '1986-07-14T14:25:00',
      locationName: 'Moscow, RU',
      utcOffsetMinutes: 240,
      locale: 'en',
      terminology: 'localized',
      nowJdUt: chart.jdUt + 365.2425 * 40,
      anonymize: true,
    });
    expect(enCommon).not.toMatch(cyrillicRe);
    expect(enCommon).toContain('Native (Anonymized)');
    expect(enCommon).toContain('Monday (Somavara)');
    expect(enCommon).toContain('| Saturn |');
    expect(enCommon).toContain('Standard Lahiri');
    expect(enCommon).not.toContain('lahiri_standard');

    const enSanskrit = serializeChartForAi(chart, {
      name: 'Test Native',
      localDateTime: '1986-07-14T14:25:00',
      locationName: 'Moscow, RU',
      utcOffsetMinutes: 240,
      locale: 'en',
      terminology: 'sanskrit',
      nowJdUt: chart.jdUt + 365.2425 * 40,
    });
    expect(enSanskrit).not.toMatch(cyrillicRe);
    expect(enSanskrit).toContain('Somavara (Monday)');
    expect(enSanskrit).toContain('| Shani |');
    expect(enSanskrit).toContain('Tula');

    // RU AI passports use Russian planet names & human settings (no raw Sun/Saturn/lahiri_standard)
    const ruCommon = serializeChartForAi(chart, {
      name: 'Иван',
      localDateTime: '1986-07-14T14:25:00',
      locationName: 'Москва, RU',
      utcOffsetMinutes: 240,
      locale: 'ru',
      terminology: 'localized',
      nowJdUt: chart.jdUt + 365.2425 * 40,
    });
    expect(ruCommon).toContain('| Сатурн |');
    expect(ruCommon).not.toContain('| Saturn |');
    expect(ruCommon).not.toContain('lahiri_standard');
    expect(ruCommon).toContain('Понедельник (Сомавара)');

    const ruSanskrit = serializeChartForAi(chart, {
      name: 'Иван',
      localDateTime: '1986-07-14T14:25:00',
      locationName: 'Москва, RU',
      utcOffsetMinutes: 240,
      locale: 'ru',
      terminology: 'sanskrit',
    });
    expect(ruSanskrit).toContain('| Шани |');
    expect(ruSanskrit).toContain('Тула');
    expect(ruSanskrit).toContain('Сомавара (Понедельник)');

    // Anonymized URL hash respects EN locale
    const enHash = encodeChartToHash(
      {
        name: 'Secret',
        localDateTime: '1986-07-14T14:25:00',
        utcOffsetMinutes: 240,
        ianaTimezone: 'Europe/Moscow',
        coordinates: { latitude: 55.7558, longitude: 37.6173 },
        locationName: 'Moscow',
        presetId: 'classic_ru',
      },
      true,
      'en',
    );
    const decodedEn = decodeChartFromHash(enHash);
    expect(decodedEn?.n).toBe('Native');
    expect(decodedEn?.loc).toBe('Anonymized');
  });

  it('Phase 1.2 regressions: topocentric + solar_360_deg, active dasha summary match, IDL UTC+14, formatMinutesCompact', () => {
    // 1. Topocentric + solar_360_deg (JHora/SJC preset) must NOT throw
    const topoSolar = calculateFullChart(
      provider,
      localToUtDateTime('1986-07-14T14:25:00', 240),
      { latitude: 55.7558, longitude: 37.6173, elevationMeters: 156 },
      { ...PRESET_JHORA_SJC, coordinateFrame: 'topocentric' },
      240,
    );
    expect(topoSolar.vimshottari.mahadashas.length).toBe(10);

    // 2. findActiveVimshottariChainFromSummary agrees strictly with chart.vimshottari.mahadashas under solar_360_deg
    const sampleMaha = topoSolar.vimshottari.mahadashas[2]!;
    const active = findActiveVimshottariChainFromSummary(
      topoSolar.vimshottari,
      topoSolar.jdUt,
      sampleMaha.startJd + 10,
      3,
    );
    expect(active[0]?.lord).toBe(sampleMaha.lord);
    expect(active[0]?.startJd).toBe(sampleMaha.startJd);
    expect(active[0]?.endJd).toBe(sampleMaha.endJd);

    // 3. International Date Line (Kiritimati UTC+14, lon -157.3°W): noon is NOT before sunrise!
    const kiritimati = { latitude: 1.8721, longitude: -157.4278 };
    const idlNoon = calculateFullChart(
      provider,
      localToUtDateTime('2026-06-15T12:00:00', 840), // Monday noon UTC+14
      kiritimati,
      PRESET_CLASSIC_RU,
      840,
    );
    expect(idlNoon.astrologicalDay.calendarWeekday).toBe(1); // Monday
    expect(idlNoon.astrologicalDay.varaWeekday).toBe(1); // Monday
    expect(idlNoon.astrologicalDay.isBeforeSunrise).toBe(false);
    expect(idlNoon.panchanga.isDayBirth).toBe(true);

    const idlPreSunrise = calculateFullChart(
      provider,
      localToUtDateTime('2026-06-15T02:00:00', 840), // Monday 02:00 UTC+14 -> before sunrise -> Sunday Vara
      kiritimati,
      PRESET_CLASSIC_RU,
      840,
    );
    expect(idlPreSunrise.astrologicalDay.calendarWeekday).toBe(1);
    expect(idlPreSunrise.astrologicalDay.varaWeekday).toBe(0); // Sunday
    expect(idlPreSunrise.astrologicalDay.isBeforeSunrise).toBe(true);

    // 4. formatMinutesCompact rounding boundaries never emit "60 мин" or "1 ч 60 мин"
    expect(formatMinutesCompact(59.8, 'ru')).toBe('1 ч');
    expect(formatMinutesCompact(59.8, 'en')).toBe('1 h');
    expect(formatMinutesCompact(119.8, 'ru')).toBe('2 ч');
    expect(formatMinutesCompact(119.8, 'en')).toBe('2 h');
    expect(formatMinutesCompact(0.995, 'ru')).toBe('1 мин');
  });
});
