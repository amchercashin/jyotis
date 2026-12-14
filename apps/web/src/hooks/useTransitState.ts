import { type FullChartResult, fromJd, type TransitResult } from '@jyotish/core';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Locale } from '../i18n/terms.ts';
import { sharedComputeService } from '../services/computeService.ts';
import type { ExperienceMode } from '../services/uiPrefs.ts';
import { nowAsJdUt } from '../utils/chartHelpers.ts';
import type { ClockFormat, DateFormatId } from '../utils/dateTimeInput.ts';
import { periodDisplay, shiftEventTime } from '../utils/periodDates.ts';
import { buildSimpleTodayQuery } from '../utils/simpleToday.ts';
import { resolveTransitSky } from '../utils/transitSky.ts';
import { type EventSelection, NOW_AT_BIRTHPLACE, useEventTime } from './useEventTime.ts';

interface UseTransitStateParams {
  chart: FullChartResult | undefined;
  epheStatus: string;
  transitsLayerEnabled: boolean;
  experienceMode: ExperienceMode;
  locale: Locale;
  anonymize: boolean;
  effectiveDateFormatId: DateFormatId;
  effectiveClockFormat: ClockFormat;
  birthPlace: {
    latitude: number;
    longitude: number;
    elevationMeters: number | undefined;
    ianaTimezone: string;
    regionCode: string | undefined;
    utcOffsetMinutes: number;
    isManualOffset: boolean;
    locationName: string;
  };
}

export function useTransitState({
  chart,
  epheStatus,
  transitsLayerEnabled,
  experienceMode,
  locale,
  anonymize,
  effectiveDateFormatId,
  effectiveClockFormat,
  birthPlace,
}: UseTransitStateParams) {
  const [event, setEvent] = useState<EventSelection>(NOW_AT_BIRTHPLACE);

  // Tick at the start of the minute shown in the event field. On returning
  // to a suspended tab, recalculate immediately and resynchronise the timer.
  const [nowJd, setNowJd] = useState(() => nowAsJdUt());
  useEffect(() => {
    let timer: number | undefined;
    const schedule = () => {
      window.clearTimeout(timer);
      if (document.visibilityState === 'hidden') return;
      timer = window.setTimeout(
        () => {
          if (document.visibilityState === 'hidden') return;
          setNowJd(nowAsJdUt());
          schedule();
        },
        60000 - (Date.now() % 60000) + 10,
      );
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        window.clearTimeout(timer);
        return;
      }
      setNowJd(nowAsJdUt());
      schedule();
    };
    schedule();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const eventClock = useEventTime(event, birthPlace, nowJd);

  const formatPeriod = useMemo(
    () =>
      periodDisplay(
        locale,
        effectiveDateFormatId,
        effectiveClockFormat,
        eventClock.offset ?? birthPlace.utcOffsetMinutes,
      ),
    [
      locale,
      effectiveDateFormatId,
      effectiveClockFormat,
      eventClock.offset,
      birthPlace.utcOffsetMinutes,
    ],
  );

  // On-demand transit sky synced with EventControls for the SVG transit overlay (event date).
  const transitOverlayQuery = useMemo(
    () =>
      transitsLayerEnabled && chart && eventClock.targetJd !== null
        ? {
            request: {
              jdUt: eventClock.targetJd,
              observer: eventClock.observer,
              config: chart.config,
            },
            ephe: epheStatus,
          }
        : null,
    [transitsLayerEnabled, chart, eventClock.targetJd, eventClock.observer, epheStatus],
  );
  const [transitOverlayState, setTransitOverlayState] = useState<{
    query: NonNullable<typeof transitOverlayQuery>;
    sky: TransitResult | null;
  } | null>(null);
  useEffect(() => {
    if (!transitOverlayQuery) {
      setTransitOverlayState(null);
      return;
    }
    let active = true;
    void sharedComputeService.calcTransits(transitOverlayQuery.request).then(
      ({ result }) => {
        if (active) setTransitOverlayState({ query: transitOverlayQuery, sky: result });
      },
      () => {
        if (active) setTransitOverlayState({ query: transitOverlayQuery, sky: null });
      },
    );
    return () => {
      active = false;
    };
  }, [transitOverlayQuery]);
  const chartTransitSky = resolveTransitSky(transitOverlayQuery, transitOverlayState) ?? null;

  // Simple mode's "Фон сегодняшнего дня" always uses the real current instant,
  // independently from the event date chosen for the dasha lookup.
  const simpleTodayQuery = useMemo(
    () =>
      buildSimpleTodayQuery({
        experienceMode,
        chartReady: Boolean(chart),
        nowJd,
        observer: eventClock.observer,
        config: chart?.config as NonNullable<typeof chart>['config'],
        ephe: epheStatus,
      }),
    [experienceMode, chart, nowJd, eventClock.observer, epheStatus],
  );
  const [simpleTodayState, setSimpleTodayState] = useState<{
    query: NonNullable<typeof simpleTodayQuery>;
    sky: TransitResult | null;
  } | null>(null);
  useEffect(() => {
    if (!simpleTodayQuery) {
      setSimpleTodayState(null);
      return;
    }
    let active = true;
    void sharedComputeService.calcTransits(simpleTodayQuery.request).then(
      ({ result }) => {
        if (active) setSimpleTodayState({ query: simpleTodayQuery, sky: result });
      },
      () => {
        if (active) setSimpleTodayState({ query: simpleTodayQuery, sky: null });
      },
    );
    return () => {
      active = false;
    };
  }, [simpleTodayQuery]);
  const simpleTodaySky = resolveTransitSky(simpleTodayQuery, simpleTodayState) ?? null;

  const simpleTodayDate = useMemo(() => {
    const zone = event.city?.ianaTimezone ?? birthPlace.ianaTimezone;
    try {
      return new Intl.DateTimeFormat(locale === 'ru' ? 'ru-RU' : 'en-GB', {
        ...(zone ? { timeZone: zone } : {}),
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(fromJd(nowJd));
    } catch {
      return undefined;
    }
  }, [nowJd, locale, event.city?.ianaTimezone, birthPlace.ianaTimezone]);

  const simpleTodayPlace = anonymize
    ? undefined
    : event.city
      ? locale === 'ru'
        ? event.city.nameRu || event.city.nameEn
        : event.city.nameEn || event.city.nameRu
      : birthPlace.locationName || undefined;

  const chartTransitLabel =
    eventClock.targetJd !== null ? formatPeriod(eventClock.targetJd, true) : undefined;

  const handleShiftTransit = useCallback(
    (unit: 'day' | 'month' | 'year', delta: number) => {
      const next = shiftEventTime(eventClock.date, unit, delta);
      if (next) setEvent((prev) => ({ ...prev, time: next, fold: null }));
    },
    [eventClock.date],
  );

  const handleResetTransitNow = useCallback(() => {
    setEvent((prev) => ({ ...prev, time: null, fold: null }));
  }, []);

  const resetEventSelection = useCallback(() => {
    setEvent(NOW_AT_BIRTHPLACE);
  }, []);

  return {
    nowJd,
    event,
    setEvent,
    resetEventSelection,
    eventClock,
    formatPeriod,
    chartTransitSky,
    chartTransitLabel,
    simpleTodaySky,
    simpleTodayDate,
    simpleTodayPlace,
    handleShiftTransit,
    handleResetTransitNow,
  };
}
