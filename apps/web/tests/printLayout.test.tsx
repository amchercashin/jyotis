// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  ALL_GRAHAS,
  PRESET_CLASSIC_RU,
  SEVEN_GRAHAS,
  buildAllShodashavargas,
  calculateJaiminiSummary,
  calculateShadbala,
  calculateVimshottariMahadashas,
  computeFunctionalNature,
  computePanchadhaMaitri,
  getBaseDignity,
  getDegreeInSign,
  getNakshatraPosition,
  getRashiIndex,
  isCombust,
  isGandanta,
  type BhavaChalitResult,
  type CelestialBody,
  type EnrichedGraha,
  type FullChartResult,
  type RashiIndex,
  type SevenGraha,
} from '@jyotish/core';
import { evaluateChartYogas, type ChartYogaReport, type DetectedYoga } from '@jyotish/rules';
import { PrintSheet } from '../src/components/PrintSheet.tsx';
import { formatGrahaName, formatRashiName } from '../src/i18n/terms.ts';
import {
  A4_GEOMETRY,
  buildPrintDocumentTitle,
  planPrintContinuationPages,
  resolvePrintExtraVarga,
  splitNotesIntoPrintableParagraphs,
} from '../src/utils/printLayout.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const APP_CSS = readFileSync(join(__dirname, '../src/styles/app.css'), 'utf8');
const PRINT_SHEET_CSS = readFileSync(join(__dirname, '../src/components/printSheet.css'), 'utf8');

afterEach(() => {
  cleanup();
});

function makeFullTestChart(opts?: {
  birthJdUt?: number;
  withShiftedChalit?: boolean;
  withPlanetaryWar?: boolean;
}): FullChartResult {
  const birthJdUt = opts?.birthJdUt ?? 2446626.0; // 1986-07-14
  const lagnaLon = 10; // Aries
  const lons: Record<CelestialBody, number> = {
    Sun: 15,
    Moon: 75,
    Mars: opts?.withShiftedChalit ? 298.5 : 285,
    Mercury: 18,
    Jupiter: 95,
    Venus: opts?.withPlanetaryWar ? 285.4 : 315,
    Saturn: 195,
    Rahu: 105,
    Ketu: 285,
  };
  const lagnaSign = getRashiIndex(lagnaLon);
  const lagnaNak = getNakshatraPosition(lagnaLon);
  const vargas = buildAllShodashavargas(lagnaLon, lons, PRESET_CLASSIC_RU.vargaVariants);
  const grahas = {} as Record<CelestialBody, EnrichedGraha>;
  const sevenSigns = {} as Record<SevenGraha, RashiIndex>;

  for (const body of ALL_GRAHAS) {
    const lon = lons[body];
    const signIndex = getRashiIndex(lon);
    const nak = getNakshatraPosition(lon);
    const wholeSignHouse = ((signIndex - lagnaSign + 12) % 12) + 1;
    if ((SEVEN_GRAHAS as readonly string[]).includes(body)) {
      sevenSigns[body as SevenGraha] = signIndex;
    }
    grahas[body] = {
      body,
      longitude: lon,
      latitude: body === 'Mars' ? 1.5 : 0.2,
      distanceAu: 1,
      speedLon: body === 'Saturn' ? -0.05 : 0.8,
      speedLat: 0,
      isRetrograde: body === 'Saturn' || body === 'Rahu' || body === 'Ketu',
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

  const mcLon = (lagnaLon + 270) % 360;
  const grahaChalitHouse = {} as Record<CelestialBody, number>;
  for (const body of ALL_GRAHAS) {
    grahaChalitHouse[body] =
      opts?.withShiftedChalit && body === 'Mars'
        ? (grahas[body].wholeSignHouse % 12) + 1
        : grahas[body].wholeSignHouse;
  }
  const chalit: BhavaChalitResult = {
    houses: Array.from({ length: 12 }, (_, idx) => {
      const madhya = (lagnaLon + idx * 30) % 360;
      return {
        house: idx + 1,
        bhavaMadhya: madhya,
        sandhiStart: (madhya + 345) % 360,
        sandhiEnd: (madhya + 15) % 360,
        spanDeg: 30,
        madhyaSign: getRashiIndex(madhya),
      };
    }),
    grahaChalitHouse,
    shiftedGrahas: opts?.withShiftedChalit ? ['Mars'] : [],
    hasDegenerateHouses: false,
  };

  const vimshottari = calculateVimshottariMahadashas(
    birthJdUt,
    lons.Moon,
    'tropical_365_2425',
    180,
  );

  const moonNak = getNakshatraPosition(lons.Moon);

  return {
    jdUt: birthJdUt,
    utcOffsetMinutes: 180,
    ephemerisSource: 'swieph',
    config: PRESET_CLASSIC_RU,
    ayanamshaDeg: 23.66,
    lagna: {
      longitude: lagnaLon,
      signIndex: lagnaSign,
      degreeInSign: getDegreeInSign(lagnaLon),
      nakshatra: lagnaNak.nakshatra,
      pada: lagnaNak.pada,
      isGandanta: false,
      isVargottama: false,
    },
    houses: {
      ascendant: lagnaLon,
      mc: mcLon,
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
    planetaryWars: opts?.withPlanetaryWar
      ? [{ winner: 'Mars', loser: 'Venus', separationDeg: 0.4, latitudeDiffDeg: 1.3 }]
      : [],
    panchadhaMaitri: computePanchadhaMaitri(sevenSigns),
    functionalNature: computeFunctionalNature(lagnaSign),
    sunRiseSet: {
      sunriseJdUt: birthJdUt - 0.25,
      sunsetJdUt: birthJdUt + 0.25,
      polarCondition: 'normal',
      usedFallback: false,
    },
    astrologicalDay: {
      calendarWeekday: 1,
      varaWeekday: 1,
      isBeforeSunrise: false,
      varaLord: 'Moon',
    },
    sunInterval: {
      isDayBirth: true,
      intervalStartJd: birthJdUt - 0.25,
      intervalEndJd: birthJdUt + 0.25,
    },
    vargas,
    panchanga: {
      tithi: {
        number: 5,
        paksha: 'shukla',
        ru: 'Шукла Панчами',
        en: 'Shukla Panchami',
        remainingFraction: 0.54,
      },
      vara: {
        weekday: 1,
        ru: 'Понедельник',
        en: 'Monday',
        sanskrit: 'Сомавара',
        sanskritRu: 'Сомавара',
        sanskritEn: 'Somavara',
        iast: 'Somavāra',
        devanagari: 'सोमवार',
        lord: 'Moon',
        isBeforeSunrise: false,
      },
      nakshatra: {
        info: moonNak.nakshatra,
        pada: moonNak.pada,
        remainingFraction: 0.42,
      },
      yoga: { number: 3, ru: 'Аюшман', en: 'Ayushman', remainingFraction: 0.3 },
      karana: { number: 2, ru: 'Бава', en: 'Bava', isFixed: false },
      isDayBirth: true,
      gulika: {
        jdUt: birthJdUt,
        longitude: 42.5,
        signIndex: 1,
        degreeInSign: 12.5,
      },
      mandi: {
        jdUt: birthJdUt,
        longitude: 102.25,
        signIndex: 3,
        degreeInSign: 12.25,
      },
    },
    chalit,
    vimshottari,
    sensitivity: {
      d1Lagna: {
        current: lagnaSign,
        prev: { minutes: 42, toValue: 11 },
        next: { minutes: 78, toValue: 1 },
        nearestMinutes: 42,
        maxSearchMin: 120,
      },
      d9Lagna: {
        current: vargas.D9.lagnaSign,
        prev: { minutes: 4, toValue: 2 },
        next: { minutes: 9, toValue: 4 },
        nearestMinutes: 4,
        maxSearchMin: 60,
      },
      d10Lagna: {
        current: vargas.D10.lagnaSign,
        prev: { minutes: 3, toValue: 2 },
        next: { minutes: 8, toValue: 4 },
        nearestMinutes: 3,
        maxSearchMin: 60,
      },
      moonSign: {
        current: grahas.Moon.signIndex,
        prev: null,
        next: null,
        nearestMinutes: null,
        maxSearchMin: 120,
      },
      moonNakshatra: {
        current: moonNak.nakshatra.index,
        prev: null,
        next: null,
        nearestMinutes: null,
        maxSearchMin: 120,
      },
      dashaShiftDaysPerMin: 0.45,
      nearestSunriseMin: null,
      nearestSunsetMin: null,
      chalitShifts: [],
      chalitDegenerate: false,
    },
  };
}

function makeSyntheticYoga(
  index: number,
  category: DetectedYoga['category'] = 'raja',
): DetectedYoga {
  return {
    id: `y_${category}_${index}`,
    knowledgeId: 'yoga.raja',
    lens: index % 3 === 0 ? 'D1' : index % 3 === 1 ? 'CHANDRA' : 'D9',
    category,
    tone: 'benefic',
    strength: 'full',
    reliability: 'classical_shloka',
    nameRu: `Классическая йога №${index + 1}`,
    nameEn: `Classical Yoga #${index + 1}`,
    grahas: ['Jupiter', 'Moon'],
    signs: [3, 6],
    houses: [4, 7],
    links: [],
    modifiers: [
      {
        code: 'exalt',
        impact: 'boost',
        labelRu: 'Юпитер в экзальтации',
        labelEn: 'Jupiter exalted',
      },
    ],
    explanationRu: `Управитель 9-го и управитель 10-го домов формируют устойчивую связь в кендре (№${index + 1}).`,
    explanationEn: `9th and 10th lords form a strong angular connection in kendra (#${index + 1}).`,
    summaryRu: '',
    summaryEn: '',
    sources: [{ treatiseId: 'bphs', chapter: 41, verses: '28-30' }],
  };
}

describe('A4 Print Layout Planner (printLayout.ts)', () => {
  it('resolvePrintExtraVarga mirrors the user 4th varga slot and defaults to D10', () => {
    expect(resolvePrintExtraVarga(['D1', 'D9', 'CHANDRA', 'D10'])).toBe('D10');
    expect(resolvePrintExtraVarga(['D1', 'D9', 'CHANDRA', 'D7'])).toBe('D7');
    expect(resolvePrintExtraVarga(['D1', 'D12', 'D9', 'CHALIT'])).toBe('D12');
    expect(resolvePrintExtraVarga(['D1', 'D9', 'CHANDRA', 'CHALIT'])).toBe('D10');
    expect(resolvePrintExtraVarga(['D1', 'D9', 'SURYA', 'CHANDRA'])).toBe('D10');
  });

  it('buildPrintDocumentTitle formats clean PDF filenames and respects anonymize', () => {
    expect(buildPrintDocumentTitle('Иван   Иванов\n', '1986-07-14', false, 'ru')).toBe(
      'Иван Иванов (1986-07-14) — Jyotish Workbench',
    );
    expect(buildPrintDocumentTitle('Иван Иванов', '1986-07-14', true, 'ru')).toBe(
      'Натив (обезличено) (1986-07-14) — Jyotish Workbench',
    );
    expect(buildPrintDocumentTitle('Jane Doe', '1990-05-01', true, 'en')).toBe(
      'Native (Anonymized) (1990-05-01) — Jyotish Workbench',
    );
  });

  it('packs a typical chart with the v2.2 strength block within the A4 budget (2 continuation sheets)', () => {
    const yogas = Array.from({ length: 8 }, (_, i) => makeSyntheticYoga(i, 'raja'));
    const sambandha = Array.from({ length: 3 }, (_, i) => makeSyntheticYoga(100 + i, 'sambandha'));
    const report: ChartYogaReport = {
      all: [...yogas, ...sambandha],
      byLens: { D1: yogas, CHANDRA: [], D9: [] },
    };

    const pages = planPrintContinuationPages({
      hasActiveAntardashas: true,
      includeChalitCusps: true,
      yogaReport: report,
      notes: '',
      anonymize: false,
      locale: 'ru',
    });

    expect(pages).toHaveLength(2);
    expect(pages[0]!.pageNumber).toBe(2);
    for (const page of pages) {
      expect(page.estimatedUsedMm).toBeLessThanOrEqual(A4_GEOMETRY.continuationBudgetMm);
    }
    const allBlocks = pages.flatMap((p) => p.blocks.map((b) => b.kind));
    expect(allBlocks).toContain('dasha');
    expect(allBlocks).toContain('structure');
    expect(allBlocks).toContain('strength');
    expect(allBlocks).toContain('chalitCusps');
    expect(allBlocks).toContain('yogas');
    expect(allBlocks).toContain('sambandha');
  });

  it('splits yoga-heavy charts cleanly across whole A4 pages without exceeding budget or dropping yogas', () => {
    const yogas = Array.from({ length: 28 }, (_, i) => makeSyntheticYoga(i, 'raja'));
    const report: ChartYogaReport = {
      all: yogas,
      byLens: { D1: yogas, CHANDRA: [], D9: [] },
    };

    const pages = planPrintContinuationPages({
      hasActiveAntardashas: true,
      includeChalitCusps: true,
      yogaReport: report,
      notes: '',
      anonymize: false,
      locale: 'ru',
    });

    expect(pages.length).toBeGreaterThanOrEqual(2);
    const collectedIds: string[] = [];
    let sawContinued = false;

    for (const p of pages) {
      expect(p.estimatedUsedMm).toBeLessThanOrEqual(A4_GEOMETRY.continuationBudgetMm);
      for (const b of p.blocks) {
        if (b.kind === 'yogas') {
          if (b.continued) sawContinued = true;
          for (const row of b.rows) {
            for (const item of row) collectedIds.push(item.id);
          }
        }
      }
    }

    expect(sawContinued).toBe(true);
    expect(collectedIds).toEqual(yogas.map((y) => y.id));
  });

  it('splits oversized single-line walls of notes and strips notes when anonymized', () => {
    const giantLine = Array.from({ length: 240 }, (_, i) => `слово${i}`).join(' ');
    const chunks = splitNotesIntoPrintableParagraphs(giantLine);
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    expect(chunks.join(' ')).toBe(giantLine);
    // Medium 500-char note paragraph stays intact as 1 paragraph (never creating a 1-word orphan)
    const mediumNote = Array.from({ length: 70 }, (_, i) => `заметка${i}`).join(' ');
    expect(splitNotesIntoPrintableParagraphs(mediumNote)).toHaveLength(1);

    const longNotes = Array.from(
      { length: 45 },
      (_, i) =>
        `Пункт консультации ${i + 1}: проверка ректификации по событиям карьеры и переезда.`,
    ).join('\n');

    const pages = planPrintContinuationPages({
      hasActiveAntardashas: true,
      includeChalitCusps: false,
      yogaReport: { all: [], byLens: { D1: [], CHANDRA: [], D9: [] } },
      notes: longNotes,
      anonymize: false,
      locale: 'ru',
    });

    expect(pages.length).toBeGreaterThanOrEqual(2);
    for (const p of pages) {
      expect(p.estimatedUsedMm).toBeLessThanOrEqual(A4_GEOMETRY.continuationBudgetMm);
    }

    const anonPages = planPrintContinuationPages({
      hasActiveAntardashas: true,
      includeChalitCusps: false,
      yogaReport: { all: [], byLens: { D1: [], CHANDRA: [], D9: [] } },
      notes: longNotes,
      anonymize: true,
      locale: 'ru',
    });
    expect(anonPages).toHaveLength(1);
    expect(anonPages[0]!.blocks.some((b) => b.kind === 'notes')).toBe(false);
  });
});

describe('PrintSheet React DOM & CSS Print Contract', () => {
  it('renders all 4 selected chart slots on Page 1, dynamic 4th varga column, and paginated Page 2', () => {
    const chart = makeFullTestChart({ withShiftedChalit: true, withPlanetaryWar: true });
    const yogaReport = evaluateChartYogas(chart, 'localized');
    const nowJd = chart.jdUt + 40 * 365.2425; // ~2026 (within active Mahadasha)

    const { container } = render(
      <PrintSheet
        chart={chart}
        title="Тест Натив"
        birthDate="1986-07-14"
        birthTime="14:25:00"
        offsetStr="UTC+03:00"
        placeStr="Москва, Россия"
        anonymize={false}
        chartSlots={['D1', 'D9', 'CHANDRA', 'D7']}
        chartStyle="north"
        retroStyle="parentheses"
        layers={{
          degrees: true,
          statuses: true,
          upagrahas: true,
          chalitShift: true,
          moonHouses: true,
          yogaMarkers: false,
        }}
        locale="ru"
        terminology="localized"
        nowJdUt={nowJd}
        sunriseStr="04:08:12"
        sunsetStr="21:05:44"
        yogaReport={yogaReport}
        notes="Важная заметка по ректификации."
        timeCorridorMin={5}
        showChalitCusps={true}
      />,
    );

    const pages = container.querySelectorAll('.print-page');
    expect(pages.length).toBeGreaterThanOrEqual(2);

    // Page 1 must contain ALL 4 chart squares!
    const page1 = pages[0]!;
    const chartBoxes = page1.querySelectorAll('.print-chart-box');
    const svgs = page1.querySelectorAll('.print-chart-box svg');
    expect(chartBoxes).toHaveLength(4);
    expect(svgs).toHaveLength(4);

    // Grahas table mirrors D-7 in column 7 and shows all 9 grahas
    const headerCells = Array.from(page1.querySelectorAll('.print-table thead th')).map((th) =>
      th.textContent?.trim(),
    );
    expect(headerCells).toContain('D-7');
    expect(page1.querySelectorAll('.print-table tbody tr')).toHaveLength(9);

    // Planetary war & dynamic symbol legend (AGENTS.md Rule 1) present on Page 1
    expect(page1.textContent).toContain('Граха-юддха');
    expect(page1.textContent).toContain('☾ от Луны');
    expect(page1.textContent).toContain('Gk/Md упаграхи');
    expect(page1.textContent).toContain(`Стр. 1 / ${pages.length}`);

    // Page 2+ contains Vimshottari Mahadashas + Active Antardashas, Functional Nature, Yogas & Notes
    const restText = Array.from(pages)
      .slice(1)
      .map((p) => p.textContent ?? '')
      .join('\n');
    expect(restText).toContain('Вимшоттари-даша');
    expect(restText).toContain('Антардаши');
    expect(restText).toContain('Функциональная природа');
    expect(restText).toContain('Устойчивость (±5 мин)');
    expect(restText).toContain('Куспиды Бхава-чалит (Шрипати)');
    expect(restText).toContain('Важная заметка по ректификации.');
    expect(restText).toContain(`Стр. ${pages.length} / ${pages.length}`);

    // v2.2 consultation block: units, ranks, top values, Jaimini and honest status.
    const shadbala = calculateShadbala(chart);
    const jaimini = calculateJaiminiSummary(chart);
    const topGraha = shadbala.orderedGrahas[0]!;
    const strongestBhava = [...shadbala.bhavas].sort((a, b) => a.rank - b.rank)[0]!;
    expect(restText).toContain('Шадбала · Бхавабала · Джаймини');
    expect(restText).toContain('БПХШ 27 с допущениями');
    expect(restText).toContain('без независимого JHora-эталона');
    expect(restText).toContain('не «паритет»');
    expect(restText).toContain('рупы');
    expect(restText).toContain('вирупы');
    expect(restText).toContain(
      `#1 ${formatGrahaName(topGraha.body, 'ru', 'localized')} — ${topGraha.totalRupas.toFixed(2)} рупы (${topGraha.totalVirupas.toFixed(1)} вирупы)`,
    );
    expect(restText).toContain(
      `норма ${topGraha.requiredRupas.toFixed(1)} / ${topGraha.requiredVirupas}`,
    );
    expect(restText).toContain(`${Math.round(topGraha.strengthRatio * 100)}%`);
    expect(restText).toContain(
      `#1 ${strongestBhava.house}-й — ${strongestBhava.totalRupas.toFixed(2)} / ${strongestBhava.totalVirupas.toFixed(1)}`,
    );
    expect(restText).toContain('(слабейший)');
    if (jaimini.atmakaraka) {
      expect(restText).toContain(`AK ${formatGrahaName(jaimini.atmakaraka, 'ru', 'localized')}`);
    }
    if (jaimini.karakamshaSign !== null && jaimini.karakamshaHouseInD1 !== null) {
      expect(restText).toContain(
        `${formatRashiName(jaimini.karakamshaSign, 'ru', 'localized')} (D-9, ${jaimini.karakamshaHouseInD1}-й дом D-1)`,
      );
    }
    expect(restText).toContain(
      `AL ${formatRashiName(jaimini.arudhaLagna.signIndex, 'ru', 'localized')}`,
    );
    expect(restText).toContain(
      `UL ${formatRashiName(jaimini.upapadaLagna.signIndex, 'ru', 'localized')}`,
    );
    expect(restText).toContain('Чара-даша (К.Н. Рао, на ');
    expect(restText).toContain('Йогини-даша (на ');
    expect(restText).toMatch(/Пратьянтардаша .+ \(\d{4}-\d{2}-\d{2} — \d{4}-\d{2}-\d{2}\)/);
  });

  it('handles anonymized historical charts cleanly (no active dasha, hides place & notes, South EN style)', () => {
    const chart = makeFullTestChart({ birthJdUt: 2407422.5 }); // 1879-03-14 (Einstein era)
    const nowJd = 2461380.5; // 2026 — outside 120-year span

    const { container } = render(
      <PrintSheet
        chart={chart}
        title="Native (Anonymized)"
        birthDate="1879-03-14"
        birthTime="11:30:00"
        calendar="gregorian"
        offsetStr="UTC+00:40"
        placeStr="Ulm, Germany"
        anonymize={true}
        chartSlots={['D1', 'D9', 'CHANDRA', 'D10']}
        chartStyle="south"
        retroStyle="rx"
        layers={{
          degrees: true,
          statuses: true,
          upagrahas: false,
          chalitShift: true,
          moonHouses: false,
          yogaMarkers: false,
        }}
        locale="en"
        terminology="sanskrit"
        nowJdUt={nowJd}
        sunriseStr="06:32:00"
        sunsetStr="18:24:00"
        yogaReport={{ all: [], byLens: { D1: [], CHANDRA: [], D9: [] } }}
        notes="Private client note that must never print when anonymized"
      />,
    );

    const text = container.textContent ?? '';
    expect(container.querySelectorAll('.print-chart-box svg')).toHaveLength(4);
    expect(text).not.toContain('Ulm, Germany');
    expect(text).not.toContain('Private client note');
    const strengthText = container.querySelector('.print-strength-section')?.textContent ?? '';
    expect(strengthText).toContain('Shadbala · Bhavabala · Jaimini');
    expect(strengthText).toContain('BPHS 27 conventions');
    expect(strengthText).toContain('no independent JHora reference');
    expect(strengthText).toContain('not parity');
    expect(strengthText).toContain('Chara Dasha (K.N. Rao, as of ');
    expect(strengthText).toContain('rupas');
    expect(strengthText).not.toMatch(/[А-Яа-яЁё]/);
    expect(text).toContain('Mahadashas (1–5)');
    expect(text).toContain('Mahadashas (6–10)');
    expect(text).toContain('℞ retro');
    expect(container.querySelector('.print-ruled-lines')).toBeTruthy();
  });

  it('enforces strict A4 portrait pagination and dark-theme light-ink overrides in print CSS', () => {
    expect(APP_CSS).toMatch(/@media print\s*\{[\s\S]*@page\s*\{[\s\S]*size:\s*A4 portrait;/);
    expect(APP_CSS).toMatch(
      /@media print\s*\{[\s\S]*\[data-theme=['"]graphite['"]\][\s\S]*--bg:\s*#ffffff/,
    );
    expect(PRINT_SHEET_CSS).toMatch(
      /\.print-page\s*\+\s*\.print-page\s*\{[\s\S]*break-before:\s*page;/,
    );
    expect(PRINT_SHEET_CSS).toMatch(
      /\.print-charts-grid\s*\{[\s\S]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/,
    );
    expect(PRINT_SHEET_CSS).toMatch(/\.print-sheet\s*\{[\s\S]*display:\s*block;/);
  });
});
