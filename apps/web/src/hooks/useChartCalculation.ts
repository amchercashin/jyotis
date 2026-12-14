import {
  type CalculationConfig,
  type CalendarSystem,
  type FullChartResult,
  isValidIsoLocalDateTime,
  localToUtDateTime,
  toGregorianLocalDateTime,
} from '@jyotish/core';
import type { TimezoneResolution } from '@jyotish/geo';
import type { ChartYogaReport } from '@jyotish/rules';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { TerminologyStyle } from '../i18n/terms.ts';
import { finishBootScreen, reportBootProgress } from '../services/bootProgress.ts';
import { type EpheStatusSnapshot, sharedComputeService } from '../services/computeService.ts';
import { resolveHistoricalTimezone } from '../services/geoService.ts';

let rulesModulePromise: Promise<typeof import('@jyotish/rules')> | null = null;
function loadRulesModule(): Promise<typeof import('@jyotish/rules')> {
  if (!rulesModulePromise) {
    rulesModulePromise = import('@jyotish/rules').catch((err) => {
      rulesModulePromise = null;
      throw err;
    });
  }
  return rulesModulePromise;
}

export interface CalcState {
  loading: boolean;
  error?: string;
  version?: string;
  computeMs?: number;
  result?: FullChartResult;
}

interface UseChartCalculationParams {
  subjectKey: string;
  localDateTimeIso: string;
  calendar: CalendarSystem;
  ianaTimezone: string;
  regionCode: string | undefined;
  utcOffsetMinutes: number;
  isManualOffset: boolean;
  onSyncUtcOffset: (minutes: number) => void;
  latitude: number;
  longitude: number;
  elevationMeters: number | undefined;
  calcConfig: CalculationConfig;
  terminology: TerminologyStyle;
}

export function useChartCalculation({
  subjectKey,
  localDateTimeIso,
  calendar,
  ianaTimezone,
  regionCode,
  utcOffsetMinutes,
  isManualOffset,
  onSyncUtcOffset,
  latitude,
  longitude,
  elevationMeters,
  calcConfig,
  terminology,
}: UseChartCalculationParams) {
  const [epheStatus, setEpheStatus] = useState<EpheStatusSnapshot>(() =>
    sharedComputeService.getEpheStatus(),
  );
  const [epheSyncBanner, setEpheSyncBanner] = useState(false);
  const bootDismissedRef = useRef(false);
  const lastSubject = useRef<string | null>(null);

  useEffect(() => sharedComputeService.onEpheStatus(setEpheStatus), []);
  useEffect(() => {
    if (epheStatus.status === 'loading') {
      const timer = window.setTimeout(() => setEpheSyncBanner(true), 600);
      return () => window.clearTimeout(timer);
    }
    setEpheSyncBanner(false);
    if (epheStatus.status !== 'error') return;
    const onOnline = () => sharedComputeService.retryEphemerisUpgrade();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [epheStatus.status]);

  // The worker warms up independently in main.tsx. Match time zones and
  // charts to the exact inputs that produced them, even before effects run.
  const validDate = isValidIsoLocalDateTime(localDateTimeIso, calendar);
  const [retry, setRetry] = useState(0);
  const zoneQuery = useMemo(
    () =>
      validDate && ianaTimezone && ianaTimezone !== 'UTC'
        ? {
            ianaTimezone,
            retry,
            civil: toGregorianLocalDateTime(localDateTimeIso, calendar),
            longitude,
            regionCode,
          }
        : null,
    [ianaTimezone, localDateTimeIso, calendar, longitude, regionCode, validDate, retry],
  );
  const [zone, setZone] = useState<{
    query: NonNullable<typeof zoneQuery>;
    resolution: TimezoneResolution | null;
  } | null>(null);
  useEffect(() => {
    if (!zoneQuery) return;
    let cancelled = false;
    const { ianaTimezone, civil, longitude, regionCode } = zoneQuery;
    void resolveHistoricalTimezone(ianaTimezone, civil, longitude, regionCode)
      .catch(() => null)
      .then((resolution) => {
        if (!cancelled) setZone({ query: zoneQuery, resolution });
      });
    return () => {
      cancelled = true;
    };
  }, [zoneQuery]);
  const zonePending = Boolean(zoneQuery && zone?.query !== zoneQuery);
  const tzResolution = zone?.query === zoneQuery ? zone.resolution : null;
  const zoneFailed = Boolean(zoneQuery && !zonePending && !tzResolution);
  useEffect(() => {
    if (!zoneFailed) return;
    const onOnline = () => setRetry((n) => n + 1);
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [zoneFailed]);
  const offset = !isManualOffset && tzResolution ? tzResolution.utcOffsetMinutes : utcOffsetMinutes;
  useEffect(() => {
    if (offset !== utcOffsetMinutes) onSyncUtcOffset(offset);
  }, [offset, utcOffsetMinutes, onSyncUtcOffset]);

  // A failed timezone lookup must not fall through to a calculation with the
  // previous offset: without a resolved zone the chart is not ready.
  const ready = validDate && (isManualOffset || !zoneQuery || Boolean(tzResolution));
  // A blocked calculation still has to release the fixed boot overlay: otherwise
  // a failed timezone fetch (or invalid date) leaves the user on “92%” forever
  // with no access to the corrective input/UTC warning. The normal pending zone
  // lookup is excluded; only a settled failure (or invalid date) dismisses boot.
  useEffect(() => {
    if (bootDismissedRef.current || ready) return;
    if (validDate && !zoneFailed) return;
    const timer = window.setTimeout(() => {
      if (bootDismissedRef.current) return;
      bootDismissedRef.current = true;
      finishBootScreen();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [ready, validDate, zoneFailed]);
  const refined = epheStatus.status === 'ready';
  const request = useMemo(
    () =>
      ready
        ? {
            subjectKey,
            localDateTimeIso,
            calendar,
            latitude,
            longitude,
            elevationMeters,
            calcConfig,
            offset,
            refined,
          }
        : null,
    [
      ready,
      subjectKey,
      localDateTimeIso,
      calendar,
      latitude,
      longitude,
      elevationMeters,
      calcConfig,
      offset,
      refined,
    ],
  );
  const [completed, setCompleted] = useState<{
    request: NonNullable<typeof request>;
    state: CalcState;
  } | null>(null);
  useEffect(() => {
    if (!request) return;
    let cancelled = false;
    const run = async () => {
      const {
        localDateTimeIso,
        calendar,
        latitude,
        longitude,
        elevationMeters,
        calcConfig,
        offset,
      } = request;
      if (!bootDismissedRef.current) reportBootProgress(0.94, 'calc');
      try {
        const res = await sharedComputeService.calcFullChart(
          localToUtDateTime(localDateTimeIso, offset, calendar),
          { latitude, longitude, ...(elevationMeters !== undefined ? { elevationMeters } : {}) },
          calcConfig,
          offset,
        );
        if (!cancelled) setCompleted({ request, state: { loading: false, ...res } });
      } catch (err) {
        if (!cancelled)
          setCompleted({
            request,
            state: { loading: false, error: err instanceof Error ? err.message : String(err) },
          });
      } finally {
        if (!cancelled && !bootDismissedRef.current) {
          bootDismissedRef.current = true;
          finishBootScreen();
        }
      }
    };
    // Debounce edits only. Switching to another person must never expose
    // the previous person's results under the new heading.
    const delay = bootDismissedRef.current && lastSubject.current === request.subjectKey ? 120 : 0;
    lastSubject.current = request.subjectKey;
    const timer = window.setTimeout(run, delay);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [request]);

  const previous =
    completed?.request.subjectKey === subjectKey && validDate && !zoneFailed
      ? completed.state
      : null;
  const calcState: CalcState =
    completed?.request === request && offset === utcOffsetMinutes
      ? completed.state
      : { loading: validDate, ...(previous?.result ? { result: previous.result } : {}) };

  // An old yoga report is never shown alongside a more recent chart.
  const res = calcState.result;
  const [yogas, setYogas] = useState<{
    chart: FullChartResult;
    style: TerminologyStyle;
    report: ChartYogaReport;
  } | null>(null);
  useEffect(() => {
    if (!res) return;
    let cancelled = false;
    void loadRulesModule()
      .then((mod) => {
        if (!cancelled)
          setYogas({
            chart: res,
            style: terminology,
            report: mod.evaluateChartYogas(res, terminology),
          });
      })
      .catch(() => {
        if (!cancelled) setYogas(null);
      });
    return () => {
      cancelled = true;
    };
  }, [res, terminology]);

  return {
    calcState,
    tzResolution,
    zoneFailed,
    validDate,
    epheStatus,
    epheSyncBanner: epheSyncBanner && epheStatus.status === 'loading',
    yogaReport: yogas && yogas.chart === res && yogas.style === terminology ? yogas.report : null,
  };
}
