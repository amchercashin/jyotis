import { useEffect, useRef, useState } from 'react';
import {
  localToUtDateTime,
  type CalculationConfig,
  type CalendarSystem,
  type FullChartResult,
} from '@jyotish/core';
import type { TimezoneResolution } from '@jyotish/geo';
import type { ChartYogaReport } from '@jyotish/rules';
import type { TerminologyStyle } from '../i18n/terms.ts';
import { finishBootScreen, reportBootProgress } from '../services/bootProgress.ts';
import { sharedComputeService, type EpheStatusSnapshot } from '../services/computeService.ts';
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
  birthDate: string;
  birthTime: string;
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
  birthDate,
  birthTime,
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
  const [tzResolution, setTzResolution] = useState<TimezoneResolution | null>(null);
  const [calcState, setCalcState] = useState<CalcState>({ loading: true });
  const [epheStatus, setEpheStatus] = useState<EpheStatusSnapshot>(() =>
    sharedComputeService.getEpheStatus(),
  );
  const [epheUpgradeGen, setEpheUpgradeGen] = useState(0);
  const [epheSyncBanner, setEpheSyncBanner] = useState<'hidden' | 'loading' | 'done'>('hidden');
  const [yogaReport, setYogaReport] = useState<ChartYogaReport | null>(null);

  const calcSeqRef = useRef(0);
  const isFirstCalcRef = useRef(true);
  const lastEpheGenRef = useRef(0);
  const prevEpheStatusRef = useRef<EpheStatusSnapshot['status']>(epheStatus.status);
  const bootDismissedRef = useRef(false);
  const onSyncUtcOffsetRef = useRef(onSyncUtcOffset);
  onSyncUtcOffsetRef.current = onSyncUtcOffset;

  // Track background DE441 ephemeris upgrade (cold start fast Moshier -> silent 0.001" DE441)
  useEffect(() => {
    let hideTimer: number | null = null;
    const unsubscribe = sharedComputeService.onEpheStatus((snap) => {
      const prev = prevEpheStatusRef.current;
      prevEpheStatusRef.current = snap.status;
      setEpheStatus(snap);

      if (snap.status === 'loading') {
        if (hideTimer !== null) {
          window.clearTimeout(hideTimer);
          hideTimer = null;
        }
        setEpheSyncBanner('loading');
      } else if (snap.status === 'ready') {
        if (prev === 'loading') {
          setEpheUpgradeGen((g) => g + 1);
          setEpheSyncBanner('done');
          hideTimer = window.setTimeout(() => {
            setEpheSyncBanner('hidden');
            hideTimer = null;
          }, 1800);
        } else {
          setEpheSyncBanner('hidden');
        }
      } else if (snap.status === 'error') {
        setEpheSyncBanner('hidden');
      }
    });
    const onOnline = () => {
      if (prevEpheStatusRef.current === 'error') {
        sharedComputeService.retryEphemerisUpgrade();
      }
    };
    window.addEventListener('online', onOnline);
    return () => {
      unsubscribe();
      window.removeEventListener('online', onOnline);
      if (hideTimer !== null) window.clearTimeout(hideTimer);
    };
  }, []);

  // Unified TZ resolution + WASM calculation:
  // - Initial cold render runs with 0ms delay and resolves tzdb in parallel (no serial waterfall!)
  // - Subsequent edits use 120ms debounce + instant in-memory tzdb lookup
  // - Background DE441 mount silently upgrades accuracy to 0.001" with 0ms delay
  useEffect(() => {
    if (!birthDate || !birthTime) return;
    const seq = ++calcSeqRef.current;
    const isInitial = isFirstCalcRef.current;
    const isEpheUpgrade = epheUpgradeGen !== lastEpheGenRef.current;
    lastEpheGenRef.current = epheUpgradeGen;
    const delayMs = !bootDismissedRef.current || isInitial || isEpheUpgrade ? 0 : 120;

    const runCalc = async () => {
      isFirstCalcRef.current = false;
      try {
        let effectiveOffset = utcOffsetMinutes;

        if (isInitial) {
          if (ianaTimezone && ianaTimezone !== 'UTC') {
            void resolveHistoricalTimezone(
              ianaTimezone,
              localDateTimeIso,
              longitude,
              regionCode,
            )
              .then((tzRes) => {
                if (seq !== calcSeqRef.current) return;
                setTzResolution(tzRes);
                if (!isManualOffset && Math.abs(tzRes.utcOffsetMinutes - utcOffsetMinutes) > 1e-6) {
                  onSyncUtcOffsetRef.current(tzRes.utcOffsetMinutes);
                }
              })
              .catch(() => {});
          } else {
            setTzResolution(null);
          }
        } else if (ianaTimezone && ianaTimezone !== 'UTC') {
          try {
            const tzRes = await resolveHistoricalTimezone(
              ianaTimezone,
              localDateTimeIso,
              longitude,
              regionCode,
            );
            if (seq !== calcSeqRef.current) return;
            setTzResolution(tzRes);
            if (!isManualOffset) {
              effectiveOffset = tzRes.utcOffsetMinutes;
              if (Math.abs(tzRes.utcOffsetMinutes - utcOffsetMinutes) > 1e-6) {
                onSyncUtcOffsetRef.current(tzRes.utcOffsetMinutes);
              }
            }
          } catch {
            // Keep existing offset if tzdb fails
          }
        } else {
          setTzResolution(null);
        }

        if (seq !== calcSeqRef.current) return;
        if (!isEpheUpgrade) {
          setCalcState((prev) => {
            const { error: _drop, ...rest } = prev;
            return { ...rest, loading: true };
          });
        }

        if (!bootDismissedRef.current) {
          reportBootProgress(0.94, 'calc');
        }

        const ut = localToUtDateTime(localDateTimeIso, effectiveOffset, calendar);
        const res = await sharedComputeService.calcFullChart(
          ut,
          {
            latitude,
            longitude,
            ...(elevationMeters !== undefined ? { elevationMeters } : {}),
          },
          calcConfig,
          effectiveOffset,
        );

        if (seq !== calcSeqRef.current) return;
        setCalcState({
          loading: false,
          version: res.version,
          computeMs: res.computeMs,
          result: res.result,
        });
        if (!bootDismissedRef.current) {
          bootDismissedRef.current = true;
          finishBootScreen();
        }
      } catch (err) {
        if (seq !== calcSeqRef.current) return;
        setCalcState({
          loading: false,
          error: err instanceof Error ? err.message : String(err),
        });
        if (!bootDismissedRef.current) {
          bootDismissedRef.current = true;
          finishBootScreen();
        }
      }
    };

    if (delayMs === 0) {
      void runCalc();
      return;
    }

    const timer = window.setTimeout(() => {
      void runCalc();
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [
    birthDate,
    birthTime,
    localDateTimeIso,
    calendar,
    ianaTimezone,
    regionCode,
    utcOffsetMinutes,
    isManualOffset,
    latitude,
    longitude,
    elevationMeters,
    calcConfig,
    epheUpgradeGen,
  ]);

  // Evaluate chart yogas lazily (code-split @jyotish/rules chunk) and respect terminology style
  const res = calcState.result;
  useEffect(() => {
    if (!res) {
      setYogaReport(null);
      return;
    }
    let cancelled = false;
    void loadRulesModule()
      .then((mod) => {
        if (!cancelled) {
          setYogaReport(mod.evaluateChartYogas(res, terminology));
        }
      })
      .catch(() => {
        if (!cancelled) setYogaReport(null);
      });
    return () => {
      cancelled = true;
    };
  }, [res, terminology]);

  return {
    calcState,
    tzResolution,
    epheStatus,
    epheSyncBanner,
    yogaReport,
  };
}
