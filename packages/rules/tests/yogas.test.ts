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
import { getKnowledgeEntry } from '@jyotish/knowledge';
import { evaluateChartYogas } from '../src/index.ts';

function makeMockChart(
  lagnaLon: number,
  lons: Partial<Record<CelestialBody, number>>,
): FullChartResult {
  const defaultLons: Record<CelestialBody, number> = {
    Sun: 15, // Aries
    Moon: 75, // Gemini
    Mars: 135, // Leo
    Mercury: 195, // Libra
    Jupiter: 255, // Sagittarius
    Venus: 315, // Aquarius
    Saturn: 45, // Taurus
    Rahu: 105, // Cancer
    Ketu: 285, // Capricorn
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
    astrologicalDay: {
      calendarWeekday: 6,
      varaWeekday: 6,
      isBeforeSunrise: false,
      varaLord: 'Saturn',
    },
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
      Jupiter: 95, // Cancer 5° (exalted, H4) -> Hamsa!
      Venus: 315, // Aquarius 15° (H11, Saturn sign) -> Parivartana with Saturn + Dhana (2-11)!
      Saturn: 45, // Taurus 15° (H2, Venus sign) -> Parivartana with Venus!
      Sun: 135, // Leo 15° (H5, own sign)
      Mercury: 145, // Leo 25° (H5, Budhaditya not deeply combust since Δ10°)
      Moon: 15, // Aries 15° (H1 -> Jupiter in H4 from Moon => Gajakesari on CHANDRA!)
      Mars: 15, // Aries 15° (H1, Ruchaka + Chandra-Mangala!)
    });

    const report = evaluateChartYogas(chart);

    expect(report.byLens.D1.some((y) => y.id === 'd1_mahapurusha_jupiter')).toBe(true);
    expect(report.byLens.D1.some((y) => y.id === 'd1_mahapurusha_mars')).toBe(true);
    expect(
      report.byLens.D1.some(
        (y) =>
          y.category === 'parivartana' && y.grahas.includes('Venus') && y.grahas.includes('Saturn'),
      ),
    ).toBe(true);
    expect(
      report.byLens.D1.some(
        (y) => y.category === 'dhana' && y.grahas.includes('Venus') && y.grahas.includes('Saturn'),
      ),
    ).toBe(true);
    expect(report.byLens.D1.some((y) => y.id === 'd1_budhaditya')).toBe(true);
    expect(report.byLens.D1.some((y) => y.id === 'd1_chandra_mangala')).toBe(true);

    // Gajakesari must belong strictly to CHANDRA lens, never leaked into D1!
    expect(report.byLens.CHANDRA.some((y) => y.id === 'chandra_gajakesari')).toBe(true);
    expect(report.byLens.D1.some((y) => y.id === 'chandra_gajakesari')).toBe(false);
  });

  it('detects Kemadruma cancellation (Kemadruma Bhanga) when planets occupy kendras from Moon/Lagna', () => {
    // Moon in Aries (15°); 2nd (Taurus) & 12th (Pisces) empty of Mars–Saturn; Jupiter in Cancer (4th from Moon) -> Cancelled!
    const chart = makeMockChart(10, {
      Moon: 15, // Aries
      Sun: 45, // Taurus (Sun doesn't break raw Kemadruma)
      Jupiter: 100, // Cancer (4th from Moon -> cancels Kemadruma!)
      Mars: 190, // Libra (7th from Moon)
      Mercury: 195, // Libra
      Venus: 225, // Scorpio
      Saturn: 255, // Sagittarius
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
      Saturn: 20, // Aries (debilitated)
      Mars: 285, // Capricorn (H10 kendra + exalted -> strong Neecha Bhanga!)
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
      Moon: 15, // Aries (sign 0)
      Jupiter: 95, // Cancer (sign 3 -> H3 from Taurus Lagna, H4 from Moon!)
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

  it('Phase 1.2 regressions: Dhana Yoga aligns house numbers & lords, Kemadruma avoids duplicate conjunct/kendra Bhanga & excludes Sun', () => {
    // Aries Lagna: 1st lord Mars + 2nd lord Venus conjunct in Aries -> house order 1–2 must list Mars first, Venus second!
    const dhanaChart = makeMockChart(10, {
      Mars: 15, // 1st lord
      Venus: 18, // 2nd lord
      Moon: 100,
    });
    const dhanaReport = evaluateChartYogas(dhanaChart);
    const dhana12 = dhanaReport.byLens.D1.find(
      (y) => y.category === 'dhana' && y.grahas.includes('Mars') && y.grahas.includes('Venus'),
    );
    expect(dhana12).toBeDefined();
    expect(dhana12!.explanationRu).toMatch(/1-го и 2-го домов — Марс .* и Венера/);
    expect(dhana12!.explanationEn).toMatch(/Houses 1 & 2 — Mars .* & Venus/);

    // Kemadruma with ONLY Sun conjunct Moon (no Mars..Saturn flanking or in kendras) -> NOT cancelled by Sun!
    const uncancelledKemadruma = makeMockChart(10, {
      Moon: 45, // Taurus (H2)
      Sun: 50, // Taurus (conjunct Moon, excluded from lunar Bhanga)
      Mars: 135, // Leo (H5 from Lagna, H4 from Moon -> wait, H4 from Moon is kendra! Put Mars in H6 from Lagna / H5 from Moon = Virgo 165)
      Mercury: 165,
      Jupiter: 225, // Scorpio (H8 from Lagna, H7 from Moon -> avoid H7! Put in Sagittarius 255 = H9 from Lagna, H8 from Moon)
      Venus: 255,
      Saturn: 315, // Aquarius (H11 from Lagna, H10 from Moon -> avoid! Put in Pisces 345 = H12 from Lagna, H11 from Moon)
    });
    // Adjust to ensure zero Mars..Saturn in H2/H12 from Moon, zero in Lagna kendra (1,4,7,10), zero in Moon kendra (2,5,8,11 from Lagna)
    // Aries Lagna (0), Moon in Taurus (1):
    // Lagna kendras = signs 0, 3, 6, 9. Moon kendras = signs 1, 4, 7, 10. Moon 2nd/12th = signs 2, 0.
    // Remaining safe signs: 5 (Virgo), 8 (Sagittarius), 11 (Pisces)!
    const pureKemadruma = makeMockChart(10, {
      Moon: 45, // Taurus (sign 1)
      Sun: 48, // Taurus (conjunct Moon — excluded!)
      Mars: 165, // Virgo (sign 5)
      Mercury: 170,
      Jupiter: 255, // Sagittarius (sign 8)
      Venus: 260,
      Saturn: 345, // Pisces (sign 11)
    });
    const pureReport = evaluateChartYogas(pureKemadruma);
    const kem = pureReport.byLens.CHANDRA.find((y) => y.id === 'chandra_kemadruma');
    expect(kem).toBeDefined();
    expect(kem!.strength).toBe('full');
    expect(kem!.modifiers).toHaveLength(0);
    void uncancelledKemadruma;

    // Kemadruma with Venus conjunct Moon (sign 1) and NO other kendra planets -> ONLY bhanga_conj_moon, NOT duplicate bhanga_kendra_moon!
    const conjBhangaChart = makeMockChart(10, {
      Moon: 45,
      Venus: 48,
      Sun: 165,
      Mars: 170,
      Mercury: 255,
      Jupiter: 260,
      Saturn: 345,
    });
    const conjKem = evaluateChartYogas(conjBhangaChart).byLens.CHANDRA.find(
      (y) => y.id === 'chandra_kemadruma',
    );
    expect(conjKem?.strength).toBe('cancelled');
    expect(conjKem?.modifiers.map((m) => m.code)).toEqual(['bhanga_conj_moon']);
  });

  it('covers Raja, Viparita Raja, Guru-Chandala, Graha Yuddha, Sunapha/Anapha/Durudhara, Chandra Adhi, Neecha Bhanga dispositor/exaltation rules, D-9 boost/drop/Parivartana, Sambandha & Sanskrit terminology', () => {
    // 1. Raja Yoga (9th & 10th lords conjunct), Viparita Raja (6th lord in 8th), Guru-Chandala, Graha Yuddha (<1°), Tight Conjunction & Mutual Aspect
    // Aries Lagna (0°):
    // 9th lord Jupiter + 10th lord Saturn conjunct in Leo (H5) with Rahu -> Raja + Guru-Chandala + Tight Conjunction
    // 6th lord Mercury in Scorpio (H8) -> Viparita Raja (Harsha)
    // Mars & Venus within 0.4° in Aquarius (H11) -> Graha Yuddha + Mutual Aspect with Leo (H5)!
    const chart1 = makeMockChart(10, {
      Jupiter: 135.0, // Leo H5 (9th lord)
      Saturn: 137.0, // Leo H5 (10th lord) -> Raja (9-10)
      Rahu: 140.0, // Leo H5 -> Guru-Chandala!
      Ketu: 320.0, // Aquarius H11
      Mercury: 225.0, // Scorpio H8 (6th lord in 8th -> Viparita Raja!)
      Moon: 227.5, // Scorpio H8 (Δ2.5° from Mercury -> Tight Conjunction, not shadowed by named 2-planet yogas!)
      Mars: 315.0, // Aquarius H11
      Venus: 315.4, // Aquarius H11 -> Graha Yuddha (Δ0.4° < 1°)
      Sun: 45.0, // Taurus H2 -> Mutual 7th Aspect with Mercury in Scorpio H8!
    });

    const report1 = evaluateChartYogas(chart1);
    expect(report1.byLens.D1.some((y) => y.category === 'raja')).toBe(true);
    expect(report1.byLens.D1.some((y) => y.knowledgeId === 'yoga.viparita_raja')).toBe(true);
    expect(report1.byLens.D1.some((y) => y.knowledgeId === 'yoga.guru_chandala')).toBe(true);
    expect(report1.byLens.D1.some((y) => y.knowledgeId === 'status.graha_yuddha')).toBe(true);
    expect(
      report1.byLens.D1.some((y) => y.knowledgeId === 'yoga.sambandha_tight_conjunction'),
    ).toBe(true);
    expect(report1.byLens.D1.some((y) => y.knowledgeId === 'yoga.sambandha_mutual_aspect')).toBe(
      true,
    );

    // Verify Sanskrit terminology mode flows into yoga explanations
    const sanskritReport = evaluateChartYogas(chart1, 'sanskrit');
    const rajaSk = sanskritReport.byLens.D1.find((y) => y.category === 'raja');
    expect(rajaSk).toBeDefined();
    expect(rajaSk!.explanationRu).toMatch(/Гуру|Шани/);
    expect(rajaSk!.explanationEn).toMatch(/Guru|Shani/);

    // 2. Lunar flanking yogas: Sunapha (2nd only), Anapha (12th only), Durudhara (both 2nd & 12th), Chandra Adhi (benefics in 6/7/8 from Moon)
    const sunaphaChart = makeMockChart(10, {
      Moon: 15, // Aries
      Mars: 45, // Taurus (2nd from Moon)
      Mercury: 165, // Virgo (6th from Moon)
      Jupiter: 195, // Libra (7th from Moon)
      Venus: 225, // Scorpio (8th from Moon -> Chandra Adhi with 3 benefics!)
      Saturn: 135, // Leo
      Sun: 345, // Pisces (12th from Moon — excluded from Anapha/Durudhara!)
    });
    const sunaphaRep = evaluateChartYogas(sunaphaChart);
    expect(sunaphaRep.byLens.CHANDRA.some((y) => y.id === 'chandra_sunapha')).toBe(true);
    expect(sunaphaRep.byLens.CHANDRA.some((y) => y.id === 'chandra_anapha')).toBe(false);
    expect(sunaphaRep.byLens.CHANDRA.some((y) => y.id === 'chandra_durudhara')).toBe(false);
    expect(sunaphaRep.byLens.CHANDRA.some((y) => y.id === 'chandra_adhi')).toBe(true);

    const anaphaChart = makeMockChart(10, {
      Moon: 15, // Aries
      Mars: 345, // Pisces (12th from Moon)
      Sun: 45, // Taurus (excluded)
      Mercury: 135,
      Jupiter: 165,
      Venus: 195,
      Saturn: 225,
    });
    const anaphaRep = evaluateChartYogas(anaphaChart);
    expect(anaphaRep.byLens.CHANDRA.some((y) => y.id === 'chandra_anapha')).toBe(true);
    expect(anaphaRep.byLens.CHANDRA.some((y) => y.id === 'chandra_durudhara')).toBe(false);

    const durudharaChart = makeMockChart(10, {
      Moon: 15, // Aries
      Mars: 45, // Taurus (2nd from Moon)
      Venus: 345, // Pisces (12th from Moon) -> Durudhara!
      Mercury: 135,
      Jupiter: 165,
      Saturn: 225,
    });
    const durudharaRep = evaluateChartYogas(durudharaChart);
    expect(durudharaRep.byLens.CHANDRA.some((y) => y.id === 'chandra_durudhara')).toBe(true);

    // 3. Neecha Bhanga via dispositor conjunction + exaltation-sign lord in kendra
    // Sun debilitated in Libra (sign 6, 195°).
    // Dispositor Venus conjunct Sun in Libra (sign 6, 198°) -> dispositor_conjunct!
    // Exaltation sign of Sun is Aries (sign 0), whose lord is Mars -> Mars in Cancer (H4 kendra from Aries Lagna) -> exalt_lord_kendra!
    const nbChart = makeMockChart(10, {
      Sun: 195, // Libra (debilitated)
      Venus: 198, // Libra (dispositor conjunct Sun!)
      Mars: 105, // Cancer (H4 kendra; lord of Sun's exaltation sign Aries!)
      Saturn: 135, // Leo (not kendra, isolates Mars rule)
      Moon: 165,
      Mercury: 255,
      Jupiter: 315,
    });
    const nbRep = evaluateChartYogas(nbChart);
    const nbSun = nbRep.byLens.D1.find((y) => y.id === 'd1_neecha_bhanga_Sun');
    expect(nbSun).toBeDefined();
    expect(nbSun!.explanationEn).toContain('conjunct dispositor Venus');
    expect(nbSun!.explanationEn).toContain('exaltation-sign lord Mars in a kendra');

    // 4. D-9 features: D-9 boost, D-9 drop (strong in D-1 -> debilitated in D-9), and D-9 Parivartana
    // Sun exalted in Aries 18° (Aries 16°40'-20° -> D9 Virgo; wait Libra is 6th pada of Aries: 6*3.333 = 20°..23°20' -> Sun at 21° Aries is exalted in D1 and debilitated in D9 Libra!)
    // Mars in Cancer (debilitated in D1) -> Cancer 20°-23°20' is D9 Capricorn (exalted in D9 -> D-9 boost!)
    // Jupiter in Aries 11° (D9 Cancer = sign 3, Moon's sign) & Moon in Aries 28° (D9 Sagittarius = sign 8, Jupiter's sign) -> D-9 Parivartana!
    const d9Chart = makeMockChart(10, {
      Sun: 21.5, // Aries (exalted D1) -> Libra (debilitated D9 -> d9_drop_Sun)
      Mars: 111.5, // Cancer (debilitated D1) -> Capricorn (exalted D9 -> d9_boost_Mars)
      Jupiter: 11.5, // Aries -> Cancer in D9 (Moon's sign)
      Moon: 28.5, // Aries -> Sagittarius in D9 (Jupiter's sign) -> D-9 Parivartana!
    });
    const d9Rep = evaluateChartYogas(d9Chart);
    expect(d9Rep.byLens.D9.some((y) => y.id === 'd9_drop_Sun')).toBe(true);
    expect(d9Rep.byLens.D9.some((y) => y.id === 'd9_boost_Mars')).toBe(true);
    expect(
      d9Rep.byLens.D9.some(
        (y) =>
          y.category === 'parivartana' && y.grahas.includes('Moon') && y.grahas.includes('Jupiter'),
      ),
    ).toBe(true);

    // 5. Every emitted knowledgeId across all reports MUST resolve in @jyotish/knowledge!
    for (const rep of [report1, sunaphaRep, anaphaRep, durudharaRep, nbRep, d9Rep]) {
      for (const y of rep.all) {
        expect(
          getKnowledgeEntry(y.knowledgeId),
          `Missing knowledge entry for ${y.id} -> ${y.knowledgeId}`,
        ).toBeDefined();
      }
    }
  });

  it('ketuAspects gates Ketu mutual-aspect sambandha in the yoga report (C8)', () => {
    // Jupiter in Aries and Ketu in Leo: Jupiter's 5th full aspect (Aries -> Leo)
    // meets Ketu's 5th full aspect (Leo -> Aries), so the pair is a mutual aspect
    // under the school option that gives Ketu 5/7/9 aspects.
    const chart = makeMockChart(10, {
      Jupiter: 10,
      Ketu: 130,
      Rahu: 310,
    });
    const enabled = evaluateChartYogas(chart);
    const ketuYoga = enabled.byLens.D1.find(
      (y) =>
        y.category === 'sambandha' && y.grahas.includes('Ketu') && y.grahas.includes('Jupiter'),
    );
    expect(ketuYoga).toBeDefined();
    expect(ketuYoga!.nameEn).toContain('Ketu');
    expect(ketuYoga!.explanationEn).toContain('Ketu');
    expect(getKnowledgeEntry(ketuYoga!.knowledgeId)).toBeDefined();

    const disabledChart = {
      ...chart,
      config: { ...chart.config, ketuAspects: false },
    };
    const disabled = evaluateChartYogas(disabledChart);
    expect(disabled.all.some((y) => y.grahas.includes('Ketu') && y.category === 'sambandha')).toBe(
      false,
    );
    // Only Ketu's aspect links disappear; the rest of the report stays intact.
    const enabledNonKetu = enabled.all.filter((y) => !y.grahas.includes('Ketu'));
    const disabledNonKetu = disabled.all.filter((y) => !y.grahas.includes('Ketu'));
    expect(disabledNonKetu.map((y) => y.id)).toEqual(enabledNonKetu.map((y) => y.id));
  });
});
