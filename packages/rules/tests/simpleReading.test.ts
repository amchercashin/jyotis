import { readFileSync } from 'node:fs';
import {
  ALL_GRAHAS,
  assessChartSensitivity,
  buildAllShodashavargas,
  calculateVimshottariMahadashas,
  type CelestialBody,
  type ChartSensitivity,
  computeFunctionalNature,
  computePanchadhaMaitri,
  detectGrahaYuddha,
  type EnrichedGraha,
  type FullChartResult,
  findActiveVimshottariChainFromSummary,
  getBaseDignity,
  getDegreeInSign,
  getNakshatraPosition,
  getRashiIndex,
  isCombust,
  isGandanta,
  PRESET_CLASSIC_RU,
  type RashiIndex,
  SEVEN_GRAHAS,
  type SevenGraha,
} from '@jyotish/core';
import {
  ALL_KNOWLEDGE_ENTRIES,
  doesPassageMatchVerseRef,
  parseVerseRanges,
  type SourceRef,
  validateChapterDoc,
} from '@jyotish/knowledge';
import { describe, expect, it } from 'vitest';
import {
  aspectsSourceRef,
  buildSimpleReading,
  dignitySourceRef,
  GRAHA_IN_HOUSE,
  GRAHA_PROFILES,
  gandantaSourceRef,
  getSimpleNakshatraTheme,
  grahaSourceRef,
  HOUSE_PROFILES,
  houseEvaluationSourceRef,
  houseLordInHouseSourceRef,
  houseSourceRef,
  LORD_IN_HOUSE,
  makeCitation,
  nakshatraMuhurtaSourceRef,
  RASHI_PROFILES,
  rashiSourceRef,
  vimshottariSourceRef,
} from '../src/simpleReading/index.ts';

const TEXTS_DIR = new URL('../../knowledge/texts/', import.meta.url);

function loadBundledChapter(treatiseId: 'bphs' | 'muhurta_chintamani', chapter: number) {
  const raw = JSON.parse(
    readFileSync(new URL(`${treatiseId}/ch-${chapter}.json`, TEXTS_DIR), 'utf8'),
  );
  return validateChapterDoc(raw);
}

function makeFixtureChart(opts: {
  jdUt: number;
  utcOffsetMinutes: number;
  lagnaLon: number;
  lons: Record<CelestialBody, number>;
  sensitivity: ChartSensitivity;
}): FullChartResult {
  const { jdUt, utcOffsetMinutes, lagnaLon, lons, sensitivity } = opts;
  const lagnaSign = getRashiIndex(lagnaLon);
  const lagnaNak = getNakshatraPosition(lagnaLon);
  const vargas = buildAllShodashavargas(lagnaLon, lons, PRESET_CLASSIC_RU.vargaVariants);

  const grahas = {} as Record<CelestialBody, EnrichedGraha>;
  const sevenSigns = {} as Record<SevenGraha, RashiIndex>;
  const rawList: { body: CelestialBody; longitude: number; latitude: number }[] = [];

  for (const body of ALL_GRAHAS) {
    const lon = lons[body];
    const signIndex = getRashiIndex(lon);
    const nak = getNakshatraPosition(lon);
    const wholeSignHouse = ((signIndex - lagnaSign + 12) % 12) + 1;
    if ((SEVEN_GRAHAS as readonly string[]).includes(body)) {
      sevenSigns[body as SevenGraha] = signIndex;
    }
    rawList.push({ body, longitude: lon, latitude: 0.2 });
    grahas[body] = {
      body,
      longitude: lon,
      latitude: 0.2,
      distanceAu: 1,
      speedLon: body === 'Rahu' || body === 'Ketu' ? -0.05 : 0.8,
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
      isCombust: isCombust(body, lon, lons.Sun, false),
      isGandanta: isGandanta(lon),
      isVargottama: signIndex === vargas.D9.grahas[body].signIndex,
    };
  }

  return {
    jdUt,
    utcOffsetMinutes,
    ephemerisSource: 'swieph',
    config: PRESET_CLASSIC_RU,
    ayanamshaDeg: 22.14,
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
      sunriseJdUt: jdUt - 0.2,
      sunsetJdUt: jdUt + 0.3,
      polarCondition: 'normal',
      usedFallback: false,
    },
    astrologicalDay: {
      calendarWeekday: 5,
      varaWeekday: 5,
      isBeforeSunrise: false,
      varaLord: 'Venus',
    },
    sunInterval: {
      isDayBirth: true,
      intervalStartJd: jdUt - 0.2,
      intervalEndJd: jdUt + 0.3,
    },
    vargas,
    panchanga: {} as FullChartResult['panchanga'],
    chalit: {
      houses: [],
      grahaChalitHouse: {} as Record<CelestialBody, number>,
      shiftedGrahas: [],
      hasDegenerateHouses: false,
    },
    vimshottari: calculateVimshottariMahadashas(
      jdUt,
      lons.Moon,
      PRESET_CLASSIC_RU.dashaYearLength,
      utcOffsetMinutes,
    ),
    sensitivity,
  };
}

// Albert Einstein (1879-03-14 11:30 LMT, Ulm — exact Swiss Ephemeris Classic RU longitudes)
const EINSTEIN_CHART = makeFixtureChart({
  jdUt: 2407422.9514,
  utcOffsetMinutes: 39.9504,
  lagnaLon: 79.4731, // Gemini 19°28'23"
  lons: {
    Sun: 331.3336, // Pisces 01°20'01"
    Moon: 232.3522, // Scorpio 22°21'08" (Jyeshtha p2, debilitated)
    Mars: 274.74, // Capricorn 04°44'24" (exalted)
    Mercury: 340.9697, // Pisces 10°58'11" (debilitated + combust Δ9.6°)
    Jupiter: 305.31, // Aquarius 05°18'36"
    Venus: 354.8108, // Pisces 24°48'39" (exalted -> Malavya + cancels Mercury & Moon)
    Saturn: 342.0156, // Pisces 12°00'56" (combust + 9<->10 Parivartana with Jupiter)
    Rahu: 280.5569, // Capricorn 10°33'25"
    Ketu: 100.5569, // Cancer 10°33'25"
  },
  sensitivity: {
    d1Lagna: { current: 2, prev: null, next: null, nearestMinutes: 52.8, maxSearchMin: 90 },
    d9Lagna: { current: 8, prev: null, next: null, nearestMinutes: 2.6, maxSearchMin: 90 },
    d10Lagna: { current: 2, prev: null, next: null, nearestMinutes: 7.1, maxSearchMin: 90 },
    moonSign: { current: 7, prev: null, next: null, nearestMinutes: 360, maxSearchMin: 720 },
    moonNakshatra: { current: 17, prev: null, next: null, nearestMinutes: 180, maxSearchMin: 720 },
    chalitShifts: [],
    chalitDegenerate: false,
    nearestSunriseMin: 280,
    nearestSunsetMin: null,
    dashaShiftDaysPerMin: 4.6,
  },
});

// Elon Musk (1971-06-28 07:30 +02:00, Pretoria — Rahu MD / Sun AD on 2026-12-17)
const MUSK_CHART = makeFixtureChart({
  jdUt: 2441130.7292,
  utcOffsetMinutes: 120,
  lagnaLon: 80.1, // Gemini 20°06'
  lons: {
    Sun: 72.5, // Gemini (1st house)
    Moon: 137.0, // Leo (3rd house, Purva Phalguni -> Rahu MD in 2012-2030)
    Mars: 295.0, // Capricorn (8th house, exalted)
    Mercury: 82.0, // Gemini (1st house, own sign)
    Jupiter: 215.0, // Scorpio (6th house)
    Venus: 56.0, // Taurus (12th house, own sign)
    Saturn: 38.0, // Taurus (12th house)
    Rahu: 293.0, // Capricorn (8th house, conjunct Mars)
    Ketu: 113.0, // Cancer (2nd house)
  },
  sensitivity: {
    d1Lagna: { current: 2, prev: null, next: null, nearestMinutes: 40, maxSearchMin: 90 },
    d9Lagna: { current: 9, prev: null, next: null, nearestMinutes: 12, maxSearchMin: 90 },
    d10Lagna: { current: 2, prev: null, next: null, nearestMinutes: 12, maxSearchMin: 90 },
    moonSign: { current: 4, prev: null, next: null, nearestMinutes: 400, maxSearchMin: 720 },
    moonNakshatra: { current: 10, prev: null, next: null, nearestMinutes: 200, maxSearchMin: 720 },
    chalitShifts: [],
    chalitDegenerate: false,
    nearestSunriseMin: 40,
    nearestSunsetMin: null,
    dashaShiftDaysPerMin: 1.2,
  },
});

describe('@jyotish/rules/simple-reading dictionaries and verified treatise citations', () => {
  it('provides complete bilingual entries for 9 grahas, 12 rashis, 12 houses, 108 graha×house, and 144 lord×house', () => {
    for (const body of ALL_GRAHAS) {
      const prof = GRAHA_PROFILES[body];
      expect(prof.archetype.ru.length).toBeGreaterThan(25);
      expect(prof.archetype.en.length).toBeGreaterThan(25);
      expect(prof.periodFlavor.ru.length).toBeGreaterThan(15);
      expect(prof.aspectTone.en.length).toBeGreaterThan(15);
      for (let h = 1; h <= 12; h++) {
        const entry = GRAHA_IN_HOUSE[body][h];
        expect(entry, `Missing GRAHA_IN_HOUSE[${body}][${h}]`).toBeDefined();
        expect(entry!.ru.length).toBeGreaterThan(30);
        expect(entry!.en.length).toBeGreaterThan(30);
      }
    }

    for (let s = 0; s < 12; s++) {
      const rp = RASHI_PROFILES[s as RashiIndex];
      expect(rp.lagnaStyle.ru.length).toBeGreaterThan(25);
      expect(rp.moonStyle.en.length).toBeGreaterThan(25);
    }

    for (let h = 1; h <= 12; h++) {
      const hp = HOUSE_PROFILES[h]!;
      expect(hp.title.ru.length).toBeGreaterThan(5);
      expect(hp.scope.ru.length).toBeGreaterThan(25);
      expect(hp.scope.en.length).toBeGreaterThan(25);
      for (let to = 1; to <= 12; to++) {
        const pair = LORD_IN_HOUSE[h]![to];
        expect(pair, `Missing LORD_IN_HOUSE[${h}][${to}]`).toBeDefined();
        expect(pair!.ru.length).toBeGreaterThan(30);
        expect(pair!.en.length).toBeGreaterThan(30);
      }
    }
  });

  it('resolves 100% of bundled BPHS and Muhurta Chintamani citations against pinned corpus chapters and verses', () => {
    const refs: SourceRef[] = [
      ...ALL_GRAHAS.map((b) => grahaSourceRef(b)),
      dignitySourceRef(),
      ...Array.from({ length: 12 }, (_, i) => rashiSourceRef(i as RashiIndex)),
      ...Array.from({ length: 12 }, (_, i) => houseSourceRef(i + 1)),
      houseEvaluationSourceRef(),
      aspectsSourceRef(),
      vimshottariSourceRef(),
      gandantaSourceRef(),
    ];
    for (let from = 1; from <= 12; from++) {
      for (let to = 1; to <= 12; to++) {
        refs.push(houseLordInHouseSourceRef(from, to));
      }
    }
    for (let idx = 0; idx < 27; idx++) {
      const theme = getSimpleNakshatraTheme(idx);
      expect(theme).toBeDefined();
      const entry = ALL_KNOWLEDGE_ENTRIES.find((e) => e.id === `nakshatra.${idx}`);
      expect(entry?.details?.ru).toContain(theme!.symbolRu);
      expect(entry?.details?.en).toContain(theme!.symbolEn);
      refs.push(nakshatraMuhurtaSourceRef(theme!.muhurtaVerse));
    }

    const cache = new Map<string, ReturnType<typeof loadBundledChapter>>();
    for (const ref of refs) {
      expect(ref.edition).toBe('sa-wikisource');
      expect(ref.chapter).toBeDefined();
      const key = `${ref.treatiseId}:${ref.chapter}`;
      let doc = cache.get(key);
      if (!doc) {
        doc = loadBundledChapter(
          ref.treatiseId as 'bphs' | 'muhurta_chintamani',
          Number(ref.chapter),
        );
        cache.set(key, doc);
      }
      const ranges = parseVerseRanges(ref.verses);
      expect(ranges.length, `No parsed verses for ${key}:${ref.verses}`).toBeGreaterThan(0);
      for (const { start, end } of ranges) {
        for (let v = start; v <= end; v++) {
          const hit = doc.passages.some((p) => doesPassageMatchVerseRef(p, String(v)));
          expect(hit, `Missing verse ${key}.${v} in bundled corpus`).toBe(true);
        }
      }
    }
  });

  it('routes bundled treatises to chapter/verse and unbundled treatises safely to treatise overview', () => {
    const bphsCit = makeCitation(houseSourceRef(7), 'ru');
    expect(bphsCit.label).toBe('БПХШ 11.8');
    expect(bphsCit.route).toEqual({
      view: 'chapter',
      treatiseId: 'bphs',
      chapter: '11',
      verseRef: '8',
    });
    expect(bphsCit.title).toContain('рабочий перевод');

    const ch24Cit = makeCitation(houseLordInHouseSourceRef(1, 10), 'ru');
    expect(ch24Cit.label).toBe('БПХШ 24.10');
    expect(ch24Cit.title).toContain('рабочий перевод');
    expect(makeCitation(houseLordInHouseSourceRef(1, 10), 'en').title).toContain(
      'working translation available',
    );

    const phalaCit = makeCitation({ treatiseId: 'phaladeepika', chapter: 6, verses: '1-2' }, 'en');
    expect(phalaCit.label).toBe('Phaladeepika 6.1-2');
    expect(phalaCit.route).toEqual({ view: 'treatise', treatiseId: 'phaladeepika' });
  });
});

describe('@jyotish/rules/simple-reading chart composition', () => {
  it('builds a coherent, conflict-resolved plain reading for Einstein (AA) in RU and EN', () => {
    const assessment = assessChartSensitivity(EINSTEIN_CHART.sensitivity, 5);
    const readingRu = buildSimpleReading({ chart: EINSTEIN_CHART, assessment, locale: 'ru' });

    // D-1 is stable, D-9 shifts at +2.6 min -> D-9 yogas hidden cleanly with note
    expect(readingRu.d1Unstable).toBe(false);
    expect(readingRu.d9Unstable).toBe(true);
    expect(readingRu.hiddenD9Note).toContain('Навамши D-9');
    expect(readingRu.yogas.every((y) => y.yoga.lens !== 'D9')).toBe(true);
    expect(readingRu.yogas.every((y) => y.yoga.strength !== 'cancelled')).toBe(true);
    expect(readingRu.yogas.some((y) => y.yoga.knowledgeId === 'yoga.malavya')).toBe(true);
    expect(readingRu.yogas.some((y) => y.yoga.knowledgeId === 'yoga.parivartana')).toBe(true);

    // Overview highlights 10th-house axis, 4-planet stellium, and Moon in Scorpio + Jyeshtha
    const kinds = readingRu.overview.map((item) => item.kind);
    expect(kinds).toEqual(['axis', 'stellium', 'moon']);
    expect(readingRu.overview[0]!.heading).toContain('10-й дом');
    expect(readingRu.overview[1]!.heading).toContain('4 планеты в 10-м доме');
    expect(readingRu.overview[2]!.text).toContain('Джйештха');
    expect(readingRu.overview[2]!.text).toContain('Ничабханга');

    // Conflict resolution: Mercury & Moon chips say compensated rather than bare warn-only debilitation
    const mercChip = readingRu.highlights.find((c) => c.body === 'Mercury');
    expect(mercChip?.tags.some((t) => t.label.includes('компенсирована'))).toBe(true);
    expect(mercChip?.tags.some((t) => t.label === 'ослаблена')).toBe(false);

    // Selected planet reading for Mercury resolves debilitation + Neecha Bhanga + moderate combustion
    const mercReading = readingRu.getGrahaReading('Mercury');
    expect(mercReading.modifiers.some((m) => m.code === 'debilitated_bhanga')).toBe(true);
    expect(mercReading.modifiers.some((m) => m.code === 'combust_mercury')).toBe(true);
    expect(mercReading.citations.some((c) => c.label === 'БПХШ 24.10')).toBe(true);

    // Empty 7th house explains why empty is normal, ruler Jupiter in 9th, and Saturn aspect
    const h7 = readingRu.getHouseReading(7);
    expect(h7.emptyNote).toContain('нормально');
    expect(h7.ruler).toBe('Jupiter');
    expect(h7.rulerHouse).toBe(9);
    expect(h7.aspects.some((a) => a.body === 'Saturn')).toBe(true);
    expect(h7.citations.some((c) => c.label === 'БПХШ 11.8')).toBe(true);
    expect(h7.citations.some((c) => c.label === 'БПХШ 24.81')).toBe(true);
    expect(h7.citations.some((c) => c.label === 'БПХШ 26.4')).toBe(true);

    // 9th house shows mutual exchange (Parivartana) with 10th
    const h9 = readingRu.getHouseReading(9);
    expect(h9.parivartanaNote).toContain('Паривартана');

    // English locale parity
    const readingEn = buildSimpleReading({ chart: EINSTEIN_CHART, assessment, locale: 'en' });
    expect(readingEn.overview[0]!.heading).toContain('10th house');
    expect(readingEn.getHouseReading(7).citations.some((c) => c.label === 'BPHS 11.8')).toBe(true);
  });

  it('surfaces a birth-time caveat first when D-1 Lagna is unstable', () => {
    const wideAssessment = assessChartSensitivity(EINSTEIN_CHART.sensitivity, 90);
    const reading = buildSimpleReading({
      chart: EINSTEIN_CHART,
      assessment: wideAssessment,
      locale: 'ru',
    });

    expect(reading.d1Unstable).toBe(true);
    expect(reading.reliabilityNote).toBeTruthy();
    expect(reading.overview[0]!.kind).toBe('time_caveat');
    expect(reading.overview[1]!.kind).toBe('moon');
  });

  it('handles Rahu/Ketu lunar nodes cleanly in active Vimshottari periods and Graha Inspector', () => {
    const nowJd = Date.UTC(2026, 11, 17, 11, 0) / 86400000 + 2440587.5;
    const chain = findActiveVimshottariChainFromSummary(
      MUSK_CHART.vimshottari,
      MUSK_CHART.jdUt,
      nowJd,
      2,
    );
    const reading = buildSimpleReading({
      chart: MUSK_CHART,
      activeMahadasha: chain[0] ?? null,
      activeAntardasha: chain[1] ?? null,
      locale: 'ru',
    });

    expect(reading.period.mahadasha?.lord).toBe('Rahu');
    expect(reading.period.mahadasha?.detail).toContain('нет собственных домов');
    expect(reading.period.mahadasha?.detail).toContain('8-й дом');
    expect(reading.period.mahadasha?.citations.some((c) => c.label === 'БПХШ 46.12-16')).toBe(true);
    expect(reading.period.antardasha?.lord).toBe('Mars');
    expect(reading.period.antardasha?.detail).toContain('8-м доме');
    expect(reading.period.antardasha?.detail).toContain('Сильное положение');

    const rahuInfo = reading.getGrahaReading('Rahu');
    expect(rahuInfo.roleText).toContain('нет собственных домов');
  });
});
