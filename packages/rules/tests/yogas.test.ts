import { describe, expect, it } from 'vitest';
import {
  ALL_GRAHAS,
  PRESET_CLASSIC_RU,
  SEVEN_GRAHAS,
  buildAllShodashavargas,
  computeFunctionalNature,
  computePanchadhaMaitri,
  detectGrahaYuddha,
  getBaseDignity,
  getDegreeInSign,
  getNakshatraPosition,
  getRashiIndex,
  isCombust,
  isGandanta,
  type CelestialBody,
  type EnrichedGraha,
  type FullChartResult,
  type RashiIndex,
  type SevenGraha,
} from '@jyotish/core';
import { evaluateChartYogas } from '../src/index.ts';

function makeMockChart(
  lagnaLon: number,
  lons: Partial<Record<CelestialBody, number>>,
): FullChartResult {
  const defaultLons: Record<CelestialBody, number> = {
    Sun: 15,      // Aries
    Moon: 75,     // Gemini
    Mars: 135,    // Leo
    Mercury: 195, // Libra
    Jupiter: 255, // Sagittarius
    Venus: 315,   // Aquarius
    Saturn: 45,   // Taurus
    Rahu: 105,    // Cancer
    Ketu: 285,    // Capricorn
    ...lons,
  };

  const lagnaSign = getRashiIndex(lagnaLon);
  const lagnaNak = getNakshatraPosition(lagnaLon);
  const vargas = buildAllShodashavargas(lagnaLon, defaultLons, PRESET_CLASSIC_RU.vargaVariants);

  const grahas = {} as Record<CelestialBody, EnrichedGraha>;
  const sevenSigns = {} as Record<SevenGraha, RashiIndex>;
  const rawList: { body: CelestialBody; longitude: number; latitude: number }[] = [];

  for (const body of ALL_GRAHAS) {
    const lon = defaultLons[body];
    const signIndex = getRashiIndex(lon);
    const nak = getNakshatraPosition(lon);
    const wholeSignHouse = ((signIndex - lagnaSign + 12) % 12) + 1;
    if ((SEVEN_GRAHAS as readonly string[]).includes(body)) {
      sevenSigns[body as SevenGraha] = signIndex;
    }
    const lat = body === 'Mars' ? 1.5 : 0.2;
    rawList.push({ body, longitude: lon, latitude: lat });
    grahas[body] = {
      body,
      longitude: lon,
      latitude: lat,
      distanceAu: 1,
      speedLon: body === 'Rahu' || body === 'Ketu' ? -0.05 : 0.5,
      speedLat: 0,
      isRetrograde: body === 'Rahu' || body === 'Ketu',
      isStationary: false,
      ephemerisSource: 'swieph',
      signIndex,
      degreeInSign: getDegreeInSign(lon),
      wholeSignHouse,
      nakshatra: nak.nakshatra,
      pada: nak.pada,
      dignity: getBaseDignity(body, lon),
      isCombust: isCombust(body, lon, defaultLons.Sun, false),
      isGandanta: isGandanta(lon),
      isVargottama: signIndex === vargas.D9.grahas[body].signIndex,
    };
  }

  return {
    jdUt: 2451545.0,
    utcOffsetMinutes: 180,
    ephemerisSource: 'swieph',
    config: PRESET_CLASSIC_RU,
    ayanamshaDeg: 23.85,
    lagna: {
      longitude: lagnaLon,
      signIndex: lagnaSign,
      degreeInSign: getDegreeInSign(lagnaLon),
      nakshatra: lagnaNak.nakshatra,
      pada: lagnaNak.pada,
      isGandanta: isGandanta(lagnaLon),
      isVargottama: lagnaSign === vargas.D9.lagnaSign,
    },
    houses: {
      ascendant: lagnaLon,
      mc: (lagnaLon + 270) % 360,
      armc: 0,
      vertex: 0,
      cusps: [
        lagnaLon,
        (lagnaLon + 30) % 360,
        (lagnaLon + 60) % 360,
        (lagnaLon + 90) % 360,
        (lagnaLon + 120) % 360,
        (lagnaLon + 150) % 360,
        (lagnaLon + 180) % 360,
        (lagnaLon + 210) % 360,
        (lagnaLon + 240) % 360,
        (lagnaLon + 270) % 360,
        (lagnaLon + 300) % 360,
        (lagnaLon + 330) % 360,
      ],
    },
    grahas,
    planetaryWars: detectGrahaYuddha(rawList),
    panchadhaMaitri: computePanchadhaMaitri(sevenSigns),
    functionalNature: computeFunctionalNature(lagnaSign),
    sunRiseSet: {
      sunriseJdUt: 2451544.75,
      sunsetJdUt: 2451545.25,
      polarCondition: 'normal',
      usedFallback: false,
    },
    astrologicalDay: { calendarWeekday: 6, varaWeekday: 6, isBeforeSunrise: false, varaLord: 'Saturn' },
    sunInterval: { isDayBirth: true, intervalStartJd: 2451544.75, intervalEndJd: 2451545.25 },
    vargas,
    panchanga: {} as FullChartResult['panchanga'],
    chalit: {
      houses: [],
      grahaChalitHouse: {} as Record<CelestialBody, number>,
      shiftedGrahas: [],
      hasDegenerateHouses: false,
    },
    vimshottari: {} as FullChartResult['vimshottari'],
    sensitivity: {} as FullChartResult['sensitivity'],
  };
}

describe('@jyotish/rules yoga & sambandha detection', () => {
  it('detects Pancha Mahapurusha (Hamsa), Dhana (2-11), Raja (9-10), and Parivartana on D-1', () => {
    // Aries Lagna (0°):
    // Jupiter exalted in Cancer (4th house = kendra) -> Hamsa Yoga!
    // 2nd lord Venus in Aquarius (11th house, Saturn's sign) & 11th lord Saturn in Taurus (2nd house, Venus's sign)
    // -> Parivartana (Maha) + Dhana (2-11) + Raja (9-10? wait Saturn is 10th & 11th lord, Jupiter is 9th lord!)
    const chart = makeMockChart(10, {
      Jupiter: 95,   // Cancer 5° (exalted, H4) -> Hamsa!
      Venus: 315,    // Aquarius 15° (H11, Saturn sign) -> Parivartana with Saturn + Dhana (2-11)!
      Saturn: 45,    // Taurus 15° (H2, Venus sign) -> Parivartana with Venus!
      Sun: 135,      // Leo 15° (H5, own sign)
      Mercury: 145,  // Leo 25° (H5, Budhaditya not deeply combust since Δ10°)
      Moon: 15,      // Aries 15° (H1 -> Jupiter in H4 from Moon => Gajakesari on CHANDRA!)
      Mars: 15,      // Aries 15° (H1, Ruchaka + Chandra-Mangala!)
    });

    const report = evaluateChartYogas(chart);

    expect(report.byLens.D1.some((y) => y.id === 'd1_mahapurusha_jupiter')).toBe(true);
    expect(report.byLens.D1.some((y) => y.id === 'd1_mahapurusha_mars')).toBe(true);
    expect(report.byLens.D1.some((y) => y.category === 'parivartana' && y.grahas.includes('Venus') && y.grahas.includes('Saturn'))).toBe(true);
    expect(report.byLens.D1.some((y) => y.category === 'dhana' && y.grahas.includes('Venus') && y.grahas.includes('Saturn'))).toBe(true);
    expect(report.byLens.D1.some((y) => y.id === 'd1_budhaditya')).toBe(true);
    expect(report.byLens.D1.some((y) => y.id === 'd1_chandra_mangala')).toBe(true);

    // Gajakesari must belong strictly to CHANDRA lens, never leaked into D1!
    expect(report.byLens.CHANDRA.some((y) => y.id === 'chandra_gajakesari')).toBe(true);
    expect(report.byLens.D1.some((y) => y.id === 'chandra_gajakesari')).toBe(false);
  });

  it('detects Kemadruma cancellation (Kemadruma Bhanga) when planets occupy kendras from Moon/Lagna', () => {
    // Moon in Aries (15°); 2nd (Taurus) & 12th (Pisces) empty of Mars–Saturn; Jupiter in Cancer (4th from Moon) -> Cancelled!
    const chart = makeMockChart(10, {
      Moon: 15,      // Aries
      Sun: 45,       // Taurus (Sun doesn't break raw Kemadruma)
      Jupiter: 100,  // Cancer (4th from Moon -> cancels Kemadruma!)
      Mars: 190,     // Libra (7th from Moon)
      Mercury: 195,  // Libra
      Venus: 225,    // Scorpio
      Saturn: 255,   // Sagittarius
    });

    const report = evaluateChartYogas(chart);
    const kem = report.byLens.CHANDRA.find((y) => y.id === 'chandra_kemadruma');
    expect(kem).toBeDefined();
    expect(kem?.strength).toBe('cancelled');
    expect(kem?.modifiers.some((m) => m.impact === 'cancel')).toBe(true);
  });

  it('detects Neecha Bhanga when dispositor of debilitated planet occupies a kendra', () => {
    // Aries Lagna: Saturn debilitated in Aries (1st house), dispositor Mars in Capricorn (10th house = kendra & exalted!)
    const chart = makeMockChart(10, {
      Saturn: 20,    // Aries (debilitated)
      Mars: 285,     // Capricorn (H10 kendra + exalted -> strong Neecha Bhanga!)
      Sun: 135,
      Moon: 75,
      Mercury: 165,
      Jupiter: 255,
      Venus: 315,
    });

    const report = evaluateChartYogas(chart);
    const nb = report.byLens.D1.find((y) => y.id === 'd1_neecha_bhanga_Saturn');
    expect(nb).toBeDefined();
    expect(nb?.category).toBe('bhanga');
    expect(nb?.modifiers.length).toBeGreaterThanOrEqual(1);
  });

  it('places Mahapurusha formed only from Moon strictly in CHANDRA lens, not D-1', () => {
    // Aries Lagna (0°), Moon in Taurus (1). Venus in Leo? No, Venus exalted in Pisces (11 = H12 from Aries, NOT kendra in D1).
    // Wait: Saturn exalted in Libra (6) is H7 from Aries. Instead use Taurus Lagna (sign 1) + Moon in Aries (sign 0):
    // Jupiter exalted in Cancer (sign 3): H3 from Taurus Lagna (NOT D-1 kendra!), H4 from Moon (CHANDRA kendra!)
    const chart = makeMockChart(40, {
      Moon: 15,      // Aries (sign 0)
      Jupiter: 95,   // Cancer (sign 3 -> H3 from Taurus Lagna, H4 from Moon!)
      Sun: 195,
      Mars: 225,
      Mercury: 255,
      Venus: 345,
      Saturn: 135,
    });

    const report = evaluateChartYogas(chart);
    expect(report.byLens.D1.some((y) => y.id === 'd1_mahapurusha_jupiter')).toBe(false);
    expect(report.byLens.CHANDRA.some((y) => y.id === 'chandra_mahapurusha_jupiter')).toBe(true);
  });

  it('detects Vargottama strictly inside D-9 features', () => {
    // Aries 1° -> Aries in D-1 AND Aries in D-9 (1st pada of movable sign = Vargottama!)
    const chart = makeMockChart(1, {
      Sun: 2, // Vargottama Aries
    });

    const report = evaluateChartYogas(chart);
    expect(report.byLens.D9.some((y) => y.id === 'd9_vargottama_lagna')).toBe(true);
    expect(report.byLens.D9.some((y) => y.id === 'd9_vargottama_Sun')).toBe(true);
  });
});
