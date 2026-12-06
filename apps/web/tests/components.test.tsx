// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  ALL_GRAHAS,
  PRESET_CLASSIC_RU,
  SEVEN_GRAHAS,
  buildAllShodashavargas,
  computeFunctionalNature,
  computePanchadhaMaitri,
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
import { evaluateChartYogas } from '@jyotish/rules';
import { ChartLegendPopover } from '../src/components/ChartLegendPopover.tsx';
import { DateInput, TimeInput } from '../src/components/DateTimeInputs.tsx';
import { GrahaInspector } from '../src/components/GrahaInspector.tsx';
import { InfoPopover } from '../src/components/InfoPopover.tsx';
import { JyotishpediaModal } from '../src/components/JyotishpediaModal.tsx';
import { TermContextProvider } from '../src/components/TermContext.tsx';
import { VedicChartSvg } from '../src/components/VedicChartSvg.tsx';
import { YogasPanel } from '../src/components/YogasPanel.tsx';

afterEach(() => {
  cleanup();
});

function makeTestChart(): FullChartResult {
  const lagnaLon = 10; // Aries
  const lons: Record<CelestialBody, number> = {
    Sun: 15,      // Aries H1
    Moon: 75,     // Gemini H3
    Mars: 285,    // Capricorn H10 (exalted -> Ruchaka)
    Mercury: 18,  // Aries H1 (tight conj Sun -> Budha-Aditya + tight_conjunction)
    Jupiter: 95,  // Cancer H4 (exalted -> Hamsa)
    Venus: 315,   // Aquarius H11
    Saturn: 195,  // Libra H7 (exalted -> Shasha)
    Rahu: 105,    // Cancer H4
    Ketu: 285,    // Capricorn H10
  };
  const lagnaSign = getRashiIndex(lagnaLon);
  const lagnaNak = getNakshatraPosition(lagnaLon);
  const vargas = buildAllShodashavargas(lagnaLon, lons, PRESET_CLASSIC_RU.vargaVariants);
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
    jdUt: 2451545,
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
      sunriseJdUt: 2451544.75,
      sunsetJdUt: 2451545.25,
      polarCondition: 'normal',
      usedFallback: false,
    },
    astrologicalDay: { calendarWeekday: 6, varaWeekday: 6, isBeforeSunrise: false, varaLord: 'Saturn' },
    sunInterval: { isDayBirth: true, intervalStartJd: 2451544.75, intervalEndJd: 2451545.25 },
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
    vimshottari: {} as FullChartResult['vimshottari'],
    sensitivity: {} as FullChartResult['sensitivity'],
  };
}

const DEFAULT_TERM_CTX = {
  locale: 'ru' as const,
  terminology: 'localized' as const,
  termHints: true,
  openPedia: () => {},
};

describe('React UI component interactions (happy-dom)', () => {
  it('InfoPopover capture-phase Escape closes ONLY the popover and never bubbles to parent modal', () => {
    const parentEscape = vi.fn();
    window.addEventListener('keydown', parentEscape);
    try {
      render(
        <InfoPopover title="Test Popover" ariaLabel="Open test popover">
          <p>Popover body content</p>
        </InfoPopover>,
      );

      const trigger = screen.getByRole('button', { name: 'Open test popover' });
      fireEvent.click(trigger);
      expect(screen.getByRole('dialog', { name: 'Open test popover' })).toBeTruthy();

      fireEvent.keyDown(window, { key: 'Escape' });
      expect(screen.queryByRole('dialog', { name: 'Open test popover' })).toBeNull();
      expect(parentEscape).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener('keydown', parentEscape);
    }
  });

  it('DateInput and TimeInput format RU/EN dates, support 12h/24h toggle, and emit valid ISO changes', () => {
    const onDateChange = vi.fn();
    const onTimeChange = vi.fn();
    const onToggleClock = vi.fn();

    render(
      <>
        <DateInput
          value="1952-10-07"
          onChange={onDateChange}
          locale="ru"
          calendar="auto"
          resetKey="k1"
          dateFormatId="dmy-dot"
          onCycleDateFormat={() => {}}
        />
        <TimeInput
          value="14:30:00"
          onChange={onTimeChange}
          locale="en"
          resetKey="k1"
          clockFormat="12h"
          onToggleClockFormat={onToggleClock}
        />
      </>,
    );

    const dateInput = screen.getByDisplayValue('07.10.1952') as HTMLInputElement;
    fireEvent.change(dateInput, { target: { value: '14.06.1946' } });
    expect(onDateChange).toHaveBeenCalledWith('1946-06-14');

    const timeInput = screen.getByDisplayValue('02:30') as HTMLInputElement;
    expect(timeInput).toBeTruthy();
    const amBtn = screen.getByRole('button', { name: /^AM$/i });
    fireEvent.click(amBtn);
    expect(onTimeChange).toHaveBeenCalledWith('02:30:00');
  });

  it('ChartLegendPopover adapts retrograde glyph to retroStyle prop', () => {
    render(
      <ChartLegendPopover locale="ru" ketuAspects={true} retroStyle="rx" />,
    );
    const btn = screen.getByRole('button', { name: /Обозначения/i });
    fireEvent.click(btn);
    expect(screen.getByText(/Sa℞/)).toBeTruthy();
  });

  it('VedicChartSvg renders North & South charts and selects grahas via click and Enter key', () => {
    const chart = makeTestChart();
    const onSelect = vi.fn();
    const layers = {
      degrees: true,
      statuses: true,
      upagrahas: false,
      chalitShift: true,
      moonHouses: false,
    };

    const { rerender } = render(
      <VedicChartSvg
        chart={chart}
        varga="D1"
        style="north"
        retroStyle="parentheses"
        layers={layers}
        locale="ru"
        terminology="localized"
        selectedGraha={null}
        onSelectGraha={onSelect}
      />,
    );

    const saturnBtn = screen.getByRole('button', { name: /Сатурн/i });
    fireEvent.click(saturnBtn);
    expect(onSelect).toHaveBeenCalledWith('Saturn');

    fireEvent.keyDown(saturnBtn, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledTimes(2);

    rerender(
      <VedicChartSvg
        chart={chart}
        varga="D1"
        style="south"
        retroStyle="parentheses"
        layers={layers}
        locale="en"
        terminology="sanskrit"
        selectedGraha="Saturn"
        onSelectGraha={onSelect}
      />,
    );
    expect(screen.getByRole('button', { name: /Shani/i })).toBeTruthy();
  });

  it('GrahaInspector renders first-click highlight hint, dismiss callback, and English ordinals (1st/2nd/3rd/4th)', () => {
    const chart = makeTestChart();
    const onDismiss = vi.fn();

    render(
      <TermContextProvider value={{ ...DEFAULT_TERM_CTX, locale: 'en' }}>
        <GrahaInspector
          chart={chart}
          selectedGraha="Mars"
          focusVarga="D10"
          locale="en"
          terminology="localized"
          retroStyle="parentheses"
          onSelectGraha={() => {}}
          onClose={() => {}}
          showChartHighlightHint={true}
          onDismissChartHighlightHint={onDismiss}
        />
      </TermContextProvider>,
    );

    // Mars in H10 aspects 4th (H1), 7th (H4), 8th (H5) — verify drishti chips & dismissible first-click hint!
    const drishtiChips = Array.from(document.querySelectorAll('.drishti-inline-chip'));
    expect(drishtiChips.length).toBe(3);
    const chipText = drishtiChips.map((el) => el.textContent?.replace(/\s+/g, ' ').trim()).join(' | ');
    expect(chipText).toBe('H1 4↗ | H4 7↗ | H5 8↗');

    const dismissBtn = screen.getByRole('button', { name: /Got it/i });
    fireEvent.click(dismissBtn);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('YogasPanel updates tab badge counts when toggling Links (sambandha) off', () => {
    const chart = makeTestChart();
    const report = evaluateChartYogas(chart);
    const totalAll = report.all.length;
    const withoutSambandha = report.all.filter((y) => y.category !== 'sambandha').length;
    expect(totalAll).toBeGreaterThan(withoutSambandha);

    render(
      <YogasPanel
        report={report}
        locale="ru"
        activeYogaId={null}
        lensFilter="all"
        onChangeLensFilter={() => {}}
        onHoverYoga={() => {}}
        onPinYoga={() => {}}
        onOpenPedia={() => {}}
      />,
    );

    expect(screen.getByRole('tab', { name: `Все (${totalAll})` })).toBeTruthy();
    const linksCheckbox = screen.getByRole('checkbox');
    fireEvent.click(linksCheckbox);
    expect(screen.getByRole('tab', { name: `Все (${withoutSambandha})` })).toBeTruthy();
  });

  it('JyotishpediaModal auto-selects first matching entry when search query narrows the list', () => {
    render(
      <JyotishpediaModal
        open={true}
        initialTermId="concept.dignity"
        onClose={() => {}}
        locale="ru"
        terminology="localized"
      />,
    );

    const searchInput = screen.getByRole('searchbox');
    fireEvent.change(searchInput, { target: { value: 'Ганданта' } });
    // Article pane heading should immediately switch to Gandanta rather than staying stuck on Dignity
    expect(screen.getByRole('heading', { name: /Ганданта/i })).toBeTruthy();
  });
});
