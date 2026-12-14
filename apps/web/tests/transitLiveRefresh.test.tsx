// @vitest-environment happy-dom
import {
  ALL_GRAHAS,
  buildAllShodashavargas,
  type CelestialBody,
  calculateVimshottariMahadashas,
  computeFunctionalNature,
  computePanchadhaMaitri,
  type EnrichedGraha,
  type FullChartResult,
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
  type TransitResult,
} from '@jyotish/core';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TermContextProvider } from '../src/components/TermContext.tsx';
import { TransitPanel } from '../src/components/TransitPanel.tsx';
import { useTransitState } from '../src/hooks/useTransitState.ts';
import { type ComputeResponse, sharedComputeService } from '../src/services/computeService.ts';
import { resolveTransitSky } from '../src/utils/transitSky.ts';

const DEFAULT_TERM_CTX = {
  locale: 'ru' as const,
  terminology: 'localized' as const,
  termHints: true,
  openPedia: () => {},
};

const BIRTH_PLACE = {
  latitude: 55.7558,
  longitude: 37.6173,
  elevationMeters: undefined,
  ianaTimezone: 'Europe/Moscow',
  regionCode: undefined,
  utcOffsetMinutes: 180,
  isManualOffset: false,
  locationName: 'Москва',
};

function makeTestChart(jdUt = 2451545, config = PRESET_CLASSIC_RU): FullChartResult {
  const lagnaLon = 10;
  const lons: Record<CelestialBody, number> = {
    Sun: 15,
    Moon: 75,
    Mars: 285,
    Mercury: 18,
    Jupiter: 95,
    Venus: 315,
    Saturn: 195,
    Rahu: 105,
    Ketu: 285,
  };
  const lagnaSign = getRashiIndex(lagnaLon);
  const lagnaNak = getNakshatraPosition(lagnaLon);
  const vargas = buildAllShodashavargas(lagnaLon, lons, config.vargaVariants);
  const grahas = {} as Record<CelestialBody, EnrichedGraha>;
  const sevenSigns = {} as Record<SevenGraha, RashiIndex>;
  const chalitMap = {} as Record<CelestialBody, number>;

  for (const body of ALL_GRAHAS) {
    const lon = lons[body];
    const signIndex = getRashiIndex(lon);
    const nak = getNakshatraPosition(lon);
    const wholeSignHouse = ((signIndex - lagnaSign + 12) % 12) + 1;
    chalitMap[body] = wholeSignHouse;
    if ((SEVEN_GRAHAS as readonly string[]).includes(body)) {
      sevenSigns[body as SevenGraha] = signIndex;
    }
    grahas[body] = {
      body,
      longitude: lon,
      latitude: 0,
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

  return {
    jdUt,
    utcOffsetMinutes: 180,
    ephemerisSource: 'swieph',
    config,
    ayanamshaDeg: 23.85,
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
      mc: 280,
      armc: 0,
      vertex: 0,
      cusps: [10, 40, 70, 100, 130, 160, 190, 220, 250, 280, 310, 340],
    },
    grahas,
    planetaryWars: [],
    panchadhaMaitri: computePanchadhaMaitri(sevenSigns),
    functionalNature: computeFunctionalNature(lagnaSign),
    sunRiseSet: {
      sunriseJdUt: jdUt - 0.25,
      sunsetJdUt: jdUt + 0.25,
      polarCondition: 'normal',
      usedFallback: false,
    },
    astrologicalDay: {
      calendarWeekday: 6,
      varaWeekday: 6,
      isBeforeSunrise: false,
      varaLord: 'Saturn',
    },
    sunInterval: { isDayBirth: true, intervalStartJd: jdUt - 0.25, intervalEndJd: jdUt + 0.25 },
    vargas,
    panchanga: {
      tithi: {
        index: 5,
        paksha: 'Shukla',
        ru: 'Шукла Панчами',
        en: 'Shukla Panchami',
        remainingFraction: 0.5,
      },
    } as unknown as FullChartResult['panchanga'],
    chalit: {
      houses: [],
      grahaChalitHouse: chalitMap,
      shiftedGrahas: [],
      hasDegenerateHouses: false,
    },
    vimshottari: calculateVimshottariMahadashas(jdUt, lons.Moon),
    sensitivity: {} as FullChartResult['sensitivity'],
  };
}

function makeTransitSky(chart: FullChartResult, jdUt: number, moonLon = 310): TransitResult {
  return {
    jdUt,
    ephemerisSource: 'swieph',
    grahas: {
      ...chart.grahas,
      Moon: {
        ...chart.grahas.Moon,
        longitude: moonLon,
        signIndex: getRashiIndex(moonLon),
        degreeInSign: getDegreeInSign(moonLon),
      },
    },
  };
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('resolveTransitSky stale-while-revalidate invariants', () => {
  const chart = makeTestChart();
  const observer = { latitude: 55.7558, longitude: 37.6173 };
  const sky1 = makeTransitSky(chart, 2461000.5, 310);

  it('bridges compatible minute ticks, date steps and cloned-config DE441 upgrades', () => {
    const q1 = { request: { jdUt: 2461000.5, observer, config: chart.config }, ephe: 'loading' };
    const q2 = {
      request: {
        jdUt: 2461000.5 + 1 / 1440,
        observer: { ...observer },
        config: { ...chart.config },
      },
      ephe: 'ready',
    };
    expect(resolveTransitSky(q2, { query: q1, sky: sky1 })).toBe(sky1);
  });

  it('does not bridge when query is null, failed, retrying, config/observer changed or pre-birth', () => {
    const q1 = { request: { jdUt: 2461000.5, observer, config: chart.config }, ephe: 'ready' };
    const q2 = { request: { jdUt: 2461000.6, observer, config: chart.config }, ephe: 'ready' };
    const qRaman = {
      request: {
        jdUt: 2461000.6,
        observer,
        config: { ...chart.config, ayanamsha: 'raman' as const },
      },
      ephe: 'ready',
    };
    const qOtherCity = {
      request: {
        jdUt: 2461000.6,
        observer: { latitude: 40.71, longitude: -74 },
        config: chart.config,
      },
      ephe: 'ready',
    };

    expect(resolveTransitSky(null, { query: q1, sky: sky1 })).toBeNull();
    expect(resolveTransitSky(q1, null)).toBeUndefined();
    expect(resolveTransitSky(q1, { query: q1, sky: null })).toBeNull();
    expect(resolveTransitSky(q2, { query: q1, sky: null })).toBeUndefined();
    expect(resolveTransitSky(qRaman, { query: q1, sky: sky1 })).toBeUndefined();
    expect(resolveTransitSky(qOtherCity, { query: q1, sky: sky1 })).toBeUndefined();
    expect(resolveTransitSky(q2, { query: q1, sky: sky1 }, 2461001)).toBeUndefined();
  });
});

describe('live minute tick never flickers transits out of the UI', () => {
  it('keeps simpleTodaySky and chartTransitSky visible across minute rollovers in useTransitState', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-14T20:00:30.000Z'));

    const chart = makeTestChart();
    const pending: Array<{
      resolve: (res: ComputeResponse<TransitResult>) => void;
      reject: (err: Error) => void;
    }> = [];
    const calcSpy = vi.spyOn(sharedComputeService, 'calcTransits').mockImplementation(
      () =>
        new Promise((resolve, reject) => {
          pending.push({ resolve, reject });
        }),
    );

    const { result, rerender } = renderHook(
      ({
        experienceMode,
        transitsLayerEnabled,
      }: {
        experienceMode: 'simple' | 'astrologer';
        transitsLayerEnabled: boolean;
      }) =>
        useTransitState({
          chart,
          epheStatus: 'ready',
          transitsLayerEnabled,
          experienceMode,
          locale: 'ru',
          anonymize: false,
          effectiveDateFormatId: 'dmy-dot',
          effectiveClockFormat: '24h',
          birthPlace: BIRTH_PLACE,
        }),
      {
        initialProps: {
          experienceMode: 'simple' as 'simple' | 'astrologer',
          transitsLayerEnabled: false,
        },
      },
    );

    // Mount must trigger a single calcTransits call, not a duplicate immediate tick.
    expect(calcSpy).toHaveBeenCalledTimes(1);
    const firstJd = result.current.nowJd;
    const skyMinute1 = makeTransitSky(chart, firstJd, 310);

    await act(async () => {
      pending[0]!.resolve({ version: 'test', computeMs: 1, result: skyMinute1 });
    });
    expect(result.current.simpleTodaySky).toBe(skyMinute1);

    // Advance past the minute boundary -> a second calcTransits starts.
    await act(async () => {
      vi.advanceTimersByTime(30_050);
    });
    expect(calcSpy).toHaveBeenCalledTimes(2);
    expect(result.current.nowJd).toBeGreaterThan(firstJd);
    // While the worker is computing minute 2, simpleTodaySky MUST stay populated (no DOM unmount!).
    expect(result.current.simpleTodaySky).toBe(skyMinute1);

    const skyMinute2 = makeTransitSky(chart, result.current.nowJd, 312);
    await act(async () => {
      pending[1]!.resolve({ version: 'test', computeMs: 1, result: skyMinute2 });
    });
    expect(result.current.simpleTodaySky).toBe(skyMinute2);

    // Switch to astrologer mode with Gochara overlay enabled.
    rerender({ experienceMode: 'astrologer', transitsLayerEnabled: true });
    expect(result.current.simpleTodaySky).toBeNull();
    expect(calcSpy).toHaveBeenCalledTimes(3);

    const overlaySky1 = makeTransitSky(chart, result.current.nowJd, 315);
    await act(async () => {
      pending[2]!.resolve({ version: 'test', computeMs: 1, result: overlaySky1 });
    });
    expect(result.current.chartTransitSky).toBe(overlaySky1);

    // Next minute tick keeps the overlay sky rendered while recalculating.
    await act(async () => {
      vi.advanceTimersByTime(60_050);
    });
    expect(calcSpy).toHaveBeenCalledTimes(4);
    expect(result.current.chartTransitSky).toBe(overlaySky1);

    // If the recalculation fails, the stale sky clears cleanly.
    await act(async () => {
      pending[3]!.reject(new Error('worker failure'));
    });
    expect(result.current.chartTransitSky).toBeNull();

    // Toggling the layer off and back on does not flash an old cached sky.
    rerender({ experienceMode: 'astrologer', transitsLayerEnabled: false });
    rerender({ experienceMode: 'astrologer', transitsLayerEnabled: true });
    expect(result.current.chartTransitSky).toBeNull();
  });

  it('keeps TransitPanel table mounted on live minute ticks without flashing loading status', async () => {
    const chart = makeTestChart();
    const observer = { latitude: 55.7558, longitude: 37.6173 };
    const pending: Array<{
      resolve: (res: ComputeResponse<TransitResult>) => void;
      reject: (err: Error) => void;
    }> = [];
    vi.spyOn(sharedComputeService, 'calcTransits').mockImplementation(
      () =>
        new Promise((resolve, reject) => {
          pending.push({ resolve, reject });
        }),
    );

    const renderPanel = (targetJd: number, chartProp = chart) => (
      <TermContextProvider value={DEFAULT_TERM_CTX}>
        <TransitPanel
          chart={chartProp}
          chain={[]}
          ephe="ready"
          locale="ru"
          terminology="localized"
          retroStyle="rx"
          hint={false}
          dismiss={vi.fn()}
          defaultOpen
          clock={{
            date: '2026-12-14T23:48',
            targetJd,
            offset: 180,
            observer,
            choices: [],
            problem: null,
            resolution: null,
            fixed: false,
            retry: vi.fn(),
          }}
        />
      </TermContextProvider>
    );

    const jd1 = 2461000.5;
    const { rerender } = render(renderPanel(jd1));
    expect(screen.getByText('Расчёт транзитов…')).toBeTruthy();

    // Initial load finishes -> table is visible.
    await act(async () => {
      pending[0]!.resolve({
        version: 'test',
        computeMs: 1,
        result: makeTransitSky(chart, jd1, 310), // Moon in Aquarius (Водолей)
      });
    });
    expect(screen.queryByText('Расчёт транзитов…')).toBeNull();
    expect(screen.getByRole('row', { name: /^Луна Водолей/ })).toBeTruthy();

    // Live clock advances by 1 minute -> new calcTransits is pending.
    // Table MUST remain visible without collapsing to "Расчёт транзитов…".
    const jd2 = jd1 + 1 / 1440;
    rerender(renderPanel(jd2));
    expect(pending).toHaveLength(2);
    expect(screen.queryByText('Расчёт транзитов…')).toBeNull();
    expect(screen.getByRole('row', { name: /^Луна Водолей/ })).toBeTruthy();

    // Worker resolves minute 2 -> table updates in place.
    await act(async () => {
      pending[1]!.resolve({
        version: 'test',
        computeMs: 1,
        result: makeTransitSky(chart, jd2, 340), // Moon in Pisces (Рыбы)
      });
    });
    expect(screen.getByRole('row', { name: /^Луна Рыбы/ })).toBeTruthy();

    // Changing ayanamsha must NOT display stale Lahiri transits under Raman settings.
    const ramanChart = makeTestChart(chart.jdUt, { ...chart.config, ayanamsha: 'raman' });
    rerender(renderPanel(jd2, ramanChart));
    expect(screen.getByText('Расчёт транзитов…')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();

    // Error shows retry notice, and clicking Retry returns to loading state.
    await act(async () => {
      pending[2]!.reject(new Error('calc failed'));
    });
    expect(screen.getByText(/Не удалось рассчитать транзиты/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(screen.getByText('Расчёт транзитов…')).toBeTruthy();
  });
});
