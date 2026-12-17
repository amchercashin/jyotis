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
  SHODASHAVARGAS,
  type TransitResult,
} from '@jyotish/core';
import type { PediaRoute, TreatiseChapterDoc } from '@jyotish/knowledge';
import { evaluateChartYogas } from '@jyotish/rules';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AshtakavargaPanel from '../src/components/AshtakavargaPanel.tsx';
import { AskAiModal } from '../src/components/AskAiModal.tsx';
import { ChapterReader } from '../src/components/ChapterReader.tsx';
import { ChartLegendPopover } from '../src/components/ChartLegendPopover.tsx';
import { ChartsStage } from '../src/components/ChartsStage.tsx';
import { DashaTree } from '../src/components/DashaTree.tsx';
import { DateInput, TimeInput } from '../src/components/DateTimeInputs.tsx';
import { GrahaInspector } from '../src/components/GrahaInspector.tsx';
import { HousePanel } from '../src/components/HousePanel.tsx';
import { InfoPopover } from '../src/components/InfoPopover.tsx';
import { JyotishpediaWorkspace } from '../src/components/JyotishpediaWorkspace.tsx';
import { NakshatraPanel } from '../src/components/NakshatraPanel.tsx';
import { Positions } from '../src/components/Positions.tsx';
import { SensitivityPopover } from '../src/components/SensitivityPopover.tsx';
import { SimpleReadingWorkspace } from '../src/components/SimpleReadingWorkspace.tsx';
import { Term } from '../src/components/Term.tsx';
import { TermContextProvider } from '../src/components/TermContext.tsx';
import { TransitPanel } from '../src/components/TransitPanel.tsx';
import { VedicChartSvg } from '../src/components/VedicChartSvg.tsx';
import { YogasPanel } from '../src/components/YogasPanel.tsx';
import { NOW_AT_BIRTHPLACE } from '../src/hooks/useEventTime.ts';
import { type ComputeResponse, sharedComputeService } from '../src/services/computeService.ts';
import { shiftIsoLocalDateTimeSeconds } from '../src/utils/chartHelpers.ts';
import { periodDisplay } from '../src/utils/periodDates.ts';

afterEach(() => {
  cleanup();
});

function makeTestChart(): FullChartResult {
  const lagnaLon = 10; // Aries
  const lons: Record<CelestialBody, number> = {
    Sun: 15, // Aries H1
    Moon: 75, // Gemini H3
    Mars: 285, // Capricorn H10 (exalted -> Ruchaka)
    Mercury: 18, // Aries H1 (tight conj Sun -> Budha-Aditya + tight_conjunction)
    Jupiter: 95, // Cancer H4 (exalted -> Hamsa)
    Venus: 315, // Aquarius H11
    Saturn: 195, // Libra H7 (exalted -> Shasha)
    Rahu: 105, // Cancer H4
    Ketu: 285, // Capricorn H10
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
    astrologicalDay: {
      calendarWeekday: 6,
      varaWeekday: 6,
      isBeforeSunrise: false,
      varaLord: 'Saturn',
    },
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
    vimshottari: calculateVimshottariMahadashas(2451545, lons.Moon),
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
  it('only calculates open transits, ignores superseded results and explains natal BAV at a moving sign', async () => {
    const chart = makeTestChart();
    const observer = { latitude: 38, longitude: 25 };
    const pending: ((res: ComputeResponse<TransitResult>) => void)[] = [];
    const compute = vi
      .spyOn(sharedComputeService, 'calcTransits')
      .mockImplementation(() => new Promise((resolve) => pending.push(resolve)));
    const view = (jd: number | null) => (
      <TermContextProvider value={DEFAULT_TERM_CTX}>
        <TransitPanel
          chart={chart}
          chain={[]}
          ephe="ready"
          locale="ru"
          terminology="localized"
          retroStyle="rx"
          hint={false}
          dismiss={vi.fn()}
          clock={{
            date: '',
            targetJd: jd,
            offset: 0,
            observer,
            choices: [],
            problem: null,
            resolution: null,
            fixed: true,
            retry: vi.fn(),
          }}
        />
      </TermContextProvider>
    );
    try {
      const { rerender } = render(view(chart.jdUt));
      expect(compute).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: 'Транзиты на дату события' }));
      expect(compute).toHaveBeenCalledWith({ jdUt: chart.jdUt, observer, config: chart.config });
      rerender(view(chart.jdUt + 1));
      const result = {
        jdUt: chart.jdUt + 1,
        ephemerisSource: chart.ephemerisSource,
        grahas: {
          ...chart.grahas,
          Moon: { ...chart.grahas.Moon, longitude: 310, signIndex: 10 as const, degreeInSign: 10 },
        },
      };
      await act(async () => pending[1]!({ version: 'test', computeMs: 1, result }));
      await act(async () => pending[0]!({ version: 'test', computeMs: 1, result: chart }));
      const row = screen.getByRole('row', { name: /^Луна Водолей/ });
      const cells = row.querySelectorAll('td');
      expect(cells[1]!.textContent).toBe('9');
      expect(cells[2]!.textContent).toBe('11');
      expect(screen.queryByRole('button', { name: /^Раху · / })).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: /^Луна · Водолей · / }));
      expect(screen.getByRole('dialog').querySelectorAll('tbody tr')).toHaveLength(8);
      fireEvent.keyDown(window, { key: 'Escape' });
      rerender(view(null));
      expect(screen.queryByRole('table')).toBeNull();
      expect(compute).toHaveBeenCalledTimes(2);
    } finally {
      compute.mockRestore();
    }
  });

  it('separates glossary, periods, local event day and chart actions', () => {
    const chart = makeTestChart();
    const inspect = vi.fn();
    const onChange = vi.fn();
    const lookup = {
      selection: { ...NOW_AT_BIRTHPLACE, time: '2000-01-01T12:00', fixed: 0 },
      clock: {
        date: '2000-01-01T12:00',
        targetJd: chart.jdUt,
        offset: 0,
        observer: { latitude: 0, longitude: 0 },
        choices: [],
        problem: null,
        resolution: null,
        fixed: true,
        retry: vi.fn(),
      },
      anonymize: false,
      inspect,
      onChange,
      hint: false,
      dismiss: vi.fn(),
      transitHint: false,
      dismissTransits: vi.fn(),
      format: periodDisplay('ru', 'dmy-dot', '24h', 0),
    };
    const { container } = render(
      <TermContextProvider value={DEFAULT_TERM_CTX}>
        <DashaTree
          chart={chart}
          ephe="ready"
          retroStyle="rx"
          lookup={lookup}
          locale="ru"
          terminology="localized"
        />
      </TermContextProvider>,
    );
    const chain = screen.getAllByTitle('Разобрать в карте');
    expect(chain).toHaveLength(5);
    fireEvent.click(chain[0]!);
    expect(inspect).toHaveBeenCalledWith(chart.vimshottari.birthLord);
    fireEvent.click(screen.getByRole('button', { name: 'На день позже' }));
    expect(onChange).toHaveBeenCalledWith({ ...lookup.selection, time: '2000-01-02T12:00' });
    const row = container.querySelector('.dasha-row')!;
    const expand = row.querySelector('.dasha-open')!;
    expect(expand.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(row.querySelector('.dasha-level button')!);
    expect(expand.getAttribute('aria-expanded')).toBe('true');
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.click(expand);
    expect(expand.getAttribute('aria-expanded')).toBe('false');
  });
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
      trigger.focus();
      fireEvent.click(trigger);
      const dialog = screen.getByRole('dialog', { name: 'Open test popover' });
      expect(trigger.getAttribute('aria-controls')).toBe(dialog.id);
      expect(dialog.contains(document.activeElement)).toBe(true);

      fireEvent.keyDown(window, { key: 'Escape' });
      expect(screen.queryByRole('dialog', { name: 'Open test popover' })).toBeNull();
      expect(parentEscape).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(trigger);
    } finally {
      window.removeEventListener('keydown', parentEscape);
    }
  });

  it('names term triggers from visible text before loading the glossary', () => {
    render(
      <TermContextProvider value={DEFAULT_TERM_CTX}>
        <Term id="concept.chara_karakas">Карака · {8}</Term>
        <Term id="concept.pada">Пада</Term>
      </TermContextProvider>,
    );
    expect(screen.getByRole('button', { name: 'Карака · 8 · Пояснение термина' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Пада · Пояснение термина' })).toBeTruthy();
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

  it('never commits the previous date while resetting to a chart with another calendar', () => {
    const onChange = vi.fn();
    const valid = vi.fn();
    const props = {
      onChange,
      locale: 'ru' as const,
      dateFormatId: 'dmy-dot' as const,
      onValidityChange: valid,
    };
    const { rerender } = render(
      <DateInput {...props} value="2020-10-01" calendar="auto" resetKey="1" />,
    );
    const input = screen.getByDisplayValue('01.10.2020');
    rerender(<DateInput {...props} value="1900-02-29" calendar="julian" resetKey="2" />);
    expect(screen.getByDisplayValue('29.02.1900')).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: '31.02.1900' } });
    expect(valid).toHaveBeenLastCalledWith(false);
    fireEvent.change(input, { target: { value: '29.02.1900' } });
    expect(valid).toHaveBeenLastCalledWith(true);
    rerender(<DateInput {...props} value="1900-02-29" calendar="gregorian" resetKey="2" />);
    expect(valid).toHaveBeenLastCalledWith(false);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('reports an incomplete wall clock without committing an old or partial time', () => {
    const onChange = vi.fn();
    const valid = vi.fn();
    render(
      <TimeInput
        value="12:45:00"
        locale="ru"
        clockFormat="24h"
        onChange={onChange}
        resetKey="1"
        onToggleClockFormat={() => {}}
        onValidityChange={valid}
      />,
    );
    const input = screen.getByDisplayValue('12:45');
    fireEvent.change(input, { target: { value: '2' } });
    expect(valid).toHaveBeenLastCalledWith(false);
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: '09:30' } });
    expect(valid).toHaveBeenLastCalledWith(true);
    expect(onChange).toHaveBeenLastCalledWith('09:30:00');
  });

  it('ChartLegendPopover adapts retrograde glyph to retroStyle prop', () => {
    render(<ChartLegendPopover locale="ru" ketuAspects={true} retroStyle="rx" />);
    const btn = screen.getByRole('button', { name: /Обозначения/i });
    fireEvent.click(btn);
    expect(screen.getByText(/Sa℞/)).toBeTruthy();
    expect(screen.getAllByText(/Раши-дришти/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Арудха-пады/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/AK…DK/).length).toBeGreaterThan(0);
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
          views={['D7', 'SURYA', 'CHALIT', 'D7']}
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

    expect(Array.from(document.querySelectorAll('.xray-label'), (el) => el.textContent)).toEqual([
      'D-7',
      'Sun',
      'Chalit',
      'D-7',
    ]);
    // Mars in H10 aspects 4th (H1), 7th (H4), 8th (H5) — verify drishti chips & dismissible first-click hint!
    const drishtiChips = Array.from(document.querySelectorAll('.drishti-inline-chip'));
    expect(drishtiChips.length).toBe(3);
    const chipText = drishtiChips
      .map((el) => el.textContent?.replace(/\s+/g, ' ').trim())
      .join(' | ');
    expect(chipText).toBe('H1 4↗ | H4 7↗ | H5 8↗');

    const dismissBtn = screen.getByRole('button', { name: /Got it/i });
    fireEvent.click(dismissBtn);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('YogasPanel updates tab badge counts and deep-links clicked classical source refs to chapter/verse', () => {
    const chart = makeTestChart();
    const report = evaluateChartYogas(chart);
    const totalAll = report.all.length;
    const withoutSambandha = report.all.filter((y) => y.category !== 'sambandha').length;
    expect(totalAll).toBeGreaterThan(withoutSambandha);
    const onOpenPedia = vi.fn();

    render(
      <YogasPanel
        report={report}
        locale="ru"
        activeYogaId={null}
        lensFilter="all"
        onChangeLensFilter={() => {}}
        onHoverYoga={() => {}}
        onPinYoga={() => {}}
        onOpenPedia={onOpenPedia}
      />,
    );

    expect(screen.getByRole('tab', { name: `Все (${totalAll})` })).toBeTruthy();
    const firstSourceBtn = document.querySelector('.yoga-source-btn');
    expect(firstSourceBtn).toBeTruthy();
    fireEvent.click(firstSourceBtn!);
    expect(onOpenPedia).toHaveBeenCalledTimes(1);
    const firstCall = onOpenPedia.mock.calls[0]?.[0] as PediaRoute;
    expect(firstCall.view).toBe('chapter');

    const linksCheckbox = screen.getByRole('checkbox');
    fireEvent.click(linksCheckbox);
    expect(screen.getByRole('tab', { name: `Все (${withoutSambandha})` })).toBeTruthy();
  });

  it('shows the active karaka scheme, reverse Rahu and a keyboard accessible planet row', () => {
    const chart = makeTestChart();
    const select = vi.fn();
    const table = (charaKarakaScheme: 7 | 8) => (
      <TermContextProvider value={DEFAULT_TERM_CTX}>
        <Positions
          houseLookup={{ value: null, onChange: vi.fn() }}
          chart={{
            ...chart,
            grahas: { ...chart.grahas, Rahu: { ...chart.grahas.Rahu, degreeInSign: 1 } },
            config: { ...chart.config, charaKarakaScheme },
          }}
          select={select}
          selected={null}
          view="details"
          locale="ru"
          terminology="localized"
          retroStyle="parentheses"
          hint={false}
          dismiss={vi.fn()}
          onView={vi.fn()}
          onVarga={vi.fn()}
          corridorMinutes={5}
          changeCorridor={vi.fn()}
          followPlanet={vi.fn()}
        />
      </TermContextProvider>
    );
    const { rerender } = render(table(7));
    expect(screen.getByText('Карака · 7')).toBeTruthy();
    const rahu = () => screen.getByText('Раху', { selector: 'strong' }).closest('tr')!;
    expect(rahu().cells).toHaveLength(9);
    expect(rahu().cells[1]?.textContent).toBe('—');
    rerender(table(8));
    expect(rahu().cells[1]?.textContent).toBe('AK');
    fireEvent.keyDown(rahu(), { key: 'Enter' });
    expect(select).toHaveBeenCalledWith('Rahu');
    fireEvent.click(screen.getByRole('button', { name: 'Как читать таблицу' }));
    expect(screen.getByText(/мулатр\. — /)).toBeTruthy();
    expect(screen.getByText(/Питри · отец/)).toBeTruthy();
  });

  it('traces the D-1 tenth lord to D-10 and to its source without inventing a Ketu aspect', () => {
    const chart = makeTestChart();
    const onChange = vi.fn(),
      inspect = vi.fn(),
      follow = vi.fn(),
      onVarga = vi.fn(),
      openPedia = vi.fn();
    const panel = (ketuAspects: boolean) => (
      <TermContextProvider value={{ ...DEFAULT_TERM_CTX, openPedia }}>
        <HousePanel
          chart={{ ...chart, config: { ...chart.config, ketuAspects } }}
          locale="ru"
          terminology="localized"
          lookup={{ value: 10, onChange }}
          inspect={inspect}
          follow={follow}
          onVarga={onVarga}
          hint={false}
          dismiss={vi.fn()}
          selected={null}
        />
      </TermContextProvider>
    );
    const { rerender } = render(panel(true));
    const cells = (house: number) =>
      screen
        .getByRole('button', {
          name: new RegExp(`^Дом ${house} ·`),
        })
        .closest('tr')!
        .querySelectorAll('td');
    const names = (house: number, index: number) =>
      Array.from(cells(house)[index]!.querySelectorAll('.house-name'), (n) => n.textContent);
    expect(cells(10)[1]?.textContent).toBe('Козерог');
    expect(cells(10)[2]?.textContent).toBe('Сатурн · 7');
    expect(names(10, 3)).toEqual(['Марс', 'Кету']);
    expect(names(10, 4)).toEqual(['Юпитер', 'Раху']);
    expect(names(4, 4)).toContain('Кету');
    fireEvent.click(screen.getByRole('button', { name: 'БПХШ 11.11' }));
    expect(openPedia).toHaveBeenCalledWith({
      view: 'chapter',
      treatiseId: 'bphs',
      chapter: '11',
      verseRef: '11',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Управитель · Сатурн · D-1 · Дом 7' }));
    expect(inspect).toHaveBeenCalledWith('Saturn');
    fireEvent.click(screen.getByRole('button', { name: /^Открыть D-10 · Сатурн/ }));
    expect(onVarga).toHaveBeenCalledWith('D10', 'Saturn');
    rerender(panel(false));
    expect(names(4, 4)).not.toContain('Кету');
    expect(names(10, 3)).toContain('Кету');
    fireEvent.click(cells(4)[1]!);
    expect(onChange).toHaveBeenLastCalledWith(4);
    expect(follow).toHaveBeenLastCalledWith('Moon');
    fireEvent.change(screen.getByLabelText('Тема дома D-1'), { target: { value: '1' } });
    expect(follow).toHaveBeenLastCalledWith('Mars');
  });

  it('keeps one tab stop in BAV and reconciles an opened score with its eight contributions', () => {
    const dismiss = vi.fn();
    render(
      <TermContextProvider value={DEFAULT_TERM_CTX}>
        <AshtakavargaPanel
          chart={makeTestChart()}
          locale="ru"
          terminology="localized"
          hint
          dismiss={dismiss}
        />
      </TermContextProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Понятно' }));
    expect(dismiss).toHaveBeenCalledOnce();
    const matrix = screen.getByRole('table', { name: 'Аштакаварга по знакам' });
    const scores = Array.from(matrix.querySelectorAll<HTMLButtonElement>('tbody button'));
    expect(scores).toHaveLength(84);
    expect(scores.filter((b) => b.tabIndex === 0)).toHaveLength(1);
    expect(matrix.querySelector('tfoot td:last-child')?.textContent).toBe('337');
    fireEvent.keyDown(scores[0]!, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(scores[7]);
    expect(scores[7]?.tabIndex).toBe(0);
    fireEvent.click(scores[7]!);
    const popup = screen.getByRole('dialog');
    const points = Array.from(popup.querySelectorAll('tbody td:last-child'));
    expect(points).toHaveLength(8);
    expect(points.reduce((n, td) => n + Number(td.textContent), 0)).toBe(
      Number(scores[7]?.textContent),
    );
    expect(popup.querySelector('a')?.href).toContain('Chapter-IX');
  });

  it('keeps the sector, four pada ranges and navamsha in sync when browsing nakshatras', () => {
    const chart = makeTestChart();
    const follow = vi.fn();
    const inspect = vi.fn();
    const panel = (current: CelestialBody) => (
      <TermContextProvider value={DEFAULT_TERM_CTX}>
        <NakshatraPanel
          chart={chart}
          current={current}
          locale="ru"
          terminology="localized"
          follow={follow}
          inspect={inspect}
        />
      </TermContextProvider>
    );
    const { rerender } = render(panel('Moon'));
    const selector = screen.getByLabelText('Найти на круге') as HTMLSelectElement;
    expect(selector.value).toBe('Moon');
    expect(screen.getByRole('table', { name: 'Пады · Ардра' })).toBeTruthy();
    const third = screen.getByRole('button', { name: '3. Криттика' });
    fireEvent.click(third);
    expect(selector.value).toBe('');
    expect(screen.queryByText('Ардра')).toBeNull();
    const rows = (screen.getByRole('table', { name: 'Пады · Криттика' }) as HTMLTableElement).rows;
    expect(rows).toHaveLength(5);
    expect(rows[1]?.cells[1]?.textContent).toBe('Овен 26°40′–30°00′');
    expect(rows[1]?.cells[2]?.textContent).toBe('Стрелец');
    expect(rows[2]?.cells[1]?.textContent).toBe('Телец 00°00′–03°20′');
    expect(rows[2]?.cells[2]?.textContent).toBe('Козерог');
    fireEvent.keyDown(third, { key: 'End' });
    const last = screen.getByRole('button', { name: '27. Ревати' });
    expect(document.activeElement).toBe(last);
    fireEvent.keyDown(last, { key: 'ArrowRight' });
    expect(screen.getByRole('table', { name: 'Пады · Ашвини' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /1\. Ашвини · Лагна/ }).tabIndex).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Вернуться · Луна' }));
    expect(selector.value).toBe('Moon');
    fireEvent.change(selector, { target: { value: 'Lagna' } });
    expect(screen.getByRole('table').querySelector('tr[aria-current]')?.textContent).toContain(
      'Лагна',
    );
    expect(follow).not.toHaveBeenCalled();
    fireEvent.change(selector, { target: { value: 'Mars' } });
    expect(follow).toHaveBeenCalledWith('Mars');
    fireEvent.click(third);
    rerender(panel('Mars'));
    expect(selector.value).toBe('Mars');
    fireEvent.click(screen.getByRole('button', { name: 'Кету' }));
    expect(inspect).toHaveBeenCalledWith('Ketu');
  });

  it('compares 16 vargas without changing birth time and opens a row by chart ID', async () => {
    const chart = makeTestChart();
    const changeCorridor = vi.fn();
    const onVarga = vi.fn();
    const dismiss = vi.fn();
    const followPlanet = vi.fn();
    const windows = Object.fromEntries(
      SHODASHAVARGAS.map(({ id }) => [
        id,
        {
          current: chart.vargas[id].lagnaSign,
          prev: id === 'D60' ? { minutes: 3, toValue: 1 } : null,
          next: null,
          nearestMinutes: id === 'D60' ? 3 : null,
          maxSearchMin: 15,
        },
      ]),
    ) as NonNullable<FullChartResult['sensitivity']['vargaLagna']>;
    const renderVargas = (minutes: number) => (
      <TermContextProvider value={DEFAULT_TERM_CTX}>
        <Positions
          houseLookup={{ value: null, onChange: vi.fn() }}
          chart={{ ...chart, sensitivity: { ...chart.sensitivity, vargaLagna: windows } }}
          select={vi.fn()}
          selected={null}
          view="vargas"
          locale="ru"
          terminology="localized"
          retroStyle="parentheses"
          hint
          dismiss={dismiss}
          onView={vi.fn()}
          onVarga={onVarga}
          corridorMinutes={minutes}
          changeCorridor={changeCorridor}
          followPlanet={followPlanet}
        />
      </TermContextProvider>
    );
    const { rerender } = render(renderVargas(5));
    expect(await screen.findAllByRole('button', { name: /^Открыть D-/ })).toHaveLength(16);
    fireEvent.click(screen.getByRole('button', { name: 'Понятно' }));
    expect(dismiss).toHaveBeenCalledOnce();
    fireEvent.change(screen.getByLabelText('Планета для разбора'), {
      target: { value: 'Jupiter' },
    });
    expect(followPlanet).toHaveBeenCalledWith('Jupiter');
    expect(screen.getByText('−3 мин')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Время рождения'), { target: { value: '2' } });
    expect(changeCorridor).toHaveBeenCalledWith(2);
    rerender(renderVargas(2));
    expect(screen.queryByText('−3 мин')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Открыть D-60/ }));
    expect(onVarga).toHaveBeenCalledWith('D60', 'Jupiter');
  });

  it('JyotishpediaWorkspace auto-selects matching term on search and deep-links source cards to chapters', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ schemaVersion: 1, updatedAt: '', treatises: {} }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    try {
      const onNavigate = vi.fn();
      const onCopyLink = vi.fn();
      const onClose = vi.fn();
      const workspace = (
        termId: string,
        presentation: 'mobile-screen' | 'workspace' = 'workspace',
      ) => (
        <JyotishpediaWorkspace
          route={{ view: 'glossary', termId }}
          onCopyLink={onCopyLink}
          onNavigate={onNavigate}
          onClose={onClose}
          presentation={presentation}
          locale="ru"
          terminology="localized"
          readingMode="parallel"
          onChangeReadingMode={() => {}}
          sanskritScript="both"
          onChangeSanskritScript={() => {}}
          fontScale="md"
          onChangeFontScale={() => {}}
        />
      );
      const { rerender } = render(workspace('yoga.pancha_mahapurusha'));

      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'К карте' }));
      // Click primary source citation card (BPHS Ch. 75 v. 1-2) -> should emit chapter deep-link route
      const sourceBtn = screen.getByRole('button', { name: /БПХШ, гл\. 75, шл\. 1-2/i });
      fireEvent.click(sourceBtn);
      expect(onNavigate).toHaveBeenCalledWith({
        view: 'chapter',
        treatiseId: 'bphs',
        chapter: '75',
        verseRef: '1-2',
        highlightTermId: 'yoga.pancha_mahapurusha',
      });

      // Narrow search to Gandanta -> heading switches immediately to matching term
      const searchInput = screen.getByRole('searchbox');
      fireEvent.change(searchInput, { target: { value: 'Ганданта' } });
      expect(screen.getByRole('heading', { name: /Ганданта/i })).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Скопировать ссылку на раздел' }));
      expect(onCopyLink).toHaveBeenCalledWith({ view: 'glossary', termId: 'status.gandanta' });

      rerender(workspace('chart.D9'));
      expect(screen.getByRole('heading', { name: /Навамша/i })).toBeTruthy();
      expect((searchInput as HTMLInputElement).value).toBe('');
      rerender(workspace('chart.D9', 'mobile-screen'));
      expect(screen.getByRole('dialog').getAttribute('aria-modal')).toBe('true');
      fireEvent.keyDown(window, { key: 'Escape' });
      expect(onClose).toHaveBeenCalledOnce();
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('ChapterReader renders parallel Sanskrit/Russian passages, highlights target verses, and shows chart-active backlinks', () => {
    const sampleDoc: TreatiseChapterDoc = {
      schemaVersion: 1,
      treatiseId: 'phaladeepika',
      edition: 'G.S. Kapoor',
      chapter: '6',
      title: { ru: 'Глава 6 — Махапуруша-йоги', en: 'Chapter 6 — Mahapurusha Yogas' },
      passages: [
        {
          id: 'v1-2',
          termIds: ['yoga.ruchaka'],
          number: '1-2',
          verseStart: 1,
          verseEnd: 2,
          kind: 'shloka',
          devanagari: 'संस्कृत श्लोक उदाहरण',
          iast: 'saṁskṛta śloka udāharaṇa',
          translations: {
            ru: 'Описание пяти Махапуруша-йог в кендрах.',
            en: 'Description of the five Mahapurusha yogas in kendras.',
          },
        },
        {
          id: 'v10',
          number: '10',
          verseStart: 10,
          verseEnd: 10,
          kind: 'shloka',
          translations: {
            ru: 'Другая шлока главы.',
          },
        },
      ],
    };

    const onOpenTerm = vi.fn();
    const onChangeMode = vi.fn();

    render(
      <ChapterReader
        treatiseId="phaladeepika"
        chapter="6"
        verseRef="1-2"
        highlightTermId="yoga.ruchaka"
        doc={sampleDoc}
        docSource="local"
        loading={false}
        locale="ru"
        readingMode="parallel"
        onChangeReadingMode={onChangeMode}
        sanskritScript="both"
        onChangeSanskritScript={() => {}}
        fontScale="md"
        onChangeFontScale={() => {}}
        availableChapterKeys={['6']}
        activeChartKnowledgeIds={new Set(['yoga.ruchaka'])}
        onNavigateChapter={() => {}}
        onOpenTreatiseOverview={() => {}}
        onOpenTerm={onOpenTerm}
        onCopyPassageLink={() => {}}
        onSelectLocalJsonFile={() => {}}
        onDownloadTemplate={() => {}}
      />,
    );

    // A personal edition must opt into backlinks. Same numbers alone are unreliable.
    const p1 = document.querySelector('[data-passage-id="v1-2"]');
    const p10 = document.querySelector('[data-passage-id="v10"]');
    expect(p1?.classList.contains('is-target')).toBe(true);
    expect(p1?.classList.contains('has-chart-match')).toBe(true);
    expect(p10?.classList.contains('is-target')).toBe(false);
    expect(screen.queryByText(/Термины и йоги, ссылающиеся/)).toBeNull();

    // Parallel Sanskrit (Devanagari + IAST) and Russian translation both render
    expect(screen.getByText('संस्कृत श्लोक उदाहरण')).toBeTruthy();
    expect(screen.getByText('saṁskṛta śloka udāharaṇa')).toBeTruthy();
    expect(screen.getByText('Описание пяти Махапуруша-йог в кендрах.')).toBeTruthy();
    expect(screen.getByText('В текущей карте')).toBeTruthy();

    // Clicking reverse-indexed margin backlink navigates to that term
    const ruchakaBacklink = screen.getAllByRole('button', { name: /Ручака-йога/i })[0];
    fireEvent.click(ruchakaBacklink!);
    expect(onOpenTerm).toHaveBeenCalledWith('yoga.ruchaka');

    // Switching reading mode fires callback
    fireEvent.click(screen.getByRole('button', { name: 'Санскрит' }));
    expect(onChangeMode).toHaveBeenCalledWith('sanskrit');
  });

  it('renders SimpleReadingWorkspace with D-1 chart, core triad, 12 life areas and 1-click return to astrologer mode', () => {
    const baseChart = makeTestChart();
    const chart: FullChartResult = {
      ...baseChart,
      sensitivity: {
        d1Lagna: { current: 0, prev: null, next: null, nearestMinutes: 35, maxSearchMin: 90 },
        d9Lagna: { current: 0, prev: null, next: null, nearestMinutes: 12, maxSearchMin: 90 },
        d10Lagna: { current: 0, prev: null, next: null, nearestMinutes: 10, maxSearchMin: 90 },
        moonSign: { current: 2, prev: null, next: null, nearestMinutes: 300, maxSearchMin: 720 },
        moonNakshatra: {
          current: 5,
          prev: null,
          next: null,
          nearestMinutes: 120,
          maxSearchMin: 720,
        },
        chalitShifts: [],
        chalitDegenerate: false,
        nearestSunriseMin: 180,
        nearestSunsetMin: null,
        dashaShiftDaysPerMin: 0.4,
      },
    };
    const onSelectGraha = vi.fn();
    const onSwitchToAstrologer = vi.fn();
    render(
      <TermContextProvider value={DEFAULT_TERM_CTX}>
        <SimpleReadingWorkspace
          chart={chart}
          displayChartTitle="Тестовая карта"
          birthDate="14.07.1986"
          birthTime="14:25:00"
          utcOffsetMinutes={240}
          displayPlace="Москва"
          corridorMinutes={5}
          nowJdUt={chart.jdUt + 1000}
          locale="ru"
          terminology="localized"
          chartStyle="north"
          retroStyle="parentheses"
          selectedGraha={null}
          onSelectGraha={onSelectGraha}
          onOpenInput={vi.fn()}
          onOpenDb={vi.fn()}
          onOpenAi={vi.fn()}
          onSwitchToAstrologer={onSwitchToAstrologer}
        />
      </TermContextProvider>,
    );

    expect(screen.getByTestId('simple-reading-workspace')).toBeTruthy();
    expect(screen.getByText(/D-1\/9\/10 устойчивы/)).toBeTruthy();
    expect(screen.getByTestId('simple-plain-overview')).toBeTruthy();
    // Switch to "12 сфер" tab and click the 10th house life area (selects ruler Saturn for Aries lagna)
    fireEvent.click(screen.getByRole('tab', { name: '12 сфер' }));
    expect(screen.getByText('12 сфер жизни (дома карты)')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /10\.\s*профессия и статус/i }));
    expect(onSelectGraha).toHaveBeenCalledWith('Saturn');
    // Switching back carries the inspected house into astrologer mode
    fireEvent.click(screen.getByRole('button', { name: /Открыть полный рабочий стол астролога/i }));
    expect(onSwitchToAstrologer).toHaveBeenCalledWith({ openHouse: 10 });
  });

  it('renders Chara Karakas, SAV/BAV scores, and dashed Transit overlay on VedicChartSvg in North and South styles', () => {
    const chart = makeTestChart();
    const transitSky = {
      jdUt: chart.jdUt + 365,
      ephemerisSource: 'swieph' as const,
      grahas: Object.fromEntries(
        Object.entries(chart.grahas).map(([body, g]) => [
          body,
          {
            ...g,
            signIndex: ((g.signIndex + 1) % 12) as 0,
            degreeInSign: 12.5,
          },
        ]),
      ),
    };
    const onSelect = vi.fn();
    const layers = {
      degrees: true,
      statuses: true,
      upagrahas: false,
      chalitShift: false,
      moonHouses: true,
      charaKarakas: true,
      ashtakavargaSav: true,
      transits: true,
    };

    const { container, rerender } = render(
      <VedicChartSvg
        chart={chart}
        varga="D1"
        style="north"
        layers={layers}
        locale="ru"
        terminology="localized"
        selectedGraha={null}
        onSelectGraha={onSelect}
        transitSky={transitSky as never}
      />,
    );
    expect(container.textContent).toContain('AK');
    expect(container.querySelectorAll('rect[stroke-dasharray="2.5 1.6"]')).toHaveLength(9);
    // SAV numbers appear in house corners
    expect(container.innerHTML).toContain('Сарваштакаварга (SAV)');

    // Selecting Jupiter switches AV badges to BAV/SAV and South style also renders cleanly
    rerender(
      <VedicChartSvg
        chart={chart}
        varga="D1"
        style="south"
        layers={layers}
        locale="ru"
        terminology="localized"
        selectedGraha="Jupiter"
        onSelectGraha={onSelect}
        transitSky={transitSky as never}
      />,
    );
    expect(container.innerHTML).toContain('BAV Юпитер');
    expect(container.querySelectorAll('rect[stroke-dasharray="2.5 1.6"]')).toHaveLength(9);
    // Every dashed transit pill stays strictly inside the SVG frame [11..389]
    for (const rect of container.querySelectorAll('rect[stroke-dasharray="2.5 1.6"]')) {
      const rx = Number(rect.getAttribute('x'));
      const rw = Number(rect.getAttribute('width'));
      expect(rx).toBeGreaterThanOrEqual(11);
      expect(rx + rw).toBeLessThanOrEqual(389.1);
    }
  });

  it('shifts birth time safely across midnight and exposes quick time check controls in SensitivityPopover', () => {
    expect(shiftIsoLocalDateTimeSeconds('1986-07-14T23:58:00', 300)).toBe('1986-07-15T00:03:00');
    expect(shiftIsoLocalDateTimeSeconds('1986-07-14T00:02:00', -300)).toBe('1986-07-13T23:57:00');
    expect(shiftIsoLocalDateTimeSeconds('1986-07-14T09:30:00', -10)).toBe('1986-07-14T09:29:50');

    const sensitivity = {
      d1Lagna: {
        current: 0 as const,
        prev: null,
        next: null,
        nearestMinutes: 45,
        maxSearchMin: 180,
      },
      d9Lagna: {
        current: 0 as const,
        prev: null,
        next: null,
        nearestMinutes: 12,
        maxSearchMin: 90,
      },
      d10Lagna: {
        current: 0 as const,
        prev: null,
        next: null,
        nearestMinutes: 10,
        maxSearchMin: 90,
      },
      moonSign: {
        current: 2 as const,
        prev: null,
        next: null,
        nearestMinutes: 300,
        maxSearchMin: 720,
      },
      moonNakshatra: {
        current: 5,
        prev: null,
        next: null,
        nearestMinutes: 120,
        maxSearchMin: 720,
      },
      chalitShifts: [],
      chalitDegenerate: false,
      nearestSunriseMin: 180,
      nearestSunsetMin: null,
      dashaShiftDaysPerMin: 0.4,
    };
    const onShift = vi.fn();
    const onReset = vi.fn();
    const onApply = vi.fn();
    render(
      <SensitivityPopover
        sensitivity={sensitivity}
        corridorMinutes={5}
        onChangeCorridor={() => {}}
        locale="ru"
        terminology="localized"
        timeShiftSeconds={60}
        shiftedTimeLabel="09:31:00"
        onShiftTimeSeconds={onShift}
        onResetTimeShift={onReset}
        onApplyTimeShift={onApply}
      />,
    );

    const trigger = screen.getByRole('button', { name: /Устойчивость карты/i });
    expect(trigger.textContent).toContain('+1м');
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('button', { name: '+5м' }));
    expect(onShift).toHaveBeenCalledWith(300);
    fireEvent.click(screen.getByRole('button', { name: 'Сбросить' }));
    expect(onReset).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Применить к карте' }));
    expect(onApply).toHaveBeenCalledOnce();
  });

  it('VedicChartSvg renders Jaimini Arudhas (AL/UL), Rashi Drishti (RD↗), and rotates D-1 from any sign', () => {
    const chart = makeTestChart();
    const onRotate = vi.fn();
    const { container } = render(
      <VedicChartSvg
        chart={chart}
        varga="D1"
        style="north"
        layers={{
          degrees: true,
          statuses: true,
          upagrahas: false,
          chalitShift: false,
          moonHouses: false,
          arudhas: true,
          rashiDrishti: true,
        }}
        locale="ru"
        terminology="localized"
        selectedGraha="Sun"
        onSelectGraha={() => {}}
        rotatedLagnaSign={6}
        onRotateToSign={onRotate}
      />,
    );
    const svgText = container.textContent ?? '';
    expect(svgText).toContain('AL');
    expect(svgText).toContain('RD↗');
    // First house (top diamond) now carries sign 7 (Libra, index 6) due to rotation
    const texts = Array.from(container.querySelectorAll('text')).map((el) => el.textContent);
    expect(texts).toContain('7');
  });

  it('VedicChartSvg exposes a labelled group, a text alternative, and keyboard house selection/rotation', () => {
    const chart = makeTestChart();
    const onSelectHouse = vi.fn();
    const onRotate = vi.fn();
    const layers = {
      degrees: true,
      statuses: true,
      upagrahas: false,
      chalitShift: false,
      moonHouses: false,
    };
    const { container, unmount } = render(
      <VedicChartSvg
        chart={chart}
        varga="D1"
        style="north"
        layers={layers}
        locale="ru"
        terminology="localized"
        selectedGraha={null}
        onSelectGraha={() => {}}
        highlightedHouse={10}
        onSelectHouse={onSelectHouse}
      />,
    );
    expect(screen.queryByRole('img', { name: /D-1/ })).toBeNull();
    expect(screen.getByRole('group', { name: /D1 · Раши/ })).toBeTruthy();
    const alternative = container.querySelector('section.sr-only');
    expect(alternative?.textContent).toContain('Дом 10, Козерог');
    expect(alternative?.textContent).toContain('Дом 1, Овен');
    const houseButton = screen.getByRole('button', { name: /Выбрать дом 10, Козерог/ });
    expect(houseButton.getAttribute('aria-pressed')).toBe('true');
    fireEvent.keyDown(houseButton, { key: 'Enter' });
    expect(onSelectHouse).toHaveBeenLastCalledWith(10);
    const outlined = Array.from(container.querySelectorAll('.vedic-chart-svg g > polygon')).filter(
      (el) =>
        el.getAttribute('stroke') === 'var(--accent)' && el.getAttribute('stroke-width') === '2.2',
    );
    expect(outlined.length).toBe(1);
    unmount();

    render(
      <VedicChartSvg
        chart={chart}
        varga="D1"
        style="north"
        layers={layers}
        locale="ru"
        terminology="localized"
        selectedGraha={null}
        onSelectGraha={() => {}}
        onRotateToSign={onRotate}
      />,
    );
    const rotateButton = screen.getByRole('button', {
      name: /Повернуть карту от 2-го дома \(Телец\)/,
    });
    fireEvent.keyDown(rotateButton, { key: 'Enter' });
    expect(onRotate).toHaveBeenCalledWith(1);
  });

  it('Simple reading: today card shows date/place, a house choice outlines that house and selects its ruler, and the highlight hint is dismissible', () => {
    const chart = makeTestChart();
    const transitSky = {
      jdUt: chart.jdUt + 365,
      ephemerisSource: 'swieph' as const,
      grahas: Object.fromEntries(
        Object.entries(chart.grahas).map(([body, g]) => [
          body,
          { ...g, signIndex: ((g.signIndex + 1) % 12) as RashiIndex, degreeInSign: 12.5 },
        ]),
      ),
    } as unknown as TransitResult;
    const onSelectGraha = vi.fn();
    const onDismiss = vi.fn();
    function Harness() {
      const [graha, setGraha] = useState<CelestialBody | null>(null);
      return (
        <TermContextProvider value={DEFAULT_TERM_CTX}>
          <SimpleReadingWorkspace
            chart={chart}
            displayChartTitle="Тестовая карта"
            birthDate="14.07.1986"
            birthTime="14:25:00"
            utcOffsetMinutes={240}
            displayPlace="Тестовый город"
            corridorMinutes={5}
            nowJdUt={chart.jdUt + 1000}
            locale="ru"
            terminology="localized"
            chartStyle="north"
            retroStyle="parentheses"
            selectedGraha={graha}
            onSelectGraha={(body) => {
              onSelectGraha(body);
              setGraha(body);
            }}
            transitSky={transitSky}
            todayDateLabel="14 декабря 2026 г."
            todayPlaceLabel="Москва"
            showChartHighlightHint={true}
            onDismissChartHighlightHint={onDismiss}
            onOpenInput={vi.fn()}
            onOpenDb={vi.fn()}
            onOpenAi={vi.fn()}
            onSwitchToAstrologer={vi.fn()}
          />
        </TermContextProvider>
      );
    }
    render(<Harness />);
    fireEvent.click(screen.getByRole('tab', { name: 'Сейчас' }));
    expect(screen.getByText(/14 декабря 2026 г\./)).toBeTruthy();
    expect(screen.getByText(/Москва/)).toBeTruthy();
    expect(screen.getByText(/независимо от даты события/)).toBeTruthy();
    expect(screen.queryByText(/Рамка — выбранный дом/)).toBeNull();
    const houseButton = screen.getByRole('button', { name: /Выбрать дом 10, Козерог/ });
    expect(houseButton.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(screen.getByRole('tab', { name: '12 сфер' }));
    fireEvent.click(screen.getByRole('button', { name: /10\.\s*профессия и статус/i }));
    expect(onSelectGraha).toHaveBeenCalledWith('Saturn');
    expect(
      screen.getByRole('button', { name: /Выбрать дом 10, Козерог/ }).getAttribute('aria-pressed'),
    ).toBe('true');
    expect(screen.getByText(/Рамка — выбранный дом/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Понятно' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('YogasPanel hint can be dismissed and leaves a quiet info point instead of permanent noise', () => {
    const chart = makeTestChart();
    const report = evaluateChartYogas(chart);
    const onDismiss = vi.fn();
    const props = {
      report,
      locale: 'ru' as const,
      activeYogaId: null,
      lensFilter: 'all' as const,
      onChangeLensFilter: () => {},
      onHoverYoga: () => {},
      onPinYoga: () => {},
      onOpenPedia: () => {},
    };
    const { rerender } = render(<YogasPanel {...props} hint={true} onDismissHint={onDismiss} />);
    expect(screen.getByText(/Нажмите или наведите/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Понятно' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    rerender(<YogasPanel {...props} hint={false} onDismissHint={onDismiss} />);
    expect(screen.queryByText(/Нажмите или наведите/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Как читать йоги' })).toBeTruthy();
  });

  it('AskAiModal passport includes v2.2 Shadbala/Jaimini sections and never leaks anonymized PII', () => {
    const base = makeTestChart();
    // Full panchanga is required by the AI passport serializer; makeTestChart
    // only carries the tithi for focused component tests.
    const chart: FullChartResult = {
      ...base,
      panchanga: {
        ...base.panchanga,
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
          info: base.grahas.Moon.nakshatra,
          pada: base.grahas.Moon.pada,
          remainingFraction: 0.42,
        },
        yoga: { number: 3, ru: 'Аюшман', en: 'Ayushman', remainingFraction: 0.3 },
        karana: { number: 2, ru: 'Бава', en: 'Bava', isFixed: false },
        isDayBirth: true,
      },
    };
    const { container } = render(
      <AskAiModal
        open={true}
        onClose={() => {}}
        chart={chart}
        yogaReport={null}
        meta={{
          name: 'Иван Секретный',
          localDateTime: '2000-01-01T12:00:00',
          locationName: 'Секретный Город',
          utcOffsetMinutes: 180,
          calendar: 'auto',
          corridorMinutes: 0,
        }}
        nowJdUt={chart.jdUt + 40 * 365.2425}
        hideIdentity={true}
        locale="ru"
        terminology="localized"
        onToast={() => {}}
      />,
    );
    const passport = container.querySelector('.ai-passport-textarea') as HTMLTextAreaElement | null;
    expect(passport).not.toBeNull();
    const md = passport?.value ?? '';
    expect(md).toContain('## Шадбала и Бхавабала · БПХШ 27 с допущениями');
    expect(md).toContain('## Джаймини: караки, Каракамша, арудхи и Чара-даша');
    expect(md).toContain('не «паритет»');
    expect(md).toContain('рупы');
    expect(md).toContain('вирупы');
    expect(md).toContain('Чара-даша (К.Н. Рао, на ');
    expect(md).not.toContain('Иван Секретный');
    expect(md).not.toContain('Секретный Город');
    expect(md).toContain('Натив (обезличено)');
  });

  it('SimpleReadingWorkspace formats English ordinals cleanly and distinguishes Moolatrikona from own sign', () => {
    const base = makeTestChart();
    const chart: FullChartResult = {
      ...base,
      grahas: {
        ...base.grahas,
        Moon: { ...base.grahas.Moon, dignity: 'moolatrikona' },
      },
    };
    const transitSky = {
      jdUt: chart.jdUt + 365,
      ephemerisSource: 'swieph' as const,
      grahas: Object.fromEntries(
        Object.entries(chart.grahas).map(([body, g]) => [
          body,
          { ...g, signIndex: ((g.signIndex + 1) % 12) as RashiIndex, degreeInSign: 12.5 },
        ]),
      ),
    } as unknown as TransitResult;
    const { container } = render(
      <TermContextProvider value={DEFAULT_TERM_CTX}>
        <SimpleReadingWorkspace
          chart={chart}
          displayChartTitle="Test Native"
          birthDate="1986-07-14"
          birthTime="14:25:00"
          utcOffsetMinutes={240}
          displayPlace="Moscow"
          corridorMinutes={5}
          nowJdUt={chart.jdUt + 40 * 365.2425}
          locale="en"
          terminology="localized"
          chartStyle="north"
          retroStyle="parentheses"
          selectedGraha="Sun"
          onSelectGraha={() => {}}
          transitSky={transitSky}
          todayDateLabel="14 December 2026"
          onOpenInput={() => {}}
          onOpenDb={() => {}}
          onOpenAi={() => {}}
          onSwitchToAstrologer={() => {}}
        />
      </TermContextProvider>,
    );
    fireEvent.click(screen.getByRole('tab', { name: /9 planets/ }));
    const planetsText = container.textContent ?? '';
    expect(planetsText).toContain('moolatrikona');
    fireEvent.click(screen.getByRole('tab', { name: 'Now' }));
    const nowText = container.textContent ?? '';
    expect(nowText).toContain('2nd from Moon');
    expect(nowText).not.toMatch(/\b\d+-th\b|\b1th\b|\b2th\b|\b3th\b/);
  });

  it('VedicChartSvg adapts karaka suffixes in crowded houses while preserving tooltips and adds South Arudha backdrop', () => {
    const base = makeTestChart();
    // Place 6 grahas in sign 0 (Aries, South square & North diamond) and 1 graha alone in sign 2 (Gemini)
    const crowdedGrahas = { ...base.grahas };
    const crowdedD1Grahas = { ...base.vargas.D1.grahas };
    for (const body of ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus'] as const) {
      crowdedGrahas[body] = {
        ...crowdedGrahas[body],
        signIndex: 0,
        wholeSignHouse: 1,
      };
      crowdedD1Grahas[body] = {
        ...crowdedD1Grahas[body],
        signIndex: 0,
        house: 1,
      };
    }
    crowdedGrahas.Saturn = {
      ...crowdedGrahas.Saturn,
      signIndex: 2,
      wholeSignHouse: 3,
      degreeInSign: 29.1,
    };
    crowdedD1Grahas.Saturn = {
      ...crowdedD1Grahas.Saturn,
      signIndex: 2,
      house: 3,
    };
    const chart: FullChartResult = {
      ...base,
      grahas: crowdedGrahas,
      vargas: {
        ...base.vargas,
        D1: { ...base.vargas.D1, grahas: crowdedD1Grahas },
      },
    };
    const layers = {
      degrees: true,
      statuses: true,
      chalitShift: false,
      moonHouses: false,
      upagrahas: false,
      yogaMarkers: false,
      transits: false,
      charaKarakas: true,
      ashtakavargaSav: false,
      arudhas: true,
      rashiDrishti: false,
    };

    const { container } = render(
      <VedicChartSvg
        chart={chart}
        varga="D1"
        style="south"
        retroStyle="parentheses"
        layers={layers}
        locale="ru"
        terminology="localized"
        selectedGraha={null}
        onSelectGraha={() => {}}
      />,
    );

    const texts = Array.from(container.querySelectorAll('text')).map((el) => el.textContent ?? '');
    const titles = Array.from(container.querySelectorAll('title')).map(
      (el) => el.textContent ?? '',
    );
    // Saturn (alone in sign 2, degree 29.1° -> AK) keeps its inline AK badge
    expect(texts.some((t) => t.includes('AK'))).toBe(true);
    // Crowded sign 0 (6 planets in a South square) omits inline AmK..DK to avoid overlap,
    // while tooltips still expose the karaka label on hover.
    expect(texts.some((t) => /\b(AmK|BK|MK|PK|GK|DK)\b/.test(t))).toBe(false);
    expect(titles.some((t) => t.includes('(AmK)'))).toBe(true);
    // South Indian Arudha overlay renders a surface pill backdrop rect before its text
    const arudhaTitle = Array.from(container.querySelectorAll('title')).find((el) =>
      (el.textContent ?? '').includes('Арудха-пады'),
    );
    expect(arudhaTitle?.parentElement?.querySelector('rect')).not.toBeNull();
  });

  it('ChartsStage shows active overlay count and 1-click reset when 2+ overlays are enabled', () => {
    const chart = makeTestChart();
    const onToggleLayer = vi.fn();
    const onRotateD1Sign = vi.fn();
    const emptyYogaMap = new Map<RashiIndex, number>();

    render(
      <ChartsStage
        bookmarks={null}
        mobileSection="charts"
        isMobileViewport={false}
        utcOffsetMinutes={180}
        displayPlace="Москва"
        sensitivityBadge={null}
        storageError={null}
        showStorageReminder={false}
        reminderReason={null}
        ownCount={0}
        unbackedCount={0}
        canShowInstallGuide={false}
        onDownloadBackup={() => {}}
        onOpenInstall={() => {}}
        onSnoozeReminder={() => {}}
        chart={chart}
        chartSlots={['D1', 'D9', 'CHALIT', 'CHANDRA']}
        onChangeChartSlot={() => {}}
        mobileSlotIdx={0}
        onChangeMobileSlotIdx={() => {}}
        chartStyle="north"
        retroStyle="parentheses"
        layers={{
          degrees: true,
          statuses: true,
          chalitShift: false,
          moonHouses: true,
          upagrahas: false,
          yogaMarkers: true,
          transits: false,
          charaKarakas: true,
          ashtakavargaSav: false,
          arudhas: true,
          rashiDrishti: false,
        }}
        onToggleLayer={onToggleLayer}
        locale="ru"
        terminology="localized"
        selectedGraha={null}
        onSelectGraha={() => {}}
        compactCharts={false}
        yogaReport={null}
        activeYoga={null}
        pinnedYoga={null}
        yogaCountByLensSign={{ D1: emptyYogaMap, CHANDRA: emptyYogaMap, D9: emptyYogaMap }}
        onHoverYoga={() => {}}
        onPinYoga={() => {}}
        onOpenAllYogas={() => {}}
        rotatedD1Sign={3}
        onRotateD1Sign={onRotateD1Sign}
      />,
    );

    const layersBtn = screen.getByRole('button', { name: 'Переключить слои карты' });
    expect(layersBtn.textContent).toContain('Слои · 4');
    fireEvent.click(layersBtn);
    const resetBtn = screen.getByRole('button', { name: 'Сбросить слои' });
    fireEvent.click(resetBtn);
    expect(onToggleLayer).toHaveBeenCalledWith('charaKarakas');
    expect(onToggleLayer).toHaveBeenCalledWith('arudhas');
    expect(onToggleLayer).toHaveBeenCalledWith('moonHouses');
    expect(onToggleLayer).toHaveBeenCalledTimes(3);
    expect(onRotateD1Sign).toHaveBeenCalledWith(null);
  });

  it('explains completed 120-year Vimshottari cycle calmly in DashaTree and preserves today background in SimpleReadingWorkspace', () => {
    const chart = makeTestChart();
    const lastMd = chart.vimshottari.mahadashas[chart.vimshottari.mahadashas.length - 1]!;
    const afterCycleJd = lastMd.endJd + 365 * 20;

    const lookup = {
      selection: { ...NOW_AT_BIRTHPLACE, time: null, fixed: null },
      clock: {
        date: '2026-12-16T12:00',
        targetJd: afterCycleJd,
        offset: 0,
        observer: { latitude: 48.4011, longitude: 9.9876 },
        choices: [],
        problem: null,
        resolution: null,
        fixed: false,
        retry: vi.fn(),
      },
      anonymize: false,
      inspect: vi.fn(),
      onChange: vi.fn(),
      hint: false,
      dismiss: vi.fn(),
      transitHint: false,
      dismissTransits: vi.fn(),
      format: periodDisplay('ru', 'dmy-dot', '24h', 0),
    };
    const { container: dashaContainer } = render(
      <TermContextProvider value={DEFAULT_TERM_CTX}>
        <DashaTree
          chart={chart}
          ephe="ready"
          retroStyle="rx"
          lookup={lookup}
          locale="ru"
          terminology="localized"
        />
      </TermContextProvider>,
    );
    const status = dashaContainer.querySelector('[role="status"]');
    expect(status?.textContent).toContain('120-летний цикл Вимшоттари завершился');
    expect(status?.className).toContain('period-meta');
    expect(dashaContainer.querySelectorAll('.dasha-row').length).toBeGreaterThan(0);

    cleanup();

    const transitSky = {
      jdUt: afterCycleJd,
      ephemerisSource: 'swieph' as const,
      grahas: Object.fromEntries(
        Object.entries(chart.grahas).map(([body, g]) => [
          body,
          { ...g, signIndex: ((g.signIndex + 1) % 12) as RashiIndex, degreeInSign: 12.5 },
        ]),
      ),
    } as unknown as TransitResult;
    const { container: simpleContainer } = render(
      <TermContextProvider value={DEFAULT_TERM_CTX}>
        <SimpleReadingWorkspace
          chart={chart}
          displayChartTitle="Альберт Эйнштейн"
          birthDate="1879-03-14"
          birthTime="11:30:00"
          utcOffsetMinutes={39.9504}
          displayPlace="Ульм, DE"
          corridorMinutes={5}
          nowJdUt={afterCycleJd}
          locale="ru"
          terminology="localized"
          chartStyle="north"
          retroStyle="parentheses"
          selectedGraha={null}
          onSelectGraha={() => {}}
          transitSky={transitSky}
          todayDateLabel="16 декабря 2026"
          onOpenInput={() => {}}
          onOpenDb={() => {}}
          onOpenAi={() => {}}
          onSwitchToAstrologer={() => {}}
        />
      </TermContextProvider>,
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Сейчас' }));
    const simpleText = simpleContainer.textContent ?? '';
    expect(simpleText).toContain(
      '120-летний цикл Вимшоттари для этой исторической карты завершился',
    );
    expect(simpleText).toContain('Фон сегодняшнего дня');
    expect(simpleText).toContain('Цикл Сатурна');
  });

  it('renders plain-language overview, switches cleanly across 4 tabs, exposes all 9 planets, and opens BPHS verses without toggling selection', () => {
    const chart = makeTestChart();
    const openPedia = vi.fn();
    const onSelectGraha = vi.fn();
    render(
      <TermContextProvider value={{ ...DEFAULT_TERM_CTX, openPedia }}>
        <SimpleReadingWorkspace
          chart={chart}
          displayChartTitle="Тестовая карта"
          birthDate="1986-07-14"
          birthTime="14:25:00"
          utcOffsetMinutes={240}
          displayPlace="Москва"
          corridorMinutes={5}
          nowJdUt={chart.jdUt + 1000}
          locale="ru"
          terminology="localized"
          chartStyle="north"
          retroStyle="parentheses"
          selectedGraha="Sun"
          onSelectGraha={onSelectGraha}
          onOpenInput={() => {}}
          onOpenDb={() => {}}
          onOpenAi={() => {}}
          onSwitchToAstrologer={() => {}}
        />
      </TermContextProvider>,
    );

    const overview = screen.getByTestId('simple-plain-overview');
    expect(overview.textContent).toContain('Карта простыми словами');
    expect(overview.textContent).toContain('Главный вектор карты');

    // Keyboard navigation moves from Overview tab to Houses tab
    const overviewTab = screen.getByRole('tab', { name: 'Главное' });
    fireEvent.keyDown(overviewTab, { key: 'ArrowRight' });
    const houseDetail = screen.getByTestId('simple-house-detail');
    expect(houseDetail.textContent).toContain('О чём сфера:');

    // Clicking a BPHS source pill inside the house detail opens the exact chapter/verse route
    const bphsBtn = within(houseDetail).getByRole('button', { name: 'БПХШ 11.2' });
    fireEvent.click(bphsBtn);
    expect(openPedia).toHaveBeenCalledWith({
      view: 'chapter',
      treatiseId: 'bphs',
      chapter: '11',
      verseRef: '2',
      highlightTermId: 'concept.bhava',
    });
    expect(onSelectGraha).not.toHaveBeenCalled();

    // "9 планет" tab lists all 9 planets including Rahu & Ketu and shows the selected planet reading
    fireEvent.click(screen.getByRole('tab', { name: /9 планет/ }));
    const planetsPanel = screen.getByRole('tabpanel', { name: /9 планет/ });
    expect(within(planetsPanel).getByRole('button', { name: /Раху/ })).toBeTruthy();
    expect(within(planetsPanel).getByRole('button', { name: /Кету/ })).toBeTruthy();
    const selected = screen.getByTestId('simple-selected-planet');
    expect(selected.textContent).toContain('Символ:');
    expect(selected.textContent).toContain('В этом доме:');
  });
});
