import {
  ALL_GRAHAS,
  type CalculationConfig,
  type CelestialBody,
  type EphemerisProvider,
  type GeoCoordinates,
  type SunRiseSet,
} from '@jyotish/ephemeris-interface';
import {
  getNakshatraPosition,
  getRashiIndex,
  normalizeLongitude,
  type RashiIndex,
} from './zodiac.ts';
import { calcVargaSign, SHODASHAVARGAS, type VargaId } from './vargas.ts';
import type { AstrologicalSunInterval } from './panchanga.ts';
import { calculateBhavaChalit, type BhavaChalitResult } from './chalit.ts';
import { getDashaDaysPerYear, VIMSHOTTARI_YEARS } from './dasha.ts';

export interface BoundaryShift<T> {
  /** Положительное расстояние в минутах до границы смены (в направлении prev или next) */
  readonly minutes: number;
  readonly toValue: T;
}

export interface LayerWindow<T> {
  readonly current: T;
  /** Смена при сдвиге времени НАЗАД (в пределах maxSearchMin), либо null если устойчиво дальше */
  readonly prev: BoundaryShift<T> | null;
  /** Смена при сдвиге времени ВПЕРЁД (в пределах maxSearchMin), либо null если устойчиво дальше */
  readonly next: BoundaryShift<T> | null;
  /** Минимальное расстояние до ближайшей границы в любую сторону (или null если > maxSearchMin) */
  readonly nearestMinutes: number | null;
  readonly maxSearchMin: number;
}

export interface ChalitBoundaryShift {
  readonly body: CelestialBody;
  readonly direction: 'prev' | 'next';
  readonly minutes: number;
  readonly fromHouse: number;
  readonly toHouse: number;
}

export interface ChartSensitivity {
  /** First earlier/later ascendant change. Full charts cover at least ±15 min per varga. */
  readonly vargaLagna?: Readonly<Record<VargaId, LayerWindow<RashiIndex>>>;
  readonly sunriseUnavailable?: boolean;
  readonly d1Lagna: LayerWindow<RashiIndex>;
  readonly d9Lagna: LayerWindow<RashiIndex>;
  readonly d10Lagna: LayerWindow<RashiIndex>;
  readonly moonSign: LayerWindow<RashiIndex>;
  readonly moonNakshatra: LayerWindow<number>;
  /** На сколько дней сдвигаются даты Вимшоттари при сдвиге времени рождения на 1 минуту */
  readonly dashaShiftDaysPerMin: number;
  /** Точное расстояние (мин, со знаком: <0 до восхода, >0 после) до ближайшего реального восхода (если в пределах 180 мин и не fallback) */
  readonly nearestSunriseMin: number | null;
  /** Точное расстояние (мин) до ближайшего реального заката (если в пределах 180 мин и не fallback) */
  readonly nearestSunsetMin: number | null;
  /** Грахи, меняющие дом Бхава-чалит в пределах ±60 мин */
  readonly chalitShifts: readonly ChalitBoundaryShift[];
  readonly chalitDegenerate: boolean;
}

export type SensitivityRiskLevel = 'low' | 'medium' | 'high';
export type LayerStabilityStatus = 'stable' | 'edge' | 'changes' | 'unavailable';

export interface SensitivityLayerReport {
  readonly id: 'd1' | 'd9' | 'd10' | 'moon' | 'chalit' | 'sun';
  readonly status: LayerStabilityStatus;
  readonly nearestMinutes: number | null;
  readonly detailRu: string;
  readonly detailEn: string;
}

export interface TzAlternativeImpact {
  readonly labelRu: string;
  readonly labelEn: string;
  readonly deltaUtMinutes: number;
  readonly changesD1: boolean;
  readonly changesD9: boolean;
}

export interface SensitivityAssessment {
  readonly corridorMinutes: number;
  readonly riskLevel: SensitivityRiskLevel;
  readonly badgeRu: string;
  readonly badgeEn: string;
  readonly summaryRu: string;
  readonly summaryEn: string;
  readonly dashaDriftDays: number;
  readonly layers: readonly SensitivityLayerReport[];
  readonly tzImpact?: TzAlternativeImpact;
}

export interface TzUncertaintyContext {
  readonly isAmbiguousDst?: boolean;
  readonly hasAlternatives?: boolean;
  readonly isRegionalOverride?: boolean;
  /** Текущее смещение UTC в минутах (для точечной проверки эффекта альтернативного пояса) */
  readonly currentOffsetMinutes?: number;
  /** Первая значимая альтернатива часового пояса (отличная от текущего смещения) */
  readonly alternativeOffsetMinutes?: number;
  readonly alternativeLabelRu?: string;
  readonly alternativeLabelEn?: string;
}

function searchBoundary<T>(
  evalAtOffsetMin: (dtMin: number) => T,
  baseVal: T,
  dir: -1 | 1,
  stepMin: number,
  maxMin: number,
): BoundaryShift<T> | null {
  // Fine initial probes catch razor-thin boundaries (< stepMin) without false misses
  const probes: number[] = [];
  if (stepMin > 0.5) probes.push(0.25);
  if (stepMin > 1.5) probes.push(1);
  for (let m = stepMin; m <= maxMin; m += stepMin) {
    probes.push(m);
  }
  if (probes[probes.length - 1]! < maxMin) probes.push(maxMin);

  let prevM = 0;
  for (const m of probes) {
    const val = evalAtOffsetMin(dir * m);
    if (val !== baseVal) {
      // Resolve to a fraction of a second. Round only for display, never for risk classification.
      let lo = prevM;
      let hi = m;
      let hiVal = val;
      while (hi - lo > 1 / 600) {
        const mid = (lo + hi) / 2;
        const midVal = evalAtOffsetMin(dir * mid);
        if (midVal === baseVal) {
          lo = mid;
        } else {
          hi = mid;
          hiVal = midVal;
        }
      }
      return {
        minutes: hi,
        toValue: hiVal,
      };
    }
    prevM = m;
  }
  return null;
}

function buildWindow<T>(
  evalAtOffsetMin: (dtMin: number) => T,
  baseVal: T,
  stepMin: number,
  maxMin: number,
): LayerWindow<T> {
  const prev = searchBoundary(evalAtOffsetMin, baseVal, -1, stepMin, maxMin);
  const next = searchBoundary(evalAtOffsetMin, baseVal, 1, stepMin, maxMin);
  let nearestMinutes: number | null = null;
  if (prev !== null && next !== null) {
    nearestMinutes = Math.min(prev.minutes, next.minutes);
  } else if (prev !== null) {
    nearestMinutes = prev.minutes;
  } else if (next !== null) {
    nearestMinutes = next.minutes;
  }
  return {
    current: baseVal,
    prev,
    next,
    nearestMinutes,
    maxSearchMin: maxMin,
  };
}

export function calculateChartSensitivity(
  provider: EphemerisProvider,
  jdUt: number,
  observer: GeoCoordinates,
  config: CalculationConfig,
  baseLagnaLon: number,
  baseMoonLon: number,
  moonSpeedLon: number,
  grahaLongitudes: Record<CelestialBody, number>,
  grahaSpeeds: Record<CelestialBody, number>,
  wholeSignHouses: Record<CelestialBody, number>,
  chalit: BhavaChalitResult,
  sunRiseSet: SunRiseSet,
  sunInterval: AstrologicalSunInterval,
): ChartSensitivity {
  // Memoize Lagna longitude probes by offset to avoid duplicate calcHouses calls
  const ascCache = new Map<number, number>();
  ascCache.set(0, baseLagnaLon);
  const getAsc = (dtMin: number): number => {
    const key = dtMin;
    const cached = ascCache.get(key);
    if (cached !== undefined) return cached;
    const asc = provider.calcHouses(jdUt + dtMin / 1440, observer, config).ascendant;
    ascCache.set(key, asc);
    return asc;
  };

  const getVargaLagna =
    (varga: VargaId) =>
    (dtMin: number): RashiIndex =>
      calcVargaSign(getAsc(dtMin), varga, config.vargaVariants);

  const d1Lagna = buildWindow(
    (dt) => getRashiIndex(getAsc(dt)),
    getRashiIndex(baseLagnaLon),
    4,
    240,
  );
  const d9Lagna = buildWindow(
    getVargaLagna('D9'),
    calcVargaSign(baseLagnaLon, 'D9', config.vargaVariants),
    1,
    90,
  );
  const d10Lagna = buildWindow(
    getVargaLagna('D10'),
    calcVargaSign(baseLagnaLon, 'D10', config.vargaVariants),
    1,
    90,
  );

  // Reuse the wider D1, D9, D10 windows. For fine vargas, probe on a common
  // grid before bisecting the first change in each direction. Checking only
  // endpoints would miss changes returning to the same sign (notably D60).
  const vargaLagna = {} as Record<VargaId, LayerWindow<RashiIndex>>;
  for (const { id } of SHODASHAVARGAS) {
    if (id === 'D1') vargaLagna[id] = d1Lagna;
    else if (id === 'D9') vargaLagna[id] = d9Lagna;
    else if (id === 'D10') vargaLagna[id] = d10Lagna;
    else {
      const at = getVargaLagna(id);
      vargaLagna[id] = buildWindow(
        at,
        at(0),
        Math.abs(observer.latitude) >= 65 ? 1 / 16 : 0.25,
        15,
      );
    }
  }

  // Moon sign & nakshatra boundaries (exact ephemeris calls; Moon always moves forward)
  const moonCache = new Map<number, number>();
  moonCache.set(0, baseMoonLon);
  const getMoon = (dtMin: number): number => {
    const key = dtMin;
    const cached = moonCache.get(key);
    if (cached !== undefined) return cached;
    const lon = provider.calcPlanet(jdUt + dtMin / 1440, 'Moon', config, observer).longitude;
    moonCache.set(key, lon);
    return lon;
  };

  const baseMoonNak = getNakshatraPosition(baseMoonLon);
  const moonSign = buildWindow(
    (dt) => getRashiIndex(getMoon(dt)),
    getRashiIndex(baseMoonLon),
    15,
    360,
  );
  const moonNakshatra = buildWindow(
    (dt) => getNakshatraPosition(getMoon(dt)).nakshatra.index,
    baseMoonNak.nakshatra.index,
    15,
    360,
  );

  // Dasha drift rate (days of Vimshottari per 1 minute of birth time)
  const birthLordYears = VIMSHOTTARI_YEARS[baseMoonNak.nakshatra.lord];
  const daysPerYear = getDashaDaysPerYear(config.dashaYearLength);
  const safeMoonSpeed = Math.abs(moonSpeedLon) > 5 ? Math.abs(moonSpeedLon) : 13.176;
  const dashaShiftDaysPerMin = (birthLordYears * daysPerYear * (safeMoonSpeed / 1440)) / (40 / 3);

  // Nearest real Sunrise & Sunset (strictly omit if polar fallback was used)
  let nearestSunriseMin: number | null = null;
  let nearestSunsetMin: number | null = null;
  if (
    !sunRiseSet.usedFallback &&
    sunInterval.intervalStartJd !== null &&
    sunInterval.intervalEndJd !== null
  ) {
    const distStart = (jdUt - sunInterval.intervalStartJd) * 1440; // >= 0 (after event)
    const distEnd = (sunInterval.intervalEndJd - jdUt) * 1440; // >= 0 (before next event)
    if (sunInterval.isDayBirth) {
      // intervalStart = sunrise (birth AFTER sunrise), intervalEnd = sunset (birth BEFORE sunset)
      if (distStart <= 180) nearestSunriseMin = distStart;
      if (distEnd <= 180) nearestSunsetMin = -distEnd;
    } else {
      // intervalStart = sunset (birth AFTER sunset), intervalEnd = next sunrise (birth BEFORE sunrise)
      if (distEnd <= 180) nearestSunriseMin = -distEnd;
      if (distStart <= 180) nearestSunsetMin = distStart;
    }
  }

  // Bhava Chalit house shifts within ±60 min (skip if high-latitude houses are degenerate)
  const chalitShifts: ChalitBoundaryShift[] = [];
  if (!chalit.hasDegenerateHouses) {
    const chalitCache = new Map<number, BhavaChalitResult>();
    const evalChalitAt = (dtMin: number) => {
      const cached = chalitCache.get(dtMin);
      if (cached) return cached;
      const shiftedLons = {} as Record<CelestialBody, number>;
      const dtDays = dtMin / 1440;
      for (const body of ALL_GRAHAS) {
        shiftedLons[body] = normalizeLongitude(grahaLongitudes[body] + grahaSpeeds[body] * dtDays);
      }
      const res = calculateBhavaChalit(
        provider,
        jdUt + dtDays,
        observer,
        config,
        shiftedLons,
        wholeSignHouses,
      );
      chalitCache.set(dtMin, res);
      return res;
    };

    const probeOffsets = [-60, -30, -10, -5, -2, 2, 5, 10, 30, 60];
    const probeResults = new Map<number, BhavaChalitResult>();
    for (const off of probeOffsets) {
      probeResults.set(off, evalChalitAt(off));
    }

    for (const body of ALL_GRAHAS) {
      const baseH = chalit.grahaChalitHouse[body];
      let best: ChalitBoundaryShift | null = null;

      for (const dir of [-1, 1] as const) {
        const dirOffsets = [2, 5, 10, 30, 60];
        let prevM = 0;
        for (const m of dirOffsets) {
          const res = probeResults.get(dir * m)!;
          const h = res.grahaChalitHouse[body];
          if (h !== baseH) {
            // House positions use the local graha speeds for this short interval.
            let lo = prevM;
            let hi = m;
            let hiHouse = h;
            while (hi - lo > 1 / 600) {
              const mid = (lo + hi) / 2;
              const midH = evalChalitAt(dir * mid).grahaChalitHouse[body];
              if (midH === baseH) {
                lo = mid;
              } else {
                hi = mid;
                hiHouse = midH;
              }
            }
            const cand: ChalitBoundaryShift = {
              body,
              direction: dir < 0 ? 'prev' : 'next',
              minutes: hi,
              fromHouse: baseH,
              toHouse: hiHouse,
            };
            if (!best || cand.minutes < best.minutes) {
              best = cand;
            }
            break;
          }
          prevM = m;
        }
      }
      if (best) chalitShifts.push(best);
    }
    chalitShifts.sort((a, b) => a.minutes - b.minutes);
  }

  return {
    vargaLagna,
    sunriseUnavailable: sunRiseSet.usedFallback || sunRiseSet.sunriseJdUt === null,
    d1Lagna,
    d9Lagna,
    d10Lagna,
    moonSign,
    moonNakshatra,
    dashaShiftDaysPerMin,
    nearestSunriseMin,
    nearestSunsetMin,
    chalitShifts,
    chalitDegenerate: chalit.hasDegenerateHouses,
  };
}

export function formatMinutesCompact(min: number, locale: 'ru' | 'en'): string {
  const abs = Math.abs(min);
  if (abs * 60 < 0.5) return locale === 'ru' ? '<1 сек' : '<1 sec';
  if (abs < 1) {
    const sec = Math.max(1, Math.round(abs * 60));
    if (sec >= 60) return locale === 'ru' ? '1 мин' : '1 min';
    return locale === 'ru' ? `${sec} сек` : `${sec} sec`;
  }
  if (abs < 10) {
    const val = abs.toFixed(1).replace(/\.0$/, '');
    return locale === 'ru' ? `${val} мин` : `${val} min`;
  }
  const totalMin = Math.round(abs);
  if (totalMin < 60) {
    return locale === 'ru' ? `${totalMin} мин` : `${totalMin} min`;
  }
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (m === 0) return locale === 'ru' ? `${h} ч` : `${h} h`;
  return locale === 'ru' ? `${h} ч ${m} мин` : `${h} h ${m} min`;
}

export function formatSignedNearest(w: LayerWindow<unknown>, locale: 'ru' | 'en'): string {
  if (w.prev !== null && (w.next === null || w.prev.minutes <= w.next.minutes)) {
    return `−${formatMinutesCompact(w.prev.minutes, locale)}`;
  }
  if (w.next !== null) {
    return `+${formatMinutesCompact(w.next.minutes, locale)}`;
  }
  return '';
}

function evaluateTzAlternativeImpact(
  s: ChartSensitivity,
  tzCtx?: TzUncertaintyContext,
): TzAlternativeImpact | undefined {
  if (
    !tzCtx ||
    tzCtx.currentOffsetMinutes === undefined ||
    tzCtx.alternativeOffsetMinutes === undefined
  ) {
    return undefined;
  }
  // UT = Local - Offset => switching from currentOffset to altOffset shifts UT by -(altOffset - currentOffset)
  const deltaUtMinutes = -(tzCtx.alternativeOffsetMinutes - tzCtx.currentOffsetMinutes);
  if (Math.abs(deltaUtMinutes) < 0.5) return undefined;

  const absDt = Math.abs(deltaUtMinutes);
  const checkWindow = (w: LayerWindow<unknown>): boolean => {
    const bound = deltaUtMinutes > 0 ? w.next : w.prev;
    return bound !== null && absDt >= bound.minutes;
  };

  return {
    labelRu: tzCtx.alternativeLabelRu ?? 'альтернативный пояс',
    labelEn: tzCtx.alternativeLabelEn ?? 'alternative offset',
    deltaUtMinutes: Math.round(deltaUtMinutes),
    changesD1: checkWindow(s.d1Lagna),
    changesD9: checkWindow(s.d9Lagna),
  };
}

function classifyDistance(nearestMin: number | null, corridorMin: number): LayerStabilityStatus {
  if (nearestMin === null) return 'stable';
  if (nearestMin <= corridorMin) return 'changes';
  if (nearestMin <= Math.min(corridorMin * 1.5, corridorMin + 10)) return 'edge';
  return 'stable';
}

/**
 * Мгновенная (0 мс) оценка устойчивости карты для заданного коридора уверенности во времени (±N мин).
 */
export function assessChartSensitivity(
  s: ChartSensitivity,
  corridorMinutes: number,
  tzCtx?: TzUncertaintyContext,
): SensitivityAssessment {
  const d1Status = classifyDistance(s.d1Lagna.nearestMinutes, corridorMinutes);
  const d9Status = classifyDistance(s.d9Lagna.nearestMinutes, corridorMinutes);
  const d10Status = classifyDistance(s.d10Lagna.nearestMinutes, corridorMinutes);

  const moonNearest =
    s.moonNakshatra.nearestMinutes !== null && s.moonSign.nearestMinutes !== null
      ? Math.min(s.moonNakshatra.nearestMinutes, s.moonSign.nearestMinutes)
      : (s.moonNakshatra.nearestMinutes ?? s.moonSign.nearestMinutes);
  const moonStatus = classifyDistance(moonNearest, corridorMinutes);

  const sunriseAbs = s.nearestSunriseMin !== null ? Math.abs(s.nearestSunriseMin) : null;
  const sunStatus: LayerStabilityStatus = s.sunriseUnavailable
    ? 'unavailable'
    : sunriseAbs !== null && sunriseAbs <= corridorMinutes
      ? 'changes'
      : sunriseAbs !== null && sunriseAbs <= corridorMinutes * 1.5
        ? 'edge'
        : 'stable';

  const chalitInCorridor = s.chalitShifts.filter((c) => c.minutes <= corridorMinutes);
  const chalitNearest = s.chalitShifts[0]?.minutes ?? null;
  const chalitStatus: LayerStabilityStatus = s.chalitDegenerate
    ? 'unavailable'
    : chalitInCorridor.length > 0
      ? 'changes'
      : chalitNearest !== null && chalitNearest <= corridorMinutes * 1.5
        ? 'edge'
        : 'stable';

  const dashaDriftDays = Math.round(s.dashaShiftDaysPerMin * corridorMinutes);
  const tzImpact = evaluateTzAlternativeImpact(s, tzCtx);

  // Determine overall risk without false positives
  const hasCriticalChange =
    d1Status === 'changes' ||
    moonStatus === 'changes' ||
    sunStatus === 'changes' ||
    Boolean(tzCtx?.isAmbiguousDst);

  const hasMediumChange =
    d1Status === 'edge' ||
    d9Status === 'changes' ||
    d10Status === 'changes' ||
    Boolean(tzCtx?.hasAlternatives && !tzCtx?.isRegionalOverride && (tzImpact?.changesD1 ?? true));

  const riskLevel: SensitivityRiskLevel = hasCriticalChange
    ? 'high'
    : hasMediumChange
      ? 'medium'
      : 'low';

  const fmtWin = (w: LayerWindow<unknown>, locale: 'ru' | 'en') => {
    const prevStr = w.prev
      ? `−${formatMinutesCompact(w.prev.minutes, locale)}`
      : `>−${formatMinutesCompact(w.maxSearchMin, locale)}`;
    const nextStr = w.next
      ? `+${formatMinutesCompact(w.next.minutes, locale)}`
      : `>+${formatMinutesCompact(w.maxSearchMin, locale)}`;
    return `${prevStr} / ${nextStr}`;
  };

  const layers: SensitivityLayerReport[] = [
    {
      id: 'd1',
      status: d1Status,
      nearestMinutes: s.d1Lagna.nearestMinutes,
      detailRu: `Окно знака: ${fmtWin(s.d1Lagna, 'ru')}`,
      detailEn: `Sign window: ${fmtWin(s.d1Lagna, 'en')}`,
    },
    {
      id: 'd9',
      status: d9Status,
      nearestMinutes: s.d9Lagna.nearestMinutes,
      detailRu: `Окно Навамши: ${fmtWin(s.d9Lagna, 'ru')}`,
      detailEn: `Navamsha window: ${fmtWin(s.d9Lagna, 'en')}`,
    },
    {
      id: 'd10',
      status: d10Status,
      nearestMinutes: s.d10Lagna.nearestMinutes,
      detailRu: `Окно Дашамши: ${fmtWin(s.d10Lagna, 'ru')}`,
      detailEn: `Dashamsha window: ${fmtWin(s.d10Lagna, 'en')}`,
    },
    {
      id: 'moon',
      status: moonStatus,
      nearestMinutes: moonNearest,
      detailRu:
        s.moonNakshatra.nearestMinutes !== null && s.moonNakshatra.nearestMinutes <= 180
          ? `До границы накшатры ${formatMinutesCompact(s.moonNakshatra.nearestMinutes, 'ru')} · дрейф ±${dashaDriftDays} дн.`
          : `Накшатра стабильна · дрейф ±${dashaDriftDays} дн.`,
      detailEn:
        s.moonNakshatra.nearestMinutes !== null && s.moonNakshatra.nearestMinutes <= 180
          ? `Nakshatra boundary ${formatMinutesCompact(s.moonNakshatra.nearestMinutes, 'en')} · drift ±${dashaDriftDays}d`
          : `Nakshatra stable · drift ±${dashaDriftDays}d`,
    },
    {
      id: 'chalit',
      status: chalitStatus,
      nearestMinutes: chalitNearest,
      detailRu: s.chalitDegenerate
        ? 'Высокая широта (оценка Чалит отключена)'
        : chalitInCorridor.length > 0
          ? `На границе дома: ${chalitInCorridor.length} грах (ближ. ${formatMinutesCompact(chalitInCorridor[0]!.minutes, 'ru')})`
          : 'Все 9 грах стабильны в своих домах',
      detailEn: s.chalitDegenerate
        ? 'High latitude (Chalit check omitted)'
        : chalitInCorridor.length > 0
          ? `Near house cusp: ${chalitInCorridor.length} graha(s) (nearest ${formatMinutesCompact(chalitInCorridor[0]!.minutes, 'en')})`
          : 'All 9 grahas stable in houses',
    },
    {
      id: 'sun',
      status: sunStatus,
      nearestMinutes: sunriseAbs,
      detailRu: s.sunriseUnavailable
        ? 'Нет расчётного восхода для проверки'
        : sunriseAbs !== null
          ? `Расстояние до восхода (смена вары) ${formatMinutesCompact(sunriseAbs, 'ru')}`
          : 'Далеко от границы восхода',
      detailEn: s.sunriseUnavailable
        ? 'No actual sunrise available to check'
        : sunriseAbs !== null
          ? `Distance to sunrise (Vara shift): ${formatMinutesCompact(sunriseAbs, 'en')}`
          : 'Well away from sunrise boundary',
    },
  ];

  // Crisp 1-line badge for chart header + human summary
  let badgeRu: string;
  let badgeEn: string;
  let summaryRu: string;
  let summaryEn: string;

  if (riskLevel === 'high') {
    if (d1Status === 'changes' && s.d1Lagna.nearestMinutes !== null) {
      const signedRu = formatSignedNearest(s.d1Lagna, 'ru');
      const signedEn = formatSignedNearest(s.d1Lagna, 'en');
      const mEn = formatMinutesCompact(s.d1Lagna.nearestMinutes, 'en');
      badgeRu = `D-1 на границе (${signedRu})`;
      badgeEn = `D-1 borderline (${signedEn})`;
      summaryRu = `Лагна D-1 сменится при сдвиге на ${signedRu} (внутри коридора ±${corridorMinutes} мин) — это меняет все 12 домов и Лагнеша. Перед серьёзным разбором рекомендуется ректификация.`;
      summaryEn = `D-1 Lagna changes at ${signedEn} (within ±${corridorMinutes} min), shifting all 12 houses and Lagnesha. Rectification is strongly recommended (nearest edge: ${mEn}).`;
    } else if (moonStatus === 'changes' && moonNearest !== null) {
      const mRu = formatMinutesCompact(moonNearest, 'ru');
      const mEn = formatMinutesCompact(moonNearest, 'en');
      badgeRu = `Граница Луны (${mRu})`;
      badgeEn = `Moon boundary (${mEn})`;
      summaryRu = `Луна в ${mRu} от границы накшатры или знака — меняется стартовая Махадаша Вимшоттари или Чандра-лагна. Рекомендуется уточнить время рождения.`;
      summaryEn = `Moon is ${mEn} from a nakshatra or sign boundary, altering the starting Vimshottari Mahadasha or Chandra Lagna. Time verification is strongly advised.`;
    } else if (sunStatus === 'changes' && sunriseAbs !== null) {
      const mRu = formatMinutesCompact(sunriseAbs, 'ru');
      const mEn = formatMinutesCompact(sunriseAbs, 'en');
      badgeRu = `Рядом с восходом (${mRu})`;
      badgeEn = `Near sunrise (${mEn})`;
      summaryRu = `Рождение в ${mRu} от восхода Солнца — сдвиг меняет астрологический день недели (Вару), дневное/ночное рождение и Гулику/Манди.`;
      summaryEn = `Birth is ${mEn} from sunrise — shifting across it changes Vara, day/night status, and Gulika/Mandi.`;
    } else {
      badgeRu = 'Неоднозначный час DST';
      badgeEn = 'Ambiguous DST hour';
      summaryRu =
        'Время попадает в час осеннего перевода стрелок назад (наступало дважды). Выберите летний или зимний вариант под полем UTC.';
      summaryEn =
        'Birth time falls in an ambiguous fall-back DST hour (occurred twice). Select DST or Standard under UTC offset.';
    }
  } else if (riskLevel === 'medium') {
    if (d9Status === 'changes' && s.d9Lagna.nearestMinutes !== null) {
      const signedRu = formatSignedNearest(s.d9Lagna, 'ru');
      const signedEn = formatSignedNearest(s.d9Lagna, 'en');
      badgeRu = `D-1 стабильна · D-9 (${signedRu})`;
      badgeEn = `D-1 stable · D-9 (${signedEn})`;
      summaryRu = `В пределах ±${corridorMinutes} мин лагна D-1 сохраняется. При сдвиге ${signedRu} меняется лагна D-9. Уточните время для разбора Навамши.`;
      summaryEn = `Within ±${corridorMinutes} min the D-1 ascendant holds. At ${signedEn} the D-9 ascendant changes. Check the birth time before reading Navamsha.`;
    } else if (d10Status === 'changes' && s.d10Lagna.nearestMinutes !== null) {
      const signedRu = formatSignedNearest(s.d10Lagna, 'ru');
      const signedEn = formatSignedNearest(s.d10Lagna, 'en');
      badgeRu = `D-1/D-9 стабильны · D-10 (${signedRu})`;
      badgeEn = `D-1/D-9 stable · D-10 (${signedEn})`;
      summaryRu = `Лагны D-1 и D-9 сохраняются в пределах ±${corridorMinutes} мин. При сдвиге ${signedRu} меняется лагна D-10.`;
      summaryEn = `D-1 and D-9 ascendants hold within ±${corridorMinutes} min. The D-10 ascendant changes at ${signedEn}.`;
    } else if (d1Status === 'edge' && s.d1Lagna.nearestMinutes !== null) {
      const signedRu = formatSignedNearest(s.d1Lagna, 'ru');
      const signedEn = formatSignedNearest(s.d1Lagna, 'en');
      badgeRu = `D-1 близко к краю (${signedRu})`;
      badgeEn = `D-1 near edge (${signedEn})`;
      summaryRu = `Лагна D-1 удерживается в коридоре ±${corridorMinutes} мин, но граница знака совсем рядом (${signedRu}). При сомнениях в бирке лучше уточнить время.`;
      summaryEn = `D-1 Lagna holds within ±${corridorMinutes} min, though the sign boundary is close (${signedEn}). Verify birth time if uncertain.`;
    } else {
      badgeRu = 'Проверьте часовой пояс';
      badgeEn = 'Verify timezone';
      summaryRu = `Сама карта устойчива в коридоре ±${corridorMinutes} мин, но для выбранной даты есть историческая развилка по часовому поясу, меняющая знак D-1 — сверьте варианты под UTC.`;
      summaryEn = `Chart layers are stable within ±${corridorMinutes} min, though this date has a historical timezone alternative that shifts D-1 — review options under UTC.`;
    }
  } else {
    badgeRu = `D-1/9/10 устойчивы · ±${corridorMinutes} мин`;
    badgeEn = `D-1/9/10 stable · ±${corridorMinutes} min`;
    summaryRu = `В пределах ±${corridorMinutes} мин сохраняются лагны D-1, D-9, D-10, знак и накшатра Луны. Даты периодов могут сдвигаться.`;
    summaryEn = `The D-1, D-9 and D-10 ascendants and the Moon’s sign and nakshatra hold within ±${corridorMinutes} min. Period dates can shift.`;
  }

  return {
    corridorMinutes,
    riskLevel,
    badgeRu,
    badgeEn,
    summaryRu,
    summaryEn,
    dashaDriftDays,
    layers,
    ...(tzImpact ? { tzImpact } : {}),
  };
}
