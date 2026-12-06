import { evaluateRegionalRule } from './regionalOverrides.ts';

export interface CompactTzZone {
  /** [initialOffsetSeconds, initialDstSaveMinOrFlag, initialAbbrIdx?] */
  readonly i: readonly [number, number, number?];
  /** Delta-encoded transition unix timestamps (seconds) */
  readonly t: readonly number[];
  /** Offset in seconds after each transition (preserves exact LMT seconds pre-1919) */
  readonly o: readonly number[];
  /** v2-stdoff-abbr: DST save in minutes (0 = std, 60 = +1h, 120 = +2h, 30 = +30m); legacy: 0|1 */
  readonly d: readonly number[];
  /** Alphabetic abbreviation index in TzDatabase.abbrs (0 = empty / numeric) */
  readonly a?: readonly number[];
}

export interface TzDatabase {
  readonly version: string;
  readonly format?: 'v2-stdoff-abbr';
  readonly unit?: 'seconds' | 'minutes';
  readonly abbrs?: readonly string[];
  readonly zones: Readonly<Record<string, CompactTzZone>>;
  readonly aliases: Readonly<Record<string, string>>;
}

export interface TimezoneAlternative {
  readonly utcOffsetMinutes: number;
  readonly utcOffsetSeconds: number;
  readonly isDst: boolean;
  readonly labelRu: string;
  readonly labelEn: string;
}

export interface TimezoneResolution {
  readonly ianaId: string;
  readonly canonicalId: string;
  /** Exact offset in minutes (may be fractional for historical LMT, e.g. +150.2833 for Moscow +02:30:17) */
  readonly utcOffsetMinutes: number;
  readonly utcOffsetSeconds: number;
  /** Standard (non-DST) offset in seconds */
  readonly stdOffsetSeconds: number;
  /** Seasonal/war/double DST addition in seconds (0, 1800, 3600, 7200, ...) */
  readonly dstSaveSeconds: number;
  readonly isDst: boolean;
  /** Human-readable alphabetic abbreviation (MSK, MSD, IST, LMT, MMT, CET, CEST) or '' */
  readonly abbr: string;
  /** Local YYYY-MM-DD start of the active rule interval (if bounded) */
  readonly validFrom?: string;
  /** Local YYYY-MM-DD end of the active rule interval (if bounded) */
  readonly validUntil?: string;
  readonly sourceType: 'iana' | 'regional_override' | 'city_lmt' | 'lmt_fallback';
  readonly sourceLabelRu: string;
  readonly sourceLabelEn: string;
  /** Concise human-friendly explanation of HOW and WHY this offset was computed */
  readonly explanationRu: string;
  readonly explanationEn: string;
  readonly isAmbiguousDst: boolean;
  readonly ambiguousOffsets?: readonly { utcOffsetMinutes: number; isDst: boolean }[];
  /** Unified one-click offset alternatives (ambiguous DST, disputed regions, pre-1919 LMT/MMT, Class A IANA compare) */
  readonly alternatives?: readonly TimezoneAlternative[];
  readonly isNonExistentGap: boolean;
  readonly historicalConfidence: 'high' | 'review_recommended' | 'lmt_fallback';
  readonly historicalNote?: string;
  readonly historicalNoteEn?: string;
}

const RUSSIA_ZONES = new Set([
  'Europe/Moscow', 'Europe/Samara', 'Europe/Kaliningrad', 'Europe/Volgograd',
  'Europe/Saratov', 'Europe/Astrakhan', 'Europe/Ulyanovsk', 'Europe/Kirov',
  'Asia/Yekaterinburg', 'Asia/Omsk', 'Asia/Novosibirsk', 'Asia/Barnaul',
  'Asia/Tomsk', 'Asia/Novokuznetsk', 'Asia/Krasnoyarsk', 'Asia/Irkutsk',
  'Asia/Chita', 'Asia/Yakutsk', 'Asia/Vladivostok', 'Asia/Magadan',
  'Asia/Sakhalin', 'Asia/Kamchatka', 'Asia/Anadyr', 'Asia/Srednekolymsk',
  'Asia/Ust-Nera', 'Asia/Khandyga',
]);

const USSR_NON_RUSSIA_ZONES = new Set([
  'Europe/Minsk', 'Europe/Kyiv', 'Europe/Kiev', 'Europe/Chisinau',
  'Europe/Riga', 'Europe/Tallinn', 'Europe/Vilnius', 'Asia/Almaty',
  'Asia/Qyzylorda', 'Asia/Aqtobe', 'Asia/Aqtau', 'Asia/Atyrau', 'Asia/Oral',
  'Asia/Tashkent', 'Asia/Samarkand', 'Asia/Tbilisi', 'Asia/Yerevan',
  'Asia/Baku', 'Asia/Bishkek', 'Asia/Dushanbe', 'Asia/Ashgabat',
]);

export function computeLmtOffsetMinutes(longitudeDeg: number): number {
  return longitudeDeg * 4;
}

export function formatOffsetSeconds(sec: number, includeSecondsIfNonZero = true): string {
  const sign = sec >= 0 ? '+' : '-';
  const abs = Math.abs(Math.round(sec));
  const hh = String(Math.floor(abs / 3600)).padStart(2, '0');
  const mm = String(Math.floor((abs % 3600) / 60)).padStart(2, '0');
  const ss = abs % 60;
  if (includeSecondsIfNonZero && ss !== 0) {
    return `${sign}${hh}:${mm}:${String(ss).padStart(2, '0')}`;
  }
  return `${sign}${hh}:${mm}`;
}

function unixSecToLocalIsoDate(unixSec: number, offsetSec: number): string {
  const d = new Date((unixSec + offsetSec) * 1000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${String(y).padStart(4, '0')}-${m}-${day}`;
}

function formatDateRu(iso: string): string {
  const [y, m, d] = iso.split('-');
  return d && m && y ? `${d}.${m}.${y}` : iso;
}

function parseLocalToNaiveUnixSec(localDateTime: string): {
  year: number;
  dateStr: string;
  naiveSec: number;
} {
  const [datePart = '2000-01-01', timePart = '12:00:00'] = localDateTime.split('T');
  const [yStr = '2000', mStr = '1', dStr = '1'] = datePart.split('-');
  const [hStr = '12', minStr = '0', sStr = '0'] = timePart.split(':');
  const year = parseInt(yStr, 10);
  const month = parseInt(mStr, 10);
  const day = parseInt(dStr, 10);
  const hour = parseInt(hStr, 10) || 0;
  const minute = parseInt(minStr, 10) || 0;
  const second = Math.floor(parseFloat(sStr) || 0);

  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor((y >= 0 ? y : y - 399) / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  const daysSinceEpoch = era * 146097 + doe - 719468;

  const naiveSec = daysSinceEpoch * 86400 + hour * 3600 + minute * 60 + second;
  const dateStr = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { year, dateStr, naiveSec };
}

function getEpochContext(
  canonicalId: string,
  year: number,
  dstSaveSec: number,
): {
  stdContextRu?: string;
  stdContextEn?: string;
  dstLabelRu: string;
  dstLabelEn: string;
  confidence: 'high' | 'review_recommended';
  noteRu?: string;
  noteEn?: string;
} {
  const isRu = RUSSIA_ZONES.has(canonicalId);
  const isUssr = isRu || USSR_NON_RUSSIA_ZONES.has(canonicalId);

  let dstLabelRu = 'летнее';
  let dstLabelEn = 'DST';
  if (dstSaveSec >= 7200) {
    dstLabelRu = 'двойное летнее';
    dstLabelEn = 'Double DST';
  } else if (canonicalId === 'Asia/Kolkata' && year >= 1941 && year <= 1945) {
    dstLabelRu = 'военное время';
    dstLabelEn = 'War Time';
  }

  if (isRu && year >= 2011 && year <= 2014 && dstSaveSec === 0) {
    return {
      stdContextRu: 'постоянное летнее время РФ 2011–2014',
      stdContextEn: 'Russia permanent summer time 2011–2014',
      dstLabelRu,
      dstLabelEn,
      confidence: 'review_recommended',
      noteRu: 'РФ (2011–2014): действовало постоянное летнее время (отменено 26.10.2014).',
      noteEn: 'Russia (2011–2014): permanent summer time was in effect until 2014-10-26.',
    };
  }

  if (isUssr && year >= 1930 && year <= 1990) {
    const is1981 = year >= 1981;
    return {
      stdContextRu: 'с декретным временем СССР',
      stdContextEn: 'incl. USSR decree time',
      dstLabelRu,
      dstLabelEn,
      confidence: 'review_recommended',
      noteRu: is1981
        ? 'СССР (1981–1991): сезонные переводы и декретное время — при сомнениях сверьте с биркой.'
        : 'СССР (1930–1980): действовало декретное время (+1 ч к поясному).',
      noteEn: is1981
        ? 'USSR (1981–1991): seasonal DST and decree time — verify against birth record if unsure.'
        : 'USSR (1930–1980): permanent USSR decree time (+1h) was in effect.',
    };
  }

  if (isUssr && year === 1991) {
    return {
      stdContextRu: 'реформа 1991 (отмена декретного)',
      stdContextEn: '1991 reform (decree time repealed)',
      dstLabelRu,
      dstLabelEn,
      confidence: 'review_recommended',
      noteRu: 'СССР (1991): весной отменили декретное время, в январе 1992 в РФ его вернули.',
      noteEn: 'USSR (1991): decree time was repealed in spring 1991 and restored in Russia in Jan 1992.',
    };
  }

  if (isUssr && year >= 1917 && year < 1930) {
    return {
      dstLabelRu,
      dstLabelEn,
      confidence: 'review_recommended',
      noteRu: 'РСФСР/СССР (1917–1929): частые декреты о переводе времени и введение поясного времени (01.07.1919).',
      noteEn: 'Early USSR (1917–1929): frequent time decrees and introduction of zone time (1919-07-01).',
    };
  }

  if (year < 1970) {
    return {
      dstLabelRu,
      dstLabelEn,
      confidence: 'review_recommended',
      noteRu: 'Историческая дата до 1970 года: проверьте региональные особенности при ректификации.',
      noteEn: 'Pre-1970 historical date: verify regional rules during rectification.',
    };
  }

  return { dstLabelRu, dstLabelEn, confidence: 'high' };
}

function buildHumanExplanation(params: {
  totalSec: number;
  stdSec: number;
  dstSaveSec: number;
  abbr: string;
  validFrom?: string;
  validUntil?: string;
  stdContextRu?: string;
  stdContextEn?: string;
  dstLabelRu: string;
  dstLabelEn: string;
  customCoreRu?: string;
  customCoreEn?: string;
}): { ru: string; en: string } {
  const totalStr = `UTC${formatOffsetSeconds(params.totalSec)}`;
  const abbrSuffix = params.abbr ? ` (${params.abbr})` : '';
  const stdStr = formatOffsetSeconds(params.stdSec);

  let coreRu: string;
  let coreEn: string;

  if (params.customCoreRu && params.customCoreEn) {
    coreRu = `${totalStr}${abbrSuffix} = ${params.customCoreRu}`;
    coreEn = `${totalStr}${abbrSuffix} = ${params.customCoreEn}`;
  } else if (params.dstSaveSec !== 0) {
    const dstStr = formatOffsetSeconds(params.dstSaveSec, false);
    const ctxRu = params.stdContextRu ? ` (${params.stdContextRu})` : '';
    const ctxEn = params.stdContextEn ? ` (${params.stdContextEn})` : '';
    coreRu = `${totalStr}${abbrSuffix} = базовый пояс ${stdStr}${ctxRu} + ${params.dstLabelRu} ${dstStr}`;
    coreEn = `${totalStr}${abbrSuffix} = standard ${stdStr}${ctxEn} + ${params.dstLabelEn} ${dstStr}`;
  } else {
    const ctxRu = params.stdContextRu ? ` (${params.stdContextRu})` : ' (стандартное время)';
    const ctxEn = params.stdContextEn ? ` (${params.stdContextEn})` : ' (standard time)';
    coreRu = `${totalStr}${abbrSuffix}${ctxRu}`;
    coreEn = `${totalStr}${abbrSuffix}${ctxEn}`;
  }

  let periodRu = '';
  let periodEn = '';
  if (params.validFrom && params.validUntil) {
    periodRu = ` · действовало ${formatDateRu(params.validFrom)} – ${formatDateRu(params.validUntil)}`;
    periodEn = ` · active ${params.validFrom} – ${params.validUntil}`;
  } else if (params.validFrom) {
    periodRu = ` · действует с ${formatDateRu(params.validFrom)}`;
    periodEn = ` · active since ${params.validFrom}`;
  } else if (params.validUntil) {
    periodRu = ` · действовало до ${formatDateRu(params.validUntil)}`;
    periodEn = ` · active until ${params.validUntil}`;
  }

  return {
    ru: `${coreRu}${periodRu}`,
    en: `${coreEn}${periodEn}`,
  };
}

export function resolveTimezone(
  db: TzDatabase,
  ianaId: string,
  localDateTime: string,
  fallbackLongitude?: number,
  regionCode?: string,
): TimezoneResolution {
  const canonicalId = db.aliases[ianaId] ?? ianaId;
  const zone = db.zones[canonicalId];
  const { year, dateStr, naiveSec } = parseLocalToNaiveUnixSec(localDateTime);
  const toSec = db.unit === 'seconds' ? 1 : 60;
  const isV2 = db.format === 'v2-stdoff-abbr';

  if (!zone) {
    const lmtMin =
      fallbackLongitude !== undefined ? computeLmtOffsetMinutes(fallbackLongitude) : 0;
    const lmtSec = Math.round(lmtMin * 60);
    const lonTxt =
      fallbackLongitude !== undefined
        ? `${Math.abs(fallbackLongitude).toFixed(2)}°${fallbackLongitude >= 0 ? 'E' : 'W'}`
        : '0°';
    const explanationRu = `UTC${formatOffsetSeconds(lmtSec)} (LMT) = местное солнечное время для ${lonTxt} (таймзона «${ianaId}» не найдена).`;
    const explanationEn = `UTC${formatOffsetSeconds(lmtSec)} (LMT) = local mean solar time for ${lonTxt} (zone "${ianaId}" not found).`;
    return {
      ianaId,
      canonicalId,
      utcOffsetMinutes: lmtMin,
      utcOffsetSeconds: lmtSec,
      stdOffsetSeconds: lmtSec,
      dstSaveSeconds: 0,
      isDst: false,
      abbr: 'LMT',
      sourceType: 'lmt_fallback',
      sourceLabelRu: 'Расчёт LMT по долготе',
      sourceLabelEn: 'LMT from longitude',
      explanationRu,
      explanationEn,
      isAmbiguousDst: false,
      isNonExistentGap: false,
      historicalConfidence: 'lmt_fallback',
      historicalNote: explanationRu,
      historicalNoteEn: explanationEn,
    };
  }

  const n = zone.t.length;
  const transitions: number[] = new Array(n);
  let acc = 0;
  for (let i = 0; i < n; i++) {
    acc += zone.t[i]!;
    transitions[i] = acc;
  }

  const decodeEntry = (idx: number) => {
    const offSec = (idx === -1 ? zone.i[0] : zone.o[idx]!) * toSec;
    const rawD = idx === -1 ? zone.i[1] : zone.d[idx]!;
    const dstSaveSec = isV2 ? rawD * 60 : rawD === 1 ? 3600 : 0;
    const stdSec = offSec - dstSaveSec;
    const abbrIdx = idx === -1 ? (zone.i[2] ?? 0) : (zone.a?.[idx] ?? 0);
    const abbr = db.abbrs?.[abbrIdx] ?? '';
    const validFrom = idx >= 0 ? unixSecToLocalIsoDate(transitions[idx]!, offSec) : undefined;
    const validUntil =
      idx + 1 < n ? unixSecToLocalIsoDate(transitions[idx + 1]!, offSec) : undefined;
    return { idx, offSec, stdSec, dstSaveSec, isDst: dstSaveSec !== 0, abbr, validFrom, validUntil };
  };

  type MatchEntry = ReturnType<typeof decodeEntry>;
  const matches: MatchEntry[] = [];

  for (let i = -1; i < n; i++) {
    const offSec = (i === -1 ? zone.i[0] : zone.o[i]!) * toSec;
    const startLocal = i === -1 ? -Infinity : transitions[i]! + offSec;
    const endLocal = i + 1 < n ? transitions[i + 1]! + offSec : Infinity;

    if (naiveSec >= startLocal && naiveSec < endLocal) {
      matches.push(decodeEntry(i));
    }
  }

  // Case 1: Ambiguous fall-back DST hour (local clock time occurred twice!)
  // Check Class A regional overrides FIRST so regions without fall-back (e.g. 28 RSFSR regions on
  // 1981-10-01) or MSK+1 regions (e.g. RU-KO 1982–1987) get exact regional offsets instead of Moscow IANA.
  if (matches.length >= 2) {
    const regionalMatches = matches.map((m) =>
      evaluateRegionalRule(regionCode, canonicalId, dateStr, m.offSec, m.stdSec, m.dstSaveSec),
    );
    const firstOverride = regionalMatches[0];
    if (
      firstOverride?.kind === 'override' &&
      regionalMatches.every((r) => r?.kind === 'override' && r.offsetSeconds !== undefined)
    ) {
      const uniqueOffsets = new Set(regionalMatches.map((r) => r!.offsetSeconds!));
      if (uniqueOffsets.size === 1) {
        // Non-fallback Class A override (e.g. Kazan/Syktyvkar 1981-10-01): clocks did NOT fall back!
        const ovOff = firstOverride.offsetSeconds!;
        const ovStd = firstOverride.stdOffsetSeconds ?? ovOff;
        const ovDst = firstOverride.dstSaveSeconds ?? 0;
        const first = matches[0]!;
        const ovFrom = firstOverride.validFrom ?? first.validFrom;
        const ovUntil = firstOverride.validUntil ?? first.validUntil;
        return {
          ianaId,
          canonicalId,
          utcOffsetMinutes: ovOff / 60,
          utcOffsetSeconds: ovOff,
          stdOffsetSeconds: ovStd,
          dstSaveSeconds: ovDst,
          isDst: ovDst !== 0,
          abbr: '',
          ...(ovFrom ? { validFrom: ovFrom } : {}),
          ...(ovUntil ? { validUntil: ovUntil } : {}),
          sourceType: 'regional_override',
          sourceLabelRu: firstOverride.sourceLabelRu,
          sourceLabelEn: firstOverride.sourceLabelEn,
          explanationRu: firstOverride.noteRu,
          explanationEn: firstOverride.noteEn,
          isAmbiguousDst: false,
          alternatives: [
            {
              utcOffsetMinutes: ovOff / 60,
              utcOffsetSeconds: ovOff,
              isDst: ovDst !== 0,
              labelRu: `Уточнено по региону (${formatOffsetSeconds(ovOff, false)})`,
              labelEn: `Regional rule (${formatOffsetSeconds(ovOff, false)})`,
            },
            {
              utcOffsetMinutes: firstOverride.alternativeOffsetSeconds / 60,
              utcOffsetSeconds: firstOverride.alternativeOffsetSeconds,
              isDst: first.isDst,
              labelRu: firstOverride.alternativeLabelRu,
              labelEn: firstOverride.alternativeLabelEn,
            },
          ],
          isNonExistentGap: false,
          historicalConfidence: 'review_recommended',
          historicalNote: firstOverride.noteRu,
          historicalNoteEn: firstOverride.noteEn,
        };
      }

      // Constant-shift Class A override during genuine fall-back (e.g. RU-KO MSK+1 1982–1987)
      const shiftedCandidates = matches.map((m, idx) => {
        const ov = regionalMatches[idx]!;
        const offSec = ov.offsetSeconds!;
        const stdSec = ov.stdOffsetSeconds ?? offSec;
        const dstSaveSec = ov.dstSaveSeconds ?? m.dstSaveSec;
        return {
          offSec,
          stdSec,
          dstSaveSec,
          isDst: dstSaveSec !== 0,
          validFrom: ov.validFrom ?? m.validFrom,
          validUntil: ov.validUntil ?? m.validUntil,
        };
      });
      const primary = shiftedCandidates[0]!;
      const explanationRu = `${firstOverride.noteRu} Неоднозначный час осеннего перевода стрелок назад — выберите летний или зимний вариант.`;
      const explanationEn = `${firstOverride.noteEn} Ambiguous fall-back DST hour — select DST or Standard below.`;
      return {
        ianaId,
        canonicalId,
        utcOffsetMinutes: primary.offSec / 60,
        utcOffsetSeconds: primary.offSec,
        stdOffsetSeconds: primary.stdSec,
        dstSaveSeconds: primary.dstSaveSec,
        isDst: primary.isDst,
        abbr: '',
        ...(primary.validFrom ? { validFrom: primary.validFrom } : {}),
        ...(primary.validUntil ? { validUntil: primary.validUntil } : {}),
        sourceType: 'regional_override',
        sourceLabelRu: firstOverride.sourceLabelRu,
        sourceLabelEn: firstOverride.sourceLabelEn,
        explanationRu,
        explanationEn,
        isAmbiguousDst: true,
        ambiguousOffsets: shiftedCandidates.map((c) => ({
          utcOffsetMinutes: c.offSec / 60,
          isDst: c.isDst,
        })),
        alternatives: shiftedCandidates.map((c) => ({
          utcOffsetMinutes: c.offSec / 60,
          utcOffsetSeconds: c.offSec,
          isDst: c.isDst,
          labelRu: `UTC${formatOffsetSeconds(c.offSec, false)} (${c.isDst ? 'Летнее' : 'Зимнее'})`,
          labelEn: `UTC${formatOffsetSeconds(c.offSec, false)} (${c.isDst ? 'DST' : 'Standard'})`,
        })),
        isNonExistentGap: false,
        historicalConfidence: 'review_recommended',
        historicalNote: explanationRu,
        historicalNoteEn: explanationEn,
      };
    }

    const first = matches[0]!;
    const alternatives: TimezoneAlternative[] = matches.map((m) => ({
      utcOffsetMinutes: m.offSec / 60,
      utcOffsetSeconds: m.offSec,
      isDst: m.isDst,
      labelRu: `UTC${formatOffsetSeconds(m.offSec, false)} (${m.isDst ? 'Летнее' : 'Зимнее'})`,
      labelEn: `UTC${formatOffsetSeconds(m.offSec, false)} (${m.isDst ? 'DST' : 'Standard'})`,
    }));
    const explanationRu =
      'Неоднозначный час осеннего перевода стрелок назад: это местное время наступало дважды — выберите летний или зимний вариант.';
    const explanationEn =
      'Ambiguous fall-back DST hour: this local time occurred twice — select DST or Standard below.';
    return {
      ianaId,
      canonicalId,
      utcOffsetMinutes: first.offSec / 60,
      utcOffsetSeconds: first.offSec,
      stdOffsetSeconds: first.stdSec,
      dstSaveSeconds: first.dstSaveSec,
      isDst: first.isDst,
      abbr: first.abbr,
      ...(first.validFrom ? { validFrom: first.validFrom } : {}),
      ...(first.validUntil ? { validUntil: first.validUntil } : {}),
      sourceType: 'iana',
      sourceLabelRu: `IANA ${canonicalId}`,
      sourceLabelEn: `IANA ${canonicalId}`,
      explanationRu,
      explanationEn,
      isAmbiguousDst: true,
      ambiguousOffsets: matches.map((m) => ({
        utcOffsetMinutes: m.offSec / 60,
        isDst: m.isDst,
      })),
      alternatives,
      isNonExistentGap: false,
      historicalConfidence: 'review_recommended',
      historicalNote: explanationRu,
      historicalNoteEn: explanationEn,
    };
  }

  // Case 2: Non-existent spring-forward DST gap
  if (matches.length === 0) {
    let afterIdx = 0;
    for (let i = 0; i < n; i++) {
      if (transitions[i]! + zone.o[i]! * toSec > naiveSec) {
        afterIdx = i;
        break;
      }
    }
    const after = decodeEntry(afterIdx);
    const explanationRu =
      'Попадание в пропущенный час весеннего перевода стрелок вперёд (летнее время) — уточните точное время рождения.';
    const explanationEn =
      'Time falls in a spring-forward DST gap — verify the exact birth time.';
    return {
      ianaId,
      canonicalId,
      utcOffsetMinutes: after.offSec / 60,
      utcOffsetSeconds: after.offSec,
      stdOffsetSeconds: after.stdSec,
      dstSaveSeconds: after.dstSaveSec,
      isDst: after.isDst,
      abbr: after.abbr,
      ...(after.validFrom ? { validFrom: after.validFrom } : {}),
      ...(after.validUntil ? { validUntil: after.validUntil } : {}),
      sourceType: 'iana',
      sourceLabelRu: `IANA ${canonicalId}`,
      sourceLabelEn: `IANA ${canonicalId}`,
      explanationRu,
      explanationEn,
      isAmbiguousDst: false,
      isNonExistentGap: true,
      historicalConfidence: 'review_recommended',
      historicalNote: explanationRu,
      historicalNoteEn: explanationEn,
    };
  }

  // Case 3: Exact single interval match — apply Layer 2 (strict LMT / transitional MMT) & Layer 3 (regional rules)
  const m = matches[0]!;
  const epoch = getEpochContext(canonicalId, year, m.dstSaveSec);

  // Layer 2A: Strict pre-zone LMT (initial interval before any statutory zone time) -> exact city longitude LMT!
  if (m.idx === -1 && m.abbr === 'LMT' && fallbackLongitude !== undefined) {
    const cityLmtMin = computeLmtOffsetMinutes(fallbackLongitude);
    const cityLmtSec = Math.round(cityLmtMin * 60);
    const lonTxt = `${Math.abs(fallbackLongitude).toFixed(2)}°${fallbackLongitude >= 0 ? 'E' : 'W'}`;
    const exp = buildHumanExplanation({
      totalSec: cityLmtSec,
      stdSec: cityLmtSec,
      dstSaveSec: 0,
      abbr: 'LMT',
      ...(m.validUntil ? { validUntil: m.validUntil } : {}),
      dstLabelRu: epoch.dstLabelRu,
      dstLabelEn: epoch.dstLabelEn,
      customCoreRu: `местное солнечное время для ${lonTxt} (до введения единого времени)`,
      customCoreEn: `local mean solar time for ${lonTxt} (before standard zone time)`,
    });
    const alternatives: TimezoneAlternative[] | undefined =
      Math.abs(cityLmtSec - m.offSec) >= 60
        ? [
            {
              utcOffsetMinutes: cityLmtSec / 60,
              utcOffsetSeconds: cityLmtSec,
              isDst: false,
              labelRu: `LMT города (${formatOffsetSeconds(cityLmtSec, false)})`,
              labelEn: `City LMT (${formatOffsetSeconds(cityLmtSec, false)})`,
            },
            {
              utcOffsetMinutes: m.offSec / 60,
              utcOffsetSeconds: m.offSec,
              isDst: false,
              labelRu: `LMT центра зоны (${formatOffsetSeconds(m.offSec, false)})`,
              labelEn: `Zone center LMT (${formatOffsetSeconds(m.offSec, false)})`,
            },
          ]
        : undefined;
    return {
      ianaId,
      canonicalId,
      utcOffsetMinutes: cityLmtSec / 60,
      utcOffsetSeconds: cityLmtSec,
      stdOffsetSeconds: cityLmtSec,
      dstSaveSeconds: 0,
      isDst: false,
      abbr: 'LMT',
      ...(m.validUntil ? { validUntil: m.validUntil } : {}),
      sourceType: 'city_lmt',
      sourceLabelRu: `Местное солнечное время (LMT ${lonTxt})`,
      sourceLabelEn: `Local Mean Time (LMT ${lonTxt})`,
      explanationRu: exp.ru,
      explanationEn: exp.en,
      isAmbiguousDst: false,
      ...(alternatives ? { alternatives } : {}),
      isNonExistentGap: false,
      historicalConfidence: 'review_recommended',
      historicalNote: exp.ru,
      historicalNoteEn: exp.en,
    };
  }

  // Layer 2B: Transitional historical Mean Time (Russia 1880-1919 MMT & India 1870-1906 MMT)
  // Do NOT silently overwrite (preserves national rail time in India/France), offer clear 1-click choices!
  if (m.abbr === 'MMT' && fallbackLongitude !== undefined) {
    const cityLmtSec = Math.round(computeLmtOffsetMinutes(fallbackLongitude) * 60);
    const lonTxt = `${Math.abs(fallbackLongitude).toFixed(2)}°${fallbackLongitude >= 0 ? 'E' : 'W'}`;
    if (canonicalId === 'Europe/Moscow' && Math.abs(cityLmtSec - m.offSec) >= 180) {
      // Russian Empire 1880–1916: cities used local solar time, railways used Pulkovo (+02:01:19), Moscow used MMT (+02:30:17)
      const pulkovoSec = 2 * 3600 + 1 * 60 + 19;
      const alternatives: TimezoneAlternative[] = [
        {
          utcOffsetMinutes: cityLmtSec / 60,
          utcOffsetSeconds: cityLmtSec,
          isDst: false,
          labelRu: `Местное ${lonTxt} (${formatOffsetSeconds(cityLmtSec, false)})`,
          labelEn: `Local ${lonTxt} (${formatOffsetSeconds(cityLmtSec, false)})`,
        },
        {
          utcOffsetMinutes: m.offSec / 60,
          utcOffsetSeconds: m.offSec,
          isDst: false,
          labelRu: `Московское MMT (${formatOffsetSeconds(m.offSec, false)})`,
          labelEn: `Moscow MMT (${formatOffsetSeconds(m.offSec, false)})`,
        },
        {
          utcOffsetMinutes: pulkovoSec / 60,
          utcOffsetSeconds: pulkovoSec,
          isDst: false,
          labelRu: 'Пулковское / ЖД (+02:01)',
          labelEn: 'Pulkovo / Rail (+02:01)',
        },
      ];
      const exp = buildHumanExplanation({
        totalSec: cityLmtSec,
        stdSec: cityLmtSec,
        dstSaveSec: 0,
        abbr: 'LMT',
        ...(m.validFrom ? { validFrom: m.validFrom } : {}),
        ...(m.validUntil ? { validUntil: m.validUntil } : {}),
        dstLabelRu: epoch.dstLabelRu,
        dstLabelEn: epoch.dstLabelEn,
        customCoreRu: `местное солнечное время для ${lonTxt} (в Российской империи до 1919 губернии жили по местному времени, ЖД — по Пулковскому +02:01)`,
        customCoreEn: `local mean time for ${lonTxt} (pre-1919 Russia used local solar time in provinces, Pulkovo +02:01 on railways)`,
      });
      return {
        ianaId,
        canonicalId,
        utcOffsetMinutes: cityLmtSec / 60,
        utcOffsetSeconds: cityLmtSec,
        stdOffsetSeconds: cityLmtSec,
        dstSaveSeconds: 0,
        isDst: false,
        abbr: 'LMT',
        ...(m.validFrom ? { validFrom: m.validFrom } : {}),
        ...(m.validUntil ? { validUntil: m.validUntil } : {}),
        sourceType: 'city_lmt',
        sourceLabelRu: `Дореволюционное время (${lonTxt})`,
        sourceLabelEn: `Pre-1919 Local Time (${lonTxt})`,
        explanationRu: exp.ru,
        explanationEn: exp.en,
        isAmbiguousDst: false,
        alternatives,
        isNonExistentGap: false,
        historicalConfidence: 'review_recommended',
        historicalNote: exp.ru,
        historicalNoteEn: exp.en,
      };
    }

    if (canonicalId === 'Asia/Kolkata') {
      const alternatives: TimezoneAlternative[] = [
        {
          utcOffsetMinutes: m.offSec / 60,
          utcOffsetSeconds: m.offSec,
          isDst: false,
          labelRu: `Мадрасское ЖД (${formatOffsetSeconds(m.offSec, false)})`,
          labelEn: `Madras Rail MMT (${formatOffsetSeconds(m.offSec, false)})`,
        },
        {
          utcOffsetMinutes: cityLmtSec / 60,
          utcOffsetSeconds: cityLmtSec,
          isDst: false,
          labelRu: `Местное ${lonTxt} (${formatOffsetSeconds(cityLmtSec, false)})`,
          labelEn: `City LMT ${lonTxt} (${formatOffsetSeconds(cityLmtSec, false)})`,
        },
      ];
      const exp = buildHumanExplanation({
        totalSec: m.offSec,
        stdSec: m.offSec,
        dstSaveSec: 0,
        abbr: 'MMT',
        ...(m.validFrom ? { validFrom: m.validFrom } : {}),
        ...(m.validUntil ? { validUntil: m.validUntil } : {}),
        dstLabelRu: epoch.dstLabelRu,
        dstLabelEn: epoch.dstLabelEn,
        customCoreRu: 'Мадрасское железнодорожное время Индии (до введения IST +05:30 в 1906)',
        customCoreEn: 'Madras Railway Time in India (before IST +05:30 in 1906)',
      });
      return {
        ianaId,
        canonicalId,
        utcOffsetMinutes: m.offSec / 60,
        utcOffsetSeconds: m.offSec,
        stdOffsetSeconds: m.offSec,
        dstSaveSeconds: 0,
        isDst: false,
        abbr: 'MMT',
        ...(m.validFrom ? { validFrom: m.validFrom } : {}),
        ...(m.validUntil ? { validUntil: m.validUntil } : {}),
        sourceType: 'iana',
        sourceLabelRu: 'IANA Asia/Kolkata (MMT)',
        sourceLabelEn: 'IANA Asia/Kolkata (MMT)',
        explanationRu: exp.ru,
        explanationEn: exp.en,
        isAmbiguousDst: false,
        alternatives,
        isNonExistentGap: false,
        historicalConfidence: 'review_recommended',
        historicalNote: exp.ru,
        historicalNoteEn: exp.en,
      };
    }
  }

  // Layer 3: Two-tier regional rules (ISO 3166-2) over IANA
  const regional = evaluateRegionalRule(
    regionCode,
    canonicalId,
    dateStr,
    m.offSec,
    m.stdSec,
    m.dstSaveSec,
  );

  if (regional?.kind === 'override' && regional.offsetSeconds !== undefined) {
    const ovOff = regional.offsetSeconds;
    const ovStd = regional.stdOffsetSeconds ?? ovOff;
    const ovDst = regional.dstSaveSeconds ?? 0;
    const ovFrom = regional.validFrom ?? m.validFrom;
    const ovUntil = regional.validUntil ?? m.validUntil;
    const alternatives: TimezoneAlternative[] = [
      {
        utcOffsetMinutes: ovOff / 60,
        utcOffsetSeconds: ovOff,
        isDst: ovDst !== 0,
        labelRu: `Уточнено по региону (${formatOffsetSeconds(ovOff, false)})`,
        labelEn: `Regional rule (${formatOffsetSeconds(ovOff, false)})`,
      },
      {
        utcOffsetMinutes: regional.alternativeOffsetSeconds / 60,
        utcOffsetSeconds: regional.alternativeOffsetSeconds,
        isDst: m.isDst,
        labelRu: regional.alternativeLabelRu,
        labelEn: regional.alternativeLabelEn,
      },
    ];
    return {
      ianaId,
      canonicalId,
      utcOffsetMinutes: ovOff / 60,
      utcOffsetSeconds: ovOff,
      stdOffsetSeconds: ovStd,
      dstSaveSeconds: ovDst,
      isDst: ovDst !== 0,
      abbr: '',
      ...(ovFrom ? { validFrom: ovFrom } : {}),
      ...(ovUntil ? { validUntil: ovUntil } : {}),
      sourceType: 'regional_override',
      sourceLabelRu: regional.sourceLabelRu,
      sourceLabelEn: regional.sourceLabelEn,
      explanationRu: regional.noteRu,
      explanationEn: regional.noteEn,
      isAmbiguousDst: false,
      alternatives,
      isNonExistentGap: false,
      historicalConfidence: 'review_recommended',
      historicalNote: regional.noteRu,
      historicalNoteEn: regional.noteEn,
    };
  }

  // Standard IANA resolution (+ optional Class B advisory candidate buttons)
  const exp = buildHumanExplanation({
    totalSec: m.offSec,
    stdSec: m.stdSec,
    dstSaveSec: m.dstSaveSec,
    abbr: m.abbr,
    ...(m.validFrom ? { validFrom: m.validFrom } : {}),
    ...(m.validUntil ? { validUntil: m.validUntil } : {}),
    ...(epoch.stdContextRu ? { stdContextRu: epoch.stdContextRu } : {}),
    ...(epoch.stdContextEn ? { stdContextEn: epoch.stdContextEn } : {}),
    dstLabelRu: epoch.dstLabelRu,
    dstLabelEn: epoch.dstLabelEn,
  });

  const alternatives: TimezoneAlternative[] | undefined =
    regional?.kind === 'advisory'
      ? [
          {
            utcOffsetMinutes: m.offSec / 60,
            utcOffsetSeconds: m.offSec,
            isDst: m.isDst,
            labelRu: `IANA (${formatOffsetSeconds(m.offSec, false)})`,
            labelEn: `IANA (${formatOffsetSeconds(m.offSec, false)})`,
          },
          {
            utcOffsetMinutes: regional.alternativeOffsetSeconds / 60,
            utcOffsetSeconds: regional.alternativeOffsetSeconds,
            isDst: m.isDst,
            labelRu: `${regional.alternativeLabelRu} (${formatOffsetSeconds(regional.alternativeOffsetSeconds, false)})`,
            labelEn: `${regional.alternativeLabelEn} (${formatOffsetSeconds(regional.alternativeOffsetSeconds, false)})`,
          },
        ]
      : undefined;

  return {
    ianaId,
    canonicalId,
    utcOffsetMinutes: m.offSec / 60,
    utcOffsetSeconds: m.offSec,
    stdOffsetSeconds: m.stdSec,
    dstSaveSeconds: m.dstSaveSec,
    isDst: m.isDst,
    abbr: m.abbr,
    ...(m.validFrom ? { validFrom: m.validFrom } : {}),
    ...(m.validUntil ? { validUntil: m.validUntil } : {}),
    sourceType: 'iana',
    sourceLabelRu: regional ? regional.sourceLabelRu : `IANA ${canonicalId}`,
    sourceLabelEn: regional ? regional.sourceLabelEn : `IANA ${canonicalId}`,
    explanationRu: regional ? `${exp.ru}. ${regional.noteRu}` : exp.ru,
    explanationEn: regional ? `${exp.en}. ${regional.noteEn}` : exp.en,
    isAmbiguousDst: false,
    ...(alternatives ? { alternatives } : {}),
    isNonExistentGap: false,
    historicalConfidence: regional ? 'review_recommended' : epoch.confidence,
    ...(regional
      ? { historicalNote: regional.noteRu, historicalNoteEn: regional.noteEn }
      : epoch.noteRu
        ? { historicalNote: epoch.noteRu, ...(epoch.noteEn ? { historicalNoteEn: epoch.noteEn } : {}) }
        : {}),
  };
}
